// The filter page over the whole tree (docs/tools/tree-facets.md), against the fake tree and knowledge base.
import { test, expect } from '@playwright/test';
import { FIXTURE, colourOf, pixelsNear, routeOfficial } from './official.mjs';

const LIFE = colourOf('effect', 'life'), DAMAGE = colourOf('effect', 'damage');
const COMPANION = colourOf('who', 'companion'), MINIONS = colourOf('who', 'minions');
const away = (page) => page.locator('#results h2').hover();                 // no legend row hovered
const listed = (page) => page.locator('#results [data-node]').evaluateAll((els) => els.flatMap((e) => e.dataset.ids.split(',')).sort());
const row = (page, facet, id) => page.locator(`[data-facet="${facet}"] tr[data-entry="${id}"]`);
const box = (page, facet, id) => page.locator(`[data-tick="${facet}"][value="${id}"]`);

async function open(page, query = '') {
  await routeOfficial(page);
  await page.goto(`/tree/${query}`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

test('the bare page: the filter tables, nothing ticked, nothing highlighted, no dropdown', async ({ page }) => {
  await open(page);
  await expect(page.locator('#version')).toHaveText('0.5.5 · abcdef1');
  await expect(page.locator('#preset')).toHaveCount(0);
  await expect(page.locator('section.facet')).toHaveCount(2);
  await expect(page.locator('#results input[data-tick]:checked')).toHaveCount(0);
  await expect(page.locator('#results [data-node]')).toHaveCount(0);
  await expect(row(page, 'who', 'companion')).toHaveClass(/child/);                   // nested under minions
  await expect(row(page, 'who', 'minions').locator('td.n')).toHaveText('5');
  await away(page);
  expect(await pixelsNear(page, LIFE, 30)).toBe(0);
});

test('a filter in the URL: Companions + life shows the lines that give them life, in the life colour', async ({ page }) => {
  await open(page, '?f.who=companion&f.effect=life');
  expect(await listed(page)).toEqual(['11', '12', '20']);                            // 20: a generic Minions line
  await expect(box(page, 'who', 'companion')).toBeChecked();
  expect(await box(page, 'who', 'minions').evaluate((b) => b.indeterminate)).toBe(true);
  await away(page);
  await expect.poll(() => pixelsNear(page, LIFE, 30)).toBeGreaterThan(20);
  expect(await pixelsNear(page, DAMAGE, 30)).toBe(0);
  await page.locator('[data-node="11"]').click();
  await expect(page.locator('#details')).toContainText('Loyal Bond');
  await expect(page.locator('#details')).toContainText('Your Companion gains 5% of Life Regeneration');
});

test('ticking a parent row ticks its children; unticking one leaves a half-tick; the URL follows and survives a reload', async ({ page }) => {
  await open(page);
  await box(page, 'who', 'minions').check();
  for (const k of ['companion', 'reviving', 'temporary']) await expect(box(page, 'who', k)).toBeChecked();
  await expect(page).toHaveURL(/f\.who=minions(&|$)/);
  await box(page, 'who', 'companion').uncheck();
  expect(await box(page, 'who', 'minions').evaluate((b) => b.indeterminate)).toBe(true);
  await expect(page).toHaveURL(/f\.who=reviving%2Ctemporary|f\.who=reviving,temporary/);
  expect(await listed(page)).toEqual(['12', '20', '30']);                             // generic and Allies lines only
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(box(page, 'who', 'companion')).not.toBeChecked();
  await expect(box(page, 'who', 'temporary')).toBeChecked();
});

test('an empty table does not filter; counts follow the other table', async ({ page }) => {
  await open(page);
  await box(page, 'effect', 'life').check();
  expect(await listed(page)).toEqual(['11', '12', '20']);
  await expect(row(page, 'who', 'you').locator('td.n')).toHaveText('0');
  await expect(row(page, 'who', 'companion').locator('td.n')).toHaveText('3');
  await box(page, 'who', 'you').check();
  await expect(page.locator('#results [data-node]')).toHaveCount(0);                   // nothing gives me life here
});

test('colour by: one table colours the tree, shows the swatches and groups the list; kept in the URL', async ({ page }) => {
  await open(page, '?f.who=companion');
  await away(page);
  await expect.poll(() => pixelsNear(page, DAMAGE, 30)).toBeGreaterThan(20);
  await expect(page.locator('[data-facet="effect"] .legend .swatch')).not.toHaveCount(0);
  await expect(page.locator('[data-facet="who"] .legend .swatch')).toHaveCount(0);
  await page.locator('[data-colour="who"]').check();
  await expect(page).toHaveURL(/colour=who/);
  await away(page);
  await expect.poll(() => pixelsNear(page, COMPANION, 20)).toBeGreaterThan(20);
  expect(await pixelsNear(page, MINIONS, 20), 'generic minion lines in the minions colour').toBeGreaterThan(20);
  expect(await pixelsNear(page, DAMAGE, 30)).toBe(0);
  expect(await page.locator('[data-section]').evaluateAll((s) => s.map((x) => x.dataset.section))).toEqual(['minions', 'companion']);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('[data-colour="who"]')).toBeChecked();
});

test('hovering a row previews it as if ticked and marks its passives with a white ring', async ({ page }) => {
  await open(page, '?f.who=companion');
  const white = () => pixelsNear(page, '#ffffff', 30);
  await box(page, 'effect', 'damage').check();
  await away(page);
  const before = await white();
  expect(await pixelsNear(page, LIFE, 30)).toBe(0);
  await row(page, 'effect', 'life').hover();                                          // unticked
  await expect.poll(() => pixelsNear(page, LIFE, 30)).toBeGreaterThan(20);
  await expect.poll(white).toBeGreaterThan(before + 20);
  await away(page);
  await expect.poll(() => pixelsNear(page, LIFE, 30)).toBe(0);
  await expect.poll(white).toBe(before);
});

test('clicking anywhere on a row toggles its checkbox', async ({ page }) => {
  await open(page);
  await row(page, 'who', 'temporary').locator('td:nth-child(3)').click();             // the label
  await expect(box(page, 'who', 'temporary')).toBeChecked();
  expect(await listed(page)).toEqual(['12', '20', '30']);
  await row(page, 'who', 'temporary').locator('td.n').click();                         // the count
  await expect(box(page, 'who', 'temporary')).not.toBeChecked();
});

test('a tick change shows on the tree at once, while the mouse is still on the row', async ({ page }) => {
  await open(page, '?f.effect=life');
  await away(page);
  expect(await pixelsNear(page, LIFE, 30)).toBeGreaterThan(20);
  const tick = box(page, 'effect', 'life');
  const nudge = async () => {                                     // a real hand moves a little: still on the row
    const b = await tick.boundingBox();
    await page.mouse.move(b.x + b.width / 2 + 1, b.y + b.height / 2);
  };
  await tick.uncheck();
  await nudge();
  await expect.poll(() => pixelsNear(page, LIFE, 30)).toBe(0);
  await tick.check();
  await nudge();
  await expect.poll(() => pixelsNear(page, LIFE, 30)).toBeGreaterThan(20);
});

test('Clear filters unticks everything and empties the URL', async ({ page }) => {
  await open(page, '?f.who=companion&f.effect=life');
  await page.locator('#clear').click();
  await expect(page.locator('#results input[data-tick]:checked')).toHaveCount(0);
  await expect(page.locator('#results [data-node]')).toHaveCount(0);
  await expect(page).not.toHaveURL(/f\./);
});

test('a stat line not in the knowledge base is in the Not classified row', async ({ page }) => {
  await open(page);
  await expect(page.locator('#results')).toContainText('1 stat line not classified yet');
  await box(page, 'who', '?').check();
  expect(await listed(page)).toEqual(['42']);
});

test.describe('copy the pinned passive name', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
  const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());

  test('by the button and by the C / Ctrl+C hotkeys', async ({ page }) => {
    await open(page, '?f.who=companion');
    await page.locator('[data-node="12"]').click();
    await page.locator('#details [data-copy]').click();
    await expect.poll(() => clipboard(page)).toBe('Pack Leader');
    await expect(page.locator('#toast')).toContainText('Copied: Pack Leader');

    await page.locator('[data-node="10"]').click();
    await page.keyboard.press('c');
    await expect.poll(() => clipboard(page)).toBe('Companion Damage');

    await page.locator('[data-node="30"]').click();
    await page.keyboard.press('ControlOrMeta+c');
    await expect.poll(() => clipboard(page)).toBe('Rallying Presence');
  });

  test('pressing c on a focused filter checkbox does not copy', async ({ page }) => {
    await open(page, '?f.who=companion');
    await page.locator('[data-node="12"]').click();
    await page.evaluate(() => navigator.clipboard.writeText('before'));
    await box(page, 'effect', 'life').press('c');
    expect(await clipboard(page)).toBe('before');
  });
});

test('old links (?q=…, ?answer=…) open the plain filter page without an error', async ({ page }) => {
  for (const q of ['?q=companions', '?answer=minions']) {
    await open(page, q);
    await expect(page.locator('#error')).toBeHidden();
    await expect(page.locator('#keyword, #ask, #preset')).toHaveCount(0);
    await expect(page.locator('#results [data-node]')).toHaveCount(0);
  }
});

test('folder URL /tree/ is served as an HTML page, not a download', async ({ page, request }) => {
  const res = await request.get('/tree/');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/html');
  await open(page);
});

test('data that cannot be loaded shows an error naming the URL', async ({ page }) => {
  await routeOfficial(page, { tree: null });
  await page.goto('/tree/index.html');
  await expect(page.locator('#error')).toContainText('raw.githubusercontent.com/grindinggear/poe2-skilltree-export/main/data.json');
  await expect(page.locator('#error')).toContainText('HTTP 404');
  await page.unrouteAll();
  await routeOfficial(page, { kb: null });
  await page.goto('/tree/index.html');
  await expect(page.locator('#error')).toContainText('kb/lines.json');
});

test('a node with a choice lists its options in the details', async ({ page }) => {
  const tree = JSON.parse(FIXTURE);
  Object.assign(tree.nodes['12'], { variantEffects: [{ effect: 900 }, { effect: 901 }] });
  tree.skillOverrides = { 900: { name: 'Path of Ash', stats: ['+5 to [Strength]'] }, 901: { name: 'Path of Ice', stats: ['+7 to [Strength]'] } };
  await routeOfficial(page, { tree: JSON.stringify(tree) });
  await page.goto('/tree/?f.who=companion');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#results [data-node="12"]').first().click();
  await expect(page.locator('#details')).toContainText('Choice: Path of Ash');
  await expect(page.locator('#details')).toContainText('+7 to Strength');
});
