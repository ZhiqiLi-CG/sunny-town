// Gallery: every building and decoration laid out in rows, screenshotted close up (for checking the art).
// usage: node gallery.mjs   → tests/out/gallery/*.png
import fs from 'fs'; import path from 'path';
import { serveGame, launch, port, OUT as OUTROOT } from './lib.mjs';
const OUT = path.join(OUTROOT, 'gallery'); fs.mkdirSync(OUT, { recursive: true });
const HOOK = "window.__g={get S(){return S}, get HW(){return HW}, TYPES, addObj, bootWorld, centerOn, cam, closeModal, buildable};";
await serveGame(port(8860), { hook: HOOK });
const browser = await launch();
const pg = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto(`http://localhost:${port(8860)}/`); await pg.waitForFunction(() => window.__g && __g.S);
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
// close-up of every building, then one contact sheet per category (needs ffmpeg for the sheet)
const list = await pg.evaluate(() => __g.S.objs.filter(o => !['road', 'station', 'harbor', 'oilrig', 'bridge'].includes(o.t)).map(o => ({ t: o.t, x: o.x, y: o.y, w: __g.TYPES[o.t].w, h: __g.TYPES[o.t].h, cat: __g.TYPES[o.t].cat })));
fs.rmSync(path.join(OUT, 'one'), { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, 'one'), { recursive: true });
let i = 0;
for (const b of list) {
  const z = b.w >= 3 ? 1.5 : 2.0;
  await pg.evaluate(([x, y, z]) => { __g.centerOn(x, y); __g.cam.z = z; }, [b.x + b.w / 2, b.y + b.h / 2, z]); await pg.waitForTimeout(120);
  await pg.screenshot({ path: path.join(OUT, 'one', `${b.cat}_${String(i++).padStart(2, '0')}_${b.t}.png`), clip: { x: 1400 / 2 - 210, y: 860 / 2 - 300, width: 420, height: 420 } });
}
console.log('buildings', list.length, 'errors', errs.length ? errs : 'none');
await browser.close(); process.exit(0);
