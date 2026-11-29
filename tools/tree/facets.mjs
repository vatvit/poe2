// Answers classified along facets (docs/tools/tree-facets.md): pure functions, no DOM, no network.
// Used by the page (app.mjs) and the CLI (cli.mjs), so both always give the same answer.
import { cleanStat, nodeType, runQuery } from './query.mjs';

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

/**
 * Answer file -> { label, question, summary, colourBy, facets[{key,label,map,entries[{key,…}]}],
 *   nodes[{id,name,type,stats,why,needs,sets:{facet: entryKey}}], missing, problems }.
 */
export function buildAnswer(tree, answer) {
  const missing = [], nodes = [];
  const facets = answer.facets.map((f) => ({ key: f.key, label: f.label, map: f.map || null,
    entries: f.entries.map((e) => ({ ...e, key: setKey(e.values), show: e.show !== false })) }));
  const nodeOf = (id, n, sets, spec = {}) => ({ id, name: n.name, type: nodeType(n), stats: (n.stats || []).map(cleanStat),
    why: spec.why || '', needs: spec.needs || '', sets });
  for (const [id, spec] of Object.entries(answer.nodes)) {
    if (!tree.nodes[id] || id === 'root') { missing.push(id); continue; }
    nodes.push(nodeOf(id, tree.nodes[id], Object.fromEntries(facets.map((f) => [f.key, setKey(spec[f.key] || [])])), spec));
  }
  if (answer.coverage) {
    const hits = runQuery(tree, answer.coverage).tiers.flatMap((t) => t.nodes).filter((n) => !answer.nodes[n.id]);
    if (hits.length) for (const f of facets) f.entries.push({ ...UNCLASSIFIED });
    for (const h of hits) nodes.push(nodeOf(h.id, tree.nodes[h.id], Object.fromEntries(facets.map((f) => [f.key, '?']))));
  }
  nodes.sort(byTypeThenName);
  return { label: answer.title, question: answer.question, summary: answer.summary || [], colourBy: answer.colourBy,
    facets, nodes, missing, problems: problemsOf(answer, facets) };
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
  if (!who) return [];
  const widest = who.entries.filter((e) => e.key !== '?').reduce((a, e) => (e.values.length > a.values.length ? e : a));
  const judged = r.nodes.filter((n) => n.sets.who !== '?');
  return [
    ...judged.filter((n) => n.sets.who !== widest.key)
      .filter((n) => n.stats.some((s) => s.split('\n').some((line) => GENERIC_MINION.test(line.trim()))))
      .map((n) => `${n.name} (id ${n.id}) has a generic Minion line but reaches only ${n.sets.who}`),
    ...judged.filter((n) => !n.stats.length && n.type !== 'jewel' && n.sets.who !== '-')
      .map((n) => `${n.name} (id ${n.id}) has no stats but reaches ${n.sets.who}`),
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
 * What the page shows for a selection, optionally previewing one hovered entry ({facet, entry}):
 *  shown    nodes whose entry is ticked (or previewed) in every facet
 *  colours  id -> colour of its entry in the colour-by facet (one colour per node)
 *  counts   facet -> entry -> nodes in that entry that pass the OTHER facets' ticks
 *  sections the colour-by facet's ticked (or previewed) entries with their shown nodes
 *  marked   ids of the previewed entry's passives (passing the other facets)
 */
export function filterView(r, sel, preview = null) {
  const on = (f, key) => sel.ticks[f]?.includes(key) || (preview?.facet === f && preview.entry === key);
  const passes = (n, except) => r.facets.every((f) => f.key === except || on(f.key, n.sets[f.key]));
  const shown = r.nodes.filter((n) => passes(n));
  const colourFacet = r.facets.find((f) => f.key === sel.colourBy) || r.facets[0];
  const colourOf = new Map(colourFacet.entries.map((e) => [e.key, e.colour]));
  const colours = new Map(shown.map((n) => [n.id, colourOf.get(n.sets[colourFacet.key])]));
  const counts = Object.fromEntries(r.facets.map((f) => [f.key, Object.fromEntries(f.entries.map((e) =>
    [e.key, r.nodes.filter((n) => n.sets[f.key] === e.key && passes(n, f.key)).length]))]));
  const sections = colourFacet.entries.filter((e) => on(colourFacet.key, e.key))
    .map((e) => ({ entry: e, nodes: shown.filter((n) => n.sets[colourFacet.key] === e.key) }))
    .filter((s) => s.nodes.length);
  const marked = preview ? r.nodes.filter((n) => n.sets[preview.facet] === preview.entry && passes(n, preview.facet)).map((n) => n.id) : [];
  return { shown, colours, counts, sections, marked, total: shown.length };
}

/** Identical nodes (same name, stats, reason, needs, entries) -> one row with all their ids. */
export function collapseRows(nodes) {
  const rows = new Map();
  for (const n of nodes) {
    const key = JSON.stringify([n.name, n.stats, n.why, n.needs, n.sets]);
    if (rows.has(key)) rows.get(key).ids.push(n.id);
    else rows.set(key, { ...n, ids: [n.id] });
  }
  return [...rows.values()];
}
