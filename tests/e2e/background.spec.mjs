// POE2-009: the game's background art behind the tree — canvas tile, centre ring, ascendancy discs.
// The fake sheets are solid colours, so a colour on the canvas tells which sheet was drawn.
import { test, expect } from '@playwright/test';
import { FIXTURE, routeOfficial, pixelsNear, solidPng } from './official.mjs';

const TILE = '#203040';
const RING = '#ffff00';
const DISC = '#00ffff';

/** The fixture with a released ascendancy (start node 21 + offset) and a placeholder node. */
function fakeTree() {
  const tree = JSON.parse(FIXTURE);
  tree.classes[0].ascendancies[0].offsetX = 0;
  tree.classes[0].ascendancies[0].offsetY = 0;
  tree.nodes['21'].isAscendancyStart = true;
  return JSON.stringify(tree);
}
/** One-frame sheet: an atlas whose frame is the whole w×w solid-colour image. */
const sheet = (key, w, rgba) => ({
  json: { contentType: 'application/json', body: JSON.stringify({ frames: { [key]: { frame: { x: 0, y: 0, w, h: w } } }, meta: { scale: '0.5' } }) },
  webp: { contentType: 'image/png', body: solidPng(w, w, rgba) },
});
const ASSETS = Object.fromEntries(Object.entries({
  background: sheet('background:Background2', 16, [0x20, 0x30, 0x40, 255]),
  'group-background': sheet('startNode:MainCircle', 300, [255, 255, 0, 255]), // 600 units across, around the class start at (0, 0)
  'background-huntress': sheet('classHuntress:Class1', 100, [0, 255, 255, 255]), // 200 units across, around node 21
}).flatMap(([name, s]) => [[`${name}.json`, s.json], [`${name}.webp`, s.webp]]));

test('background: tile over the canvas, the centre ring and the ascendancy disc are drawn', async ({ page }) => {
  await routeOfficial(page, { tree: fakeTree(), assets: ASSETS });
  await page.goto('/tree/index.html');
  await expect(page.locator('body')).toHaveAttribute('data-bg', 'on');
  const [w, h] = await page.$eval('#tree', (c) => [c.width, c.height]);
  expect(await pixelsNear(page, TILE, 6), 'the tile fills most of the canvas').toBeGreaterThan(w * h * 0.5);
  expect(await pixelsNear(page, RING, 10), 'centre ring').toBeGreaterThan(20);
  expect(await pixelsNear(page, DISC, 10), 'ascendancy disc').toBeGreaterThan(200);
});

test('background: when the sheets fail to load, the tree still draws on the plain fill', async ({ page }) => {
  await routeOfficial(page, { tree: fakeTree() }); // assets → 404
  await page.goto('/tree/index.html');
  await expect(page.locator('body')).toHaveAttribute('data-bg', 'off');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  expect(await pixelsNear(page, '#8a8578', 10), 'small-node circles').toBeGreaterThan(20);
  expect(await pixelsNear(page, TILE, 6)).toBe(0);
});
