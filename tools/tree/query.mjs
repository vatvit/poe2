// Shared query core for the passive tree: pure functions, no DOM, no network.
// Used by the page, the CLI (keyword sweep) and facets.mjs.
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
/** Keystones first, then notables …, then by name. */
export const byTypeThenName = (a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.name.localeCompare(b.name);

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

/** The options of a node that offers a choice: `[{name, stats}]`; the export keeps them in `skillOverrides`. */
export function nodeOptions(n, tree) {
  return (n.variantEffects || []).map((v) => {
    const o = tree.skillOverrides?.[v.effect];
    return { name: o?.name || '', stats: (o?.stats || v.stats || []).filter((s) => !n.stats?.includes(s)) };
  });
}

/** Every raw stat of a node: its own, then those of its options, each once. */
export const nodeStats = (n, tree) => [...new Set([...(n.stats || []), ...nodeOptions(n, tree).flatMap((o) => o.stats)])];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function matches(node, rule, tree) {
  if (rule.any) return rule.any.some((r) => matches(node, r, tree));
  const stats = nodeStats(node, tree);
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
    const tier = tiers.find((t) => matches(n, t.rule, tree));
    if (tier) tier.nodes.push({ id, name: n.name, type: nodeType(n), stats: nodeStats(n, tree).map(cleanStat) });
  }
  for (const t of tiers) t.nodes.sort(byTypeThenName);
  return { label: preset.label, tiers, total: tiers.reduce((s, t) => s + t.nodes.length, 0) };
}
