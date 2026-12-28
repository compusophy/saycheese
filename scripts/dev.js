/** The game on this computer: npm run dev. "npm run dev -- --fake" plays without any model, "npm run dev -- --plan" on a claude plan instead of API credits. */
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

// keeps saved games readable after a restart
const kept = fileURLToPath(new URL('../runs/dev-secret', import.meta.url));
if (!existsSync(kept)) { mkdirSync(fileURLToPath(new URL('../runs/', import.meta.url)), { recursive: true }); writeFileSync(kept, randomBytes(32).toString('hex')); }
process.env.GAME_SECRET ||= readFileSync(kept, 'utf8');
if (process.argv.includes('--fake')) (await import('../core/model.js')).use((await import('../test/fake.js')).fake);
if (process.argv.includes('--plan')) await (await import('../core/plan.js')).onPlan(true);
const { POST } = await import('../api/game.js');
const { GET } = await import('../api/board.js');
const root = fileURLToPath(new URL('../public/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.pdf': 'application/pdf' };
const port = Number(process.env.PORT) || 4173;

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/api/game' && req.method === 'POST') {
      const parts = [];
      for await (const p of req) parts.push(p);
      const out = await POST(new Request('http://localhost/api/game', { method: 'POST', body: Buffer.concat(parts) }));
      res.writeHead(out.status, { 'content-type': 'application/json' }).end(await out.text());
      return;
    }
    if (pathname === '/api/board') { const out = await GET(); res.writeHead(out.status, { 'content-type': 'application/json' }).end(await out.text()); return; }
    const page = pathname === '/' ? 'index.html' : ['/paper', '/board'].includes(pathname) ? `${pathname.slice(1)}.html` : decodeURIComponent(pathname);
    const file = normalize(join(root, page));
    if (!file.startsWith(root)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
