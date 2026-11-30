// Buildings, services, events, terrain and the fixed facilities, through the real game code with a debug hook.
// Functional + visual test of the new buildings and systems (offline build, virtual clock, debug hook).
import fs from 'fs'; import path from 'path';
import { serveGame, launch, port, OUT as OUTROOT } from './lib.mjs';
const PORT = port(8820), OUT = path.join(OUTROOT, 'features');
fs.mkdirSync(OUT, { recursive: true });
const HOOK = `window.__g={get S(){return S}, set S(v){S=v}, get HW(){return HW}, get VW(){return VW}, EV, ROUTES, TRADES, RAIL_X, RAIL_Y0, OIL_JOBS, QUESTS, TYPES, TERR, buildable, WATER_DIST, hasView, viewBonus, servicesOf, incomeBonus, townBonus, decorBonus, shipState, sendShip, unloadShip, startTrade, finishTrade, unlockFixed, buyTrain, buyShip, startOil, collectOil, upgradeOil, fitTerrain, newState, tickEvents, medLeft, interact, buildStep, addObj, setMode, setGhost, confirmPlace, canPlace, bubbleKind, migrate, bootWorld, closeModal, closeSheet, openCard, centerOn, cam, popStats, nbHelp, get ghost(){return ghost}, get sheetKind(){return sheetKind}, collectShop, shopStars, starBonus, maybeDrop, redeemSet, colReady, COLLECTIONS, SHOP_STARS, SPRITES, floats, luckyDraw, luckyFree, spinWheel, wheelReady, demolish, LUCKY, WHEEL, buyDock, renderSheet, get peds(){return peds}, get pedWorld(){return pedWorld}, get edgeMarks(){return edgeMarks}, pedTarget, pedXY, updatePeds, spawnThief, spawnPatient, tapCase, startUpgrade, upgradeStep, facLevel, facStat, svcLevel, svcR, CASES, nbWorld, showTown, goHome, paidFor, closeCard, VIEW, zoomAt, get W(){return W}, get H(){return H}};\nstart();\n`;
const SAFE_HOOK = `window.__s={...(typeof today!=='undefined'?{today}:{}),...(typeof dayVal!=='undefined'?{dayVal}:{}),...(typeof unknownKeys!=='undefined'?{unknownKeys}:{}),...(typeof encodeSave!=='undefined'?{encodeSave}:{}),...(typeof encodeSaveZ!=='undefined'?{encodeSaveZ}:{}),...(typeof decodeSave!=='undefined'?{decodeSave}:{}),...(typeof readBackup!=='undefined'?{readBackup}:{}),...(typeof render!=='undefined'?{render}:{}),...(typeof openWheel!=='undefined'?{openWheel}:{}),...(typeof queueModal!=='undefined'?{queueModal}:{}),...(typeof showModal!=='undefined'?{showModal}:{}),...(typeof closeModal!=='undefined'?{closeModal}:{}),...(typeof addXP!=='undefined'?{addXP}:{}),...(typeof xpNeed!=='undefined'?{xpNeed}:{}),...(typeof redeemSet!=='undefined'?{redeemSet}:{}),...(typeof colBadge!=='undefined'?{colBadge}:{}),...(typeof takeGift!=='undefined'?{takeGift}:{}),...(typeof dailyGifts!=='undefined'?{dailyGifts}:{}),...(typeof luckyDraw!=='undefined'?{luckyDraw}:{}),...(typeof luckyFree!=='undefined'?{luckyFree}:{}),...(typeof wheelReady!=='undefined'?{wheelReady}:{}),...(typeof spinWheel!=='undefined'?{spinWheel}:{}),...(typeof matFree!=='undefined'?{matFree}:{}),...(typeof migrate!=='undefined'?{migrate}:{}),...(typeof save!=='undefined'?{save}:{}),...(typeof touch!=='undefined'?{touch}:{}),...(typeof openSheet!=='undefined'?{openSheet}:{}),...(typeof closeSheet!=='undefined'?{closeSheet}:{}),...(typeof renderSheet!=='undefined'?{renderSheet}:{}), get modalCur(){return typeof modalCur!=='undefined'?modalCur:null}, get modalQ(){return typeof modalQ!=='undefined'?modalQ:[]}, get TAB(){return typeof TAB!=='undefined'?TAB:{}}, get TOWN(){return typeof TOWN!=='undefined'?TOWN:{}}};\n`;   // save / sync / window internals (guarded, so the same tests can run against older builds)
const FEST_HOOK = 'window.__f={FESTIVALS, feDay, feSeason, priceOf, feGifts, dailyGifts, DRAW};\n';   // festival decor
await serveGame(PORT, { hook: FEST_HOOK + SAFE_HOOK + HOOK.replace('\nstart();\n', '') });
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const T0 = new Date(2026, 11, 3, 10, 0).getTime();
await ctx.addInitScript(`(()=>{ const rn=Date.now.bind(Date); let off=${T0}-rn(); Date.now=()=>rn()+off; window.__adv=ms=>{off+=ms}; })();`);
const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await pg.goto(`http://localhost:${PORT}/`); await pg.waitForFunction(() => window.__g && __g.S && __g.HW);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const ev = (f, a) => pg.evaluate(f, a);
await ev(() => { __g.closeModal(); const S = __g.S; S.coins = 2000000; S.goods = 500; S.level = 20; S.energy = 999; S.owned = S.owned.map(() => true); S.objs = S.objs.filter(o => __g.TYPES[o.t].cat !== 'wild'); __g.bootWorld(); });
// helper: place through the real placement flow (ghost + confirm), then finish construction
const place = (t, x, y) => ev(([t, x, y]) => { const T = __g.TYPES[t]; __g.setMode('place', { t }); __g.setGhost({ x: x + Math.floor((T.w - 1) / 2), y: y + Math.floor((T.h - 1) / 2) });
  const okG = __g.ghost && __g.ghost.ok; const n = __g.S.objs.length; __g.confirmPlace(); const o = __g.S.objs.length > n ? __g.S.objs[__g.S.objs.length - 1] : null;
  if (o) while (!(T.steps ? o.b >= T.steps : true)) __g.buildStep(o); __g.setMode('select'); return { ok: okG, id: o && o.id }; }, [t, x, y]);
const roads = () => ev(() => { for (let x = 38; x < 60; x++) for (const y of [40, 44, 52]) if (!__g.HW.grid[y * 66 + x]) __g.addObj('road', x, y); });
await roads();
// ---- services
const pol = await place('police', 42, 45); ok(pol.ok && pol.id, 'police placed');
const hNear = await place('apartment', 45, 45), hFar = await place('apartment', 51, 49);
let r = await ev(([a, b]) => { const A = __g.HW.byId.get(a), B = __g.HW.byId.get(b); return { a: __g.servicesOf(A), b: __g.servicesOf(B), ba: __g.incomeBonus(A), bb: __g.incomeBonus(B) }; }, [hNear.id, hFar.id]);
ok(r.a.safety && !r.b.safety && r.ba - r.bb === 5, 'police covers the near house only: ' + JSON.stringify(r));
const fire = await place('fire', 46, 41), clinic = await place('clinic', 49, 45), school = await place('school', 50, 41);
r = await ev(id => { const o = __g.HW.byId.get(id); return { s: __g.servicesOf(o), b: __g.incomeBonus(o), d: __g.decorBonus(o) }; }, hNear.id);
ok(Object.keys(r.s).length === 4 && r.b === r.d + 20, 'four services → +20%: ' + JSON.stringify(r));
const rent = await ev(id => { const o = __g.HW.byId.get(id), S = __g.S; o.r = 0; const c = S.coins; __g.interact(o); return S.coins - c; }, hNear.id);
ok(rent === Math.round(__g_rent(470, r.b)), 'rent includes the service bonus: ' + rent);
// low-rise houses: decorations count double and a view of the water adds 30%
r = await ev(() => { const T = __g.TYPES, W = __g.WATER_DIST, N = 66; let spot = null, inland = null;
  for (let y = 30; y < 62 && !(spot && inland); y++) for (let x = 30; x < 62; x++) {
    if (!__g.canPlace(__g.HW, 'villa', x, y) || !__g.canPlace(__g.HW, 'tree', x + 3, y)) continue;
    const v = __g.hasView(T.villa, x, y); if (v && !spot) spot = [x, y]; if (!v && !inland && W[y * N + x] > 6) inland = [x, y]; }
  const mk = ([x, y]) => __g.addObj('villa', x, y, { b: T.villa.steps });
  const a = mk(spot), b = mk(inland); __g.addObj('tree', spot[0] + 3, spot[1]);
  const t = __g.addObj('tree', inland[0] + 3, inland[1]);
  const ap = __g.S.objs.find(o => o.t === 'apartment');
  return { va: __g.viewBonus(a), vb: __g.viewBonus(b), da: __g.decorBonus(a), vApt: __g.viewBonus(ap), low: !!T.villa.low, tower: !!T.tower.low }; });
ok(r.va === 30 && r.vb === 0 && r.vApt === 0 && r.low && !r.tower, 'villa by the water gets the view bonus: ' + JSON.stringify(r));
ok(r.da === 2, 'a tree counts double for a villa: ' + r.da);
function __g_rent(base, b) { return base * (1 + b / 100); }
// ---- fixed terrain
let c0, g0;
r = await ev(() => { const find = k => { for (let y = 0; y < 66; y++) for (let x = 0; x < 66; x++) if (__g.TERR[y * 66 + x] === k && !__g.HW.grid[y * 66 + x]) return [x, y]; }; const at = (k) => { const [x, y] = find(k); return __g.canPlace(__g.HW, 'tree', x, y); };
  return { sea: at(1), rail: at(2), mount: at(3), river: at(5), beach: at(4), land: __g.canPlace(__g.HW, 'tree', 42, 42) }; });
ok(!r.sea && !r.rail && !r.mount && !r.river && r.beach && r.land, 'terrain blocks building on sea/rail/mountain only: ' + JSON.stringify(r));
const fx = await ev(() => Object.fromEntries(['station', 'harbor', 'oilrig'].map(k => { const o = __g.S.objs.find(o => o.t === k); return [k, o && { id: o.id, x: o.x, y: o.y, open: o.open }]; })));
ok(fx.station && fx.harbor && fx.oilrig && !fx.station.open && fx.station.x === 37 && fx.harbor.x === 45, 'fixed facilities exist, locked: ' + JSON.stringify(fx));
// station: locked → card with requirements; unlock at level 20 with coins
await ev(id => __g.interact(__g.HW.byId.get(id)), fx.station.id);
ok((await pg.textContent('#card')).includes('修复条件'), 'locked station shows repair conditions');
await pg.screenshot({ path: `${OUT}/f1_station_locked_card.png` });
c0 = await ev(() => __g.S.coins);
await pg.click('[data-act=unlockFixed]');
r = await ev(id => { const o = __g.HW.byId.get(id); return { open: o.open, trains: o.trains.length }; }, fx.station.id);
ok(r.open && r.trains === 1 && c0 - await ev(() => __g.S.coins) === 3000, 'station repaired for 3000 with one train');
await ev(() => __g.closeModal());
await ev(id => __g.interact(__g.HW.byId.get(id)), fx.station.id);
ok(await ev(() => __g.sheetKind) === 'station', 'repaired station opens its sheet');
await pg.click('[data-fx=buy]');
ok(await ev(id => __g.HW.byId.get(id).trains.length, fx.station.id) === 2, 'bought a second train');
await pg.screenshot({ path: `${OUT}/f2_station_sheet.png` });
g0 = await ev(() => __g.S.goods); c0 = await ev(() => __g.S.coins);
await pg.click('[data-fx=trade][data-v=s1]');
await pg.click('[data-fx=trade][data-v=b2]');
r = await ev(id => __g.HW.byId.get(id).trains.map(t => t && t.k), fx.station.id);
ok(JSON.stringify(r) === '["s1","b2"]' && g0 - await ev(() => __g.S.goods) === 100, 'two trains out at once: ' + JSON.stringify(r));
await ev(() => { __g.closeSheet(); __g.centerOn(40, 32); __g.cam.z = 1.0; window.__adv(6000); }); await pg.waitForTimeout(400);
await pg.screenshot({ path: `${OUT}/f3_train_leaving.png` });
await ev(() => window.__adv(1801 * 1000));
await ev(id => { const o = __g.HW.byId.get(id); __g.interact(o); __g.interact(o); }, fx.station.id);
ok(await ev(() => __g.S.coins) - c0 === 220 - 900 && await ev(() => __g.S.goods) - g0 === -100 + 300, 'both trains collected');
// harbour: needs its block; unlock, buy a ship, send two ships
r = await ev(id => { const o = __g.HW.byId.get(id); return o.open; }, fx.harbor.id);
await ev(id => { const o = __g.HW.byId.get(id); __g.S.mats = {}; __g.unlockFixed(o); }, fx.harbor.id);
ok(!(await ev(id => __g.HW.byId.get(id).open, fx.harbor.id)), 'harbour needs its building materials');
await ev(id => __g.interact(__g.HW.byId.get(id)), fx.harbor.id); await pg.waitForTimeout(200);
ok(await ev(() => __g.sheetKind) === 'mats' && (await pg.$$('.mtile')).length === 5, 'tapping the old harbour lists 5 materials');
await pg.click('[data-act=matFree]'); await pg.click('[data-act=matBuy][data-v=chart]');
ok(await ev(() => Object.values(__g.S.mats).reduce((a, b) => a + b, 0)) === 2, 'one free material a day, more for coins');
await pg.screenshot({ path: `${OUT}/f4_harbor_mats.png` });
await ev(() => { const S = __g.S; for (const k of ['steel', 'rope', 'helmet', 'container', 'chart']) S.mats[k] = 5; __g.renderSheet(); });
await pg.click('#sheetBody [data-act=unlockFixed]'); await ev(() => __g.closeModal());
ok(await ev(id => __g.HW.byId.get(id).open && Object.values(__g.S.mats).every(n => n === 0), fx.harbor.id), 'harbour rebuilt from the materials');
await ev(id => { __g.interact(__g.HW.byId.get(id)); }, fx.harbor.id);
ok(await ev(() => __g.sheetKind) === 'harbor', 'harbour sheet opens');
await pg.click('[data-fx=buy]');
await pg.screenshot({ path: `${OUT}/f4_harbor_sheet.png` });
c0 = await ev(() => __g.S.coins);
await pg.click('[data-fx=ship][data-v=near]'); await pg.click('[data-fx=ship][data-v=mid]');
r = await ev(id => __g.HW.byId.get(id).ships.map(sh => sh && __g.shipState(sh)), fx.harbor.id);
ok(JSON.stringify(r) === '["sail","sail"]' && c0 - await ev(() => __g.S.coins) === 650, 'two ships sailing, 650 paid');
r = await ev(id => { const o = __g.HW.byId.get(id), S = __g.S, lv = S.level, c = S.coins; S.level = 30; S.coins = 1e6;
  const n0 = o.ships.length; __g.buyShip(o); const capped = o.ships.length === n0 + 1 && (__g.buyShip(o), o.ships.length) === 3; __g.buyDock(o); __g.buyShip(o);
  const res = { capped, docks: o.docks, ships: o.ships.length }; o.ships.length = 2; o.docks = 1; S.level = lv; S.coins = c; return res; }, fx.harbor.id);
ok(r.capped && r.docks === 2 && r.ships === 4, 'one dock holds 3 ships; a second dock takes more: ' + JSON.stringify(r));
await ev(() => { __g.closeSheet(); { const h = __g.S.objs.find(o => o.t === 'harbor'); __g.centerOn(h.x + 1, h.y + 5); } __g.cam.z = 1.0; window.__adv(9000); }); await pg.waitForTimeout(400);
await pg.screenshot({ path: `${OUT}/f5_ships_leaving.png` });
await ev(() => window.__adv(1800 * 1000));
g0 = await ev(() => __g.S.goods); await ev(id => __g.interact(__g.HW.byId.get(id)), fx.harbor.id);
ok(await ev(() => __g.S.goods) - g0 === 90, 'near ship unloaded 90 goods');
await ev(() => window.__adv((7200 + 14401) * 1000));
r = await ev(id => __g.shipState(__g.HW.byId.get(id).ships[1]), fx.harbor.id); ok(r === 'lost', 'mid ship cargo lost after 2x trip');
await ev(id => __g.interact(__g.HW.byId.get(id)), fx.harbor.id);
ok(await ev(id => __g.HW.byId.get(id).ships.every(sh => !sh), fx.harbor.id), 'harbour cleared');
await ev(id => { const o = __g.HW.byId.get(id); __g.sendShip(o, 'far'); window.__adv(28801 * 1000); }, fx.harbor.id);
// oil rig
await ev(id => { const o = __g.HW.byId.get(id); __g.unlockFixed(o); __g.closeModal(); }, fx.oilrig.id);
await ev(id => __g.interact(__g.HW.byId.get(id)), fx.oilrig.id);
ok(await ev(() => __g.sheetKind) === 'oilrig', 'oil rig sheet opens');
await pg.screenshot({ path: `${OUT}/f6_oil_sheet.png` });
await pg.click('[data-fx=oil][data-v=j4]');
await ev(() => window.__adv(14401 * 1000)); g0 = await ev(() => __g.S.goods);
await ev(id => __g.interact(__g.HW.byId.get(id)), fx.oilrig.id);
ok(await ev(() => __g.S.goods) - g0 === 500 && await ev(() => __g.S.stats.oil) === 1, 'oil job yields 500 goods');
await ev(id => { const o = __g.HW.byId.get(id); __g.upgradeOil(o); __g.startOil(o, 'j8'); }, fx.oilrig.id);
ok(await ev(id => __g.HW.byId.get(id).lv, fx.oilrig.id) === 2, 'oil rig upgraded to level 2');
// a locked facility on land the player does not own cannot be repaired
r = await ev(() => { const s = __g.newState(); s.level = 30; s.coins = 1e6; const o = s.objs.find(o => o.t === 'harbor'); const keep = __g.S; __g.S = s; __g.bootWorld(); const ho = __g.HW.byId.get(o.id); __g.unlockFixed(ho); const res = ho.open; __g.S = keep; __g.bootWorld(); return res; });
ok(r === false, 'harbour stays locked until its land is bought');
// old saves: things on the new terrain are refunded / stored, facilities added
r = await ev(() => { const s = { objs: [{ id: 1, t: 'cabin', x: 33, y: 20, b: 2 }, { id: 2, t: 'tree', x: 10, y: 9 }, { id: 3, t: 'cabin', x: 7, y: 14, b: 2 }, { id: 4, t: 'cabin', x: 20, y: 20, b: 2 }], owned: Array(36).fill(true), coins: 0, nid: 5, inv: {} };
  const m = __g.migrate(s); return { coins: m.coins, inv: m.inv, kinds: m.objs.map(o => o.t).sort().join(','), fixed: m.objs.filter(o => __g.TYPES[o.t].cat === 'fixed').length }; });
ok(r.coins === 200 && r.inv.tree === 1 && r.fixed === 4 && r.kinds.split(',').filter(k => k === 'cabin').length === 1, 'old save fitted to terrain: ' + JSON.stringify(r));
// ---- pedestrians: on the pavement of the roads, more of them in a bigger town, also in a friend's town
const onPavement = `(p=>{ const [x,y]=__g.pedXY(p), fx=x-Math.floor(x), fy=y-Math.floor(y), road=__g.HW.grid[Math.floor(y)*66+Math.floor(x)];
  const R=__g.HW.byId.get(road); return !!R && R.t==='road' && (fx<0.14||fx>0.86||fy<0.14||fy>0.86); })`;
r = await ev(f => { const g = __g, ok = eval(f); g.updatePeds(1.1);
  for (let i = 0; i < 300; i++) g.updatePeds(0.05);
  const ps = g.peds; return { n: ps.length, target: g.pedTarget(g.HW), pave: ps.filter(ok).length, kinds: new Set(ps.map(p => p.L.id)).size }; }, onPavement);
ok(r.n === r.target && r.n >= 20 && r.pave === r.n && r.kinds >= 10, 'walkers fill the streets, all on the pavement: ' + JSON.stringify(r));
r = await ev(() => { const g = __g, w = g.HW;
  return { full: g.pedTarget(w), fewerRoads: g.pedTarget({ objs: w.objs, roads: w.roads.filter(o => o.y !== 52) }), noPop: g.pedTarget({ objs: [], roads: w.roads }) }; });
ok(r.full > r.fewerRoads && r.full > r.noPop, 'more roads and more people → more walkers: ' + JSON.stringify(r));
await ev(() => { __g.closeModal(); __g.centerOn(46, 44); __g.cam.z = 2.2; }); await pg.waitForTimeout(700);
await pg.screenshot({ path: `${OUT}/p1_pedestrians.png`, clip: { x: 340, y: 200, width: 600, height: 400 } });
r = await ev(() => { const g = __g; g.showTown(g.nbWorld('zhen')); g.updatePeds(1.1); const n = g.peds.length, away = g.pedWorld !== g.HW; g.goHome(); g.updatePeds(1.1); return { n, away, home: g.peds.length }; });
ok(r.n > 0 && r.away && r.home > 0, 'walkers in a friend\'s town too: ' + JSON.stringify(r));
// ---- police levels: an upgrade costs coins and construction steps, widens the coverage
r = await ev(id => { const g = __g, o = g.HW.byId.get(id), S = g.S, c0 = S.coins; S.energy = 99; const lv0 = g.facLevel(o), R0 = g.svcR(o);
  g.startUpgrade(o); const paid = c0 - S.coins, up = o.up; let steps = 0; while (o.up != null && steps < 20) { g.upgradeStep(o); steps++; }
  return { lv0, R0, paid, up, steps, lv: g.facLevel(o), R: g.svcR(o), cap: g.facStat(o, 'cap'), paidFor: g.paidFor(o) }; }, pol.id);
ok(r.lv0 === 1 && r.R0 === 5 && r.paid === 4000 && r.up === 0 && r.steps === 4 && r.lv === 2 && r.R === 6 && r.cap === 90 && r.paidFor === 5500, 'police station upgraded to level 2: ' + JSON.stringify(r));
r = await ev(([a, b]) => { const g = __g; return { near: g.svcLevel(g.HW.byId.get(a), 'safety'), far: g.svcLevel(g.HW.byId.get(b), 'safety') }; }, [hNear.id, hFar.id]);
ok(r.near === 2 && r.far === 0, 'coverage carries the level: ' + JSON.stringify(r));
await ev(id => { __g.centerOn(43, 46); __g.cam.z = 1.6; __g.openCard(__g.HW.byId.get(id)); }, pol.id); await pg.waitForTimeout(500);
const pcard = await pg.textContent('#card');
ok(/2 级/.test(pcard) && /升级到 3 级/.test(pcard) && /窃贼/.test(pcard), 'police card shows the level and the next upgrade: ' + pcard.slice(0, 160));
await pg.screenshot({ path: `${OUT}/l1_police_card.png` });
// ---- thieves walk the streets; higher levels need police of that level
await ev(() => { __g.closeCard(); __g.EV.thief = null; __g.EV.patient = null; });
r = await ev(f => { const g = __g, ok = eval(f), R = Math.random; Math.random = () => 0.1; g.EV.next = Date.now() - 1; g.tickEvents(); Math.random = R;
  const p = g.EV.thief; if (!p) return null; const o = g.HW.byId.get(p.home); for (let i = 0; i < 40; i++) g.updatePeds(0.1);
  return { k: p.k, kind: p.kind, safe: g.svcLevel(o, 'safety'), pave: ok(p) }; }, onPavement);
ok(r && r.kind === 'thief' && r.k === 1 && r.safe < 1 && r.pave, 'a level-1 thief walks to an unprotected building: ' + JSON.stringify(r));
await ev(() => { const [x, y] = __g.pedXY(__g.EV.thief); __g.centerOn(x, y); __g.cam.z = 1.6; }); await pg.waitForTimeout(300);
await pg.screenshot({ path: `${OUT}/t1_thief.png` });
const tscr = await ev(() => { const [x, y] = __g.pedXY(__g.EV.thief), q = [(x - y) * 32, (x + y) * 16], c = __g.cam; return [(q[0] - c.x) * c.z + 640, (q[1] - 7 - c.y) * c.z + 400]; });
c0 = await ev(() => __g.S.coins); await pg.mouse.click(tscr[0], tscr[1]); await pg.waitForTimeout(100);
ok(await ev(() => __g.S.coins) - c0 === 40 + 20 * 12 && await ev(() => __g.S.stats.thief) === 1, 'tapping the thief on the street catches him');
await pg.waitForTimeout(1400); ok(!(await ev(() => __g.EV.thief)), 'the caught thief is taken away');
// not caught in time: he breaks in and steals
r = await ev(() => { const g = __g, h = g.S.objs.find(o => g.TYPES[o.t].cat === 'house' && g.svcLevel(o, 'safety') < 1); g.spawnThief(1, h); return !!g.EV.thief; });
c0 = await ev(() => __g.S.coins); await ev(() => { window.__adv(41000); __g.tickEvents(); });
ok(r && c0 - await ev(() => __g.S.coins) === 20 + 20 * 15, 'an uncaught thief steals 320 at level 20');
await ev(() => { for (let i = 0; i < 40; i++) __g.updatePeds(0.1); });
ok(!(await ev(() => __g.EV.thief)), 'and runs away');
r = await ev(() => { const g = __g; g.spawnThief(2, g.S.objs.find(b => g.TYPES[b.t].cat === 'house' && g.svcLevel(b, 'safety') < 2)); const p = g.EV.thief, c = g.S.coins;
  g.tapCase(p); return { k: p.k, caught: !p.kind, gain: g.S.coins - c }; });
ok(r.k === 2 && r.caught && r.gain === 3 * (40 + 20 * 12), 'a level-2 station catches a level-2 burglar for 3x the reward: ' + JSON.stringify(r));
await ev(() => { for (let i = 0; i < 30; i++) __g.updatePeds(0.1); });
r = await ev(() => { const g = __g; g.spawnThief(3, g.S.objs.find(b => g.TYPES[b.t].cat === 'house' && g.svcLevel(b, 'safety') < 3)); const p = g.EV.thief, c = g.S.coins;
  g.tapCase(p); return { caught: !p.kind, gain: g.S.coins - c, still: !!g.EV.thief, card: !document.getElementById('card').hidden }; });
ok(!r.caught && r.gain === 0 && r.still && r.card, 'a level-3 master thief needs a level-3 station (its card opens): ' + JSON.stringify(r));
await pg.screenshot({ path: `${OUT}/t2_thief_too_strong.png` });
r = await ev(id => { const g = __g, o = g.HW.byId.get(id); g.S.energy = 99; g.startUpgrade(o); while (o.up != null) g.upgradeStep(o); const p = g.EV.thief, c = g.S.coins; g.tapCase(p); return { lv: g.facLevel(o), caught: !p.kind, gain: g.S.coins - c, max: g.S.stats.thiefMax }; }, pol.id);
ok(r.lv === 3 && r.caught && r.gain === 7 * (40 + 20 * 12) && r.max === 3, 'a level-3 station catches him for 7x: ' + JSON.stringify(r));
await ev(() => { for (let i = 0; i < 40; i++) __g.updatePeds(0.1); __g.EV.thief = null; __g.closeCard(); });
r = await ev(() => { const g = __g, live = g.S.objs.filter(o => ['house', 'shop'].includes(g.TYPES[o.t].cat)), R = Math.random; Math.random = () => 0.1;
  for (const o of live) if (g.svcLevel(o, 'safety') < 3) g.S.objs.splice(g.S.objs.indexOf(o), 1);
  g.bootWorld(); g.EV.next = Date.now() - 1; g.EV.thief = null; g.tickEvents(); const spawned = !!g.EV.thief; Math.random = R; return spawned; });
ok(r === false, 'no thief when every house and shop is covered by a level-3 police station');
// ---- patients walk the streets; higher levels need a clinic or hospital of that level
r = await ev(() => { const g = __g; g.EV.patient = null; const R = Math.random; Math.random = () => 0.9; g.EV.next = Date.now() - 1; g.tickEvents(); Math.random = R; const p = g.EV.patient; return { p: !!p, kind: p && p.kind, left: g.medLeft() }; });
ok(r.p && r.kind === 'patient' && r.left === 3, 'a patient appears on the street when a clinic exists: ' + JSON.stringify(r));
r = await ev(() => { const g = __g; g.EV.patient = null; g.spawnPatient(1, g.S.objs.find(o => g.TYPES[o.t].cat === 'house')); const p = g.EV.patient, c = g.S.coins; g.tapCase(p);
  return { gain: g.S.coins - c, left: g.medLeft(), heal: g.S.stats.heal, healthy: !p.kind && !p.L.ill, cleared: !g.EV.patient }; });
ok(r.gain === 25 + 20 * 8 && r.left === 2 && r.heal === 1 && r.healthy && r.cleared, 'treating a patient pays, uses a bed, and he walks on healthy: ' + JSON.stringify(r));
r = await ev(() => { const g = __g; g.spawnPatient(2, g.S.objs.find(o => g.TYPES[o.t].cat === 'house')); const p = g.EV.patient, c = g.S.coins; g.tapCase(p);
  const before = { gain: g.S.coins - c, still: !!g.EV.patient };
  const cl = g.S.objs.find(o => o.t === 'clinic'); g.S.energy = 99; g.startUpgrade(cl); while (cl.up != null) g.upgradeStep(cl);
  const c2 = g.S.coins; g.tapCase(p); return { before, lv: g.facLevel(cl), beds: g.facStat(cl, 'beds'), gain: g.S.coins - c2, healMax: g.S.stats.healMax }; });
ok(!r.before.gain && r.before.still && r.lv === 2 && r.beds === 5 && r.gain === 3 * (25 + 20 * 8) && r.healMax === 2, 'a level-2 fever needs a level-2 clinic: ' + JSON.stringify(r));
await ev(() => { __g.closeCard(); __g.spawnPatient(3, __g.S.objs.find(o => __g.TYPES[o.t].cat === 'house')); for (let i = 0; i < 30; i++) __g.updatePeds(0.1); const [x, y] = __g.pedXY(__g.EV.patient); __g.centerOn(x, y); __g.cam.z = 2.2; });
await pg.waitForTimeout(400); await pg.screenshot({ path: `${OUT}/t3_patient.png`, clip: { x: 340, y: 200, width: 600, height: 400 } });
// off screen: a marker at the edge of the screen; tapping it brings the camera there
await ev(() => { const [x, y] = __g.pedXY(__g.EV.patient); __g.centerOn(x - 14, y + 14); __g.cam.z = 1; }); await pg.waitForTimeout(300);
r = await ev(() => __g.edgeMarks.map(m => [m.x, m.y]));
ok(r.length === 1, 'an off-screen patient gets a marker at the screen edge: ' + JSON.stringify(r));
await pg.screenshot({ path: `${OUT}/t4_edge_marker.png` });
if (r.length) { await pg.mouse.click(r[0][0], r[0][1]); await pg.waitForTimeout(200); ok((await ev(() => __g.edgeMarks.length)) === 0, 'tapping the marker brings the patient on screen'); }
await ev(() => { __g.EV.patient = null; });
// ---- old saves: facility levels
r = await ev(() => { const m = __g.migrate({ objs: [{ id: 1, t: 'police', x: 44, y: 44, b: 3 }, { id: 2, t: 'hospital', x: 50, y: 44, b: 6, lv: 9, up: 2 }, { id: 3, t: 'clinic', x: 47, y: 44, b: 3, lv: 2, up: 1 }], owned: Array(121).fill(true), coins: 0, nid: 4, mapv: 3, stats: { thief: 3 } });
  const by = t => m.objs.find(o => o.t === t); return { p: by('police').lv, h: by('hospital').lv, hu: by('hospital').up, c: by('clinic').lv, cu: by('clinic').up, st: [m.stats.thief, m.stats.thiefMax, m.stats.healMax] }; });
ok(r.p === 1 && r.h === 3 && r.hu === undefined && r.c === 2 && r.cu === undefined && JSON.stringify(r.st) === '[3,0,0]', 'old saves get facility levels: ' + JSON.stringify(r));
// the oil rig stands out at sea (past the map edge); saves that still have it by the shore get the new spot
r = await ev(() => { const s = __g.newState(); s.objs.find(o => o.t === 'oilrig').y = 64; const m = __g.migrate(JSON.parse(JSON.stringify(s))), o = m.objs.find(o => o.t === 'oilrig'); return { at: [o.x, o.y], fx: __g.TYPES.oilrig.fx }; });
ok(r.at[0] === r.fx[0] && r.at[1] === r.fx[1] && r.fx[1] >= 70, 'oil rig moved out to sea in old saves: ' + JSON.stringify(r));
// the camera stops at the edge of the scenery, at every zoom
r = await ev(() => { const c = __g.cam, V = __g.VIEW, out = [];
  for (const z of [0.05, 0.5, 1, 2.4]) for (const [x, y] of [[-200, -200], [200, 200], [-200, 200], [200, -200]]) { c.z = z; __g.centerOn(x, y); __g.zoomAt(__g.W / 2, __g.H / 2, z);
    const hw = __g.W / 2 / c.z, hh = __g.H / 2 / c.z; out.push(c.x - hw >= V.l - 0.5 && c.x + hw <= V.r + 0.5 && c.y - hh >= V.t - 0.5 && c.y + hh <= V.b + 0.5); }
  return out.every(Boolean); });
ok(r, 'camera stays inside the scenery at every zoom');
// ---- landmarks
const ct = await place('clocktower', 42, 49); ok(ct.ok && ct.id, 'clock tower placed');
ok(await ev(() => __g.townBonus()) === 5, 'clock tower gives +5% town-wide');
const ct2 = await place('clocktower', 44, 49); ok(!ct2.id, 'second clock tower refused');
const fw = await place('ferris', 46, 49); ok(fw.ok && fw.id && await ev(() => __g.townBonus()) === 13, 'ferris wheel adds +8%');
// ---- quest index migration for old saves
r = await ev(() => { const old = ['商业街', '二星小镇', '三星小镇']; return [16, 17, 19, 24].map(q => { const m = __g.migrate({ objs: [], owned: [true], q }); return __g.QUESTS[m.q] ? __g.QUESTS[m.q].t : 'END'; }); });
ok(JSON.stringify(r) === JSON.stringify(['商业街', '二星小镇', '三星小镇', '扬帆起航']), 'old quest index remapped: ' + JSON.stringify(r));
// ---- a showcase corner with every new building
await ev(() => { const S = __g.S;
  for (const [t, x, y] of [['row', 41, 53], ['tea', 43, 53], ['bookstore', 45, 53], ['cafe', 47, 53], ['seaview', 41, 55], ['arcade', 44, 55], ['windmill', 49, 53], ['windmill', 49, 54], ['pond', 50, 53], ['police', 47, 56]]) { if (__g.canPlace(__g.HW, t, x, y)) { const o = __g.addObj(t, x, y); o.b = __g.TYPES[t].steps || 0; if (__g.TYPES[t].cat === 'house') o.r = Date.now() + 1e9; if (__g.TYPES[t].cat === 'shop') { o.s = 1; o.e = Date.now() + 1e9; } } }
  __g.EV.thief = null; __g.EV.patient = null; __g.bootWorld(); __g.closeModal(); });
for (const [name, cx, cy, z] of [['f7_overview', 33, 32, 0.28], ['f8_coast', 50, 60, 0.8], ['f9_mountains', 12, 10, 0.8], ['f10_newbuildings', 46, 54, 1.0]]) {
  await ev(([cx, cy, z]) => { __g.closeSheet(); __g.centerOn(cx, cy); __g.cam.z = z; }, [cx, cy, z]); await pg.waitForTimeout(500);
  await pg.screenshot({ path: `${OUT}/${name}.png` }); }
// service card + coverage overlay
await ev(id => { __g.centerOn(44, 46); __g.cam.z = 0.9; __g.openCard(__g.HW.byId.get(id)); }, pol.id); await pg.waitForTimeout(400);
await pg.screenshot({ path: `${OUT}/f11_police_card.png` });
await ev(id => __g.openCard(__g.HW.byId.get(id)), hNear.id); await pg.waitForTimeout(300);
ok((await pg.textContent('#card')).includes('治安✓'), 'house card lists services');
await pg.screenshot({ path: `${OUT}/f12_house_card.png` });
// build sheet tabs
await ev(() => document.querySelector('#card [data-act=closeCard]')?.click()); await pg.click('[data-dock=build]'); await pg.click('[data-tab=decor]'); await pg.waitForTimeout(300);
ok((await pg.textContent('#sheetBody')).includes('已建'), 'unique landmark shows 已建');
await pg.screenshot({ path: `${OUT}/f13_build_decor.png` });
// ---- shop stars: sales lift a shop to 2 and 3 stars (more income, a fancier front)
{
  const r = await ev(() => { const g = __g, S = g.S; let spot = null;
    for (let x = 38; x < 58 && spot == null; x++) if (g.canPlace(g.HW, 'bakery', x, 45)) spot = x;
    const o = g.addObj('bakery', spot, 45, { b: 99 }); o.b = g.TYPES.bakery.steps; o.s = 1; o.e = Date.now() - 1000; o.n = 7;
    const b1 = g.incomeBonus(o); g.collectShop(o); const k2 = g.shopStars(o), b2 = g.incomeBonus(o);
    o.s = 1; o.e = Date.now() - 1000; o.n = 23; g.collectShop(o); const k3 = g.shopStars(o);
    g.centerOn(o.x + 1, o.y + 1); g.cam.z = 2;
    return { id: o.id, spot, k2, k3, b1, b2, s2: S.stats.star2, s3: S.stats.star3, n: o.n }; });
  ok(r.k2 === 2 && r.k3 === 3 && r.s2 >= 1 && r.s3 >= 1, 'shop reaches 2 then 3 stars: ' + JSON.stringify(r));
  ok(r.b2 - r.b1 === 15, 'a 2-star shop earns +15%: ' + (r.b2 - r.b1));
  await pg.waitForTimeout(400);
  ok(await ev(() => [...__g.SPRITES.keys()].some(k => k.startsWith('bakery|') && k.split('|')[2] === '3')), 'a 3-star shop has its own sprite');
  await ev(id => __g.openCard(__g.HW.byId.get(id)), r.id); await pg.waitForTimeout(200);
  ok(/3 星店/.test(await pg.textContent('#card')), 'card shows the stars');
  await pg.screenshot({ path: `${OUT}/s1_shop_3stars.png` });
}
// ---- collections: items drop, a full set is exchanged for a rare building
{
  const r = await ev(() => { const g = __g, S = g.S, keep = Math.random; Math.random = () => 0.001;
    const h = S.objs.find(o => g.TYPES[o.t].cat === 'house') || S.objs[0];
    g.maybeDrop('harvest', h); Math.random = keep;
    const got = Object.keys(S.col).filter(k => g.COLLECTIONS.farm.items[k]);
    return { got, float: g.floats.some(f => f.icon) }; });
  ok(r.got.length === 1 && r.float, 'harvest can drop a farm item with an icon float: ' + JSON.stringify(r));
  await ev(() => { const S = __g.S; for (const k in __g.COLLECTIONS.farm.items) S.col[k] = (S.col[k] || 0) + 1; });
  ok(await ev(() => __g.colReady('farm')), 'a full set is ready');
  await ev(() => { __g.closeSheet(); __g.closeModal(); });
  await pg.click('[data-dock=collect]'); await pg.waitForTimeout(300);
  ok((await pg.textContent('#sheetTitle')) === '收藏' && (await pg.$$('.cset')).length === 5, 'collection sheet lists 5 sets');
  await pg.screenshot({ path: `${OUT}/c1_collections.png` });
  const inv0 = await ev(() => __g.S.inv[__g.COLLECTIONS.farm.reward] || 0);
  await pg.click('[data-act=redeem][data-v=farm]'); await pg.waitForTimeout(300);
  const inv1 = await ev(() => __g.S.inv[__g.COLLECTIONS.farm.reward] || 0);
  ok(inv1 === inv0 + 1 && await pg.isVisible('#modal [data-act=placeRare]'), 'redeeming puts the rare building in the store');
  await pg.screenshot({ path: `${OUT}/c2_redeem.png` });
  await pg.click('#modal [data-act=placeRare]'); await pg.waitForTimeout(200);
  ok(await pg.isVisible('#modebar'), 'place mode for the rare building');
  ok(await ev(() => !__g.colReady('farm') && __g.S.stats.col >= 1), 'the set was used up and counted');
  await ev(() => __g.setMode('select'));
}
// ---- lucky tree: a free draw a day, then tickets or coins; 30 draws without a rare building force one
{
  await ev(() => { __g.closeModal(); __g.closeSheet(); __g.setMode('select'); });
  const r0 = await ev(() => { const S = __g.S, t = S.objs.find(o => o.t === 'luckytree');
    S.lucky = { d: '', n: 0, pity: 0 }; S.tickets = 1; S.coins = Math.max(S.coins, 50000);
    return { has: !!t, free: __g.luckyFree(), bub: __g.bubbleKind(__g.HW, t, Date.now(), {}), id: t && t.id }; });
  ok(r0.has && r0.free === 1 && r0.bub === 'lucky', 'the lucky tree stands in town with a free draw: ' + JSON.stringify(r0));
  await ev(id => { const o = __g.HW.byId.get(id); __g.centerOn(o.x + 1.5, o.y + 1.5); __g.cam.z = 1.2; __g.interact(o); }, r0.id); await pg.waitForTimeout(200);
  ok(await ev(() => __g.sheetKind) === 'lucky' && (await pg.$$('.lc')).length === 8, 'tapping the tree opens the 8-prize draw');
  await ev(() => { window.__rnd = Math.random; Math.random = () => 0.01; });   // land on the coin prize
  await pg.click('.lmid'); await pg.waitForTimeout(2600);
  const r1 = await ev(() => ({ free: __g.luckyFree(), t: __g.S.tickets, n: __g.S.stats.lucky }));
  ok(r1.free === 0 && r1.t === 1 && r1.n >= 1, 'the first draw of the day is free: ' + JSON.stringify(r1));
  await pg.screenshot({ path: `${OUT}/l1_lucky_tree.png` });
  const r2 = await ev(() => { const S = __g.S; __g.closeSheet(); __g.luckyDraw('auto'); const t1 = S.tickets, c1 = S.coins; __g.luckyDraw('auto');
    Math.random = window.__rnd; return { t1, cost: c1 - S.coins + 0, price: __g.LUCKY.coins(S.level) }; });
  ok(r2.t1 === 0, 'the second draw takes the ticket: ' + JSON.stringify(r2));
  const r3 = await ev(() => { const S = __g.S, inv0 = Object.assign({}, S.inv); S.lucky.pity = __g.LUCKY.pity - 1; __g.luckyDraw('coins');
    const got = Object.keys(S.inv).filter(k => __g.TYPES[k].rare && (S.inv[k] || 0) > (inv0[k] || 0)); return { got, pity: S.lucky.pity }; });
  ok(r3.got.length === 1 && r3.pity === 0, 'the pity counter guarantees a rare building: ' + JSON.stringify(r3));
  await ev(() => __g.closeModal());
  ok(await ev(() => { const t = __g.S.objs.find(o => o.t === 'luckytree'); __g.demolish(t); return __g.S.objs.includes(t); }), 'the lucky tree cannot be demolished');
  const mig = await ev(() => { const s = __g.newState(); s.objs = s.objs.filter(o => o.t !== 'luckytree'); const m = __g.migrate(JSON.parse(JSON.stringify(s))); return m.objs.some(o => o.t === 'luckytree') || m.inv.luckytree === 1; });
  ok(mig, 'an older town gets the lucky tree');
}
// ---- daily wheel: one spin a day, a 7-day streak with ticket bonuses
{
  const r = await ev(() => { const S = __g.S; S.wheel = { d: '', s: 0, shown: '' }; S.tickets = 0; return __g.wheelReady(); });
  ok(r, 'the wheel is ready on a new day');
  await pg.click('#zwheel'); await pg.waitForTimeout(200);
  ok(await pg.isVisible('#modal .wheel'), 'the 转盘 button opens the wheel');
  await pg.click('.wgo'); await pg.waitForTimeout(3700);
  const w1 = await ev(() => ({ ready: __g.wheelReady(), s: __g.S.wheel.s, res: document.querySelector('#wheelRes').textContent }));
  ok(!w1.ready && w1.s === 1 && /转到了/.test(w1.res), 'one spin a day: ' + JSON.stringify(w1));
  await pg.screenshot({ path: `${OUT}/l2_daily_wheel.png` });
  const w2 = await ev(() => { const S = __g.S; __g.closeModal(); const y = new Date(Date.now() - 86400000); S.wheel.d = y.getFullYear() + '-' + (y.getMonth() + 1) + '-' + y.getDate(); S.wheel.s = 6; const t0 = S.tickets; __g.spinWheel(); return { s: S.wheel.s, bonus: S.tickets - t0 }; });
  ok(w2.s === 7 && w2.bonus >= 3, 'day 7 of the streak adds 3 tickets: ' + JSON.stringify(w2));
  await ev(() => __g.closeModal());
}
// ---- festival decor: lunar dates, seasons, the in-season discount, the 节日 tab and neighbours' seasonal gifts
{
  await ev(() => { __g.closeSheet(); __g.closeModal(); __g.setMode('select'); });
  const r0 = await ev(() => { const d = (s, y) => { const v = __f.feDay(s, y); return v && `${v.getMonth() + 1}-${v.getDate()}`; };
    const at = (y, m, dd) => new Date(y, m - 1, dd, 12).getTime(), on = (k, y, m, dd) => __f.feSeason(k, at(y, m, dd)).on;
    return { ny: d('L:01-01', 2026), dw: d('L:05-05', 2026), qx: d('L:07-07', 2026), ma: d('L:08-15', 2026), ma27: d('L:08-15', 2027),
      xmasNow: __f.feSeason('xmas', at(2026, 12, 3)), xmasIn: on('xmas', 2026, 12, 20), newYearEve: on('xmas', 2027, 1, 1), jan2: on('xmas', 2027, 1, 2),
      spring: [on('spring', 2026, 2, 9), on('spring', 2026, 2, 10), on('spring', 2026, 3, 4), on('spring', 2026, 3, 5)],
      love: [on('love', 2026, 2, 14), on('love', 2026, 8, 19), on('love', 2026, 5, 1)], mid: on('midautumn', 2026, 9, 25),
      sets: Object.keys(__f.FESTIVALS).length, items: Object.keys(__g.TYPES).filter(k => __g.TYPES[k].fest).length,
      bad: Object.keys(__g.TYPES).filter(k => { const T = __g.TYPES[k]; return T.fest && (!__f.FESTIVALS[T.fest] || T.cat !== 'decor' || !T.cost || !T.bonus || !__f.DRAW[T.draw]); }) }; });
  ok(r0.ny === '2-17' && r0.dw === '6-19' && r0.qx === '8-19' && r0.ma === '9-25' && r0.ma27 === '9-15', 'lunar festival days: ' + JSON.stringify(r0));
  ok(!r0.xmasNow.on && new Date(r0.xmasNow.from).getDate() === 11 && r0.xmasIn && r0.newYearEve && !r0.jan2, 'christmas season 12-11 … 1-1: ' + JSON.stringify(r0.xmasNow));
  ok(r0.spring.join() === 'false,true,true,false' && r0.love.join() === 'true,true,false' && r0.mid, 'spring, love (two dates) and mid-autumn seasons: ' + JSON.stringify([r0.spring, r0.love]));
  ok(r0.sets === 6 && r0.items >= 24 && !r0.bad.length, 'six sets, every piece buyable decor with a painter: ' + JSON.stringify(r0));
  // out of season: full price and still for sale; in season (move the clock to 20 Dec): 8 折 through the real buy flow
  const off = await ev(() => ({ p: __f.priceOf('snowman'), c: __g.TYPES.snowman.cost, dot: false }));
  ok(off.p === off.c, 'out of season a piece costs its full price: ' + JSON.stringify(off));
  const back = await ev(() => { const to = new Date(2026, 11, 20, 12).getTime(), d = to - Date.now(); window.__adv(d); return d; });
  const r1 = await ev(() => { const g = __g, S = g.S; S.coins = 100000; S.level = 20; let spot = null;
    for (let y = 46; y < 60 && !spot; y++) for (let x = 38; x < 60 && !spot; x++) if (g.canPlace(g.HW, 'xmastree', x, y) && g.canPlace(g.HW, 'snowman', x + 3, y)) spot = [x, y];
    const c0 = S.coins; g.setMode('place', { t: 'snowman' }); g.setGhost({ x: spot[0] + 3, y: spot[1] }); g.confirmPlace(); g.setMode('select');
    const paid = c0 - S.coins, sm = S.objs[S.objs.length - 1];
    const tree = g.addObj('xmastree', spot[0], spot[1]); g.centerOn(spot[0] + 2, spot[1] + 1.5); g.cam.z = 1.4;
    return { paid, price: __f.priceOf('snowman'), full: g.TYPES.snowman.cost, placed: sm.t, spot, tree: tree.id }; });
  ok(r1.placed === 'snowman' && r1.paid === r1.price && r1.price === Math.round(r1.full * 0.8 / 10) * 10, 'in season the snowman is 8 折 through the real buy flow: ' + JSON.stringify(r1));
  await pg.waitForTimeout(500);
  ok(await ev(() => [...__g.SPRITES.keys()].some(k => k.startsWith('fe|xmastree|')) && [...__g.SPRITES.keys()].some(k => k.startsWith('fe|snowman|'))), 'festival pieces are drawn from cached sprites');
  await pg.screenshot({ path: `${OUT}/x1_festival_season.png` });
  // the 节日 tab: a red dot, six sets with the one in season first, struck-through full price and the 8 折 tag
  await pg.click('[data-dock=build]'); await pg.waitForTimeout(200);
  ok(await pg.isVisible('[data-tab=fest] .dot'), 'the 节日 tab shows a dot in season');
  await pg.click('[data-tab=fest]'); await pg.waitForTimeout(300);
  const r2 = await ev(() => { const sets = [...document.querySelectorAll('#sheetBody .fset')]; return { n: sets.length, first: sets[0].querySelector('h3').textContent, on: sets[0].classList.contains('on'),
    offTags: sets[0].querySelectorAll('.off').length, struck: sets[0].querySelectorAll('.cost s').length, items: document.querySelectorAll('#sheetBody .fset [data-buy]').length,
    decorHasFest: false }; });
  ok(r2.n === 6 && r2.on && /圣诞/.test(r2.first) && /8 折/.test(r2.first) && r2.offTags >= 1 && r2.struck >= 1 && r2.items === r0.items, 'festival tab lists the sets, christmas first and discounted: ' + JSON.stringify(r2));
  await pg.screenshot({ path: `${OUT}/x2_festival_tab.png` });
  await pg.click('[data-tab=decor]'); await pg.waitForTimeout(200);
  ok(!(await pg.$('#sheetBody [data-buy=snowman]')), 'festival pieces live in their own tab, not under 装饰');
  // neighbours' decor gifts are the small pieces of the set in season
  const r3 = await ev(() => { const S = __g.S, keep = Math.random; S.giftDay = null; S.gifts = []; Math.random = () => 0.8; __f.dailyGifts(); Math.random = keep;
    const its = S.gifts.filter(g => g.k === 'item').map(g => g.it); return { its, xmas: its.every(k => __g.TYPES[k].fest === 'xmas' && __g.TYPES[k].w === 1) }; });
  ok(r3.its.length > 0 && r3.xmas, 'neighbours send christmas pieces in season: ' + JSON.stringify(r3));
  // a festival piece raises the income of a neighbouring house like any decor
  const r4 = await ev(id => { const g = __g, t = g.HW.byId.get(id); let h = null;
    for (let y = t.y - 3; y <= t.y + 4 && !h; y++) for (let x = t.x - 3; x <= t.x + 4 && !h; x++) if (g.canPlace(g.HW, 'cabin', x, y)) h = g.addObj('cabin', x, y, { b: 9 });
    return { d: g.decorBonus(h), b: g.TYPES.xmastree.bonus }; }, r1.tree);
  ok(r4.d >= r4.b, 'the christmas tree counts as decor for a house next to it: ' + JSON.stringify(r4));
  await ev(d => { __g.closeSheet(); window.__adv(-d); }, back);
  ok(await ev(() => __f.priceOf('snowman') === __g.TYPES.snowman.cost), 'back out of season, full price again');
}
// ---- demolish through the card: 拆除 → 确认拆除 removes the building and refunds half
{
  await ev(() => { __g.closeModal(); __g.closeSheet(); __g.setMode('select'); });
  const r = await ev(() => { const g = __g, S = g.S; let spot = null;
    const N = Math.sqrt(g.TERR.length); for (let y = 0; y < N && !spot; y++) for (let x = 0; x < N && !spot; x++) if (g.HW.owned(x, y) && g.canPlace(g.HW, 'cottage', x, y)) spot = [x, y];
    if (!spot) return null; const o = g.addObj('cottage', spot[0], spot[1]); g.openCard(o, true); return { id: o.id, c: S.coins }; });
  ok(!!r, 'a free spot for the demolish check');
  if (r) {
    await pg.click('#card [data-act=demo]'); await pg.waitForTimeout(150);
    const after = await ev(([id, c]) => ({ gone: !__g.HW.byId.get(id), refund: __g.S.coins - c, modal: !document.querySelector('#modal').hidden }), [r.id, r.c]);
    ok(after.gone && after.refund > 0 && !after.modal, '确认拆除 demolishes (no other window opens): ' + JSON.stringify(after));
  }
}
// every data-act name is handled once: a duplicate `case` silently shadows the later one
{
  const src = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const i = src.indexOf("document.addEventListener('click'"), j = src.indexOf("$('sheetClose').onclick", i);
  const names = [...src.slice(i, j).matchAll(/case '([\w-]+)':/g)].map(m => m[1]);
  const dup = names.filter((n, k) => names.indexOf(n) !== k);
  ok(names.length > 30 && dup.length === 0, 'no duplicate actions in the click handler: ' + dup.join(','));
}
// Google Fonts hanging (as where it is blocked) must not hold up the start
{
  const p2 = await ctx.newPage(); await p2.route(/fonts\.(googleapis|gstatic)\.com/, () => {});   // never answered
  const t0 = Date.now(); await p2.goto(`http://localhost:${PORT}/`, { waitUntil: 'commit' });
  const started = await p2.waitForFunction(() => window.__g && __g.S && __g.HW, null, { timeout: 8000 }).then(() => true, () => false);
  ok(started, 'the game starts while web fonts hang: ' + (Date.now() - t0) + ' ms'); await p2.close();
}
// ---- player guide: the 玩法 button, every tab, and the entry points in settings and the welcome window
await ev(() => { __g.closeSheet(); __g.closeModal(); });
await pg.click('#zguide'); await pg.waitForTimeout(300);
ok((await pg.textContent('#sheetTitle')) === '玩法指南', 'guide button opens the guide');
const gtabs = await pg.$$eval('#sheetTabs [data-gtab]', b => b.map(x => x.dataset.gtab));
ok(gtabs.length === 8, 'guide has 8 tabs: ' + gtabs.join(','));
const seen = new Set();
for (const k of gtabs) { await pg.click(`[data-gtab=${k}]`); const t = await pg.textContent('#sheetBody'); ok(t.length > 80 && !seen.has(t) && !/\{(coin|goods|bolt)\}/.test(t), 'guide tab has its own text: ' + k); seen.add(t); }
await pg.click('[data-gtab=start]'); await pg.waitForTimeout(200); await pg.screenshot({ path: `${OUT}/g1_guide.png` });
await pg.click('#sheetClose'); await pg.click('[data-dock=settings]'); await pg.click('[data-act=openGuide]'); await pg.waitForTimeout(200);
ok((await pg.textContent('#sheetTitle')) === '玩法指南', 'settings opens the guide');
await pg.click('#sheetClose');
await ev(() => { __g.S.welcomed = false; }); await pg.reload(); await pg.waitForFunction(() => window.__g && __g.S);
// the demo video: from the welcome window (and back), loaded only on play, served as video/mp4
await pg.click('#modal [data-act=demoW]'); await pg.waitForTimeout(200);
{ const v = await ev(() => { const v = document.querySelector('#modal video'); return v && { src: v.getAttribute('src'), pre: v.preload, poster: v.getAttribute('poster') }; });
  ok(v && v.src === 'media/demo.mp4' && v.pre === 'none' && v.poster === 'media/demo.jpg', 'welcome window opens the demo video: ' + JSON.stringify(v)); }
await pg.screenshot({ path: `${OUT}/v1_demo_video.png` });
await pg.click('#modal [data-act=regBack]'); await pg.waitForTimeout(150);
ok(await pg.isVisible('#modal [data-act=demoW]') && await pg.isVisible('#modal [data-act=openGuide]'), 'back from the video to the welcome window');
{ const r = await ev(async () => { const a = await fetch('media/demo.mp4'), b = await fetch('media/demo.jpg', { method: 'HEAD' });
    return [a.status, a.headers.get('content-type'), (await a.arrayBuffer()).byteLength, b.status]; });
  ok(r[0] === 200 && r[1] === 'video/mp4' && r[2] > 1e6 && r[2] < 15e6 && r[3] === 200, 'demo video and poster are served: ' + JSON.stringify(r)); }
ok(await pg.isVisible('#modal [data-act=openGuide]'), 'welcome window offers the guide');
await pg.click('#modal [data-act=openGuide]'); await pg.waitForTimeout(200);
ok((await pg.textContent('#sheetTitle')) === '玩法指南' && !(await pg.isVisible('#modal')), 'welcome window opens the guide');
await pg.click('#sheetBody .demoBtn[data-act=demoVideo]'); await pg.waitForTimeout(150);
ok(await ev(() => !!document.querySelector('#modal video.demo')) && await pg.isVisible('#modal [data-act=closeModal]'), 'the guide opens the demo video');
await pg.click('#modal [data-act=closeModal]'); ok(!(await pg.isVisible('#modal')), 'closing the video window');
// a scenario that throws counts as a failure and the next one still runs
async function scenario(f) { try { await f(); } catch (e) { ok(false, 'scenario crashed: ' + String((e && e.message) || e).split('\n')[0]); } }
// ======== saves, sync and windows (ISSUES.md): each block is a way players could lose progress or get things twice ========
const URL0 = `http://localhost:${PORT}/`;
async function openPage(ctx, wait = true) {
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|ERR_FAILED/.test(m.text())) p.errs.push(m.text()); });
  await p.goto(URL0);
  if (wait) await p.waitForFunction(() => window.__g && __g.S && window.__s && (window.__stBoot || !__s.today), null, { timeout: 20000 });   // (builds before 2026-11-30 have no __stBoot)
  return p;
}
const seed = (ctx, raw) => ctx.addInitScript(r => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('sunnytown.save.v1', r); sessionStorage.setItem('seeded', '1'); } }, raw);
const shut = p => p.evaluate(() => { while (__s.modalCur && !__s.modalCur.lock && !document.getElementById('modal').hidden) __s.closeModal(); });
const sheetsOK = p => p.evaluate(() => { const bad = []; for (const k of ['shop', 'collect', 'gifts', 'settings', 'friends']) { try { __s.openSheet(k); } catch (e) { bad.push(k + ': ' + e.message); } }
  try { __s.openSheet('shop'); document.querySelector('[data-tab=inv]').click(); } catch (e) { bad.push('inv: ' + e.message); } __s.closeSheet(); return bad; });

// ---- old saves from every released version load (real saves made in those versions, tests/fixtures/old_saves.json)
await scenario(async () => { const OLD = JSON.parse(fs.readFileSync(new URL('./fixtures/old_saves.json', import.meta.url), 'utf8'));
  for (const [v, save] of Object.entries(OLD)) {
    const ctx = await browser.newContext(); await seed(ctx, JSON.stringify(save)); const p = await openPage(ctx);
    const toasts = await p.evaluate(() => document.getElementById('toasts').textContent);
    const r = await p.evaluate(old => { const S = __g.S, T = __g.TYPES, real = o => !['wild', 'fixed'].includes(T[o.t].cat);
      return { lv: S.level, coins: S.coins, q: S.q, objs: S.objs.filter(real).length, oldObjs: old.objs.filter(o => T[o.t] && real(o)).length, owned: S.owned.filter(Boolean).length,
        tree: S.inv.tree, tickets: S.tickets, pity: S.lucky.pity, days: [S.wheel.d, S.wheel.shown, S.lucky.d, S.giftDay, S.nb.day, S.med.day, S.matDay, S.colDay.d].every(x => typeof x === 'number'),
        unk: S.unk.length, stale: __s.TOWN.stale, fixed: S.objs.filter(o => T[o.t].cat === 'fixed').length }; }, save);
    const lost = r.oldObjs - r.objs, badSheets = await sheetsOK(p);
    ok(r.lv === save.level && r.coins >= save.coins && r.q >= save.q && r.tree >= 2 && r.days && !r.unk && !r.stale && r.fixed === 4 && r.owned >= save.owned.filter(Boolean).length
      && (!('tickets' in save) || r.tickets === save.tickets) && (!save.lucky || r.pity === save.lucky.pity) && (lost <= 0 || toasts.includes('地图变了')) && !badSheets.length && !p.errs.length,
      `old save from ${v} loads (${lost > 0 ? lost + ' moved off new terrain, the player is told' : 'nothing lost'}): ` + JSON.stringify({ r, badSheets, errs: p.errs.slice(0, 2) }));
    await p.evaluate(() => __s.save()); await p.reload(); await p.waitForFunction(() => window.__g && __g.S && (window.__stBoot || !__s.today));
    ok(await p.evaluate(() => __g.S.level) === save.level, `old save from ${v} is written back and reads again`);
    await ctx.close();
  }
});
// ---- saves missing every field added later, odd values anywhere, and days stored the old way ('YYYY-M-D')
await scenario(async () => { const r = await ev(() => { const g = __g, s = __s;
    const m = g.migrate({ objs: [{ id: 5, t: 'cabin', x: 44, y: 44, b: 2 }], owned: [], mapv: 3 });
    const e = g.migrate({ objs: [] }), y = new Date(Date.now() - 86400000), ymd = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    const now = new Date(Date.now()), o = g.migrate({ objs: [], owned: [true], wheel: { d: ymd(y), s: 3, shown: ymd(now) }, lucky: { d: ymd(now), n: 1 }, giftDay: ymd(now), nb: { day: ymd(now), d: {} } });
    return { cabin: m.objs.some(o => o.t === 'cabin'), land: m.owned[Math.floor(44 / 6) * 11 + Math.floor(44 / 6)], fields: [m.ch, m.syncCh, m.unk.length, m.inboxDone.length, m.wheel.d, m.lucky.pity, m.giftDay, m.stats.rent, m.tickets, m.matDay].join(),
      defLand: e.owned.filter(Boolean).length, wheelD: o.wheel.d === s.today() - 1, shown: o.wheel.shown === s.today(), luckyToday: o.lucky.d === s.today(), gift: o.giftDay === s.today(), nb: o.nb.day === s.today() }; });
  ok(r.cabin && r.land && r.fields === '0,0,0,0,0,0,0,0,0,0' && r.defLand === 4, 'a save with only objects loads with every newer field at its start value: ' + JSON.stringify(r));
  ok(r.wheelD && r.shown && r.luckyToday && r.gift && r.nb, 'days saved as text by older versions become day numbers: ' + JSON.stringify(r));
  const f = await ev(() => { const g = __g, base = JSON.parse(JSON.stringify(g.S)), junk = [null, 0, -5, 1e15, 'x', '', [], {}, [null], { a: 1 }, true, '2026-1-1', [[1]], { objs: 1 }];
    let seed = 7; const rnd = n => { seed = (seed * 16807) % 2147483647; return seed % n; }, pick = a => a[rnd(a.length)];
    const bad = [];
    for (const top of [null, undefined, 'x', 5, [], {}, { objs: 'x' }, { objs: null }, { objs: [null, 5, 'x', { t: 'cabin' }, { t: 'nosuch', x: 1, y: 1 }] }]) { try { g.migrate(top); } catch (e) { bad.push('top: ' + e.message); } }
    for (let i = 0; i < 600; i++) {
      const s = JSON.parse(JSON.stringify(base));
      for (let k = 0; k <= i % 5; k++) { const key = pick(Object.keys(s)), v = s[key];
        if (Array.isArray(v) && v.length && rnd(3)) { const j = rnd(v.length); if (v[j] && typeof v[j] === 'object' && rnd(4)) { const ks = Object.keys(v[j]); if (ks.length) v[j][pick(ks)] = pick(junk); } else v[j] = pick(junk); }
        else if (v && typeof v === 'object' && !Array.isArray(v) && rnd(3)) { const ks = Object.keys(v); if (ks.length) v[pick(ks)] = pick(junk); }
        else s[key] = pick(junk); }
      try { const m = g.migrate(s);
        const why = !Array.isArray(m.objs) ? 'objs' : m.owned.length !== 121 ? 'owned' : !m.objs.every(o => g.TYPES[o.t] && isFinite(o.x) && isFinite(o.y)) ? 'obj' : ![m.coins, m.level, m.goods, m.energy, m.nid, m.gid].every(Number.isFinite) ? 'numbers' : !Array.isArray(m.gifts) || typeof m.inv !== 'object' ? 'gifts/inv' : new Set(m.objs.map(o => o.id)).size !== m.objs.length ? 'ids' : '';
        if (why) bad.push('shape ' + i + ' ' + why + ' ' + JSON.stringify(s).length);
      } catch (e) { bad.push(i + ': ' + e.message); }
    }
    return bad; });
  ok(f.length === 0, 'migrate() never throws and always gives a usable town (600 damaged saves): ' + f.slice(0, 3).join(' | '));
});
// ---- #16 a save the game cannot read: no blank page; the old save is kept and shown as a save code
await scenario(async () => { const mk = await ev(() => { const s = JSON.parse(JSON.stringify(__g.S)); s.welcomed = true; s.wheel = { d: __s.today(), s: 1, shown: __s.today() }; return JSON.stringify(s); });
  const S0 = JSON.parse(mk), cases = {
    nullObj: s => { s.objs.push(null); s.objs.push({ id: 'x', t: 'cabin', x: 'a' }); }, statsNull: s => { s.stats = null; s.inv = null; s.gifts = 'x'; }, ownedShort: s => { s.owned = s.owned.slice(0, 10); },
    luckyNoPity: s => { s.lucky = { d: '', n: 0 }; s.wheel = null; }, facility: s => { const st = s.objs.find(o => o.t === 'station'); st.open = true; st.trains = 'x'; const h = s.objs.find(o => o.t === 'harbor'); h.open = true; h.ships = [{ k: 'nowhere', at: 1 }]; },
    dupIds: s => { s.objs.forEach(o => { o.id = 3; }); s.nid = 1; }, objsString: s => { s.objs = 'oops'; }, notJSON: null };
  for (const [name, f] of Object.entries(cases)) {
    let raw; if (f) { const s = JSON.parse(mk); f(s); raw = JSON.stringify(s); } else raw = mk.slice(0, mk.length >> 1);
    const ctx = await browser.newContext(); await seed(ctx, raw); const p = await openPage(ctx);
    const broken = name === 'objsString' || name === 'notJSON';
    const r = await p.evaluate(raw => ({ modal: document.getElementById('modal').textContent.slice(0, 12), kept: localStorage.getItem('sunnytown.save.broken') === raw,
      code: (document.getElementById('brokenCode') || {}).value || '', lv: __g.S.level, n: __g.S.objs.length }), raw);
    const sheets = broken ? [] : await sheetsOK(p);
    const codeOK = !broken || await p.evaluate(([c, raw]) => new TextDecoder().decode(Uint8Array.from(atob(c), x => x.charCodeAt(0))) === raw, [r.code, raw]);
    ok(!p.errs.length && !sheets.length && (broken ? r.modal.includes('存档读不出来') && r.kept && codeOK : r.lv === S0.level && r.n > 10), `#16 ${name}: the game starts` + (broken ? ', keeps the old save and shows its code' : ' with the town') + ': ' + JSON.stringify({ r: { ...r, code: r.code.length }, sheets, errs: p.errs.slice(0, 2) }));
    await ctx.close();
  }
  // content.js did not arrive: not a blank page either
  const ctx = await browser.newContext(); await ctx.route('**/content.js', r => r.fulfill({ status: 404, body: '' }));
  const p = await openPage(ctx, false); await p.waitForSelector('#bootFail', { timeout: 10000 }).catch(() => {});
  ok(await p.isVisible('#bootFail #bootRetry'), '#16 when the game files do not load, a 「重新加载」 screen instead of a blank page');
  await ctx.close();
});
// ---- #4 a save from a newer version (types this page does not know): kept, not drawn; the page stops saving and offers to update
await scenario(async () => { const add = `Object.defineProperty(window,'SUNNY_CONTENT',{configurable:true,set(v){ v.TYPES.zzfuture={...v.TYPES.bench, name:'未来长椅'}; v.CROPS.zzcrop={...v.CROPS.wheat}; Object.defineProperty(window,'SUNNY_CONTENT',{value:v,writable:true,configurable:true}); }});`;
  const ctxN = await browser.newContext(); await ctxN.addInitScript(add); const pn = await openPage(ctxN);
  const raw = await pn.evaluate(() => { const S = __g.S; S.welcomed = true; S.objs.push({ id: S.nid++, t: 'zzfuture', x: 44, y: 50, b: 0 }); S.inv.zzfuture = 2; S.gifts.push({ id: S.gid++, from: 'n1', at: Date.now(), k: 'item', it: 'zzfuture' });
    S.objs.push({ id: S.nid++, t: 'farm', x: 47, y: 50, b: 0, c: 'zzcrop', p: Date.now() }); return JSON.stringify(S); });
  await ctxN.close();
  const ctx = await browser.newContext(); await seed(ctx, raw); const p = await openPage(ctx);
  const r = await p.evaluate(() => ({ modal: __s.modalCur && __s.modalCur.kind, stale: __s.TOWN.stale, unk: __g.S.unk.map(o => o.t), inv: __g.S.inv.zzfuture, saved: __s.save() }));
  ok(r.modal === 'stale' && r.stale && r.unk.join() === 'zzfuture' && r.inv === 2 && r.saved === false && await p.evaluate(raw => localStorage.getItem('sunnytown.save.v1') === raw, raw), '#4 an older page keeps the newer town untouched and offers to update: ' + JSON.stringify(r));
  ok(!(await sheetsOK(p)).length && !p.errs.length, '#4 its panels still open (the unknown items are hidden)');
  // 更新: still unknown after the update (content taken out of the game) → it carries on and keeps them in the save
  await Promise.all([p.waitForEvent('load'), p.click('[data-act=update]')]); await p.waitForFunction(() => window.__g && __g.S && (window.__stBoot || !__s.today));
  const r2 = await p.evaluate(() => { __s.touch(); __s.save(); const d = JSON.parse(localStorage.getItem('sunnytown.save.v1')); return { modal: __s.modalCur && __s.modalCur.kind, unk: d.unk.map(o => o.t).join(), inv: d.inv.zzfuture, gift: d.gifts.some(g => g.it === 'zzfuture'), crop: d.objs.some(o => o.cx === 'zzcrop') }; });
  ok(r2.modal !== 'stale' && r2.unk === 'zzfuture' && r2.inv === 2 && r2.gift && r2.crop, '#4 after updating it plays on and the save still holds them: ' + JSON.stringify(r2));
  const saved = await p.evaluate(() => localStorage.getItem('sunnytown.save.v1')); await ctx.close();
  // the newer version gets everything back
  const ctx2 = await browser.newContext(); await ctx2.addInitScript(add); await seed(ctx2, saved); const p2 = await openPage(ctx2);
  ok(await p2.evaluate(() => __g.S.objs.some(o => o.t === 'zzfuture') && !__g.S.unk.length && __g.S.objs.some(o => o.c === 'zzcrop') && !__s.TOWN.stale), '#4 a version that knows them puts them back on the map');
  await ctx2.close();
});
// ---- #5 two tabs: only one saves; the other pauses and can take over without losing the first one's progress
await scenario(async () => { const ctx = await browser.newContext(); const p1 = await openPage(ctx); await shut(p1);
  await p1.waitForFunction(() => __s.TAB.writer);
  await p1.evaluate(() => { __g.S.coins = 1000; __s.touch(); __s.save(); });
  const p2 = await openPage(ctx); await p2.waitForFunction(() => __s.TAB.paused, null, { timeout: 5000 }).catch(() => {});
  ok(await p2.evaluate(() => __s.TAB.paused && __s.modalCur.kind === 'tab' && !__s.save()), '#5 a second tab pauses and does not save');
  await p1.evaluate(() => { __g.S.coins = 2000; __s.touch(); });   // not saved yet: the take-over asks the first tab to save
  await p2.click('[data-act=tabHere]'); await p2.waitForFunction(() => __s.TAB.writer, null, { timeout: 5000 });
  ok(await p2.evaluate(() => __g.S.coins) === 2000 && await p1.evaluate(() => __s.TAB.paused && __s.modalCur.kind === 'tab'), '#5 「在这里玩」: the first tab saves and pauses, this one carries on with its progress');
  await p2.evaluate(() => { __g.S.coins = 424242; __g.S.level = 7; __s.touch(); __s.save(); });
  await p2.close({ runBeforeUnload: true }); await p1.waitForTimeout(300); await p1.close({ runBeforeUnload: true });
  const p3 = await openPage(ctx);
  ok(await p3.evaluate(() => __g.S.coins + '/' + __g.S.level) === '424242/7', '#5 closing the older tab last no longer overwrites the newer progress');
  await ctx.close();
});
// ---- #10 turning the device clock back and forth gives no extra daily rewards
await scenario(async () => { const ctx = await browser.newContext(); await ctx.addInitScript(() => { const real = Date.now.bind(Date); window.__off = 0; Date.now = () => real() + window.__off; });
  const p = await openPage(ctx); await shut(p);
  const r = await p.evaluate(() => { const S = __g.S, D = 86400000; S.welcomed = true; S.gifts = []; S.giftDay = 0; const out = { spins: 0, free: 0, mats: 0, gifts: [] };
    for (const off of [0, -D, 0, -D, 0, D, 0, D, 0]) { window.__off = off;
      if (__s.wheelReady()) { __s.spinWheel(); out.spins++; }
      if (__s.luckyFree() > 0) { __s.luckyDraw('free'); out.free++; }
      const m = Object.values(S.mats).reduce((a, b) => a + b, 0); __s.matFree(); if (Object.values(S.mats).reduce((a, b) => a + b, 0) > m) out.mats++;
      const g = S.gifts.length; __s.dailyGifts(); out.gifts.push(S.gifts.length - g); }
    window.__off = 0; return out; });
  ok(r.spins === 2 && r.free === 2 && r.mats === 2 && r.gifts.filter(Boolean).length === 2, '#10 nine clock flips: today\'s rewards once, tomorrow\'s once (taken early, not again): ' + JSON.stringify(r));
  await ctx.close();
});
// ---- #9 storage that cannot be written: a banner, a toast when saving fails
await scenario(async () => { const ctx = await browser.newContext(); await ctx.addInitScript(() => { Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; });
  const p = await openPage(ctx); await shut(p);
  const r = await p.evaluate(() => { __s.touch(); const ok = __s.save(); return { ok, banner: !document.getElementById('sbanner').hidden && document.getElementById('sbanner').textContent, toast: document.getElementById('toasts').textContent }; });
  ok(r.ok === false && r.banner && r.banner.includes('存不了进度') && r.toast.includes('进度没能存进'), '#9 storage failure is shown: ' + JSON.stringify(r));
  await ctx.close();
});
// ---- #11 a full collection set shows on the 收藏 button after a reload
await scenario(async () => { const ctx = await browser.newContext(); const p = await openPage(ctx); await shut(p);
  await p.evaluate(() => { const S = __g.S; for (const it in __g.COLLECTIONS.farm.items) S.col[it] = 1; S.welcomed = true; __s.save(); });
  await p.reload(); await p.waitForFunction(() => window.__g && __g.S && (window.__stBoot || !__s.today));
  ok(await p.evaluate(() => !document.getElementById('colBadge').hidden), '#11 the 收藏 badge is there after a reload');
  await ctx.close();
});
// ---- #13 the thief waits while the player is in a friend's town
await scenario(async () => { const ctx = await browser.newContext(); await ctx.addInitScript(() => { const rn = Date.now.bind(Date); let off = 0; Date.now = () => rn() + off; window.__adv = ms => { off += ms; }; });
  const p = await openPage(ctx); await shut(p);
  const r = await p.evaluate(() => { const g = __g, h = g.addObj('cabin', 44, 49, { b: g.TYPES.cabin.steps }); g.bootWorld(); g.spawnThief(1, g.HW.byId.get(h.id)); const c0 = g.S.coins = 5000, th = g.EV.thief;
    if (!th) return null;
    g.showTown(g.nbWorld(window.SUNNY_CONTENT.NEIGHBORS[0].id)); window.__adv(120000); g.tickEvents(); const away = g.S.coins === c0 && !th.gone;
    g.goHome(); g.tickEvents(); const back = g.S.coins === c0 && !th.gone && th.until > Date.now();
    window.__adv(th.until - Date.now() + 1000); g.tickEvents(); return { away, back, struck: g.S.coins < c0 }; });
  ok(r && r.away && r.back && r.struck, '#13 the thief\'s time stops while visiting a friend (and runs on at home): ' + JSON.stringify(r));
  await ctx.close();
});
// ---- #14 windows wait for each other instead of replacing one another
await scenario(async () => { await ev(() => { __g.closeModal(); __g.closeSheet(); });
  const r = await ev(() => { const g = __g, S = g.S, s = __s;
    S.wheel = { d: 0, s: 0, shown: 0 }; s.openWheel(); S.xp = s.xpNeed(S.level) - 1; s.addXP(5);   // e.g. the wheel's xp prize
    const a = { wheelStill: s.modalCur.kind === 'wheel', lvWaits: s.modalQ.some(e => e.kind === 'lv') };
    s.closeModal(); a.lvNext = s.modalCur && s.modalCur.kind === 'lv' && document.getElementById('modal').textContent.includes(String(S.level)); s.closeModal();
    // a set redeemed: the level-up and the rare building both show, one after the other
    for (const it in g.COLLECTIONS.farm.items) S.col[it] = 1; S.xp = s.xpNeed(S.level) - 10; s.redeemSet('farm');
    a.first = s.modalCur && s.modalCur.kind; s.closeModal(); a.second = document.getElementById('modal').hidden ? '' : document.getElementById('modal').textContent.slice(0, 8);
    s.closeModal(); return a; });
  ok(r.wheelStill && r.lvWaits && r.lvNext, '#14 a level-up from the wheel waits until the wheel is closed: ' + JSON.stringify(r));
  ok(r.first === 'lv' && /集齐|稀有/.test(r.second), '#14 a set redeemed: level-up, then the rare building: ' + JSON.stringify(r));
  await ev(() => { __g.setMode('select'); __g.closeModal(); });
});
// ---- polish: map keys while typing, gifts and prizes taken down go back to the store, save codes are shorter
await scenario(async () => { const r = await ev(() => { __g.closeModal(); __g.closeSheet(); __s.openSheet('feedback'); const el = document.getElementById('fbContact'), z0 = __g.cam.z; el.focus();
    for (const key of ['+', '-', '=']) el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return { zoom: __g.cam.z === z0, open: __g.sheetKind === 'feedback', blurred: document.activeElement !== el }; });
  ok(r.zoom && r.open && r.blurred, 'typing + - or Esc in a text box does not zoom or close the panel: ' + JSON.stringify(r));
  await ev(() => __g.closeSheet());
  const d = await ev(() => { const g = __g, S = g.S; S.inv.fountain = 1; g.setMode('place', { t: 'fountain', inv: true }); let spot = null;
    for (let y = 30; y < 62 && !spot; y++) for (let x = 30; x < 62 && !spot; x++) if (g.canPlace(g.HW, 'fountain', x, y)) spot = [x, y];
    g.setGhost({ x: spot[0], y: spot[1] }); g.confirmPlace(); const o = S.objs[S.objs.length - 1], c0 = S.coins; g.demolish(o);
    return { free: o.free, coins: S.coins - c0, back: S.inv.fountain, gone: !S.objs.includes(o) }; });
  ok(d.free === 1 && d.coins === 0 && d.back === 1 && d.gone, 'a decoration placed from the store goes back to it when taken down, no coins: ' + JSON.stringify(d));
  const z = await ev(async () => { const snap = JSON.stringify(__g.S), a = __s.encodeSave(), zp = __s.encodeSaveZ(), b = await zp, back = await __s.decodeSave(b), old = await __s.decodeSave(a);
    return { a: a.length, b: b.length, same: JSON.stringify(back) === snap && JSON.stringify(old) === snap }; });
  ok(z.same && z.b * 3 < z.a, 'save codes are compressed and old codes still read: ' + JSON.stringify(z));
});
ok(errs.filter(e => !/404/.test(e)).length === 0, 'errors: ' + errs.join(' | '));
console.log(`PASS ${pass} FAIL ${fail}`);
await browser.close(); process.exit(fail ? 1 : 0);
