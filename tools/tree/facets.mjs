// Answers classified along facets (docs/tools/tree-facets.md): pure functions, no DOM, no network.
// Used by the page (app.mjs) and the CLI (cli.mjs), so both always give the same answer.
import { cleanStat, nodeType, realNodes, runQuery } from './query.mjs';
import { isPlaceholderNode } from './backgrounds.mjs';

const TYPE_ORDER = ['keystone', 'notable', 'ascendancy', 'jewel', 'mastery', 'classStart', 'small'];
const byTypeThenName = (a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.name.localeCompare(b.name);

/** Coverage hits: the "?" entry, white (reserved), added to every facet. */
export const UNCLASSIFIED = { key: '?', values: ['?'], label: 'Not classified (keyword hits)', colour: '#ffffff', show: true,
  note: 'Matched the coverage keyword search but no node entry contains them. New after a patch, or not relevant.' };

/** A value set as a stable, order-free key: ["temporary","companion"] -> "companion+temporary"; [] -> "-". */
export const setKey = (values) => (values.length ? [...values].sort().join('+') : '-');

/** Box values of an explainer map, depth-first. */
const mapValues = (box) => [...(box.value ? [box.value] : []), ...(box.children || []).flatMap(mapValues)];

function problemsOf(answer, facets) {
  const out = [];
  const keys = facets.map((f) => f.key);
  if (!keys.includes(answer.colourBy)) out.push(`colourBy "${answer.colourBy}" is not a facet`);
  for (const f of answer.facets) {
    for (const e of f.entries) if (!e.colour) out.push(`${f.key} entry "${setKey(e.values)}" has no colour`);
    if (f.map) {
      const values = new Set(f.entries.flatMap((e) => e.values)), onMap = mapValues(f.map);
      out.push(...[...values].filter((v) => !onMap.includes(v)).map((v) => `${f.key} value "${v}" is not in the map`),
        ...onMap.filter((v) => !values.has(v)).map((v) => `map value "${v}" is not a ${f.key} value`));
    }
  }
  for (const [id, spec] of Object.entries(answer.nodes)) {
    for (const k of Object.keys(spec)) {
      if (!['why', 'needs'].includes(k) && !keys.includes(k)) out.push(`node ${id}: unknown facet "${k}"`);
    }
    for (const f of answer.facets) {
      const key = setKey(spec[f.key] || []);
      if (!f.entries.some((e) => setKey(e.values) === key)) out.push(`node ${id}: ${f.key} set "${key}" has no entry`);
    }
  }
  return out;
}

/** A stat line as a knowledge-base key: cleaned, trimmed, every number replaced by `#`. */
export const lineTemplate = (line) => line.trim().replace(/\d+(\.\d+)?/g, '#');

/**
 * A node as the filter sees it: `lines` = one {facet: [entry keys]} per stat line (an answer
 * that classifies whole passives has one line), `keys` = the union per facet.
 */
function nodeOf(id, n, lines, spec = {}) {
  const keys = {};
  for (const l of lines) for (const [f, ks] of Object.entries(l)) keys[f] = [...new Set([...(keys[f] || []), ...ks])];
  return { id, name: n.name, type: nodeType(n), stats: (n.stats || []).map(cleanStat), why: spec.why || '', needs: spec.needs || '', lines, keys };
}

/**
 * Answer file -> { label, question, summary, colourBy, facets[{key,label,map,entries[{key,…}]}],
 *   nodes[{id,name,type,stats,why,needs,lines,keys}], missing, problems }.
 * An answer with `kb` is built from that stat-line knowledge base (pass it as `kb`) instead of `nodes`.
 */
export function buildAnswer(tree, answer, kb = null) {
  if (answer.kb) return buildFromKb(tree, answer, kb);
  const missing = [], nodes = [];
  const facets = answer.facets.map((f) => ({ key: f.key, label: f.label, map: f.map || null,
    entries: f.entries.map((e) => ({ ...e, key: setKey(e.values), show: e.show !== false })) }));
  for (const [id, spec] of Object.entries(answer.nodes)) {
    if (!tree.nodes[id] || id === 'root') { missing.push(id); continue; }
    nodes.push(nodeOf(id, tree.nodes[id], [Object.fromEntries(facets.map((f) => [f.key, [setKey(spec[f.key] || [])]]))], spec));
  }
  if (answer.coverage) {
    const hits = runQuery(tree, answer.coverage).tiers.flatMap((t) => t.nodes).filter((n) => !answer.nodes[n.id]);
    if (hits.length) for (const f of facets) f.entries.push({ ...UNCLASSIFIED });
    for (const h of hits) nodes.push(nodeOf(h.id, tree.nodes[h.id], [Object.fromEntries(facets.map((f) => [f.key, ['?']]))]));
  }
  nodes.sort(byTypeThenName);
  return { label: answer.title, question: answer.question, summary: answer.summary || [], colourBy: answer.colourBy,
    facets, nodes, missing, problems: problemsOf(answer, facets) };
}

/** A view over the whole tree from a stat-line knowledge base: every passive with stats, classified per line. */
function buildFromKb(tree, answer, kb) {
  const facets = kb.facets.map((f) => ({ key: f.key, label: f.label, map: null,
    entries: f.values.map((v) => ({ ...v, key: v.id, values: [v.id], show: v.show !== false })) }));
  const unknown = Object.fromEntries(facets.map((f) => [f.key, ['?']]));
  const placeholder = isPlaceholderNode(tree);
  const nodes = [];
  let unclassified = false;
  for (const [id, n] of realNodes(tree)) {
    if (!n.stats?.length || placeholder(n)) continue;
    const seen = new Set(), lines = [];
    for (const raw of n.stats.flatMap((s) => cleanStat(s).split('\n'))) {
      const line = kb.lines[lineTemplate(raw)];
      const l = line ? Object.fromEntries(facets.map((f) => [f.key, line[f.key] || []])) : unknown;
      if (!line) unclassified = true;
      const k = JSON.stringify(l);
      if (!seen.has(k)) { seen.add(k); lines.push(l); }
    }
    nodes.push(nodeOf(id, n, lines));
  }
  if (unclassified) for (const f of facets) f.entries.push({ ...UNCLASSIFIED, note: 'A stat line not in the knowledge base yet: new after a patch.' });
  nodes.sort(byTypeThenName);
  const problems = facets.some((f) => f.key === answer.colourBy) ? [] : [`colourBy "${answer.colourBy}" is not a facet`];
  for (const [t, line] of Object.entries(kb.lines)) {
    for (const f of kb.facets) {
      for (const v of line[f.key] || []) if (!f.values.some((x) => x.id === v)) problems.push(`kb line "${t}": ${f.key} value "${v}" is not declared`);
    }
  }
  return { label: answer.title, question: answer.question, summary: answer.summary || [], colourBy: answer.colourBy,
    facets, nodes, missing: [], problems };
}

// A stat line whose subject is every minion ("Minions deal…", "Your Minions are…", "increased Minion Damage").
// "Minions Revive…" is not here: it reaches only reviving minions. See docs/game/stat-targets.md.
const GENERIC_MINION = /^(your )?minions (deal|have|gain|cause|recoup|regenerate|break|are)\b|\bincreased minion (damage|attack speed)\b/i;

/**
 * `who` facet rules (docs/game/stat-targets.md):
 *  - a passive with a generic Minion line must reach every minion (the widest who entry);
 *  - a passive with no stats reaches no one (masteries are cluster art); jewel sockets are exempt.
 */
export function genericLint(r) {
  const who = r.facets.find((f) => f.key === 'who');
  if (!who || who.entries.every((e) => e.values.length <= 1)) return [];   // a KB view: values, not minion sets
  const widest = who.entries.filter((e) => e.key !== '?').reduce((a, e) => (e.values.length > a.values.length ? e : a));
  const judged = r.nodes.filter((n) => n.keys.who[0] !== '?');
  return [
    ...judged.filter((n) => n.keys.who[0] !== widest.key)
      .filter((n) => n.stats.some((s) => s.split('\n').some((line) => GENERIC_MINION.test(line.trim()))))
      .map((n) => `${n.name} (id ${n.id}) has a generic Minion line but reaches only ${n.keys.who[0]}`),
    ...judged.filter((n) => !n.stats.length && n.type !== 'jewel' && n.keys.who[0] !== '-')
      .map((n) => `${n.name} (id ${n.id}) has no stats but reaches ${n.keys.who[0]}`),
  ];
}

/** Default selection: the answer's colour-by facet, entries with show !== false ticked. */
export function defaultSelection(r) {
  return { colourBy: r.colourBy,
    ticks: Object.fromEntries(r.facets.map((f) => [f.key, f.entries.filter((e) => e.show).map((e) => e.key)])) };
}

/** "a,b" from a URL -> the allowed ids it names, in allowed order; null param -> fallback. */
export function pickList(param, allowed, fallback) {
  if (param === null || param === undefined) return fallback;
  const want = new Set(param.split(',').map((s) => s.trim()));
  return allowed.filter((id) => want.has(id));
}

/** URL params -> selection: f.<facet>=<entry>,<entry> and colour=<facet>; anything unknown is ignored. */
export function selectionFromUrl(r, params) {
  const d = defaultSelection(r);
  const colour = params.get('colour');
  return { colourBy: r.facets.some((f) => f.key === colour) ? colour : d.colourBy,
    ticks: Object.fromEntries(r.facets.map((f) => [f.key, pickList(params.get(`f.${f.key}`), f.entries.map((e) => e.key), d.ticks[f.key])])) };
}

/** Selection -> URL params (strings). */
export function selectionToUrl(r, sel) {
  return { colour: sel.colourBy, ...Object.fromEntries(r.facets.map((f) => [`f.${f.key}`, sel.ticks[f.key].join(',')])) };
}

/**
 * What the page shows for a selection, optionally previewing one hovered entry ({facet, entry}).
 * A node passes when ONE of its lines has a ticked (or previewed) entry in every facet.
 *  shown    passing nodes
 *  colours  id -> one colour: the first ticked entry, in the colour-by facet's order, among its passing lines
 *  counts   facet -> entry -> nodes with a line in that entry that passes the OTHER facets' ticks
 *  sections the colour-by facet's entries with the shown nodes they colour
 *  marked   ids of the nodes with a line in the previewed entry (passing the other facets)
 */
export function filterView(r, sel, preview = null) {
  const on = (f, key) => sel.ticks[f]?.includes(key) || (preview?.facet === f && preview.entry === key);
  const lineOk = (l, except) => r.facets.every((f) => f.key === except || l[f.key].some((k) => on(f.key, k)));
  const inEntry = (n, f, key) => n.lines.some((l) => l[f].includes(key) && lineOk(l, f));
  const shown = r.nodes.filter((n) => n.lines.some((l) => lineOk(l)));
  const colourFacet = r.facets.find((f) => f.key === sel.colourBy) || r.facets[0];
  const entryOf = (n) => colourFacet.entries.find((e) => on(colourFacet.key, e.key)
    && n.lines.some((l) => lineOk(l) && l[colourFacet.key].includes(e.key)));
  const entries = new Map(shown.map((n) => [n.id, entryOf(n)]));
  const colours = new Map([...entries].map(([id, e]) => [id, e.colour]));
  const counts = Object.fromEntries(r.facets.map((f) => [f.key, Object.fromEntries(f.entries.map((e) =>
    [e.key, r.nodes.filter((n) => inEntry(n, f.key, e.key)).length]))]));
  const sections = colourFacet.entries
    .map((e) => ({ entry: e, nodes: shown.filter((n) => entries.get(n.id) === e) }))
    .filter((s) => s.nodes.length);
  const marked = preview ? r.nodes.filter((n) => inEntry(n, preview.facet, preview.entry)).map((n) => n.id) : [];
  return { shown, colours, counts, sections, marked, total: shown.length };
}

/** Identical nodes (same name, stats, reason, needs, entries) -> one row with all their ids. */
export function collapseRows(nodes) {
  const rows = new Map();
  for (const n of nodes) {
    const key = JSON.stringify([n.name, n.stats, n.why, n.needs, n.lines]);
    if (rows.has(key)) rows.get(key).ids.push(n.id);
    else rows.set(key, { ...n, ids: [n.id] });
  }
  return [...rows.values()];
}
