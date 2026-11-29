// The tree's background art: canvas tile, centre ring, one disc per ascendancy (overview layout),
// and the mastery glyphs behind the node clusters.
// Placement rules: docs/game/passive-tree-data.md#background-art-and-ascendancy-sub-trees. Pure, plus one loader.
import { loadSheet, part } from './sprites.mjs';

const TILE = { sheet: 'background', key: 'background:Background2' };
const RING = { sheet: 'group-background', key: 'startNode:MainCircle', x: 0, y: 0 };
/**
 * The mastery glyphs: the coloured sheet, faded (the game shows them coloured with no points
 * spent; POE2-015). `alpha` is how strongly they show over the tile.
 */
export const GLYPH = { sheet: 'mastery-effect-active', prefix: 'masteryEffectActive:', alpha: 0.5 };

/**
 * The ascendancies the game offers, each with its art and its disc centre (tree units):
 * the ascendancy's start node + its class entry's offset. Nameless entries and ones with no
 * start node of their own (e.g. Abyssal Lich, which only swaps nodes) are left out.
 */
export function releasedAscendancies(tree) {
  const starts = new Map();
  for (const n of Object.values(tree.nodes || {})) if (n.isAscendancyStart && n.ascendancyId) starts.set(n.ascendancyId, n);
  return (tree.classes || []).flatMap((c) => (c.ascendancies || []).flatMap((a, i) => {
    const start = starts.get(a.id);
    if (!a.name || !start) return [];
    return [{
      id: a.id, name: a.name,
      sheet: `background-${c.name.toLowerCase()}`, key: `class${c.name}:Class${i + 1}`,
      x: Math.round(start.x + a.offsetX), y: Math.round(start.y + a.offsetY),
    }];
  }));
}

/** Predicate: is this node part of a parked sub-tree the game doesn't offer (no art, no place)? */
export function isPlaceholderNode(tree) {
  const released = new Set(releasedAscendancies(tree).map((a) => a.id));
  return (n) => Boolean(n.ascendancyId) && !released.has(n.ascendancyId);
}

/**
 * The base-class pictures (Class0) that take turns in the centre ring while no class is chosen
 * (POE2-014): one per class with a released ascendancy, whose sheet the discs load anyway.
 */
export function centreArts(tree) {
  const sheets = [...new Set(releasedAscendancies(tree).map((a) => a.sheet))];
  return (tree.classes || [])
    .filter((c) => sheets.includes(`background-${c.name.toLowerCase()}`))
    .map((c) => ({ sheet: `background-${c.name.toLowerCase()}`, key: `class${c.name}:Class0`, x: 0, y: 0 }));
}

/** One glyph per mastery that names its art, centred on the mastery node: `[{sheet, key, x, y}]`. */
export function masteryGlyphs(tree) {
  return Object.values(tree.nodes || {})
    .filter((n) => n.isMastery && n.activeEffectImage)
    .map((n) => ({ sheet: GLYPH.sheet, key: GLYPH.prefix + n.activeEffectImage, x: Math.round(n.x), y: Math.round(n.y) }));
}

/** What to draw behind the tree, back to front: `[{sheet, key, x, y}]` (centres, tree units). */
export function backgroundLayers(tree) {
  return [RING, ...releasedAscendancies(tree).map(({ sheet, key, x, y }) => ({ sheet, key, x, y }))];
}

/**
 * `{tile, layers, centre, glyphs}` at `ref` (all but the tile: `[{image, rect, scale, x, y}]`),
 * or null if no sheet loads. Each sheet is optional on its own: a failing one drops only its
 * parts (the art is never fatal).
 */
export async function loadBackgrounds(tree, ref = 'main', fetchFn = fetch, decode = (b) => createImageBitmap(b)) {
  const wanted = [TILE, ...backgroundLayers(tree), ...masteryGlyphs(tree)];
  const names = [...new Set(wanted.map((l) => l.sheet))];
  const settled = await Promise.allSettled(names.map((name) => loadSheet(ref, name, fetchFn, decode)));
  const sheets = new Map();
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') sheets.set(names[i], r.value);
    else console.warn(`background ${names[i]} not loaded: ${r.reason?.message}`);
  });
  const place = ({ sheet, key, x, y }) => {
    const p = part(sheets.get(sheet), key);
    return p && x !== undefined ? { ...p, x, y } : p;
  };
  const tile = place(TILE);
  const layers = backgroundLayers(tree).map(place).filter(Boolean);
  const centre = centreArts(tree).map(place).filter(Boolean);
  const glyphs = masteryGlyphs(tree).map(place).filter(Boolean);
  return tile || layers.length || glyphs.length ? { tile, layers, centre, glyphs } : null;
}
