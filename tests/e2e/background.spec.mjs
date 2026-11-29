// POE2-009/015: the game's look behind the tree — canvas colour, mastery glyphs, centre ring, ascendancy discs.
// The fake sheets are solid colours, so a colour on the canvas tells which sheet was drawn.
import { test, expect } from '@playwright/test';
import { FIXTURE, routeOfficial, pixelsNear, solidPng } from './official.mjs';
import { GLYPH } from '../../tools/tree/backgrounds.mjs';
import { BASE, LOOK } from '../../tools/tree/render.mjs';

const RING = '#ffff00';
const DISC = '#00ffff';
const CENTRE_1 = '#ff00ff'; // Witch Class0
const CENTRE_2 = '#00ff00'; // Monk Class0

/** The fixture with a released ascendancy (start node 21 + offset) and a placeholder node. */
function fakeTree() {
  const tree = JSON.parse(FIXTURE);
  tree.classes[0].ascendancies[0].offsetX = 0;
  tree.classes[0].ascendancies[0].offsetY = 0;
  tree.nodes['21'].isAscendancyStart = true;
  // two more classes with a released ascendancy each, parked far off: their Class0 pictures take turns in the centre
  for (const [i, name] of ['Witch', 'Monk'].entries()) {
    tree.classes.push({ name, ascendancies: [{ id: `${name}1`, name: `Fake ${name}`, offsetX: 0, offsetY: 0 }] });
    tree.nodes[`9${i}`] = { ascendancyId: `${name}1`, isAscendancyStart: true, x: 5000 + 1000 * i, y: 5000, group: 1 };
  }
  // a mastery off to the right, clear of the centre pictures: its glyph shows the canvas through it
  tree.nodes['95'] = { isMastery: true, activeEffectImage: 'Art/FakePattern.png', x: 700, y: 0, group: 1 };
  return JSON.stringify(tree);
}
/** One-frame sheet: an atlas whose frame is the whole w×w solid-colour image. */
const sheet = (key, w, rgba) => ({
  json: { contentType: 'application/json', body: JSON.stringify({ frames: { [key]: { frame: { x: 0, y: 0, w, h: w } } }, meta: { scale: '0.5' } }) },
  webp: { contentType: 'image/png', body: solidPng(w, w, rgba) },
});
const ASSETS = Object.fromEntries(Object.entries({
  'group-background': sheet('startNode:MainCircle', 300, [255, 255, 0, 255]), // 600 units across, around the class start at (0, 0)
  'background-huntress': sheet('classHuntress:Class1', 100, [0, 255, 255, 255]), // 200 units across, around node 21
  'background-witch': sheet('classWitch:Class0', 400, [255, 0, 255, 255]), // 800 units across, at the centre
  'background-monk': sheet('classMonk:Class0', 400, [0, 255, 0, 255]),
  'mastery-effect-active': sheet('masteryEffectActive:Art/FakePattern.png', 244, [255, 128, 0, 255]),
}).flatMap(([name, s]) => [[`${name}.json`, s.json], [`${name}.webp`, s.webp]]));

test('background: the game canvas colour, the centre ring and the ascendancy disc are drawn', async ({ page }) => {
  await routeOfficial(page, { tree: fakeTree(), assets: ASSETS });
  await page.goto('/tree/index.html');
  await expect(page.locator('body')).toHaveAttribute('data-bg', 'on');
  const [w, h] = await page.$eval('#tree', (c) => [c.width, c.height]);
  expect(await pixelsNear(page, LOOK.canvas, 3), 'the canvas colour fills most of the canvas').toBeGreaterThan(w * h * 0.5);
  expect(await pixelsNear(page, LOOK.edge, 6), 'tan lines between the nodes').toBeGreaterThan(50);
  expect(await pixelsNear(page, RING, 10), 'centre ring').toBeGreaterThan(20);
  expect(await pixelsNear(page, DISC, 10), 'ascendancy disc').toBeGreaterThan(200);
});

/** The glyph's orange, faded by GLYPH.alpha over the canvas colour. */
const fadedGlyph = () => '#' + [[1, 255], [3, 128], [5, 0]]
  .map(([i, g]) => { const t = parseInt(LOOK.canvas.slice(i, i + 2), 16); return Math.round(t + (g - t) * GLYPH.alpha).toString(16).padStart(2, '0'); }).join('');

test('background: each mastery glyph is drawn faded behind its cluster (POE2-015)', async ({ page }) => {
  await routeOfficial(page, { tree: fakeTree(), assets: ASSETS });
  await page.goto('/tree/index.html');
  await expect(page.locator('body')).toHaveAttribute('data-bg', 'on');
  expect(GLYPH.alpha).toBeGreaterThan(0);
  expect(GLYPH.alpha).toBeLessThan(1);
  expect(await pixelsNear(page, fadedGlyph(), 8), 'faded glyph around the mastery').toBeGreaterThan(500);
  expect(await pixelsNear(page, '#ff8000', 8), 'never at full strength').toBe(0);
  expect(await pixelsNear(page, BASE.mastery, 6), 'no mastery circle on top of its glyph').toBe(0);
});

test('background: the centre ring shows the base-class pictures in turn, the next one every 8 s (POE2-014)', async ({ page }) => {
  await page.clock.install();
  await routeOfficial(page, { tree: fakeTree(), assets: ASSETS });
  await page.goto('/tree/index.html');
  await expect(page.locator('body')).toHaveAttribute('data-bg', 'on');
  expect(await pixelsNear(page, CENTRE_1, 10), 'first class picture').toBeGreaterThan(200);
  expect(await pixelsNear(page, CENTRE_2, 10)).toBe(0);
  await page.clock.runFor(8000);
  expect(await pixelsNear(page, CENTRE_2, 10), 'next class picture').toBeGreaterThan(200);
  expect(await pixelsNear(page, CENTRE_1, 10)).toBe(0);
  await page.clock.runFor(8000);
  expect(await pixelsNear(page, CENTRE_1, 10), 'back to the first').toBeGreaterThan(200);
});

test('background: when the sheets fail to load, the tree still draws on the plain canvas colour', async ({ page }) => {
  await routeOfficial(page, { tree: fakeTree() }); // assets → 404
  await page.goto('/tree/index.html');
  await expect(page.locator('body')).toHaveAttribute('data-bg', 'off');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  expect(await pixelsNear(page, '#8a8578', 10), 'small-node circles').toBeGreaterThan(20);
  expect(await pixelsNear(page, LOOK.canvas, 3)).toBeGreaterThan(1000);
  expect(await pixelsNear(page, RING, 10)).toBe(0);
  expect(await pixelsNear(page, BASE.mastery, 6), 'with no glyph, the mastery keeps its circle').toBeGreaterThan(20);
});
