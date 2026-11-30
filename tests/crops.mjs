// Crop sheets (for checking the art): every crop's field at each growth stage and withered, the seed icons, a town
// view at normal zoom with ripe fields among growing ones, and the seed-picking sheet.
// usage: [S=2] node crops.mjs   → tests/out/crops/fields_<n>.png, town.png, seeds.png
import fs from 'fs'; import path from 'path';
import { serveGame, launch, port, OUT as OUTROOT } from './lib.mjs';
const OUT = path.join(OUTROOT, 'crops'); fs.mkdirSync(OUT, { recursive: true });
const HOOK = `window.__c={get S(){return S}, get HW(){return HW}, CROPS, TYPES, addObj, bootWorld, centerOn, cam, closeModal, openSeeds, canPlace, floats,
sheet(keys, S){   // one row per crop: stages 0..3, then withered; then its seed icon
  const cw=150, ch=124, lw=86, c=document.createElement('canvas'); c.width=(lw+cw*5+110)*S; c.height=(ch*keys.length+26)*S;
  const keep=ctx; ctx=c.getContext('2d'); ctx.fillStyle='#8FCB6B'; ctx.fillRect(0,0,c.width,c.height); ctx.lineJoin='round';
  ctx.setTransform(S,0,0,S,0,0); ctx.fillStyle='#24342A'; ctx.font='bold 13px sans-serif'; ['发芽','生长','快熟了','成熟','枯萎','种子图标'].forEach((t,i)=>ctx.fillText(t,lw+i*cw+cw/2-16,17));
  const icons=[]; keys.forEach((k,r)=>{ const C=CROPS[k];
    for (let st=0; st<5; st++){ ctx.setTransform(S,0,0,S,(lw+st*cw+cw/2)*S,(26+r*ch+40)*S); farmField(0,0,k,st<4?st:0,st===4); }
    ctx.setTransform(S,0,0,S,0,(26+r*ch)*S); ctx.fillStyle='#24342A'; ctx.font='bold 14px sans-serif'; ctx.fillText(C.name,8,54); ctx.font='12px sans-serif'; ctx.fillText(C.lv+' 级 · '+fmtTime(C.t),8,72);
    icons.push([cropIconURL(k), lw+5*cw+14, 26+r*ch+22]); });
  ctx=keep; return {url:c.toDataURL('image/png'), icons, S};
}};`;
await serveGame(port(8864), { hook: HOOK });
const browser = await launch();
const pg = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto(`http://localhost:${port(8864)}/`); await pg.waitForFunction(() => window.__c && __c.S);
const keys = await pg.evaluate(() => Object.keys(__c.CROPS)), S = +(process.env.S || 2);
for (let i = 0; i < keys.length; i += 9) {   // fields: draw the sheet, then paste the seed icons onto it
  const url = await pg.evaluate(async ([k, S]) => { const r = __c.sheet(k, S), img = new Image(); img.src = r.url; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    for (const [u, px, py] of r.icons) { const im = new Image(); im.src = u; await im.decode(); x.drawImage(im, px * S, py * S, 72 * S, 72 * S); }
    return c.toDataURL('image/png'); }, [keys.slice(i, i + 9), S]);
  const f = path.join(OUT, `fields_${i / 9 + 1}.png`); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(f);
}
// a town view at normal zoom (cam.z 1): a block of ripe fields of every crop, growing ones in front, withered at the back
await pg.evaluate(() => { __c.closeModal(); const S = __c.S, now = Date.now(), ks = Object.keys(__c.CROPS); S.owned = S.owned.map(() => true); S.level = 30;
  S.objs = S.objs.filter(o => ['fixed', 'special'].includes(__c.TYPES[o.t].cat)); __c.bootWorld();
  const W = 6, H = 7, fits = (x0, y0) => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!__c.canPlace(__c.HW, 'farm', x0 + 2 * i, y0 + 2 * j)) return false; return true; };
  let at = null; for (let d = 0; d < 30 && !at; d++) for (let y0 = 40 - d; y0 <= 40 + d && !at; y0++) for (let x0 = 40 - d; x0 <= 40 + d && !at; x0++) if (fits(x0, y0)) at = [x0, y0];
  const put = (i, j, k, f) => __c.addObj('farm', at[0] + 2 * i, at[1] + 2 * j, { c: k, p: now - __c.CROPS[k].t * 1000 * f });
  ks.slice(0, 6).forEach((k, i) => put(i, 0, k, Math.max(3, 1 + 7200 / __c.CROPS[k].t) + 0.1));   // withered
  ks.forEach((k, i) => put(i % 6, 1 + Math.floor(i / 6), k, 1.05));
  ks.forEach((k, i) => put(i % 6, 4 + Math.floor(i / 6), k, [0.1, 0.3, 0.8][(i + Math.floor(i / 6)) % 3]));
  __c.floats.length = 0; __c.centerOn(at[0] + 6, at[1] + 6); __c.cam.z = 1; });
await pg.waitForTimeout(600); await pg.screenshot({ path: path.join(OUT, 'town.png') }); console.log(path.join(OUT, 'town.png'));
// the seed sheet at level 12 (some crops still locked), tall enough to show the whole list
await pg.setViewportSize({ width: 1280, height: 2400 });
await pg.evaluate(() => { const S = __c.S; S.level = 12; S.coins = 5000; __c.openSeeds(S.objs.find(o => o.t === 'farm')); document.getElementById('sheet').style.maxHeight = 'none'; });
await pg.waitForTimeout(400); await (await pg.$('#sheet')).screenshot({ path: path.join(OUT, 'seeds.png') }); console.log(path.join(OUT, 'seeds.png'));
console.log('errors', errs.length ? errs : 'none');
await browser.close(); process.exit(errs.length ? 1 : 0);
