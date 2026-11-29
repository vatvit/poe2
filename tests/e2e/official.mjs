// Shared E2E helpers: fake the official export (tests never touch the network) and read canvas pixels.
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

export const FIXTURE = readFileSync(new URL('../fixtures/tree-mini.json', import.meta.url), 'utf8');
export const COMMIT = JSON.stringify({ sha: 'abcdef1234567890', commit: { message: '0.5.5\n\nfake commit body' } });
const CORS = { 'access-control-allow-origin': '*' };

/** The fake analysed answer (tests/fixtures/answer-mini.json), as text and parsed. */
export const ANSWER = readFileSync(new URL('../fixtures/answer-mini.json', import.meta.url), 'utf8');
export const ANSWER_DATA = JSON.parse(ANSWER);
/** Serve the fake answer as tools/tree/answers/<slug>.json. */
export async function routeAnswer(page, slug = 'test-mini') {
  await page.route(`**/tree/answers/${slug}.json`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: ANSWER }));
}
/** Serve the fake knowledge-base view (tests/fixtures/answer-kb.json) as answers/test-kb.json, with its KB. */
export async function routeKbView(page) {
  const file = (f) => readFileSync(new URL(`../fixtures/${f}`, import.meta.url), 'utf8');
  await page.route('**/tree/answers/test-kb.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: file('answer-kb.json') }));
  await page.route('**/tree/kb/kb-mini.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: file('kb-mini.json') }));
}
/** The entries ({label, colour}) of the fake answer's colour-by facet that colour the tree by default. */
export const SHOWN_GROUPS = ANSWER_DATA.facets.find((f) => f.key === ANSWER_DATA.colourBy).entries
  .filter((e) => ['companion+reviving+temporary', 'companion', 'companion+reviving'].includes([...e.values].sort().join('+')));

/**
 * Official URLs → fakes: data.json → `tree` (the fixture by default; null = 404), commits API → fake commit,
 * `assets/<file>` → `assets[file]` ({body, contentType}) or 404.
 */
export async function routeOfficial(page, { tree = FIXTURE, assets = {} } = {}) {
  await page.route('https://raw.githubusercontent.com/**', (r) => {
    const url = r.request().url();
    if (url.endsWith('/data.json') && tree === null) return r.fulfill({ status: 404, body: 'nope', headers: CORS });
    if (url.endsWith('/data.json')) return r.fulfill({ status: 200, contentType: 'application/json', body: tree, headers: CORS });
    const a = assets[url.split('/assets/')[1]];
    return a ? r.fulfill({ status: 200, ...a, headers: CORS }) : r.fulfill({ status: 404, body: 'nope', headers: CORS });
  });
  await page.route('https://api.github.com/**', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: COMMIT, headers: CORS }));
}

/** Count canvas pixels close to an RGB hex colour. */
export async function pixelsNear(page, hex, tol = 40) {
  return page.$eval('#tree', (c, [hex, tol]) => {
    const [R, G, B] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - R) + Math.abs(d[i + 1] - G) + Math.abs(d[i + 2] - B) < tol) n++;
    return n;
  }, [hex, tol]);
}

/** Screen y (CSS px) of the pixels near `hex` in the canvas's middle column, top to bottom. */
export async function columnHits(page, hex, tol = 12) {
  return page.$eval('#tree', (c, [hex, tol]) => {
    const [R, G, B] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const x = Math.floor(c.width / 2), dpr = c.width / c.getBoundingClientRect().width;
    const d = c.getContext('2d').getImageData(x, 0, 1, c.height).data;
    const ys = [];
    for (let y = 0; y < c.height; y++) {
      const i = y * 4;
      if (Math.abs(d[i] - R) + Math.abs(d[i + 1] - G) + Math.abs(d[i + 2] - B) < tol) ys.push(y / dpr);
    }
    return { ys, mid: c.height / 2 / dpr };
  }, [hex, tol]);
}

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (buf) => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
/** A w×h PNG filled with one RGBA colour, e.g. [255, 0, 255, 255]. Stands in for a sprite sheet. */
export function solidPng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => rgba).flat())]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
