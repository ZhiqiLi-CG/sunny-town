// Gallery: every building and decoration laid out in rows, screenshotted close up (for checking the art).
// usage: node gallery.mjs   → tests/out/gallery/*.png
import fs from 'fs'; import path from 'path';
import { serveGame, launch, OUT as OUTROOT } from './lib.mjs';
const OUT = path.join(OUTROOT, 'gallery'); fs.mkdirSync(OUT, { recursive: true });
const HOOK = "window.__g={get S(){return S}, get HW(){return HW}, TYPES, addObj, bootWorld, centerOn, cam, closeModal, buildable};";
await serveGame(8860, { hook: HOOK });
const browser = await launch();
const pg = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto('http://localhost:8860/'); await pg.waitForFunction(() => window.__g && __g.S);
const groups = await pg.evaluate(() => {
  __g.closeModal(); const S = __g.S, T = __g.TYPES;
  S.owned = S.owned.map(() => true); S.level = 30;
  S.objs = S.objs.filter(o => T[o.t].cat === 'fixed');
  const cats = [['house'], ['shop'], ['public'], ['decor', 'landmark']], out = [];
  let y0 = 8;
  for (const cs of cats) {
    const ks = Object.keys(T).filter(k => cs.includes(T[k].cat) && T[k].cost);
    let x = 7, y = y0, rowH = 0; const start = [x, y];
    for (const k of ks) { const D = T[k];
      if (x + D.w > 40) { x = 7; y += rowH + 2; rowH = 0; }
      for (let i = 0; i < D.w; i++) if (!S.objs.some(o => o.t === 'road' && o.x === x + i && o.y === y + D.h)) S.objs.push({ id: S.nid++, t: 'road', x: x + i, y: y + D.h, b: 0 });
      S.objs.push({ id: S.nid++, t: k, x, y, b: D.steps || 0, r: Date.now() + 1e9, s: 1, e: Date.now() + 1e9 });
      x += D.w + 1; rowH = Math.max(rowH, D.h + 1); }
    out.push({ cat: cs.join('+'), x0: start[0], y0: start[1], y1: y + rowH }); y0 = y + rowH + 3;
  }
  __g.bootWorld(); return out; });
for (const g of groups) {
  const cy = (g.y0 + g.y1) / 2;
  await pg.evaluate(([x, y]) => { __g.centerOn(x, y); __g.cam.z = 1.05; }, [23, cy]); await pg.waitForTimeout(600);
  await pg.screenshot({ path: path.join(OUT, `${g.cat}.png`) });
}
console.log('groups', JSON.stringify(groups), 'errors', errs.length ? errs : 'none');
await browser.close(); process.exit(0);
