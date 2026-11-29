// POE2-005: passives drawn with the game's own icons from the official sprite sheets.
// The fake sheets are solid colours, so a colour on the canvas tells which sheet was drawn.
import { test, expect } from '@playwright/test';
import { FIXTURE, routeAnswer, routeOfficial, pixelsNear, solidPng, SHOWN_GROUPS } from './official.mjs';
import { LOOK } from '../../tools/tree/render.mjs';
import { iconKey, frameKey } from '../../tools/tree/sprites.mjs';

const ICON = '#ff00ff';   // skills.webp
const OFF = '#00ff00';    // skills-disabled.webp
const BG = [1, 3, 5].map((i) => parseInt(LOOK.canvas.slice(i, i + 2), 16)); // render.mjs canvas colour
/** OFF drawn at the dimmed alpha (0.6) over the background. */
const OFF_DIMMED = '#' + [0, 255, 0].map((c, i) => Math.round(c * 0.6 + BG[i] * 0.4).toString(16).padStart(2, '0')).join('');
const ICON_SIZE = { keystone: 68, notable: 49, normal: 34 };

/** The fixture with an icon on every node, and atlases (at `scale`) covering exactly those icons. */
function fakeArt(scale = '0.5') {
  const tree = JSON.parse(FIXTURE);
  const nodes = Object.entries(tree.nodes).filter(([id]) => id !== 'root');
  for (const [id, n] of nodes) n.icon = `Art/2DArt/SkillIcons/passives/test${id}.png`;
  const atlas = (keyOf, sizeOf) => JSON.stringify({
    frames: Object.fromEntries(nodes.flatMap(([, n]) => keyOf(n).filter(Boolean).map((k) => [k, { frame: { x: 0, y: 0, w: sizeOf(k), h: sizeOf(k) } }]))),
    meta: { scale },
  });
  const iconSize = (k) => ICON_SIZE[k.match(/^(keystone|notable|normal)/)[1]];
  const png = (rgba) => ({ contentType: 'image/png', body: solidPng(128, 128, rgba) });
  return {
    tree: JSON.stringify(tree),
    assets: {
      'skills.json': { contentType: 'application/json', body: atlas((n) => [iconKey(n)], iconSize) },
      'skills-disabled.json': { contentType: 'application/json', body: atlas((n) => [iconKey(n, true)], iconSize) },
      'frame.json': { contentType: 'application/json', body: atlas((n) => [frameKey(n), frameKey(n, true)], () => 80) }, // frames are bigger than icons, as in the game
      'skills.webp': png([255, 0, 255, 255]),
      'skills-disabled.webp': png([0, 255, 0, 255]),
      'frame.webp': png([0, 0, 0, 0]), // transparent: frames don't hide the icon colour
    },
  };
}

test('icons: with the sprite sheets loaded, every node is drawn as its greyed icon (not taken, as in the game), not a circle', async ({ page }) => {
  await routeOfficial(page, fakeArt());
  await page.goto('/tree/index.html');
  await expect(page.locator('body')).toHaveAttribute('data-icons', 'on');
  const icon = await pixelsNear(page, OFF, 10);
  expect(icon, 'greyed icon pixels: 11 nodes × at least a 12 px icon').toBeGreaterThan(11 * 12 * 12);
  expect(await pixelsNear(page, '#8a8578', 10), 'no small-node circles left').toBe(0);
  expect(await pixelsNear(page, ICON, 10), 'the coloured icon is for highlighted nodes').toBe(0);
});

test('icons: drawn at atlas px / meta.scale — a 0.5 sheet draws icons twice as wide as a 1.0 sheet (POE2-008)', async ({ page }) => {
  const iconPixels = async (scale) => {
    await routeOfficial(page, fakeArt(scale));
    await page.goto('/tree/index.html');
    await expect(page.locator('body')).toHaveAttribute('data-icons', 'on');
    return pixelsNear(page, OFF, 10);
  };
  const full = await iconPixels('1');
  const half = await iconPixels('0.5');
  expect(full, 'icons drawn at scale 1').toBeGreaterThan(11 * 12 * 12);
  const ratio = half / full;
  expect(ratio, `twice the width = 4× the pixels (got ${half} / ${full})`).toBeGreaterThan(3);
  expect(ratio).toBeLessThan(5);
});

test('icons: a highlight keeps coloured icons with a group ring; the rest turn greyed', async ({ page }) => {
  await routeOfficial(page, fakeArt());
  await routeAnswer(page);
  await page.goto('/tree/index.html?answer=test-mini');
  await expect(page.locator('body')).toHaveAttribute('data-icons', 'on');
  expect(await pixelsNear(page, ICON, 10), 'highlighted nodes: coloured icon').toBeGreaterThan(6 * 12 * 12);
  expect(await pixelsNear(page, OFF_DIMMED, 12), 'other nodes: greyed icon, dimmed').toBeGreaterThan(12 * 12);
  for (const g of SHOWN_GROUPS) {
    expect(await pixelsNear(page, g.colour), `ring in ${g.label} colour`).toBeGreaterThan(20);
  }
});

test('icons: when the sprite sheets fail to load, the tree falls back to circles', async ({ page }) => {
  const { tree } = fakeArt();
  await routeOfficial(page, { tree }); // assets → 404
  await page.goto('/tree/index.html');
  await expect(page.locator('body')).toHaveAttribute('data-icons', 'off');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  expect(await pixelsNear(page, '#8a8578', 10), 'small-node circles').toBeGreaterThan(20);
  expect(await pixelsNear(page, ICON, 10)).toBe(0);
});
