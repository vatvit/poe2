// POE2-006: basic navigation — Home page, clickable title, the Tree opened with no URL params.
import { test, expect } from '@playwright/test';
import { routeAnswer, routeOfficial } from './official.mjs';

/** The Tree loaded cleanly: ready, no error banner, no uncaught page errors. */
async function expectTreeLoaded(page, errors) {
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#error')).toBeHidden();
  await expect(page.locator('#version')).toContainText('abcdef1');
  expect(errors).toEqual([]);
}

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

for (const path of ['/tree/', '/tree']) {
  test(`tree with no URL params (${path}): loads the whole tree, no error`, async ({ page }) => {
    await routeOfficial(page);
    await routeAnswer(page, 'minions');
    const errors = collectErrors(page);
    const res = await page.goto(path);
    expect(res.ok()).toBe(true);
    await expectTreeLoaded(page, errors);
    // ready for a question: the controls work from the bare page
    await page.selectOption('#preset', 'answer:minions');
    await expect(page.locator('#results li').first()).toBeVisible();
  });
}

test('home: lists the Tree, and its link opens the Tree', async ({ page }) => {
  await routeOfficial(page);
  const errors = collectErrors(page);
  const res = await page.goto('/');
  expect(res.ok()).toBe(true);
  await page.getByRole('link', { name: /passive tree/i }).click();
  await expect(page).toHaveURL(/\/tree\/$/);
  await expectTreeLoaded(page, errors);
});

test('tree: the top-left title links to Home', async ({ page }) => {
  await routeOfficial(page);
  await page.goto('/tree/');
  await page.locator('header a.home').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: /passive tree/i })).toBeVisible();
});
