// Minimal static file server for tools/ — used by scripts/serve.sh and the E2E webServer.
// Runs inside Docker only. Usage: node scripts/static-server.mjs <port>
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const ROOT = normalize(join(import.meta.dirname, '..', 'tools'));
const port = Number(process.argv[2]);
if (!Number.isInteger(port) || port < 1024 || port > 65535) { console.error('port must be 1024-65535'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const path = normalize(join(ROOT, decodeURIComponent(url.pathname)));
  if (path !== ROOT && !path.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
  // a folder without its trailing slash ("/tree"): redirect, so the page's relative imports resolve
  if (!url.pathname.endsWith('/') && (await stat(path).catch(() => null))?.isDirectory()) {
    res.writeHead(301, { location: url.pathname + '/' + url.search }).end(); return;
  }
  // resolve the real file first: the type must come from it ("/tree/" → index.html → text/html)
  const file = path.endsWith(sep) || path === ROOT ? join(path, 'index.html') : path;
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('not found'); }
}).listen(port, '0.0.0.0', () => console.log(`serving ${ROOT} on :${port}`));
