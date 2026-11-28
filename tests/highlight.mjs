// Highlight reel for showing the game to new players: a grown town, close-up shots with smooth camera moves and
// visible taps, captured frame by frame on a virtual clock so the video is smooth however slow the machine is.
// usage: node highlight.mjs   → tests/out/highlight/highlight.mp4 (needs ffmpeg with libx264)
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
import { serveGame, launch, OUT as OUTROOT } from './lib.mjs';
const OUT = path.join(OUTROOT, 'highlight'), FR = path.join(OUT, 'frames');
fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true });
const FPS = 30, DT = 1000 / FPS, VW_ = 1280, VH_ = 720, DSF = 1.5;
const HOOK = `window.__g={get S(){return S}, set S(v){S=v}, get HW(){return HW}, get VW(){return VW}, set VW(v){VW=v}, regen, interact, buildStep, collectRent, stockShop, collectShop, plant, harvest, plow, clearWild, addObj, removeObj, paintRoad, demolish, buyBlock, claimQuest, dailyGifts, resetNbDay, nbHelp, nbWorld, helpNeighbor, takeGift, popStats, decorBonus, expandCost, blockAvail, canPlace, connected, isBuilt, cropState, witherAfter, EV, buildable, hasView, hash2, starsOf, maxEnergy, xpNeed, shopSpeed, closeModal, closeSheet, goHome, visit, centerOn, cam, confetti, bootWorld, save, inMap, setMode, setGhost, confirmPlace, unlockFixed, startTrade, sendShip, buyShip, startOil, fixedTap, renderQuest, objTop, topZ, TYPES, CROPS, QUESTS, NEIGHBORS, N, NB, BLK, HOME_X, HOME_Y, RAIL_X, RAIL_Y0, MOVE_MS, P,
  setQuestMin(v){ questMin=v; hudCache.quest=null; renderQuest(); },
  t2s(x,y,z){ const p=P(x,y,z||0); return {x:(p[0]-cam.x)*cam.z+W/2, y:(p[1]-cam.y)*cam.z+H/2}; }};`;
await serveGame(8880, { hook: HOOK });
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: VW_, height: VH_ }, deviceScaleFactor: DSF });
const day0 = new Date(2026, 11, 1).getTime();
// Clock: while growing the town the bot sets the time; while filming, __step advances time, rAF and timers together.
await ctx.addInitScript(`(()=>{ let vt=${day0 + 8 * 3600000 - 60000}, pt=0, manual=false, cbs=[], timers=[];
  const rPerf=performance.now.bind(performance), rRAF=window.requestAnimationFrame.bind(window), rST=window.setTimeout.bind(window);
  Date.now=()=>vt; performance.now=()=>manual?pt:rPerf();
  window.requestAnimationFrame=cb=>manual?(cbs.push(cb),cbs.length):rRAF(cb);
  window.setTimeout=(fn,ms,...a)=>manual?(timers.push({at:vt+(ms||0),fn:()=>fn(...a)}),timers.length):rST(fn,ms,...a);
  window.__setTime=t=>{ vt=t; };
  window.__manual=()=>{ manual=true; pt=rPerf(); };
  window.__step=ms=>{ vt+=ms; pt+=ms; const due=timers.filter(t=>t.at<=vt); timers=timers.filter(t=>t.at>vt); for (const t of due) try{ t.fn(); }catch(e){}
    const c=cbs; cbs=[]; for (const f of c) f(pt); };
})();`);
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto('http://localhost:8880/'); await pg.waitForFunction(() => window.__g && __g.S);
await pg.evaluate(() => __g.closeModal()); await pg.addScriptTag({ path: new URL('./playtest/bot.js', import.meta.url).pathname });
const ev = (f, a) => pg.evaluate(f, a);

// ---------- 1. grow a town: 12 days of an active player ----------
const sessions = [8, 10, 12, 14, 16, 18, 20, 22].map(h => [h * 60, 15]);
for (let d = 0; d < 12; d++) for (let i = 0; i < sessions.length; i++) {
  const [st, len] = sessions[i], next = i + 1 < sessions.length ? sessions[i + 1][0] : sessions[0][0] + 1440;
  await ev(([b, st, len, gap]) => { for (let m = 0; m < len; m++) { __setTime(b + (st + m) * 60000); __bot.tick(len - m, gap); } __g.goHome(); }, [day0 + d * 86400000, st, len, next - st - len]);
}
console.log('town grown', JSON.stringify(await ev(() => __bot.stats())).slice(0, 140));

// ---------- 2. stage it: open the facilities, landmarks near the centre, lots to collect ----------
const stage = await ev(() => {
  const g = __g, S = g.S, T = g.TYPES, now = Date.now();
  __setTime(now + 3 * 3600000);
  S.level = Math.max(S.level, 24); S.coins = Math.max(S.coins, 400000); S.goods = Math.max(S.goods, 3000); S.energy = 60;
  for (const o of S.objs) if (T[o.t].cat === 'fixed'){ const bx = Math.floor((o.t === 'bridge' ? o.x - 1 : o.x) / 6), by = Math.floor(o.y / 6); S.owned[by * g.NB + bx] = true; }
  g.bootWorld();
  for (const k of ['station', 'harbor', 'oilrig', 'bridge']){ const o = S.objs.find(o => o.t === k); g.unlockFixed(g.HW.byId.get(o.id)); }
  const placeNear = k => { let sp = __bot.findSpot(k, false) || __bot.findSpot(k, true); if (!sp) return null; for (const o of sp.wild || []) g.clearWild(o); return g.addObj(k, sp.x, sp.y, { b: T[k].steps || 0 }); };
  const shows = ['ferris', 'clocktower', 'balloon', 'fountain', 'hospital', 'stadium'].map(placeNear).filter(Boolean).map(o => ({ t: o.t, x: o.x, y: o.y }));
  const t = Date.now();
  for (const o of S.objs){ const D = T[o.t]; if (!g.isBuilt(o)) continue; if (D.cat === 'house') o.r = t - 1000; if (D.cat === 'shop'){ o.s = 1; o.e = t - 1000; } }
  S.nb = { day: '', d: {} }; S.med = { day: '', n: 0 }; g.EV.next = t + 1e12; g.EV.thief = null; g.EV.patient = null;
  g.closeModal(); g.closeSheet(); g.confetti.length = 0; document.querySelectorAll('#toasts .toast').forEach(e => e.remove());
  g.setQuestMin(true);
  // tap ripples drawn over the map
  const c = document.createElement('canvas'); c.id = 'tapfx'; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4';
  document.getElementById('app').appendChild(c); window.__taps = [];
  window.__drawTaps = () => { const dpr = devicePixelRatio, W = innerWidth, H = innerHeight; if (c.width !== W * dpr){ c.width = W * dpr; c.height = H * dpr; }
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); const t = Date.now();
    window.__taps = window.__taps.filter(p => t - p.t0 < 650);
    for (const p of window.__taps){ const s = g.t2s(p.x, p.y, p.z), a = (t - p.t0) / 650;
      x.beginPath(); x.arc(s.x, s.y, 10 + a * 26, 0, Math.PI * 2); x.strokeStyle = `rgba(255,255,255,${(0.95 * (1 - a)).toFixed(2)})`; x.lineWidth = 4 * (1 - a) + 1; x.stroke();
      if (a < 0.35){ x.beginPath(); x.arc(s.x, s.y, 9 * (1 - a), 0, Math.PI * 2); x.fillStyle = 'rgba(255,255,255,.75)'; x.fill(); } } };
  window.__tapObj = (o, inVisit) => { const D = T[o.t]; window.__taps.push({ x: o.x + D.w / 2, y: o.y + D.h / 2, z: g.topZ(D) * 0.6, t0: Date.now() }); if (inVisit) g.helpNeighbor(o); else g.interact(o); };
  return { shows };
});
console.log('staged', JSON.stringify(stage));
await ev(() => window.__manual()); await pg.waitForTimeout(400);

// ---------- 3. film ----------
let frameNo = 0;
const ease = k => k * k * (3 - 2 * k);
// one shot: n frames; cam(k) gives [x, y, z] in tiles for k in 0..1; act(i) runs page code before frame i is drawn
async function shot(seconds, cam, act) {
  const n = Math.round(seconds * FPS);
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? i / (n - 1) : 0, c = await cam(k, i);
    await ev(([c, dt]) => { const p = __g.P(c[0], c[1]); __g.cam.x = p[0]; __g.cam.y = p[1]; __g.cam.z = c[2]; __step(dt); window.__drawTaps(); }, [c, DT]);
    if (act) await act(i, n);
    await pg.screenshot({ path: path.join(FR, `f${String(frameNo++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 });
  }
}
const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * ease(k));
const info = await ev(() => { const g = __g, S = g.S, T = g.TYPES, H = [g.HOME_X, g.HOME_Y];
  const d = o => Math.hypot(o.x - H[0], o.y - H[1]);
  const lowView = S.objs.filter(o => T[o.t].low && g.isBuilt(o) && g.hasView(T[o.t], o.x, o.y)).sort((a, b) => d(a) - d(b))[0];
  const fx = k => { const o = S.objs.find(o => o.t === k); return { id: o.id, x: o.x, y: o.y }; };
  return { lowView: lowView && { x: lowView.x, y: lowView.y }, station: fx('station'), harbor: fx('harbor'), oilrig: fx('oilrig'), home: H }; });
const H = info.home;

// 1) opening: from the waterfront villas towards the centre
const a0 = info.lowView ? [info.lowView.x + 1.5, info.lowView.y + 1.5] : [H[0] + 6, H[1] + 4];
await shot(6, k => [...lerp([...a0, 1.2], [H[0], H[1], 1.0], k)]);

// 2) collect: tap a row of ready houses and shops
const ready = await ev(([cx, cy]) => { const g = __g, T = g.TYPES, t = Date.now();
  return g.S.objs.filter(o => { const D = T[o.t]; return g.isBuilt(o) && (D.cat === 'house' && t >= o.r || D.cat === 'shop' && o.s && t >= o.e) && Math.abs(o.x + 1 - cx) < 7 && Math.abs(o.y + 1 - cy) < 5; })
    .map(o => ({ id: o.id, s: (o.x - o.y) })).sort((a, b) => a.s - b.s).map(o => o.id); }, [H[0] + 1, H[1] + 2]);
await shot(6.5, k => [H[0] + 1 + k * 1.2, H[1] + 2 - k * 0.6, 1.08], async i => { if (i >= 10 && (i - 10) % 12 === 0) { const id = ready[(i - 10) / 12]; if (id) await ev(id => window.__tapObj(__g.HW.byId.get(id)), id); } });

// 3) build a villa by the water: the ghost slides in, place it, build it, level up
const spot = await ev(() => { const sp = __bot.findSpot('villa', true); if (sp) for (const o of sp.wild || []) __g.clearWild(o); return sp && { x: sp.x, y: sp.y }; });
if (spot) {
  let vid = null;
  await shot(8, k => [spot.x + 1.5 - (1 - ease(Math.min(1, k * 3))) * 1.2, spot.y + 1.5, 1.28], async i => {
    if (i === 0) await ev(() => __g.setMode('place', { t: 'villa' }));
    if (i < 36) await ev(([x, y, k]) => __g.setGhost({ x: Math.round(x + 1 - (1 - k) * 4), y: y + 1 }), [spot.x, spot.y, i / 35]);
    if (i === 42) vid = await ev(() => { __g.S.coins += 10000; const n = __g.S.objs.length; __g.confirmPlace(); const o = __g.S.objs[n]; if (!o) return null; window.__taps.push({ x: o.x + 1.5, y: o.y + 1.5, z: 0, t0: Date.now() }); return o.id; });
    if (vid && i >= 60 && (i - 60) % 11 === 0 && i <= 60 + 11 * 5) await ev(([id, last]) => { const o = __g.HW.byId.get(id); if (last){ __g.S.level = 23; __g.S.xp = __g.xpNeed(23) - 2; } window.__tapObj(o); }, [vid, i === 60 + 11 * 5]);
    if (i === 60 + 11 * 5 + 40) await ev(() => __g.closeModal());
  });
  await ev(() => { __g.closeModal(); __g.confetti.length = 0; });
}

// 4) the train pulls out and disappears into the mountain tunnel
const tr = await ev(() => { const g = __g, o = g.HW.byId.get(g.S.objs.find(o => o.t === 'station').id); g.startTrade(o, 's1');
  const PY = o.y + 0.15, OUT = g.RAIL_Y0 - 2.71 - 0.6, d = PY - OUT, pEnd = (PY - g.RAIL_Y0 + 2.2) / d, now = Date.now(), tt = o.trains[o.trains.length - 1] || o.trains.find(Boolean);
  const i = o.trains.findIndex(t => t && t.k === 's1'); o.trains[i].t0 = now - (pEnd * g.MOVE_MS - 6500); document.querySelectorAll('#toasts .toast').forEach(e => e.remove());
  return { PY, d, t0: o.trains[i].t0, ms: g.MOVE_MS, rx: g.RAIL_X, ry0: g.RAIL_Y0 }; });
await shot(6.5, async (k, i) => { const now = await ev(() => Date.now()); const y0 = tr.PY - Math.min(1, (now - tr.t0) / tr.ms) * tr.d; const yc = Math.max(tr.ry0 + 2.5, y0 + 1.4); return [tr.rx + 0.5, yc, 1.25]; });

// 5) the harbour: two cargo ships leave, one comes back and is unloaded
const hb = info.harbor;
await ev(() => { const g = __g, o = g.HW.byId.get(g.S.objs.find(o => o.t === 'harbor').id); g.buyShip(o); g.buyShip(o); const now = Date.now();
  g.sendShip(o, 'near'); g.sendShip(o, 'mid'); o.ships[0].t0 = now - 2500; o.ships[1].t0 = now - 7000;
  o.ships[2] = { k: 'near', at: now - 1000, t0: now - 1800000 - 1000 }; g.closeSheet(); document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); });
await shot(6.5, k => [hb.x + 1.5 + k * 1.2, hb.y + 4.2 + k * 1.8, 1.12], async i => { if (i === 120) await ev(() => window.__tapObj(__g.HW.byId.get(__g.S.objs.find(o => o.t === 'harbor').id))); });

// 6) the oil rig at work
const oil = info.oilrig;
await ev(() => { const g = __g, o = g.HW.byId.get(g.S.objs.find(o => o.t === 'oilrig').id); g.startOil(o, 'j4'); g.closeSheet(); document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); });
await shot(3.5, k => [oil.x + 1 - k * 0.6, oil.y + 0.2 - k * 0.4, 1.3 + k * 0.1]);

// 7) a thief! tap it before it runs off; then a sick resident to treat
const ev2 = await ev(([cx, cy]) => { const g = __g, T = g.TYPES, t = Date.now();
  const near = g.S.objs.filter(o => g.isBuilt(o) && (T[o.t].cat === 'house' || T[o.t].cat === 'shop') && Math.abs(o.x - cx) < 6 && Math.abs(o.y - cy) < 6);
  const th = near.find(o => T[o.t].cat === 'shop') || near[0], pa = near.find(o => T[o.t].cat === 'house' && o !== th);
  g.EV.thief = { id: th.id, until: t + 3600000 }; g.EV.patient = pa ? { id: pa.id, until: t + 3600000 } : null;
  for (const o of [th, pa]) if (o){ if (T[o.t].cat === 'house') o.r = t + 1e9; else { o.s = 1; o.e = t + 1e9; } }
  return { th: { id: th.id, x: th.x, y: th.y }, pa: pa && { id: pa.id, x: pa.x, y: pa.y } }; }, [H[0] - 2, H[1] + 1]);
await shot(4, k => [ev2.th.x + 1, ev2.th.y + 1, 1.35], async i => { if (i === 70) await ev(id => window.__tapObj(__g.HW.byId.get(id)), ev2.th.id); });
if (ev2.pa) await shot(3.5, k => [ev2.pa.x + 1, ev2.pa.y + 1, 1.35], async i => { if (i === 45) await ev(id => window.__tapObj(__g.HW.byId.get(id)), ev2.pa.id); });
await ev(() => document.querySelectorAll('#toasts .toast').forEach(e => e.remove()));

// 8) visit a friend and help out where the hearts are
const hearts = await ev(() => { __g.visit('zhen'); const h = __g.nbHelp(__g.VW.nb.id); return h.targets.map(id => { const o = __g.VW.byId.get(id); return { id, x: o.x, y: o.y }; }); });
const hc = hearts.reduce((a, o) => [a[0] + o.x / hearts.length, a[1] + o.y / hearts.length], [0, 0]);
await shot(6.5, k => [hc[0] + 1 - k * 0.8, hc[1] + 1 - k * 0.4, 1.0], async i => { if (i >= 30 && (i - 30) % 22 === 0) { const h = hearts[(i - 30) / 22]; if (h) await ev(id => window.__tapObj(__g.VW.byId.get(id), true), h.id); } });
await ev(() => { __g.goHome(); document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); });

// 9) finale: the landmarks, then a gentle pull back over the town (not too far)
const fw = stage.shows.find(s => s.t === 'ferris') || { x: H[0], y: H[1] };
await shot(7, k => [...lerp([fw.x + 1.5, fw.y + 1.5, 1.3], [H[0] + 0.5, H[1] + 0.5, 0.72], k)]);

console.log('frames', frameNo, 'errors', errs.length ? errs.slice(0, 3) : 'none');
await browser.close();
// ---------- 4. encode: fade in and out, then a short end card ----------
const mp4 = path.join(OUT, 'highlight.mp4');
const dur = frameNo / FPS;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(FR, 'f%05d.jpg'),
  '-vf', `fade=t=in:st=0:d=0.6,fade=t=out:st=${(dur - 0.8).toFixed(2)}:d=0.8,format=yuv420p`, '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-movflags', '+faststart', mp4]);
console.log('video', mp4, dur.toFixed(1) + 's');
process.exit(0);
