import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iconKey, frameKey, spriteOf, loadSprites, drawSize } from '../../tools/tree/sprites.mjs';
import { assetUrl } from '../../tools/tree/source.mjs';

const ICON = 'Art/2DArt/SkillIcons/passives/damage.png';
const small = { icon: ICON };
const notable = { icon: ICON, isNotable: true };
const keystone = { icon: ICON, isKeystone: true };

test('iconKey: size prefix by node kind, Active/Inactive by state', () => {
  assert.equal(iconKey(small), `normalActive:${ICON}`);
  assert.equal(iconKey(notable), `notableActive:${ICON}`);
  assert.equal(iconKey(keystone), `keystoneActive:${ICON}`);
  assert.equal(iconKey(notable, true), `notableInactive:${ICON}`);
  assert.equal(iconKey({ icon: ICON, isJewelSocket: true }), `normalActive:${ICON}`);
  assert.equal(iconKey({ icon: '' }), null);
  assert.equal(iconKey({}), null);
});

test('frameKey: one frame per node type, allocated variant when on', () => {
  assert.equal(frameKey(small), 'frame:PSSkillFrame');
  assert.equal(frameKey(small, true), 'frame:PSSkillFrameActive');
  assert.equal(frameKey(notable), 'frame:NotableFrameUnallocated');
  assert.equal(frameKey(notable, true), 'frame:NotableFrameAllocated');
  assert.equal(frameKey(keystone, true), 'frame:KeystoneFrameAllocated');
  assert.equal(frameKey({ isJewelSocket: true }), 'frame:JewelFrameUnallocated');
  assert.equal(frameKey({ ascendancyId: 'Druid1' }), 'frame:AscendancyFrameNormalUnallocated');
  assert.equal(frameKey({ ascendancyId: 'Druid1', isNotable: true }, true), 'frame:AscendancyFrameNotableAllocated');
  assert.equal(frameKey({ ascendancyId: 'Druid1', isAscendancyStart: true }), 'frame:AscendancyStartNode');
  assert.equal(frameKey({ classStartIndex: 0 }), null);
  assert.equal(frameKey({ isMastery: true }), null);
});

const rect = (w) => ({ x: 0, y: 0, w, h: w });
const sheet = (frames) => ({ image: { fake: true }, frames: Object.fromEntries(Object.entries(frames).map(([k, w]) => [k, { frame: rect(w) }])) });
const SPRITES = {
  icons: sheet({ [`notableActive:${ICON}`]: 49 }),
  iconsOff: sheet({ [`notableInactive:${ICON}`]: 49 }),
  frames: sheet({ 'frame:NotableFrameUnallocated': 76, 'frame:NotableFrameAllocated': 76 }),
};

test('spriteOf: icon + frame for the state; null when the icon is not in the sheet', () => {
  const on = spriteOf(SPRITES, notable, { on: true });
  assert.equal(on.icon.image, SPRITES.icons.image);
  assert.deepEqual(on.icon.rect, rect(49));
  assert.deepEqual(on.frame.rect, rect(76));
  assert.equal(spriteOf(SPRITES, notable, { on: true }).frame.rect, SPRITES.frames.frames['frame:NotableFrameAllocated'].frame);
  assert.equal(spriteOf(SPRITES, notable, { off: true }).icon.image, SPRITES.iconsOff.image);
  assert.equal(spriteOf(SPRITES, small), null, 'small icon is missing from the fake sheet');
  assert.equal(spriteOf(SPRITES, { isMastery: true, icon: 'Art/x/MasteryGroupBow.png' }), null);
  assert.equal(spriteOf(null, notable), null, 'no sprites loaded');
  const noFrame = { ...SPRITES, frames: sheet({}) };
  assert.equal(spriteOf(noFrame, notable).frame, null, 'an icon without its frame still draws');
});

/** Fake fetch: serves each URL in `files`, 404 otherwise; records the URLs asked for. */
function fakeFetch(files) {
  const asked = [];
  const fn = async (url) => {
    asked.push(url);
    if (!(url in files)) return { ok: false, status: 404 };
    return { ok: true, status: 200, json: async () => files[url], blob: async () => ({ blob: url }) };
  };
  return { fn, asked };
}
const decode = async (blob) => ({ bitmap: blob.blob });

test('loadSprites: loads the three sheets from the given ref', async () => {
  const files = {};
  for (const name of ['skills', 'skills-disabled', 'frame']) {
    files[assetUrl('abc123', `${name}.json`)] = { frames: { k: { frame: rect(1) } }, meta: {} };
    files[assetUrl('abc123', `${name}.webp`)] = 'img';
  }
  const { fn, asked } = fakeFetch(files);
  const s = await loadSprites('abc123', fn, decode);
  assert.ok(s);
  assert.deepEqual(s.iconsOff.image, { bitmap: assetUrl('abc123', 'skills-disabled.webp') });
  assert.ok(asked.every((u) => u.includes('/abc123/assets/')));
});

test('drawSize: atlas px / the sheet scale = tree units (docs/game/passive-tree-data.md#background-art-and-ascendancy-sub-trees)', () => {
  assert.deepEqual(drawSize({ rect: { x: 0, y: 0, w: 51, h: 40 }, scale: 0.5 }), { w: 102, h: 80 });
  assert.deepEqual(drawSize({ rect: { x: 0, y: 0, w: 51, h: 40 }, scale: 1 }), { w: 51, h: 40 });
});

test('loadSprites: each sheet keeps its meta.scale (1 when missing); sprite parts carry it', async () => {
  const files = {};
  for (const [name, scale] of [['skills', '0.5'], ['skills-disabled', '0.5'], ['frame', undefined]]) {
    files[assetUrl('main', `${name}.json`)] = { frames: { [`normalActive:${ICON}`]: { frame: rect(34) }, 'frame:PSSkillFrame': { frame: rect(51) } }, meta: scale ? { scale } : {} };
    files[assetUrl('main', `${name}.webp`)] = 'img';
  }
  const s = await loadSprites('main', fakeFetch(files).fn, decode);
  assert.equal(s.icons.scale, 0.5);
  assert.equal(s.frames.scale, 1);
  const p = spriteOf(s, small);
  assert.equal(p.icon.scale, 0.5);
  assert.equal(p.frame.scale, 1);
});

test('loadSprites: any failure gives null, never throws', async () => {
  assert.equal(await loadSprites('main', fakeFetch({}).fn, decode), null);
  const notAtlas = {};
  for (const name of ['skills', 'skills-disabled', 'frame']) {
    notAtlas[assetUrl('main', `${name}.json`)] = { nodes: {} }; // e.g. the tree served instead
    notAtlas[assetUrl('main', `${name}.webp`)] = 'img';
  }
  assert.equal(await loadSprites('main', fakeFetch(notAtlas).fn, decode), null);
  assert.equal(await loadSprites('main', async () => { throw new Error('offline'); }, decode), null);
});

test('assetUrl: official assets folder at a ref; file names are checked', () => {
  assert.equal(assetUrl('bd87e65', 'skills.webp'),
    'https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/bd87e65/assets/skills.webp');
  assert.throws(() => assetUrl('main', '../data.json'));
  assert.throws(() => assetUrl('main', 'skills.js'));
  assert.throws(() => assetUrl('bad ref', 'skills.json'));
});
