// Live loading of GGG's official passive tree export (no local copy; see docs/game/passive-tree-data.md).

export const REPO = 'grindinggear/poe2-skilltree-export';
const REF_RE = /^[A-Za-z0-9._-]{1,64}$/;

export function checkRef(ref) {
  if (!REF_RE.test(ref)) throw new Error(`invalid ref: ${ref}`);
  return ref;
}

export const dataUrl = (ref = 'main') => `https://raw.githubusercontent.com/${REPO}/${checkRef(ref)}/data.json`;
const ASSET_RE = /^[a-z][a-z-]{0,40}\.(json|webp)$/;
/** A sprite sheet or its atlas in the export's assets/ folder (docs/game/passive-tree-data.md#node-art-sprite-sheets). */
export function assetUrl(ref, file) {
  if (!ASSET_RE.test(file)) throw new Error(`invalid asset: ${file}`);
  return `https://raw.githubusercontent.com/${REPO}/${checkRef(ref)}/assets/${file}`;
}
export const commitApi =(ref = 'main') => `https://api.github.com/repos/${REPO}/commits/${checkRef(ref)}`;

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;
/** The analysed answers offered in the dropdown: slug -> label (unit tests check each file exists). */
export const ANSWERS = {
  build: 'Whole tree: attack, defence, life, mana, resistances — for me or my minions',
  minions: 'Minion build: Companions, reviving, temporary minions',
};

/** Claude's analysed answers live next to the page: tools/tree/answers/<slug>.json */
export function answerUrl(slug) {
  if (!SLUG_RE.test(slug)) throw new Error(`invalid answer name: ${slug}`);
  return `./answers/${slug}.json`;
}

/** The stat-line knowledge base an answer names with `kb` (docs/tools/tree-facets.md): tools/tree/kb/<name>.json */
export function kbUrl(name) {
  if (!SLUG_RE.test(name)) throw new Error(`invalid knowledge base name: ${name}`);
  return `./kb/${name}.json`;
}

/** The tree, or a thrown Error naming the URL. */
export async function loadTree(ref = 'main', fetchFn = fetch) {
  const url = dataUrl(ref);
  let res;
  try { res = await fetchFn(url); } catch (e) { throw new Error(`cannot load ${url}: ${e.message}`); }
  if (!res.ok) throw new Error(`cannot load ${url}: HTTP ${res.status}`);
  const tree = await res.json();
  if (!tree || typeof tree.nodes !== 'object') throw new Error(`unexpected data at ${url}: no "nodes"`);
  return tree;
}

/** `{label, sha}` from the commit message, or null — the version is nice to have, never fatal. */
export async function loadVersion(ref = 'main', fetchFn = fetch) {
  try {
    const res = await fetchFn(commitApi(ref));
    if (!res.ok) return null;
    const c = await res.json();
    return { label: c.commit.message.split('\n')[0].trim(), sha: c.sha.slice(0, 7) };
  } catch { return null; }
}
