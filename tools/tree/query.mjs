// Shared query core for the passive tree: pure functions, no DOM, no network.
// Used by the page (app.mjs) and the CLI (cli.mjs), so both always give the same answer.
// Domain rules: docs/game/companions.md, data shape: docs/game/passive-tree-data.md

/** A question is data: an ordered list of tiers. A node lands in the first tier it matches. */
export const PRESETS = {
  companions: {
    label: 'Passives affecting Companions',
    tiers: [
      { label: 'Companion', confidence: 'certain', colour: '#ffa31a',
        rule: { any: [{ tag: 'Companion' }, { text: 'companion' }] } },
      { label: 'Minion (applies to Companions)', confidence: 'applies', colour: '#33b8ff',
        rule: { tag: 'Minion' } },
      { label: 'Allies (probably applies)', confidence: 'probable', colour: '#c77dff',
        rule: { tag: 'Allies' } },
    ],
  },
};

export const KEYWORD_COLOUR = '#7dff8a';

const TYPE_ORDER = ['keystone', 'notable', 'ascendancy', 'jewel', 'mastery', 'classStart', 'small'];
const byTypeThenName = (a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.name.localeCompare(b.name);

export function nodeType(n) {
  if (n.ascendancyId) return 'ascendancy';
  if (n.isKeystone) return 'keystone';
  if (n.isNotable) return 'notable';
  if (n.isJewelSocket) return 'jewel';
  if (n.isMastery) return 'mastery';
  if (n.classStartIndex !== undefined) return 'classStart';
  return 'small';
}

/** `[Tag|Display]` → `Display`, `[Tag]` → `Tag`. */
export function cleanStat(s) {
  return s.replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$2').replace(/\[([^\]|]+)\]/g, '$1');
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function matches(node, rule) {
  if (rule.any) return rule.any.some((r) => matches(node, r));
  const stats = node.stats || [];
  if (rule.tag) {
    // exact tag name: [Minion] or [Minion|…], but not [TemporaryMinion…] or [MinionDeath…]
    const re = new RegExp(`\\[${escapeRe(rule.tag)}(\\||\\])`, 'i');
    return stats.some((s) => re.test(s));
  }
  if (rule.text) {
    const needle = rule.text.toLowerCase();
    return [node.name || '', ...stats.map(cleanStat)].some((s) => s.toLowerCase().includes(needle));
  }
  return false;
}

/** Preset name → preset; anything else → a one-tier keyword question. */
export function resolveQuery(q) {
  const key = String(q ?? '').trim();
  if (!key) throw new Error('empty query');
  if (Object.hasOwn(PRESETS, key.toLowerCase())) return PRESETS[key.toLowerCase()];
  return {
    label: `Passives mentioning "${key}"`,
    tiers: [{ label: `"${key}"`, confidence: 'keyword', colour: KEYWORD_COLOUR,
      rule: { any: [{ tag: key }, { text: key }] } }],
  };
}

/** Real passives only: skips the synthetic `root` and anything without coordinates. */
export function realNodes(tree) {
  return Object.entries(tree.nodes).filter(([id, n]) => id !== 'root' && n.x !== undefined);
}

export function runQuery(tree, q) {
  const preset = typeof q === 'string' ? resolveQuery(q) : q;
  const tiers = preset.tiers.map((t, i) => ({ key: String(i), ...t, nodes: [] }));
  for (const [id, n] of realNodes(tree)) {
    const tier = tiers.find((t) => matches(n, t.rule));
    if (tier) tier.nodes.push({ id, name: n.name, type: nodeType(n), stats: (n.stats || []).map(cleanStat) });
  }
  for (const t of tiers) t.nodes.sort(byTypeThenName);
  return { label: preset.label, tiers, total: tiers.reduce((s, t) => s + t.nodes.length, 0) };
}

export const UNCLASSIFIED_COLOUR = '#ffffff';

/**
 * Claude's analysed answer (tools/tree/answers/<slug>.json) → the same shape runQuery returns,
 * plus summary, per-node `why`, ids missing from this tree version, and ids used twice.
 */
/** An answer node value is a reason string, or {why, for, onlyWith, needs}. */
const nodeSpec = (v) => (typeof v === 'string' ? { why: v } : { why: '', ...v });

/**
 * Answer file -> result with every tier and node (nothing filtered yet).
 * Node `for`: kinds it affects (node overrides group); null/[] = not kind-specific.
 */
export function buildAnswer(tree, answer) {
  const seen = new Set(), missing = [], duplicates = [];
  const nodeOf = (id, spec, groupFor) => {
    const n = tree.nodes[id];
    return { id, name: n.name, type: nodeType(n), stats: (n.stats || []).map(cleanStat), why: spec.why || '',
      for: spec.for ?? groupFor ?? null, onlyWith: spec.onlyWith ?? null, needs: spec.needs ?? '' };
  };
  const tiers = answer.groups.map((g, i) => {
    const nodes = [];
    for (const [id, v] of Object.entries(g.nodes)) {
      if (!tree.nodes[id] || id === 'root') { missing.push(id); continue; }
      if (seen.has(id)) { duplicates.push(id); continue; }
      seen.add(id);
      nodes.push(nodeOf(id, nodeSpec(v), g.for));
    }
    return { key: g.key || String(i), label: g.label, colour: g.colour, confidence: 'analysed', note: g.note || '',
      hidden: !!g.hidden, nodes };
  });
  if (answer.coverage) {
    const hits = runQuery(tree, answer.coverage).tiers.flatMap((t) => t.nodes).filter((n) => !seen.has(n.id));
    tiers.push({ key: 'unclassified', label: 'Not classified (keyword hits)', colour: UNCLASSIFIED_COLOUR, confidence: 'unreviewed',
      note: `Matched the "${answer.coverage}" keyword search but not placed in any group. New after a patch, or not relevant.`,
      hidden: false, nodes: hits.map((n) => ({ ...n, why: '', for: null, onlyWith: null, needs: '' })) });
  }
  for (const t of tiers) t.nodes.sort(byTypeThenName);
  return { label: answer.title, question: answer.question, summary: answer.summary || [], kinds: answer.kinds || [],
    map: answer.map || null, reach: answer.reach || [], problems: mapProblems(answer), tiers,
    total: tiers.reduce((s, t) => s + t.nodes.length, 0), missing, duplicates };
}

/** Kind ids used as leaves of the relations map (depth-first order). */
function mapKinds(box) {
  return box ? [...(box.kind ? [box.kind] : []), ...(box.children || []).flatMap(mapKinds)] : [];
}

/** A set of kind ids as a stable key, in the answer's kinds order: "companion+reviving". */
const setKey = (ids, kinds) => kinds.map((k) => k.id).filter((id) => ids.includes(id)).join('+');

/**
 * The relations map, `reach` and `kinds` must agree: every kind on the map, no unknown kind
 * on it, and a reach row for every kind set a node uses.
 */
export function mapProblems(answer) {
  const kinds = answer.kinds || [], ids = kinds.map((k) => k.id), problems = [];
  problems.push(...kinds.filter((k) => !k.colour).map((k) => `kind "${k.id}" has no colour`));
  if (answer.map) {
    const onMap = mapKinds(answer.map);
    problems.push(...ids.filter((k) => !onMap.includes(k)).map((k) => `kind "${k}" is not in the map`),
      ...onMap.filter((k) => !ids.includes(k)).map((k) => `map kind "${k}" is not in kinds`));
  }
  if (answer.reach) {
    const rows = new Set(answer.reach.map((r) => setKey(r.kinds, kinds)));
    const used = new Set(answer.groups.flatMap((g) => Object.values(g.nodes)
      .map((v) => (typeof v === 'object' && v.for) || g.for || []).filter((f) => f.length).map((f) => setKey(f, kinds))));
    problems.push(...[...used].filter((k) => !rows.has(k)).map((k) => `no "reach" row for: ${k}`));
  }
  return problems;
}

// A stat line whose subject is every minion ("Minions deal…", "Your Minions are…", "increased Minion Damage").
// "Minions Revive…" is not here: it reaches only reviving minions. See docs/game/stat-targets.md.
const GENERIC_MINION = /^(your )?minions (deal|have|gain|cause|recoup|regenerate|break|are)\b|\bincreased minion (damage|attack speed)\b/i;

/** Passives with a generic Minion line that do not reach every kind: a misclassification. */
export function kindLint(r) {
  const all = r.kinds.map((k) => k.id), out = [];
  for (const t of r.tiers) for (const n of t.nodes) {
    if (!n.for?.length || all.every((k) => n.for.includes(k))) continue;
    if (n.stats.some((s) => s.split('\n').some((line) => GENERIC_MINION.test(line.trim())))) {
      out.push(`${n.name} (id ${n.id}) has a generic Minion line but reaches only ${setKey(n.for, r.kinds)}`);
    }
  }
  return out;
}

/** `reach` rows with key and n = passives (in shown groups) reaching exactly that kind set. */
export function reachRows(r, groups) {
  const f = filterAnswer(r, { kinds: r.kinds.map((k) => k.id), groups });
  const n = {};
  for (const t of f.tiers) if (t.shown) for (const x of t.nodes) {
    if (x.for?.length) { const k = setKey(x.for, r.kinds); n[k] = (n[k] || 0) + 1; }
  }
  return (r.reach || []).map((row) => { const key = setKey(row.kinds, r.kinds); return { ...row, key, n: n[key] || 0 }; });
}

/** Keep only nodes whose kind set is exactly `key` (for previewing one reach row). */
export function onlySet(r, key) {
  return { ...r, tiers: r.tiers.map((t) => ({ ...t, nodes: t.nodes.filter((x) => x.for?.length && setKey(x.for, r.kinds) === key) })) };
}

/** How many passives (in the given shown groups) reach each kind on its own. */
export function kindCounts(r, groups) {
  const count = (s) => filterAnswer(r, { ...s, groups }).tiers.filter((t) => t.shown)
    .flatMap((t) => t.nodes).filter((n) => n.for?.length).length;
  return { all: count({ all: true, kinds: [] }), ...Object.fromEntries(r.kinds.map((k) => [k.id, count({ all: false, kinds: [k.id] })])) };
}

/** Default selection of a result: kinds marked default, groups not hidden. */
export function defaultSelection(r) {
  return { all: true, kinds: (r.kinds || []).filter((k) => k.default).map((k) => k.id),
    groups: r.tiers.filter((t) => !t.hidden).map((t) => t.key) };
}

/**
 * Hover preview of a kind box, "All minions" or a group heading: `view` = the selection plus the
 * hovered item; `marked` = the passives it adds (a kind: its specific ones; all: the general ones;
 * a group: all of its shown ones), drawn with a dashed ring so a hover shows something even when
 * the item is already ticked.
 */
export function previewOf(r, sel, { kind, group, all } = {}) {
  const plus = (list, x) => (x ? [...new Set([...list, x])] : list);
  const selAll = sel.all !== false;
  const view = filterAnswer(r, { all: selAll || !!all, kinds: plus(sel.kinds, kind), groups: plus(sel.groups, group) });
  const own = group ? filterAnswer(r, { all: selAll, kinds: sel.kinds, groups: [group] })
    : filterAnswer(r, { all: !!all, kinds: kind ? [kind] : [], groups: sel.groups });
  const marked = own.tiers.filter((t) => t.shown).flatMap((t) => t.nodes)
    .filter((n) => group || n.for?.length).map((n) => n.id);
  return { view, marked: [...new Set(marked)] };
}

/** "a,b" from a URL -> the allowed ids it names, in allowed order; null param -> fallback. */
export function pickList(param, allowed, fallback) {
  if (param === null || param === undefined) return fallback;
  const want = new Set(String(param).split(','));
  return allowed.filter((id) => want.has(id));
}

/**
 * Apply "my build has" kinds and group toggles. Every tier stays (with `shown`);
 * its nodes are those that affect a selected kind. A node whose onlyWith the build breaks
 * gets status 'unmet'. `total` counts nodes in shown tiers.
 */
export function filterAnswer(r, { all = true, kinds = [], groups } = {}) {
  const sel = new Set(kinds);
  const ids = (r.kinds || []).map((k) => k.id);
  const kinded = (n) => ids.length > 0 && n.for?.length > 0;      // no kinds in r, or none on n: always shown
  const general = (n) => ids.every((k) => n.for.includes(k));     // reaches every kind
  const tiers = r.tiers.map((t) => {
    const nodes = t.nodes
      .filter((n) => !kinded(n) || (general(n) ? all : n.for.some((k) => sel.has(k))))
      .map((n) => ({ ...n,
        rings: kinded(n) && !general(n) ? ids.filter((k) => n.for.includes(k)) : [],
        status: n.onlyWith && kinds.some((k) => !n.onlyWith.includes(k)) ? 'unmet' : 'on' }));
    return { ...t, shown: groups ? groups.includes(t.key) : true, nodes };
  });
  return { ...r, tiers, total: tiers.reduce((s, t) => s + (t.shown ? t.nodes.length : 0), 0) };
}

/** Identical nodes (same name, stats, reason, kinds, status) -> one row with all their ids. */
export function collapseRows(nodes) {
  const rows = new Map();
  for (const n of nodes) {
    const key = JSON.stringify([n.name, n.stats, n.why, n.for, n.needs, n.status]);
    if (rows.has(key)) rows.get(key).ids.push(n.id);
    else rows.set(key, { ...n, ids: [n.id] });
  }
  return [...rows.values()];
}
