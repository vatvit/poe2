import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { PRESETS } from '../../tools/tree/query.mjs';

const FIXTURE = readFileSync(new URL('../fixtures/tree-mini.json', import.meta.url), 'utf8');
const COMMIT = JSON.stringify({ sha: 'abcdef1234567890', commit: { message: '0.5.5\n\nfake commit body' } });

/** Official URLs never hit the network in tests: data → fixture, commits API → fake commit. */
async function routeOfficial(page, { data = true } = {}) {
  await page.route('https://raw.githubusercontent.com/**', (r) => (data
    ? r.fulfill({ status: 200, contentType: 'application/json', body: FIXTURE, headers: { 'access-control-allow-origin': '*' } })
    : r.fulfill({ status: 404, body: 'nope', headers: { 'access-control-allow-origin': '*' } })));
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: COMMIT, headers: { 'access-control-allow-origin': '*' } }));
}

/** Count canvas pixels close to an RGB hex colour. */
async function pixelsNear(page, hex, tol = 40) {
  return page.$eval('#tree', (c, [hex, tol]) => {
    const [R, G, B] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - R) + Math.abs(d[i + 1] - G) + Math.abs(d[i + 2] - B) < tol) n++;
    return n;
  }, [hex, tol]);
}

test('companions question: lists tiers, highlights the tree, shows node stats', async ({ page }) => {
  await routeOfficial(page);
  await page.goto('/tree/index.html?q=companions');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#version')).toHaveText('0.5.5 · abcdef1');

  const counts = page.locator('.tier [data-count]');
  await expect(counts).toHaveText(['3', '2', '1']);

  for (const tier of PRESETS.companions.tiers) {
    expect(await pixelsNear(page, tier.colour), `pixels in ${tier.label} colour`).toBeGreaterThan(20);
  }

  await page.locator('[data-node="11"]').click();
  await expect(page.locator('#details')).toContainText('Loyal Bond');
  await expect(page.locator('#details')).toContainText('Your Companion gains 5% of Life Regeneration');
});

async function openAnswer(page, query = '') {
  await routeOfficial(page);
  const ANSWER = readFileSync(new URL('../fixtures/answer-mini.json', import.meta.url), 'utf8');
  await page.route('**/tree/answers/test-mini.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: ANSWER }));
  await page.goto(`/tree/?answer=test-mini${query}`);
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
}

test('?answer=<slug> shows the analysed groups, summary, reasons and Not-classified hits', async ({ page }) => {
  await openAnswer(page);
  await expect(page.locator('#results h2')).toContainText('Test answer: what helps the pet');
  await expect(page.locator('#results')).toContainText('Pack Leader is the key node.');
  await expect(page.locator('.tier [data-count]')).toHaveText(['3', '2', '0', '1', '1']);
  await expect(page.locator('#results')).toContainText('1 id not in this tree version: 99999');
  await expect(page.locator('[data-node="30"]')).toContainText('in your Presence');
  await expect(page.locator('[data-node="12"] .kb')).toHaveText(['C', 'R', 'T']);
  expect(await pixelsNear(page, '#ffa31a')).toBeGreaterThan(20);

  await page.locator('[data-node="10"]').click();
  await expect(page.locator('#details')).toContainText('15% more damage for the pet');
});

test('"My build has" chips filter by minion kind, mark broken conditions, and go into the URL', async ({ page }) => {
  await openAnswer(page);
  await expect(page.locator('[data-node="11"]')).toHaveClass(/unmet/);
  await expect(page.locator('[data-node="31"]')).toHaveCount(0);
  expect(await pixelsNear(page, '#ff3b3b', 30), 'no trap drawn without Temporary').toBe(0);

  await page.locator('[data-kind="temporary"]').check();
  await page.locator('[data-kind="reviving"]').uncheck();
  await page.locator('[data-kind="companion"]').uncheck();
  await expect(page).toHaveURL(/for=temporary(&|$)/);
  await expect(page.locator('[data-tier="buff"] li')).toHaveCount(1);
  await expect(page.locator('[data-node="31"]')).toBeVisible();
  expect(await pixelsNear(page, '#ff3b3b', 30), 'trap drawn with Temporary').toBeGreaterThan(20);

  await page.locator('[data-kind="companion"]').check();
  await expect(page.locator('[data-node="11"]')).toHaveClass(/unmet/);
  await page.locator('[data-kind="temporary"]').uncheck();
  await expect(page.locator('[data-node="11"]')).not.toHaveClass(/unmet/);
});

test('group checkboxes show hidden look-alikes and the selection survives a reload', async ({ page }) => {
  await openAnswer(page, '&for=companion');
  await expect(page.locator('[data-node="42"]')).toHaveCount(0);
  await page.locator('[data-group="unrelated"]').check();
  await expect(page.locator('[data-node="42"]')).toBeVisible();
  await expect(page).toHaveURL(/groups=buff%2Cnear%2Ctrap%2Cunrelated%2Cunclassified|groups=buff,near,trap,unrelated,unclassified/);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('[data-node="42"]')).toBeVisible();
  await expect(page.locator('[data-kind="reviving"]')).not.toBeChecked();
});

test('folder URL /tree/ is served as an HTML page, not a download', async ({ page, request }) => {
  const res = await request.get('/tree/?q=companions');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/html');
  await routeOfficial(page);
  await page.goto('/tree/?q=companions');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
});

test('free keyword question highlights only matching nodes', async ({ page }) => {
  await routeOfficial(page);
  await page.goto('/tree/index.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.fill('#keyword', 'fire');
  await page.click('#ask button');
  await expect(page.locator('.tier [data-count]')).toHaveText(['1']);
  await expect(page.locator('[data-node="42"]')).toHaveText('Searing Heat');
  await expect(page).toHaveURL(/q=fire/);
});

test('data that cannot be loaded shows an error naming the URL', async ({ page }) => {
  await routeOfficial(page, { data: false });
  await page.goto('/tree/index.html');
  await expect(page.locator('#error')).toBeVisible();
  await expect(page.locator('#error')).toContainText('raw.githubusercontent.com/grindinggear/poe2-skilltree-export/main/data.json');
  await expect(page.locator('#error')).toContainText('HTTP 404');
});
