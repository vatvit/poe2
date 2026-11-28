// Screenshot the tree page against the LIVE official export (not part of the test gate).
// Runs inside Docker via scripts/screenshot.sh. Usage: node scripts/screenshot.mjs <q|answer> <value> <out.png>
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const [mode, q, out] = process.argv.slice(2);
if (!['q', 'answer'].includes(mode)) { console.error('mode must be q or answer'); process.exit(2); }
const PORT = Number(process.env.POE2_SHOT_PORT); // scripts/ports.env
if (!PORT) throw new Error('POE2_SHOT_PORT not set — run via scripts/screenshot.sh');
const server = spawn('node', ['scripts/static-server.mjs', String(PORT)], { stdio: 'inherit' });
try {
  await new Promise((r) => setTimeout(r, 500));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on('pageerror', (e) => console.error('pageerror:', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/tree/index.html?${mode}=${encodeURIComponent(q)}`);
  await page.waitForSelector('body[data-ready="true"], #error:not([hidden])', { timeout: 60000 });
  await page.screenshot({ path: out });
  console.log('version:', await page.textContent('#version'), '| error:', await page.isVisible('#error'));
  await browser.close();
} finally {
  server.kill();
}
