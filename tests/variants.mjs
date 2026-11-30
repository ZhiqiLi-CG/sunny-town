// Variant sheets: every building type drawn in all its shape/colour variants side by side (for checking the art).
// usage: [S=2] [STARS=2|3] node variants.mjs [type ...]   → tests/out/variants/<cat>.png (one row per type, one column per variant)
import fs from 'fs'; import path from 'path';
import { serveGame, launch, port, OUT as OUTROOT } from './lib.mjs';
const OUT = path.join(OUTROOT, 'variants'); fs.mkdirSync(OUT, { recursive: true });
const HOOK = `window.__v={TYPES, VARIANTS, sheet(keys, S, STARS){
  const cw=230, ch=250, c=document.createElement('canvas'); c.width=cw*VARIANTS*S; c.height=ch*keys.length*S;
  const keep=ctx; ctx=c.getContext('2d'); ctx.fillStyle='#8FCB6B'; ctx.fillRect(0,0,c.width,c.height); ctx.lineJoin='round';
  keys.forEach((k,r)=>{ const T=TYPES[k], s=T.w>=3?0.85:1;
    for (let v=0; v<VARIANTS; v++){
      ctx.setTransform(S*s,0,0,S*s,(v*cw+cw/2)*S,(r*ch+ch*0.78)*S); ctx.translate(-((T.w-T.h)*16),-((T.w+T.h)*8));
      drawArt(T,0,0,0,v,false,STARS); drawArt(T,0,0,1,v,true,STARS);
    }
    ctx.setTransform(S,0,0,S,0,r*ch*S); ctx.fillStyle='#24342A'; ctx.font='bold 16px sans-serif'; ctx.fillText(T.name+' '+k,8,20);
  });
  ctx=keep; return c.toDataURL('image/png');
}};`;
await serveGame(port(8862), { hook: HOOK });
const browser = await launch();
const pg = await (await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto(`http://localhost:${port(8862)}/`); await pg.waitForFunction(() => window.__v);
const only = process.argv.slice(2);
const groups = await pg.evaluate((only) => {
  const T = __v.TYPES, out = {};
  for (const k of Object.keys(T)) if (T[k].art && T[k].cost && (!only.length || only.includes(k))) (out[T[k].cat] ||= []).push(k);
  return out; }, only);
for (const [cat, keys] of Object.entries(groups)) {
  for (let i = 0; i < keys.length; i += 6) {
    const url = await pg.evaluate(([k, S, ST]) => __v.sheet(k, S, ST), [keys.slice(i, i + 6), +(process.env.S || 1), +(process.env.STARS || 1)]);
    const f = path.join(OUT, `${cat}${i ? '_' + i / 6 : ''}.png`); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(f);
  }
}
console.log('errors', errs.length ? errs : 'none');
await browser.close(); process.exit(0);
