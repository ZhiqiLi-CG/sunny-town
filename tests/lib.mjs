// Shared helpers for the browser tests: repo root, a static server for the game, and a headless Chromium.
import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os'; import { fileURLToPath } from 'url';
import { chromium } from 'playwright-core';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = path.join(ROOT, 'tests', 'out');
// PORT_OFFSET=100 node features.test.mjs moves every test server up by 100, so two copies of the repo can test at once
export const port = n => n + (+process.env.PORT_OFFSET || 0);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.sql': 'text/plain' };
export const contentType = f => TYPES[path.extname(f)] || 'application/octet-stream';
// Serve the game. hook: JS inserted just before start() (exposes internals to the test); config: replaces config.js;
// noSW: hide sw.js so a test page is never controlled by a cached service worker.
export function serveGame(port, { hook = '', config = 'window.SUNNY_CONFIG={};', noSW = true, extra } = {}) {
  return new Promise(ok => http.createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    if (extra && await extra(req, res, p)) return;
    if (p === '/config.js' && config != null) { res.writeHead(200, { 'content-type': TYPES['.js'] }); return res.end(config); }
    if (p === '/sw.js' && noSW) { res.writeHead(404); return res.end(); }
    const f = path.join(ROOT, path.normalize(p));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    let body = fs.readFileSync(f); if (p === '/index.html' && hook) body = body.toString().replace('\nstart();\n', '\n' + hook + '\nstart();\n');
    res.writeHead(200, { 'content-type': contentType(f), 'cache-control': 'no-store' }); res.end(body);
  }).listen(port, ok));
}
// Headless Chromium: CHROME_PATH if set, else any browser Playwright has downloaded (npx playwright install chromium).
export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const base = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (!fs.existsSync(base)) return undefined;
  for (const d of fs.readdirSync(base).sort().reverse()) for (const rel of ['chrome-linux/headless_shell', 'chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/chrome', 'chrome-headless-shell']) {
    const dir = path.join(base, d); if (!fs.existsSync(dir)) continue;
    for (const sub of [rel, ...fs.readdirSync(dir).map(x => path.join(x, path.basename(rel)))]) { const f = path.join(dir, sub); if (fs.existsSync(f) && fs.statSync(f).isFile()) return f; } }
  return undefined;
}
export const launch = () => chromium.launch({ executablePath: findChrome(), args: ['--no-sandbox'] });
export function checker() { let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } }; ok.done = () => { console.log(`PASS ${pass} FAIL ${fail}`); return fail; }; return ok; }
