// POE2-004: connections are drawn as arcs where the game curves them (docs/game/passive-tree-data.md#connections-arcs-and-lines).
// Two nodes at (±500, 0), arc centre below at (0, 500): the straight line would cross the canvas
// centre; the arc passes above it. The tree is symmetric, so the canvas centre is tree (0, 0).
import { test, expect } from '@playwright/test';
import { FIXTURE, routeOfficial, columnHits } from './official.mjs';
import { LOOK } from '../../tools/tree/render.mjs';

function arcTree(edge) {
  const tree = JSON.parse(FIXTURE);
  tree.nodes = {
    root: { out: [] },
    1: { name: 'Left', x: -500, y: 0, group: 7, orbit: 2, stats: [], out: ['2'], connections: [{ to: '2', ...edge }] },
    2: { name: 'Right', x: 500, y: 0, group: 7, orbit: 2, stats: [], out: [] },
  };
  tree.groups = { 7: { x: 0, y: 500 } };
  Object.assign(tree, { min_x: -1000, max_x: 1000, min_y: -800, max_y: 800 });
  return JSON.stringify(tree);
}

for (const [label, edge] of [['orbitX/orbitY on the edge', { orbit: 8, orbitX: 0, orbitY: 500 }], ['same group and orbit', {}]]) {
  test(`edges: an arc, not a straight line (${label})`, async ({ page }) => {
    await routeOfficial(page, { tree: arcTree(edge) });
    await page.goto('/tree/index.html');
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    const { ys, mid } = await columnHits(page, LOOK.edge);
    expect(ys.filter((y) => Math.abs(y - mid) < 4), 'nothing on the straight chord').toEqual([]);
    expect(ys.filter((y) => y < mid - 20).length, 'the arc passes above the chord').toBeGreaterThan(0);
  });
}

test('edges: different groups with no arc data stay a straight line', async ({ page }) => {
  const tree = JSON.parse(arcTree({}));
  tree.nodes[2].group = 8;
  await routeOfficial(page, { tree: JSON.stringify(tree) });
  await page.goto('/tree/index.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const { ys, mid } = await columnHits(page, LOOK.edge);
  expect(ys.filter((y) => Math.abs(y - mid) < 4).length, 'on the chord').toBeGreaterThan(0);
  expect(ys.filter((y) => y < mid - 20)).toEqual([]);
});
