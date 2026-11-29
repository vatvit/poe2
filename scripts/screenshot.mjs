// Screenshot the tree page against the LIVE official export (not part of the test gate).
// Runs inside Docker via scripts/screenshot.sh. Usage: node scripts/screenshot.mjs <filter | -> <out.png> [zoom]
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const [filter, out, zoomArg = '1'] = process.argv.slice(2);
const zoom = Number(zoomArg);
if (!(zoom >= 1 && zoom <= 40)) { console.error('zoom must be 1-40'); process.exit(2); }
if (filter !== '-' && !/^[a-z0-9.=,&?-]{1,255}$/.test(filter || '')) { console.error('invalid filter'); process.exit(2); }
const PORT = Number(process.env.POE2_SHOT_PORT); // scripts/ports.env
if (!PORT) throw new Error('POE2_SHOT_PORT not set — run via scripts/screenshot.sh');
const server = spawn('node', ['scripts/static-server.mjs', String(PORT)], { stdio: 'inherit' });
try {
  await new Promise((r) => setTimeout(r, 500));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on('pageerror', (e) => console.error('pageerror:', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/tree/index.html${filter === '-' ? '' : `?${filter.replace(/^\?/, '')}`}`);
  await page.waitForSelector('body[data-ready="true"], #error:not([hidden])', { timeout: 60000 });
  // the node art loads after the tree; zooming in makes it big enough to be drawn
  await page.waitForSelector('body[data-icons]', { timeout: 60000 }).catch(() => {});
  await page.waitForSelector('body[data-bg]', { timeout: 60000 }).catch(() => {});
  if (zoom > 1) {
    // centre on the first listed passive (as a click on the list does), then zoom in on it
    const first = page.locator('#results [data-node]').first();
    if (await first.count()) await first.click();
    const box = await page.locator('#tree').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -Math.log(zoom) / 0.0015); // render.mjs: scale *= exp(-deltaY * 0.0015)
    await page.waitForTimeout(300);
  }
  await page.screenshot({ path: out });
  console.log('version:', await page.textContent('#version'), '| icons:', await page.getAttribute('body', 'data-icons'), '| background:', await page.getAttribute('body', 'data-bg'), '| error:', await page.isVisible('#error'));
  await browser.close();
} finally {
  server.kill();
}
