/**
 * Static server for the Arena live preview (binds 0.0.0.0:8080).
 * Serves .rendercheck/out/ — live.html (interactive app) at /, render gallery at /gallery.
 * Same-origin only: the bundle calls no external hosts (demo mode, local fixtures).
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./out/', import.meta.url));
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.json': 'application/json'
};

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent((req.url ?? '/').split('?')[0]);
    if (path === '/') path = '/live.html';
    if (path === '/gallery') path = '/index.html';
    const safe = normalize(path).replace(/^(\.\.[/\\])+/, '');
    const file = join(root, safe);
    if (!file.startsWith(root)) {
      res.writeHead(403).end('forbidden');
      return;
    }
    const body = await readFile(file);
    // The preview URL is fixed, so the browser and any intermediary must re-fetch on every
    // load — otherwise an owner sees the previous build after a redesign ships.
    res.writeHead(200, {
      'content-type': mime[extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-store, no-cache, must-revalidate, max-age=0',
      pragma: 'no-cache',
      expires: '0'
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end('not found');
  }
}).listen(8080, '0.0.0.0', () => {
  console.log('CaterCube live preview serving on 0.0.0.0:8080 (/, /gallery)');
});
