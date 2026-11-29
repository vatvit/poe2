// The game's own node art: icons and frames from the official sprite sheets.
// Keys and sizes: docs/game/passive-tree-data.md#node-art-sprite-sheets. Pure lookups + one loader.
import { assetUrl } from './source.mjs';

/** Sheet name in the export's assets/ folder, per role. */
export const SHEETS = { icons: 'skills', iconsOff: 'skills-disabled', frames: 'frame' };

/** Atlas key of a node's icon (`off` = the greyed sheet), or null if the node has none. */
export function iconKey(n, off = false) {
  if (!n.icon) return null;
  const size = n.isKeystone ? 'keystone' : n.isNotable ? 'notable' : 'normal';
  return `${size}${off ? 'Inactive' : 'Active'}:${n.icon}`;
}

/** Atlas key of the frame drawn around a node (`on` = allocated look), or null for none. */
export function frameKey(n, on = false) {
  if (n.isMastery || n.classStartIndex !== undefined) return null;
  const state = on ? 'Allocated' : 'Unallocated';
  if (n.ascendancyId) {
    if (n.isAscendancyStart) return 'frame:AscendancyStartNode';
    return `frame:AscendancyFrame${n.isNotable ? 'Notable' : 'Normal'}${state}`;
  }
  if (n.isKeystone) return `frame:KeystoneFrame${state}`;
  if (n.isNotable) return `frame:NotableFrame${state}`;
  if (n.isJewelSocket) return `frame:JewelFrame${state}`;
  return on ? 'frame:PSSkillFrameActive' : 'frame:PSSkillFrame';
}

/** `{image, rect, scale}` of one atlas key in a loaded sheet, or null if it isn't there. */
export const part = (sheet, key) => {
  const f = key && sheet?.frames[key];
  return f ? { image: sheet.image, rect: f.frame, scale: sheet.scale ?? 1 } : null;
};

/**
 * Size of a sprite part in tree units: atlas px / the sheet's `meta.scale` (every official
 * sheet is pre-scaled by 0.5). docs/game/passive-tree-data.md#background-art-and-ascendancy-sub-trees
 */
export function drawSize({ rect, scale = 1 }) {
  return { w: rect.w / scale, h: rect.h / scale };
}

/**
 * What to draw for a node: `{icon: {image, rect}, frame: {image, rect} | null}`, or null when
 * there is no icon for it (no sprites, mastery, empty icon) — the caller then draws a circle.
 * @param {{on?: boolean, off?: boolean}} state on = allocated frame, off = greyed icon
 */
export function spriteOf(sprites, n, { on = false, off = false } = {}) {
  if (!sprites) return null;
  const icon = part(off ? sprites.iconsOff : sprites.icons, iconKey(n, off));
  if (!icon) return null;
  return { icon, frame: part(sprites.frames, frameKey(n, on)) };
}

/** One sheet at `ref`: `{image, frames, scale}`; throws if it can't be loaded or isn't an atlas. */
export async function loadSheet(ref, name, fetchFn = fetch, decode = (b) => createImageBitmap(b)) {
  const get = async (file) => {
    const res = await fetchFn(assetUrl(ref, file));
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${file}`);
    return res;
  };
  const [atlas, image] = await Promise.all([
    get(`${name}.json`).then((r) => r.json()),
    get(`${name}.webp`).then((r) => r.blob()).then(decode),
  ]);
  if (!atlas || typeof atlas.frames !== 'object') throw new Error(`${name}.json is not an atlas`);
  return { image, frames: atlas.frames, scale: Number(atlas.meta?.scale) || 1 };
}

/**
 * The three sheets at `ref`, or null if any of them fails: the art is nice to have, never
 * fatal — the tree then stays drawn as circles.
 */
export async function loadSprites(ref = 'main', fetchFn = fetch, decode = (b) => createImageBitmap(b)) {
  try {
    const roles = Object.entries(SHEETS);
    const sheets = await Promise.all(roles.map(([, name]) => loadSheet(ref, name, fetchFn, decode)));
    return Object.fromEntries(roles.map(([role], i) => [role, sheets[i]]));
  } catch (e) {
    console.warn(`node icons not loaded, drawing circles: ${e.message}`);
    return null;
  }
}
