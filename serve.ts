// serve.ts — tiny static server for local play-testing (Node 22, stdlib only).
// Serves game/ at / and screenshots at /screenshots. Run: `node serve.ts`
// then open http://localhost:8080 in desktop Chrome. Nothing here is part
// of the entry the grader runs — main.ts is the entrypoint.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, 'game');
const shots = join(here, 'screenshots');
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const server = createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let file = url === '/' ? join(root, 'index.html') : join(root, url);
  if (url.startsWith('/screenshots/')) file = join(shots, url.slice(13));
  if (!existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});

server.listen(8080, () => console.log('KESTREL-09 at http://localhost:8080'));
