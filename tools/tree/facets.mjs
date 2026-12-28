// The filter page's core (docs/tools/tree-facets.md): the stat-line knowledge base over the
// whole tree, nested values, filter, colours, counts, URL state. Pure functions, no DOM, no
// network; used by the page (app.mjs) and the CLI (cli.mjs), so both always agree.
import { byTypeThenName, cleanStat, nodeStats, nodeType, realNodes } from './query.mjs';
import { isPlaceholderNode } from './backgrounds.mjs';

/** A line the knowledge base doesn't know (a new patch): the "?" row, white (reserved), added to every facet. */
export const UNCLASSIFIED = { key: '?', label: 'Not classified', colour: '#ffffff', parent: null,
  note: 'A stat line not in the knowledge base yet: new after a patch. Review it.' };

// A stat line whose subject is every minion ("Minions deal…", "Your Minions are…", "increased Minion Damage").
// "Minions Revive…" is not here: it reaches only reviving minions. See docs/game/stat-targets.md.
const GENERIC_MINION = /^(your )?minions (deal|have|gain|cause|recoup|regenerate|break|are)\b|\bincreased minion (damage|attack speed)\b/i;

/** A stat line as a knowledge-base key: cleaned, trimmed, every number replaced by `#`. */
export const lineTemplate = (line) => line.trim().replace(/\d+(\.\d+)?/g, '#');

/**
 * Tree + knowledge base -> { colourBy, facets[{key,label,entries[{key,label,colour,note,parent,leaves}]}],
 *   nodes[{id,name,type,stats,lines[{facet:[value ids]}],keys{facet:[value ids]}}], problems, unknownLines }.
 * Every passive with stats, except placeholder ascendancy sub-trees the game doesn't offer.
 */
export function buildView(tree, kb) {
  const problems = [];
  const facets = kb.facets.map((f) => {
    const ids = f.values.map((v) => v.id);
    const entries = f.values.map((v) => ({ key: v.id, label: v.label, colour: v.colour, note: v.note || '', parent: v.parent || null }));
    for (const e of entries) {
      if (e.parent && !ids.includes(e.parent)) problems.push(`${f.key} value "${e.key}": parent "${e.parent}" is not a value`);
      if (!e.colour) problems.push(`${f.key} value "${e.key}" has no colour`);
    }
    for (const e of entries) {
      const kids = entries.filter((c) => c.parent === e.key).map((c) => c.key);
      e.leaves = kids.length ? kids : [e.key];
    }
    return { key: f.key, label: f.label, entries };
  });
  for (const [t, line] of Object.entries(kb.lines)) {
    for (const f of facets) {
      for (const v of line[f.key] || []) {
        if (!f.entries.some((e) => e.key === v)) problems.push(`kb line "${t}": ${f.key} value "${v}" is not declared`);
      }
    }
    if (GENERIC_MINION.test(t) && !line.who?.includes('minions')) {
      problems.push(`kb line "${t}": a generic Minions line must have who "minions" (docs/game/stat-targets.md)`);
    }
  }
  const unknown = Object.fromEntries(facets.map((f) => [f.key, ['?']]));
  const placeholder = isPlaceholderNode(tree);
  const nodes = [], unknownLines = new Set();
  for (const [id, n] of realNodes(tree)) {
    const stats = nodeStats(n, tree).map(cleanStat);
    if (!stats.length || placeholder(n)) continue;
    const seen = new Set(), lines = [];
    for (const raw of stats.flatMap((s) => s.split('\n')).filter((s) => s.trim())) {
      const t = lineTemplate(raw), line = kb.lines[t];
      if (!line) unknownLines.add(t);
      const l = line ? Object.fromEntries(facets.map((f) => [f.key, line[f.key] || []])) : unknown;
      const k = JSON.stringify(l);
      if (!seen.has(k)) { seen.add(k); lines.push(l); }
    }
    const keys = Object.fromEntries(facets.map((f) => [f.key, [...new Set(lines.flatMap((l) => l[f.key]))]]));
    nodes.push({ id, name: n.name, type: nodeType(n), stats, lines, keys });
  }
  if (unknownLines.size) for (const f of facets) f.entries.push({ ...UNCLASSIFIED, leaves: ['?'] });
  nodes.sort(byTypeThenName);
  const colourBy = facets.some((f) => f.key === kb.colourBy) ? kb.colourBy : facets[0].key;
  return { colourBy, facets, nodes, problems, unknownLines: [...unknownLines].sort() };
}

const entryOf = (r, facet, key) => r.facets.find((f) => f.key === facet).entries.find((e) => e.key === key);

/** Nothing ticked: the plain tree. */
export const emptySelection = (r) => ({ colourBy: r.colourBy, ticks: Object.fromEntries(r.facets.map((f) => [f.key, []])) });

/** A row's checkbox: 'on' (all its leaves ticked), 'some' (a parent with some), 'off'. */
export function rowState(r, sel, facet, key) {
  const leaves = entryOf(r, facet, key).leaves, n = leaves.filter((l) => sel.ticks[facet].includes(l)).length;
  return n === leaves.length ? 'on' : n ? 'some' : 'off';
}

/** Tick or untick a row: all its leaves (a parent row stands for its children). Ticks stay in table order. */
export function tickRow(r, sel, facet, key, on) {
  const leaves = entryOf(r, facet, key).leaves;
  const rest = sel.ticks[facet].filter((l) => !leaves.includes(l));
  const want = on ? [...rest, ...leaves] : rest;
  const ticks = r.facets.find((f) => f.key === facet).entries.map((e) => e.key).filter((k) => want.includes(k));
  return { ...sel, ticks: { ...sel.ticks, [facet]: ticks } };
}

/**
 * URL params -> selection: f.<facet>=<id>,<id> and colour=<facet>. A parent id stands for all its
 * children (f.effect=melee); anything unknown is ignored.
 */
export function selectionFromUrl(r, params) {
  const colour = params.get('colour');
  return { colourBy: r.facets.some((f) => f.key === colour) ? colour : r.colourBy,
    ticks: Object.fromEntries(r.facets.map((f) => {
      const want = new Set((params.get(`f.${f.key}`) || '').split(',').map((s) => s.trim()));
      const leaves = new Set(f.entries.filter((e) => want.has(e.key)).flatMap((e) => e.leaves));
      return [f.key, f.entries.map((e) => e.key).filter((k) => leaves.has(k))];
    })) };
}

/** Selection -> URL params (strings): only the facets with ticks; a fully ticked parent is written as its own id. */
export function selectionToUrl(r, sel) {
  const ids = (f) => {
    const full = f.entries.filter((e) => e.leaves.length > 1 && e.leaves.every((l) => sel.ticks[f.key].includes(l)));
    const covered = new Set(full.flatMap((e) => e.leaves));
    return [...full.map((e) => e.key), ...sel.ticks[f.key].filter((l) => !covered.has(l))];
  };
  return { colour: sel.colourBy,
    ...Object.fromEntries(r.facets.filter((f) => sel.ticks[f.key].length).map((f) => [`f.${f.key}`, ids(f).join(',')])) };
}

/**
 * What the page shows for a selection, optionally previewing one hovered row ({facet, entry}) as if ticked.
 * A line value matches a facet when it covers a ticked leaf (a generic parent line covers all its
 * children); a facet with nothing ticked doesn't filter; nothing ticked anywhere shows nothing.
 * A node passes when ONE of its lines matches every facet.
 *  shown    passing nodes
 *  colours  id -> colour of the first value, in the colour-by facet's order, among its passing lines' matching values
 *  counts   facet -> row -> nodes with a line in that row that passes the OTHER facets
 *  sections the colour-by facet's entries with the shown nodes they colour
 *  marked   ids of the nodes with a line in the previewed row (passing the other facets)
 */
export function filterView(r, sel, preview = null) {
  const leaves = new Map(r.facets.map((f) => [f.key, new Map(f.entries.map((e) => [e.key, e.leaves]))]));
  const active = Object.fromEntries(r.facets.map((f) => [f.key, new Set([...sel.ticks[f.key],
    ...(preview?.facet === f.key ? leaves.get(f.key).get(preview.entry) || [] : [])])]));
  const covers = (f, v, set) => (leaves.get(f).get(v) || [v]).some((l) => set.has(l));
  const valueOk = (f, v) => !active[f].size || covers(f, v, active[f]);
  const lineOk = (l, except) => r.facets.every((f) => f.key === except || l[f.key].some((v) => valueOk(f.key, v)));
  const any = r.facets.some((f) => active[f.key].size);
  const shown = any ? r.nodes.filter((n) => n.lines.some((l) => lineOk(l))) : [];

  const cf = r.facets.find((f) => f.key === sel.colourBy) || r.facets[0];
  const entryOfNode = (n) => cf.entries.find((e) => valueOk(cf.key, e.key) && n.lines.some((l) => lineOk(l) && l[cf.key].includes(e.key)));
  const entries = new Map(shown.map((n) => [n.id, entryOfNode(n)]));
  const colours = new Map([...entries].map(([id, e]) => [id, e.colour]));

  const inRow = (n, f, key) => {
    const set = new Set(leaves.get(f).get(key));
    return n.lines.some((l) => lineOk(l, f) && l[f].some((v) => covers(f, v, set)));
  };
  const counts = Object.fromEntries(r.facets.map((f) => [f.key,
    Object.fromEntries(f.entries.map((e) => [e.key, r.nodes.filter((n) => inRow(n, f.key, e.key)).length]))]));
  const sections = cf.entries.map((e) => ({ entry: e, nodes: shown.filter((n) => entries.get(n.id) === e) })).filter((s) => s.nodes.length);
  const marked = preview ? r.nodes.filter((n) => inRow(n, preview.facet, preview.entry)).map((n) => n.id) : [];
  return { shown, colours, counts, sections, marked, total: shown.length };
}

/** Identical nodes (same name, stats, classification) -> one row with all their ids. */
export function collapseRows(nodes) {
  const rows = new Map();
  for (const n of nodes) {
    const key = JSON.stringify([n.name, n.stats, n.lines]);
    if (rows.has(key)) rows.get(key).ids.push(n.id);
    else rows.set(key, { ...n, ids: [n.id] });
  }
  return [...rows.values()];
}
