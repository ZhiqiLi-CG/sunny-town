// Frame time on a grown town: the bot plays N days on a fast clock, then we time real frames at two zoom levels.
// usage: node perf.mjs [days] [--throttle 4] [--profile] [--paths 200]   (--throttle N slows the CPU N times, like a mid-range phone;
// --paths N buys all the land and lays up to N footpath tiles out from the roads over it before timing)
import fs from 'fs'; import path from 'path';
import { serveGame, launch, port, OUT as OUTROOT } from './lib.mjs';
const DAYS = +(process.argv[2] || 10), OUT = path.join(OUTROOT, 'perf'); fs.mkdirSync(OUT, { recursive: true });
const HOOK = `window.__g={get S(){return S}, get HW(){return HW}, get VW(){return VW}, set VW(v){VW=v}, regen, interact, buildStep, collectRent, stockShop, collectShop, plant, harvest, plow, clearWild, addObj, removeObj, paintRoad, demolish, buyBlock, claimQuest, dailyGifts, resetNbDay, nbHelp, nbWorld, helpNeighbor, takeGift, popStats, decorBonus, expandCost, blockAvail, canPlace, connected, isBuilt, cropState, witherAfter, EV, buildable, ...(typeof tapCase==='function'?{tapCase, tickEvents, startUpgrade, upgradeStep}:{}), ...(typeof collectMake==='function'?{collectMake, makeReady}:{}), ...(typeof collectTeams==='function'?{EXPD, COLLECTIONS, MATERIALS, campLv, campTeams, regionLock, sendTeam, collectTeams, campUpgrade, campStep, redeemSet, colReady, matsMissing}:{}), starsOf, maxEnergy, xpNeed, shopSpeed, closeModal, closeSheet, goHome, ...(typeof hasView==='function'?{hasView}:{}), hash2, centerOn, cam, confetti, bootWorld, save, inMap, TYPES, CROPS, QUESTS, NEIGHBORS, N, NB, BLK, HOME_X, HOME_Y};`;
await serveGame(port(8870), { hook: HOOK });
const browser = await launch(); const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const day0 = new Date(2026, 11, 1).getTime();
await ctx.addInitScript(`(()=>{ const rn=Date.now.bind(Date); let off=0; Date.now=()=>rn()+off; window.__setTime=t=>{ off=t-rn(); }; })();`);
const pg = await ctx.newPage();
const thr = process.argv.includes('--throttle') ? +process.argv[process.argv.indexOf('--throttle') + 1] : 1;
if (thr > 1){ const cdp = await ctx.newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate: thr }); }
{ const t0 = Date.now(); await pg.goto(`http://localhost:${port(8870)}/`); await pg.waitForFunction(() => window.__g && __g.S && document.querySelector('#coins').textContent !== '');
  const nav = await pg.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), now: Math.round(performance.now()) }; });
  console.log(`load: DOMContentLoaded ${nav.dcl} ms, game ready ${nav.now} ms (cpu x${thr})`); }
await pg.evaluate(() => __g.closeModal()); await pg.addScriptTag({ path: new URL('./playtest/bot.js', import.meta.url).pathname });
const sessions = [8, 10, 12, 14, 16, 18, 20, 22].map(h => [h * 60, 15]);
for (let d = 0; d < DAYS; d++) for (let i = 0; i < sessions.length; i++) {
  const [st, len] = sessions[i], next = i + 1 < sessions.length ? sessions[i + 1][0] : sessions[0][0] + 1440;
  await pg.evaluate(([b, st, len, gap]) => { for (let m = 0; m < len; m++) { __setTime(b + (st + m) * 60000); __bot.tick(len - m, gap); } __g.goHome(); }, [day0 + d * 86400000, st, len, next - st - len]);
}
const NP = process.argv.includes('--paths') ? +process.argv[process.argv.indexOf('--paths') + 1] : 0;
if (NP) await pg.evaluate(n => { const g = __g; g.S.owned = g.S.owned.map(() => true); g.bootWorld(); g.closeModal();
  const w = g.HW, N = g.N, q = [], seen = new Uint8Array(N * N); let laid = 0;   // spread out from the roads
  for (const o of w.roads) { q.push(o.y * N + o.x); seen[o.y * N + o.x] = 1; }
  for (let h = 0; h < q.length && laid < n; h++) { const k = q[h], x = k % N, y = (k - x) / N;
    for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (laid >= n || !g.inMap(X, Y) || seen[Y * N + X]) continue; seen[Y * N + X] = 1;
      if (!w.owned(X, Y) || !g.buildable(X, Y) || w.grid[Y * N + X]) continue; g.addObj('path', X, Y, { v: laid % 3 }); laid++; q.push(Y * N + X); } } }, NP);
const stats = await pg.evaluate(() => ({ objs: __g.S.objs.length, buildings: __g.S.objs.filter(o => !['road', 'path', 'wild', 'rock'].includes(o.t)).length, pop: __g.popStats().pop, roads: __g.HW.roads.length, ...(__g.HW.paths ? { paths: __g.HW.paths.length } : {}), ...(__g.TYPES.camp ? { camps: __g.S.objs.filter(o => __g.TYPES[o.t].expd).length, explore: __g.S.objs.filter(o => ['icepalace', 'cascade', 'moonspring', 'pirateship', 'sundial'].includes(o.t)).length } : {}) }));
for (const [name, z] of [['near', 1.0], ['far', 0.3]]) {
  await pg.evaluate(z => { __g.closeModal(); __g.centerOn(z > 0.5 ? __g.HOME_X : 33, z > 0.5 ? __g.HOME_Y : 32); __g.cam.z = z; }, z);
  await pg.waitForTimeout(1500);   // let sprites fill the cache
  const ms = await pg.evaluate(() => new Promise(ok => { const ts = []; let last = performance.now(); const f = now => { ts.push(now - last); last = now; if (ts.length < 120) requestAnimationFrame(f); else ok(ts); }; requestAnimationFrame(f); }));
  ms.sort((a, b) => a - b); console.log(name, `median ${ms[60].toFixed(1)} ms  p90 ${ms[108].toFixed(1)} ms`);
  await pg.screenshot({ path: path.join(OUT, `${name}.png`) });
}
if (process.argv.includes('--profile')) {   // which functions take the time (self time, sampled)
  const cdp = await ctx.newCDPSession(pg); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
  await pg.waitForTimeout(3000); const { profile } = await cdp.send('Profiler.stop');
  const self = {}; const dt = (profile.endTime - profile.startTime) / profile.samples.length; const byId = new Map(profile.nodes.map(n => [n.id, n]));
  for (const id of profile.samples) { const n = byId.get(id); const k = n.callFrame.functionName || '(' + n.callFrame.url.split('/').pop() + ')'; self[k] = (self[k] || 0) + dt; }
  const tot = Object.values(self).reduce((a, b) => a + b, 0);
  console.log(Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${(100 * v / tot).toFixed(1)}%`).join(' | '));
}
console.log('town', JSON.stringify(stats)); await browser.close(); process.exit(0);
