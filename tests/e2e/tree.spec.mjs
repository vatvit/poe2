import { test, expect } from '@playwright/test';
import { pixelsNear, routeAnswer, routeKbView, routeOfficial, SHOWN_GROUPS } from './official.mjs';

// colours of the fake answer (tests/fixtures/answer-mini.json)
const EVERY = '#ffa31a', BLUE = '#4da3ff', VIOLET = '#b07cff', GREEN = '#7dff8a', NEAR = '#2ee6c5', TRAP = '#ff3b3b';
const away = (page) => page.locator('#results h2').hover();                 // no legend row hovered

async function openAnswer(page, query = '') {
  await routeOfficial(page);
  await routeAnswer(page);
  await page.goto(`/tree/?answer=test-mini${query}`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

test('an answer highlights its entries in their colours, shows the version and node stats', async ({ page }) => {
  await openAnswer(page);
  await expect(page.locator('#version')).toHaveText('0.5.5 · abcdef1');
  for (const g of SHOWN_GROUPS) {
    expect(await pixelsNear(page, g.colour, 30), `pixels in ${g.label} colour`).toBeGreaterThan(20);
  }
  await page.locator('[data-node="11"]').click();
  await expect(page.locator('#details')).toContainText('Loyal Bond');
  await expect(page.locator('#details')).toContainText('Your Companion gains 5% of Life Regeneration');
});

test('?answer=<slug> shows summary, the list grouped by the colour-by facet, reasons, needs and Not-classified hits', async ({ page }) => {
  await openAnswer(page);
  await expect(page.locator('#results h2')).toContainText('Test answer: what helps the pet');
  await expect(page.locator('#results')).toContainText('Pack Leader is the key node.');
  expect(await page.locator('[data-section]').evaluateAll((s) => s.map((x) => x.dataset.section)))
    .toEqual(['companion+reviving+temporary', 'companion', 'companion+reviving', '?']);
  await expect(page.locator('[data-section] [data-count]')).toHaveText(['3', '2', '1', '1']);
  await expect(page.locator('#results')).toContainText('1 id not in this tree version: 99999');
  await expect(page.locator('[data-node="30"]')).toContainText('needs in your Presence');
  await expect(page.locator('[data-node="11"]')).toContainText('needs all your minions are Companions');
  await expect(page.locator('[data-node="12"] .sw')).toHaveCount(2);                  // one swatch per facet
  await expect(page.locator('[data-node="40"] [data-sw="who"]')).toHaveAttribute('title', /Companions \+ other reviving/);
  await page.locator('[data-node="10"]').click();
  await expect(page.locator('#details')).toContainText('15% more damage for the pet');
});

test('legend-filter tables: one per facet, counts follow the other facets, ticks filter the tree and go into the URL', async ({ page }) => {
  await openAnswer(page);
  await expect(page.locator('section.facet')).toHaveCount(2);
  const who = page.locator('[data-facet="who"] tr[data-entry]');
  await expect(who.locator('td.n')).toHaveText(['3', '2', '1', '1', '0', '1']);
  await expect(page.locator('[data-facet="verdict"] tr[data-entry] td.n')).toHaveText(['4', '2', '0', '0', '1']);
  await expect(page.locator('[data-tick="who"][value="temporary"]')).not.toBeChecked();
  await expect(page.locator('[data-node="31"]')).toHaveCount(0);
  await away(page);
  expect(await pixelsNear(page, GREEN, 30), 'Temporary is unticked').toBe(0);

  await page.locator('[data-tick="who"][value="temporary"]').check();
  await expect(page).toHaveURL(/f\.who=[^&]*temporary/);
  await expect(page.locator('[data-node="31"]')).toBeVisible();
  await expect(page.locator('[data-facet="verdict"] tr[data-entry="trap"] td.n')).toHaveText('1');   // cross-filtered
  await away(page);
  await expect.poll(() => pixelsNear(page, GREEN, 30)).toBeGreaterThan(20);

  await page.locator('[data-tick="verdict"][value="buff"]').uncheck();
  await expect(page.locator('[data-node="12"]')).toHaveCount(0);
  await expect(page.locator('[data-node="30"]')).toBeVisible();
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('[data-tick="who"][value="temporary"]')).toBeChecked();
  await expect(page.locator('[data-tick="verdict"][value="buff"]')).not.toBeChecked();
  await expect(page.locator('[data-node="12"]')).toHaveCount(0);
});

test('colour by: one facet colours the tree, its table shows the swatches, the list regroups; kept in the URL', async ({ page }) => {
  await openAnswer(page);
  await away(page);
  expect(await pixelsNear(page, BLUE, 30), 'by who: Companions only in blue').toBeGreaterThan(20);
  expect(await pixelsNear(page, VIOLET, 30), 'by who: Companions + reviving in violet').toBeGreaterThan(10);
  expect(await pixelsNear(page, NEAR, 30), 'not coloured by verdict').toBe(0);
  await expect(page.locator('[data-facet="who"] .legend .swatch')).toHaveCount(6);
  await expect(page.locator('[data-facet="verdict"] .legend .swatch')).toHaveCount(0);

  await page.locator('[data-colour="verdict"]').check();
  await expect(page).toHaveURL(/colour=verdict/);
  await away(page);
  await expect.poll(() => pixelsNear(page, NEAR, 30)).toBeGreaterThan(20);
  expect(await pixelsNear(page, BLUE, 30)).toBe(0);
  expect(await pixelsNear(page, VIOLET, 30)).toBe(0);
  await expect(page.locator('[data-facet="verdict"] .legend .swatch')).toHaveCount(5);
  await expect(page.locator('[data-facet="who"] .legend .swatch')).toHaveCount(0);
  expect(await page.locator('[data-section]').evaluateAll((s) => s.map((x) => x.dataset.section))).toEqual(['buff', 'near', '?']);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('[data-colour="verdict"]')).toBeChecked();
});

test('hovering a legend row previews it: an unticked row shows its passives, any row marks them with a white ring', async ({ page }) => {
  await openAnswer(page);
  const white = () => pixelsNear(page, '#ffffff', 30);
  await away(page);
  const before = await white();
  await page.locator('[data-facet="who"] tr[data-entry="temporary"]').hover();      // unticked
  await expect.poll(() => pixelsNear(page, GREEN, 30)).toBeGreaterThan(20);
  await expect.poll(white).toBeGreaterThan(before + 20);
  await away(page);
  await expect.poll(() => pixelsNear(page, GREEN, 30)).toBe(0);
  await expect.poll(white).toBe(before);
  await page.locator('[data-facet="who"] tr[data-entry="companion"]').hover();      // ticked: colours alone would not change
  await expect.poll(white).toBeGreaterThan(before + 40);
});

test('clicking anywhere on a legend row toggles its checkbox', async ({ page }) => {
  await openAnswer(page);
  const box = page.locator('[data-tick="who"][value="temporary"]');
  await page.locator('[data-facet="who"] tr[data-entry="temporary"] td:nth-child(3)').click();   // the label
  await expect(box).toBeChecked();
  await expect(page.locator('[data-node="31"]')).toBeVisible();
  await page.locator('[data-facet="who"] tr[data-entry="temporary"] td.n').click();             // the count
  await expect(box).not.toBeChecked();
  await page.locator('[data-facet="verdict"] tr[data-entry="near"] td:nth-child(3)').click();
  await expect(page.locator('[data-tick="verdict"][value="near"]')).not.toBeChecked();
});

test('a tick change shows on the tree at once, while the mouse is still on the row', async ({ page }) => {
  await openAnswer(page);
  await away(page);
  expect(await pixelsNear(page, BLUE, 30)).toBeGreaterThan(20);
  const tick = page.locator('[data-tick="who"][value="companion"]');
  const nudge = async () => {                                     // a real hand moves a little: still on the row
    const b = await tick.boundingBox();
    await page.mouse.move(b.x + b.width / 2 + 1, b.y + b.height / 2);
  };
  await tick.uncheck();
  await nudge();
  await expect.poll(() => pixelsNear(page, BLUE, 30)).toBe(0);
  await tick.check();
  await nudge();
  await expect.poll(() => pixelsNear(page, BLUE, 30)).toBeGreaterThan(20);
});

test('"who is inside whom" explainer: collapsible nested boxes, the values one per line', async ({ page }) => {
  await openAnswer(page);
  const map = page.locator('[data-facet="who"] .relmap');
  await map.locator('summary').click();
  await expect(map).toContainText('Allies');
  await expect(map).toContainText('Totems');
  await expect(map).toContainText('"Companion"');
  await expect(map.locator('input')).toHaveCount(0);                                 // documentation, not a filter
  const boxes = await map.locator('.mbox.leaf').evaluateAll((els) =>
    els.map((e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, bottom: r.bottom }; }));
  expect(boxes).toHaveLength(3);
  for (let i = 1; i < boxes.length; i++) {
    expect(boxes[i].left).toBe(boxes[0].left);
    expect(boxes[i].top).toBeGreaterThanOrEqual(boxes[i - 1].bottom);
  }
  for (const b of boxes) expect(b.bottom - b.top).toBeLessThan(90);
});

test('look-alikes are hidden by default; ticking them in both facets shows them, and a reload keeps it', async ({ page }) => {
  await openAnswer(page);
  await expect(page.locator('[data-node="42"]')).toHaveCount(0);
  await page.locator('[data-tick="who"][value="-"]').check();
  await expect(page.locator('[data-node="42"]')).toHaveCount(0);                     // still filtered by verdict
  await page.locator('[data-tick="verdict"][value="unrelated"]').check();
  await expect(page.locator('[data-node="42"]')).toBeVisible();
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('[data-node="42"]')).toBeVisible();
});

test('whole-tree view: "Who gets it" x "What it improves" from the knowledge base, matched per stat line', async ({ page }) => {
  await routeOfficial(page);
  await routeKbView(page);
  await page.goto('/tree/?answer=test-kb');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('[data-facet="who"] tr[data-entry]')).toHaveCount(5);              // me, minions, totems, allies, ?
  await expect(page.locator('[data-colour="effect"]')).toBeChecked();
  await expect(page.locator('[data-node="42"]')).toBeVisible();                                 // its line is not in the KB: ?
  await expect(page.locator('[data-node="12"] [data-sw="effect"]')).toHaveCount(2);           // damage and life lines

  for (const w of ['you', 'totems', 'allies', '?']) await page.locator(`[data-tick="who"][value="${w}"]`).uncheck();
  for (const e of ['damage', 'physical', '?']) await page.locator(`[data-tick="effect"][value="${e}"]`).uncheck();
  const shown = await page.locator('#results [data-node]').evaluateAll((els) => els.flatMap((e) => e.dataset.ids.split(',')).sort());
  expect(shown).toEqual(['11', '12', '20']);                                                    // minions + life
  await away(page);
  await expect.poll(() => pixelsNear(page, '#ff3b5c', 30)).toBeGreaterThan(20);                 // in the life colour
  await expect(page).toHaveURL(/f\.who=minions(&|$)/);
});

test.describe('copy the pinned passive name', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
  const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());

  test('by the button and by the C / Ctrl+C hotkeys', async ({ page }) => {
    await openAnswer(page);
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

  test('pressing c on the focused question dropdown does not copy', async ({ page }) => {
    await openAnswer(page);
    await page.locator('[data-node="12"]').click();
    await page.evaluate(() => navigator.clipboard.writeText('before'));
    await page.locator('#preset').press('c');
    expect(await clipboard(page)).toBe('before');
  });
});

test('no keyword search: the dropdown lists only analysed answers and opens one; an old ?q= link shows the bare tree', async ({ page }) => {
  await routeOfficial(page);
  await routeAnswer(page, 'minions');
  await page.goto('/tree/?q=companions');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#keyword, #ask')).toHaveCount(0);
  await expect(page.locator('#results [data-node]')).toHaveCount(0);
  await expect(page.locator('#error')).toBeHidden();
  const values = await page.locator('#preset option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
  expect(values.length).toBeGreaterThan(0);
  for (const v of values) expect(v).toMatch(/^answer:/);
  await page.locator('#preset').selectOption('answer:minions');
  await expect(page).toHaveURL(/\?answer=minions$/);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('section.facet').first()).toBeVisible();
  await expect(page.locator('#preset')).toHaveValue('answer:minions');
});

test('folder URL /tree/ is served as an HTML page, not a download', async ({ page, request }) => {
  const res = await request.get('/tree/');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/html');
  await routeOfficial(page);
  await page.goto('/tree/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('data that cannot be loaded shows an error naming the URL', async ({ page }) => {
  await routeOfficial(page, { tree: null });
  await page.goto('/tree/index.html');
  await expect(page.locator('#error')).toBeVisible();
  await expect(page.locator('#error')).toContainText('raw.githubusercontent.com/grindinggear/poe2-skilltree-export/main/data.json');
  await expect(page.locator('#error')).toContainText('HTTP 404');
});
