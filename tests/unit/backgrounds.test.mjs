// POE2-009: where the background art goes (docs/game/passive-tree-data.md#background-art-and-ascendancy-sub-trees).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { releasedAscendancies, isPlaceholderNode, backgroundLayers, centreArts, masteryGlyphs, loadBackgrounds } from '../../tools/tree/backgrounds.mjs';
import { assetUrl } from '../../tools/tree/source.mjs';

/** Two classes; Witch has a hidden (null-name) slot and an override-only ascendancy with no nodes. */
const TREE = {
  classes: [
    { name: 'Marauder' }, // no ascendancies: its parked sub-trees are placeholders
    {
      name: 'Witch',
      ascendancies: [
        { id: 'Witch1', name: 'Infernalist', offsetX: 0, offsetY: 1332 },
        { id: 'Witch2', name: null, offsetX: 0, offsetY: 1332 },
        { id: 'Witch3', name: 'Lich', offsetX: 0, offsetY: 1332 },
        { id: 'Witch3b', name: 'Abyssal Lich', offsetX: 0, offsetY: 1332 },
      ],
    },
    { name: 'Ranger', ascendancies: [{ id: 'Ranger1', name: 'Deadeye', offsetX: -1153.55, offsetY: -666 }] },
  ],
  nodes: {
    root: {},
    1: { x: 0, y: 0 },
    10: { ascendancyId: 'Witch1', isAscendancyStart: true, x: -309, y: -18939 },
    11: { ascendancyId: 'Witch1', x: -300, y: -18000 },
    20: { ascendancyId: 'Witch2', isAscendancyStart: true, x: 2443, y: -18936 },
    30: { ascendancyId: 'Witch3', isAscendancyStart: true, x: 5254, y: -19013 },
    40: { ascendancyId: 'Ranger1', isAscendancyStart: true, x: 15613.55, y: 5472 },
    50: { ascendancyId: 'Marauder1', isAscendancyStart: true, x: -16418, y: 7973 },
    60: { isMastery: true, activeEffectImage: 'Art/MasteryBowPattern.png', x: -12135.7, y: -1230.15 },
    61: { isMastery: true, x: 0, y: 0 }, // no art named: no glyph
  },
};

test('releasedAscendancies: disc at start node + offset; Class index = position + 1; placeholders skipped', () => {
  assert.deepEqual(releasedAscendancies(TREE), [
    { id: 'Witch1', name: 'Infernalist', sheet: 'background-witch', key: 'classWitch:Class1', x: -309, y: -17607 },
    { id: 'Witch3', name: 'Lich', sheet: 'background-witch', key: 'classWitch:Class3', x: 5254, y: -17681 },
    { id: 'Ranger1', name: 'Deadeye', sheet: 'background-ranger', key: 'classRanger:Class1', x: 14460, y: 4806 },
  ]);
});

test('isPlaceholderNode: nodes of unreleased or nameless ascendancies only', () => {
  const p = isPlaceholderNode(TREE);
  assert.equal(p(TREE.nodes[50]), true, 'Marauder1: no class entry');
  assert.equal(p(TREE.nodes[20]), true, 'Witch2: null name');
  assert.equal(p(TREE.nodes[10]), false);
  assert.equal(p(TREE.nodes[11]), false);
  assert.equal(p(TREE.nodes[1]), false, 'main-tree node');
});

test('backgroundLayers: the centre ring at the origin, then one disc per released ascendancy', () => {
  const layers = backgroundLayers(TREE);
  assert.deepEqual(layers[0], { sheet: 'group-background', key: 'startNode:MainCircle', x: 0, y: 0 });
  assert.deepEqual(layers.slice(1).map((l) => l.key), ['classWitch:Class1', 'classWitch:Class3', 'classRanger:Class1']);
});

test('centreArts: the base-class picture (Class0) at the origin, for each class with a released ascendancy, in class order', () => {
  assert.deepEqual(centreArts(TREE), [
    { sheet: 'background-witch', key: 'classWitch:Class0', x: 0, y: 0 },
    { sheet: 'background-ranger', key: 'classRanger:Class0', x: 0, y: 0 },
  ]);
});

test('masteryGlyphs: the coloured glyph named by each mastery, centred on the mastery node', () => {
  assert.deepEqual(masteryGlyphs(TREE), [
    { sheet: 'mastery-effect-active', key: 'masteryEffectActive:Art/MasteryBowPattern.png', x: -12136, y: -1230 },
  ]);
});

const rect = { x: 0, y: 0, w: 10, h: 10 };
const atlas = (keys) => ({ frames: Object.fromEntries(keys.map((k) => [k, { frame: rect }])), meta: { scale: '0.5' } });
/** Fake fetch serving `files` (url -> json), 404 otherwise. */
const fakeFetch = (files) => async (url) => {
  if (url.endsWith('.webp')) return url.replace('.webp', '.json') in files ? { ok: true, blob: async () => url } : { ok: false, status: 404 };
  return url in files ? { ok: true, json: async () => files[url] } : { ok: false, status: 404 };
};
const decode = async (b) => ({ bitmap: b });
const ALL = {
  [assetUrl('main', 'background.json')]: atlas(['background:Background2']),
  [assetUrl('main', 'group-background.json')]: atlas(['startNode:MainCircle']),
  [assetUrl('main', 'background-witch.json')]: atlas(['classWitch:Class0', 'classWitch:Class1', 'classWitch:Class3']),
  [assetUrl('main', 'background-ranger.json')]: atlas(['classRanger:Class1']),
  [assetUrl('main', 'mastery-effect-active.json')]: atlas(['masteryEffectActive:Art/MasteryBowPattern.png']),
};

test('loadBackgrounds: tile + every layer, each with its image, rect, scale and place', async () => {
  const bg = await loadBackgrounds(TREE, 'main', fakeFetch(ALL), decode);
  assert.deepEqual(bg.tile, { image: { bitmap: assetUrl('main', 'background.webp') }, rect, scale: 0.5 });
  assert.equal(bg.layers.length, 4);
  assert.deepEqual(bg.layers[1], { image: { bitmap: assetUrl('main', 'background-witch.webp') }, rect, scale: 0.5, x: -309, y: -17607 });
  assert.deepEqual(bg.centre, [{ image: { bitmap: assetUrl('main', 'background-witch.webp') }, rect, scale: 0.5, x: 0, y: 0 }],
    'Ranger has no Class0 in the fake sheet, so only Witch takes part');
  assert.deepEqual(bg.glyphs, [{ image: { bitmap: assetUrl('main', 'mastery-effect-active.webp') }, rect, scale: 0.5, x: -12136, y: -1230 }]);
});

test('loadBackgrounds: a failing sheet drops only its own layers; nothing at all gives null', async () => {
  const noWitch = { ...ALL };
  delete noWitch[assetUrl('main', 'background-witch.json')];
  const bg = await loadBackgrounds(TREE, 'main', fakeFetch(noWitch), decode);
  assert.equal(bg.layers.length, 2, 'ring + Ranger disc');
  assert.deepEqual(bg.centre, []);
  assert.equal(bg.glyphs.length, 1, 'glyphs are a sheet of their own');
  assert.ok(bg.tile);
  assert.equal(await loadBackgrounds(TREE, 'main', fakeFetch({}), decode), null);
  assert.equal(await loadBackgrounds(TREE, 'main', async () => { throw new Error('offline'); }, decode), null);
});
