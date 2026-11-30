// Buildings, services, events, terrain and the fixed facilities, through the real game code with a debug hook.
// Functional + visual test of the new buildings and systems (offline build, virtual clock, debug hook).
import fs from 'fs'; import path from 'path';
import { serveGame, launch, port, OUT as OUTROOT } from './lib.mjs';
const PORT = port(8820), OUT = path.join(OUTROOT, 'features');
fs.mkdirSync(OUT, { recursive: true });
const HOOK = `window.__g={get S(){return S}, set S(v){S=v}, get HW(){return HW}, get VW(){return VW}, EV, ROUTES, TRADES, RAIL_X, RAIL_Y0, OIL_JOBS, QUESTS, TYPES, TERR, buildable, WATER_DIST, hasView, viewBonus, servicesOf, incomeBonus, townBonus, decorBonus, shipState, sendShip, unloadShip, startTrade, finishTrade, unlockFixed, buyTrain, buyShip, startOil, collectOil, upgradeOil, fitTerrain, newState, tickEvents, medLeft, interact, buildStep, addObj, setMode, setGhost, confirmPlace, canPlace, bubbleKind, migrate, bootWorld, closeModal, closeSheet, openCard, centerOn, cam, popStats, nbHelp, get ghost(){return ghost}, get sheetKind(){return sheetKind}, collectShop, shopStars, starBonus, maybeDrop, redeemSet, colReady, COLLECTIONS, SHOP_STARS, SPRITES, floats, luckyDraw, luckyFree, spinWheel, wheelReady, demolish, LUCKY, WHEEL, buyDock, renderSheet, get peds(){return peds}, get pedWorld(){return pedWorld}, get edgeMarks(){return edgeMarks}, pedTarget, pedXY, updatePeds, spawnThief, spawnPatient, tapCase, startUpgrade, upgradeStep, facLevel, facStat, svcLevel, svcR, CASES, nbWorld, showTown, goHome, paidFor, closeCard, VIEW, zoomAt, BADGES, checkBadges, badgeState, badgeUnclaimed, badgeOwed, claimBadges, buyBadgeDecor, badgeTitle, get badgeChecks(){return badgeChecks}, get badgeHello(){return badgeHello}, get W(){return W}, get H(){return H}};\nstart();\n`;
const SAFE_HOOK = `window.__s={...(typeof today!=='undefined'?{today}:{}),...(typeof dayVal!=='undefined'?{dayVal}:{}),...(typeof unknownKeys!=='undefined'?{unknownKeys}:{}),...(typeof encodeSave!=='undefined'?{encodeSave}:{}),...(typeof encodeSaveZ!=='undefined'?{encodeSaveZ}:{}),...(typeof decodeSave!=='undefined'?{decodeSave}:{}),...(typeof readBackup!=='undefined'?{readBackup}:{}),...(typeof render!=='undefined'?{render}:{}),...(typeof openWheel!=='undefined'?{openWheel}:{}),...(typeof queueModal!=='undefined'?{queueModal}:{}),...(typeof showModal!=='undefined'?{showModal}:{}),...(typeof closeModal!=='undefined'?{closeModal}:{}),...(typeof addXP!=='undefined'?{addXP}:{}),...(typeof xpNeed!=='undefined'?{xpNeed}:{}),...(typeof redeemSet!=='undefined'?{redeemSet}:{}),...(typeof colBadge!=='undefined'?{colBadge}:{}),...(typeof takeGift!=='undefined'?{takeGift}:{}),...(typeof dailyGifts!=='undefined'?{dailyGifts}:{}),...(typeof luckyDraw!=='undefined'?{luckyDraw}:{}),...(typeof luckyFree!=='undefined'?{luckyFree}:{}),...(typeof wheelReady!=='undefined'?{wheelReady}:{}),...(typeof spinWheel!=='undefined'?{spinWheel}:{}),...(typeof matFree!=='undefined'?{matFree}:{}),...(typeof migrate!=='undefined'?{migrate}:{}),...(typeof save!=='undefined'?{save}:{}),...(typeof touch!=='undefined'?{touch}:{}),...(typeof openSheet!=='undefined'?{openSheet}:{}),...(typeof closeSheet!=='undefined'?{closeSheet}:{}),...(typeof renderSheet!=='undefined'?{renderSheet}:{}), get modalCur(){return typeof modalCur!=='undefined'?modalCur:null}, get modalQ(){return typeof modalQ!=='undefined'?modalQ:[]}, get TAB(){return typeof TAB!=='undefined'?TAB:{}}, get TOWN(){return typeof TOWN!=='undefined'?TOWN:{}}};\n`;   // save / sync / window internals (guarded, so the same tests can run against older builds)
const FEST_HOOK = 'window.__f={FESTIVALS, feDay, feSeason, priceOf, feGifts, dailyGifts, DRAW};\n';   // festival decor
const FARM_HOOK = 'window.__m={makeReady, collectMake, QG, MAKE_ICONS, RANCH, helpNeighbor, renderCard, get mode(){return mode}};\n';   // farm buildings
const CROP_HOOK = 'window.__crop={CROPS, cropState, cropStage, witherAfter};\n';   // crops
const PATH_HOOK = 'window.__p={reach, connected, paintRoad, get paveSel(){return paveSel}, get mode(){return mode}, cleanObjs, updateCars, get cars(){return cars}, pedEdges, isPath, isRoad, QG};\n';   // footpaths
const SIGN_HOOK = 'window.__c={SIGN, signToday, signFill, signReady, signView, monthOf, monthDay0, monthLen, bitCount, readSign, showDailyTab, MOON_FLOWERS, moonMonth, BG, get dailyTab(){return dailyTab}};\n';   // 签到日历
const EXPD_HOOK = 'window.__x={EXPD, campLv, campTeams, regionLock, sendTeam, collectTeams, tripHaul, campUpgrade, campStep, openCamp, matsWanted, isBuilt, ITEM_ICONS, SET_ICONS};\n';   // expeditions
await serveGame(PORT, { hook: FEST_HOOK + FARM_HOOK + CROP_HOOK + PATH_HOOK + SIGN_HOOK + EXPD_HOOK + SAFE_HOOK + HOOK.replace('\nstart();\n', '') });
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
// ---- 签到日历: the daily window's 签到 tab — signing, the monthly marks, 补签卡, month rollover and the 满月门
{
  await ev(() => { __g.closeModal(); __g.closeSheet(); __g.setMode('select'); });
  const dom = t => new Date(t * 86400000).getUTCDate();   // day number → day of the month
  // signing marks today: the spin above did it (once: the second spin of the day changed nothing)
  let r = await ev(() => { const v = __c.signView(), t = __s.today(), k = new Date(t * 86400000).getUTCDate() - 1;
    return { today: !!(v.days >> k & 1), last: __g.S.sign.last === t, ready: __c.signReady(), n: __c.bitCount(v.days), stat: __g.S.stats.sign, badge: document.getElementById('wheelBadge').hidden }; });
  ok(r.today && r.last && !r.ready && r.n === 1 && r.stat === 1 && r.badge, 'a spin signs today, once: ' + JSON.stringify(r));
  // with the spin used, the 每日 button opens on 签到: today ticked, the 签到 button done, future days not tappable
  await pg.click('#zwheel'); await pg.waitForTimeout(250);
  r = await ev(() => { const P = document.getElementById('signPane'), t = __s.today(), k = new Date(t * 86400000).getUTCDate();
    const cells = [...P.querySelectorAll('.sd')], cell = cells[k - 1];
    return { tab: __c.dailyTab, shown: !P.hidden && document.querySelector('#modal [data-pane=wheel]').hidden, todayOk: cell.classList.contains('ok'), done: P.querySelector('[data-act=signToday]').disabled,
      later: cells.slice(k).every(c => c.classList.contains('later') && !c.dataset.act), n: cells.length, len: __c.monthLen(__c.monthOf(t)), title: P.querySelector('.sm0').textContent }; });
  ok(r.tab === 'sign' && r.shown && r.todayOk && r.done && r.later && r.n === r.len, 'the 签到 tab: today ticked, future days not tappable: ' + JSON.stringify(r));
  await pg.click('#modal .dtabs [data-v=wheel]');
  ok(await pg.isVisible('#modal .wheel') && !(await pg.isVisible('#signPane')), 'the 转盘 tab is one tap away');
  await pg.screenshot({ path: `${OUT}/d1_daily_wheel_tab.png` });
  await pg.click('#signLink'); ok(await pg.isVisible('#signPane'), 'the line under the wheel opens 签到');
  // the 签到 button alone marks today too (no spin needed)
  await ev(() => { __g.S.sign = __c.readSign(null); __c.showDailyTab('sign'); });
  ok(!(await ev(() => document.getElementById('wheelBadge').hidden)), 'an unsigned day lights the 每日 button');
  await pg.click('#signPane [data-act=signToday]'); await pg.waitForTimeout(150);
  r = await ev(() => ({ n: __c.bitCount(__c.signView().days), ready: __c.signReady(), badge: document.getElementById('wheelBadge').hidden, toast: document.getElementById('toasts').textContent, btn: document.querySelector('#signPane [data-act=signToday]').disabled }));
  ok(r.n === 1 && !r.ready && r.badge && r.btn && r.toast.includes('已签到 · 本月第 1 天'), 'the 签到 button marks today: ' + JSON.stringify(r));
  // the marks: 3, 7, 14, 21, 28 days this month, each once (other days set straight in the record for the test)
  r = await ev(() => { const S = __g.S, c = __c, t = __s.today(), m = c.monthOf(t), k = t - c.monthDay0(m), others = [...Array(c.monthLen(m)).keys()].filter(i => i !== k);
    const bits = n => others.slice(0, n).reduce((a, i) => a | (1 << i), 0), take = () => ({ t: S.tickets, c: S.coins, inv: S.inv.moongate || 0, col: Object.values(S.col).reduce((a, b) => a + b, 0) });
    S.sign = { m, days: bits(2), got: 0, last: t - 1, cards: 0, hp: 0 }; let b = take(); const a = c.signToday(), d1 = { n: a.n, got: a.got, tickets: S.tickets - b.t };
    S.sign.last = t - 1; S.sign.days = bits(27); b = take(); const e = c.signToday(), after = take();
    const d2 = { n: e.n, got: e.got, tickets: after.t - b.t, coins: after.c - b.c, gate: after.inv - b.inv, col: after.col - b.col, all: S.sign.got };
    S.sign.last = t - 1; const again = c.signToday(); return { d1, d2, again: again && again.got.length, want: 200 + 40 * S.level, last: c.SIGN.marks[4].it }; });
  ok(r.d1.n === 3 && r.d1.got.length === 1 && r.d1.tickets === 1, 'day 3 of the month: a ticket: ' + JSON.stringify(r.d1));
  ok(r.d2.n === 28 && r.d2.got.length === 4 && r.d2.tickets === 2 && r.d2.coins === r.want && r.d2.gate === 1 && r.d2.col === 1 && r.d2.all === 31 && r.last === 'moongate',
    'days 7/14/21/28: coins, two tickets, a collection piece and the 满月门, into the store: ' + JSON.stringify(r.d2));
  ok(r.again === 0, 'marks are given once a month');
  await ev(() => __c.showDailyTab('sign')); await pg.waitForTimeout(100);
  r = await ev(() => ({ got: document.querySelectorAll('#signPane .sm.got').length, place: !!document.querySelector('#signPane [data-act=placeRare][data-v=moongate]') }));
  ok(r.got === 5 && r.place, 'all five marks ticked, the gate can be placed from the calendar: ' + JSON.stringify(r));
  // 补签卡: only a day of this month before today that was not signed
  r = await ev(() => { const S = __g.S, c = __c, t = __s.today(), m = c.monthOf(t), d0 = c.monthDay0(m);
    S.sign = { m, days: 1 << (t - d0), got: 0, last: t, cards: 0, hp: 0 };
    const out = { none: c.signFill(d0).err }; S.sign.cards = 2;
    out.future = c.signFill(t + 1).err; out.today = c.signFill(t).err; out.lastMonth = c.signFill(d0 - 1).err; out.odd = c.signFill(d0 + 0.5).err;
    out.cardsLeft = S.sign.cards; const a = c.signFill(d0); out.ok = a.n; out.cards1 = S.sign.cards; out.twice = c.signFill(d0).err; out.cards2 = S.sign.cards; return out; });
  ok(/没有补签卡/.test(r.none) && r.future && r.today && r.lastMonth && r.odd && r.cardsLeft === 2, 'a card cannot sign the future, today or another month: ' + JSON.stringify(r));
  ok(r.ok === 2 && r.cards1 === 1 && /已经签过/.test(r.twice) && r.cards2 === 1, 'a card fills a missed day once: ' + JSON.stringify(r));
  // through the calendar: tap a missed day
  await ev(() => __c.showDailyTab('sign'));
  r = await ev(() => { const b = document.querySelector('#signPane .sd.miss'); return b ? { n: document.querySelectorAll('#signPane .sd.miss').length, tag: !!b.querySelector('small') } : null; });
  if (r) { await pg.click('#signPane .sd.miss'); await pg.waitForTimeout(100);
    const r2 = await ev(() => ({ n: document.querySelectorAll('#signPane .sd.miss').length, cards: __g.S.sign.cards, toast: document.getElementById('toasts').textContent }));
    ok(r.tag && r2.n === r.n - 1 && r2.cards === 0 && r2.toast.includes('用一张补签卡补上了'), 'tapping a missed day uses a card: ' + JSON.stringify([r, r2])); }
  else ok(await ev(() => new Date(__s.today() * 86400000).getUTCDate() <= 2), 'no missed day left to tap');
  await pg.screenshot({ path: `${OUT}/d2_daily_sign_tab.png` });
  await ev(() => __g.closeModal());
  // cards come from helping friends (every SIGN.helps helps, kept waiting while full) and now and then from the lucky tree
  r = await ev(() => { const g = __g, S = g.S, w = g.nbWorld('zhou'), os = w.objs.filter(o => ['house', 'shop', 'farm'].includes(g.TYPES[o.t].cat)).slice(0, 2);
    g.showTown(w); const h = g.nbHelp('zhou'); h.left = 5; h.done = []; h.targets = os.map(o => o.id);
    S.sign.cards = 0; S.sign.hp = __c.SIGN.helps - 1; __m.helpNeighbor(os[0]); const a = { cards: S.sign.cards, hp: S.sign.hp, toast: document.getElementById('toasts').textContent.includes('得到一张补签卡') };
    S.sign.cards = __c.SIGN.max; S.sign.hp = __c.SIGN.helps - 1; __m.helpNeighbor(os[1]); a.full = S.sign.cards; a.wait = S.sign.hp; g.goHome();
    const rnd = Math.random; S.sign.cards = 0; Math.random = () => 0.01; g.luckyDraw('coins'); a.lucky = S.sign.cards; Math.random = () => 0.5; g.luckyDraw('coins'); a.lucky2 = S.sign.cards;
    S.sign.cards = __c.SIGN.max; Math.random = () => 0.01; g.luckyDraw('coins'); a.luckyFull = S.sign.cards; Math.random = rnd;
    while (__s.modalCur && !document.getElementById('modal').hidden) __s.closeModal(); return a; });
  ok(r.cards === 1 && r.hp === 0 && r.toast, 'every 20th help gives a 补签卡: ' + JSON.stringify(r));
  ok(r.full === await ev(() => __c.SIGN.max) && r.wait === await ev(() => __c.SIGN.helps), 'no card beyond the limit; the next one waits: ' + JSON.stringify(r));
  ok(r.lucky === 1 && r.lucky2 === 1 && r.luckyFull === await ev(() => __c.SIGN.max), 'the lucky tree drops a card now and then: ' + JSON.stringify(r));
  // month rollover: last month's record counts as empty, signing starts the new month, cards and help progress carry over
  r = await ev(() => { const S = __g.S, c = __c, t = __s.today(), m = c.monthOf(t);
    S.sign = { m: m - 1, days: 0x3fffffff, got: 31, last: t - 1, cards: 3, hp: 4 };
    const v = c.signView(), before = { n: c.bitCount(v.days), got: v.got, ready: c.signReady() }, fill = c.signFill(c.monthDay0(m) - 2).err, a = c.signToday();
    return { before, fill, n: a && a.n, got: a && a.got.length, m: S.sign.m === m, rec: S.sign.got, cards: S.sign.cards, hp: S.sign.hp,
      cal: [c.monthOf(c.monthDay0(m)) === m, c.monthOf(c.monthDay0(m) - 1) === m - 1, c.monthLen(2028 * 12 + 1), c.monthLen(2026 * 12 + 1), c.monthLen(2026 * 12 + 11), new Date(c.monthDay0(2026 * 12 + 11) * 86400000).getUTCDay()] }; });
  ok(r.before.n === 0 && r.before.got === 0 && r.before.ready && r.fill && r.n === 1 && r.got === 0 && r.m && r.rec === 0 && r.cards === 3 && r.hp === 4,
    'a new month starts empty; cards carry over; last month cannot be filled: ' + JSON.stringify(r));
  ok(JSON.stringify(r.cal) === '[true,true,29,28,31,2]', 'calendar maths (month of a day, lengths, 1 Dec 2026 is a Tuesday): ' + JSON.stringify(r.cal));
  // the 满月门 in town: placed from the store, its card, it is not a 稀世珍藏 rare, its flowers follow the month
  r = await ev(() => { const g = __g, S = g.S; S.inv.moongate = (S.inv.moongate || 0) + 1; g.setMode('place', { t: 'moongate', inv: true }); let spot = null;
    for (let y = 40; y < 60 && !spot; y++) for (let x = 40; x < 60 && !spot; x++) if (g.canPlace(g.HW, 'moongate', x, y) && g.canPlace(g.HW, 'moongate', x + 2, y)) spot = [x, y];
    g.setGhost({ x: spot[0], y: spot[1] }); g.confirmPlace(); g.setMode('select'); const o = S.objs[S.objs.length - 1];
    g.centerOn(o.x + 1, o.y + 1); g.cam.z = 2.2; g.openCard(o); const card = document.getElementById('card').textContent; g.closeCard();
    const n = __c.BG.rares(), T = g.TYPES.moongate; delete T.sign; const n2 = __c.BG.rares(); T.sign = true;
    return { t: o.t, spot, card: card.includes('签到日历限定') && card.includes(__c.MOON_FLOWERS[__c.moonMonth()].n), rare: n2 === n + 1, flowers: __c.MOON_FLOWERS.length, sign: T.sign && !T.cost }; });
  ok(r.t === 'moongate' && r.card && r.rare && r.flowers === 12 && r.sign, 'the 满月门 stands in town, not for sale, not a 稀世珍藏 rare, its card names this month\'s flower: ' + JSON.stringify(r));
  await pg.waitForTimeout(1800); await pg.screenshot({ path: `${OUT}/d3_moongate.png` });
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
// every building key in content.js is unique: a duplicate key in the TYPES literal silently replaces the earlier one
{
  const src = fs.readFileSync(new URL('../content.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('const TYPES = {'), src.indexOf('\n};', src.indexOf('const TYPES = {')));
  const keys = [...body.matchAll(/^  ([a-z0-9_]+):\{/gm)].map(m => m[1]), dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  ok(keys.length > 150 && dup.length === 0, 'no duplicate building keys: ' + dup.join(','));
}
// ---- 徽章册: tiers, an old save's badges granted quietly, claiming and spending points, the 徽章 tab, no per-frame cost
{
  await ev(() => { __g.closeModal(); __g.closeSheet(); __g.closeCard(); __g.setMode('select'); });
  const town = await ev(() => JSON.stringify(__g.S));   // the big test town, put back afterwards
  const clearToasts = () => ev(() => document.querySelectorAll('#toasts .toast').forEach(e => e.remove()));
  // tiers on a new town: 30 roads → bronze with an icon toast, 400 → straight to gold, and a tier never drops
  await clearToasts();
  const r1 = await ev(() => { const g = __g, s = g.newState(); s.welcomed = true; g.S = s; g.bootWorld(); g.checkBadges();
    const B = g.badgeState(), init = B.init, n0 = Object.keys(B.got).length;
    s.stats.roads = 29; g.checkBadges(); const t0 = B.got.road || 0;
    s.stats.roads = 30; const f1 = g.checkBadges().map(([b, t]) => b.k + t);
    const toast1 = [...document.querySelectorAll('#toasts .toast.bt')].map(e => ({ t: e.textContent, img: !!e.querySelector('img[src^="data:image/png"]') }));
    s.stats.roads = 400; const f3 = g.checkBadges().map(([b, t]) => b.k + t);
    s.stats.roads = 10; g.checkBadges(); const kept = B.got.road, b = document.getElementById('colBadge');
    return { init, n0, t0, f1, toast1, f3, kept, owed: g.badgeOwed('road'), unclaimed: g.badgeUnclaimed(), dock: b.textContent, dockHidden: b.hidden }; });
  ok(r1.init === 1 && r1.n0 === 0 && r1.t0 === 0, 'a new town starts with no badges: ' + JSON.stringify(r1));
  ok(r1.f1.join() === 'road1' && r1.toast1.length === 1 && /筑路工/.test(r1.toast1[0].t) && /铜牌/.test(r1.toast1[0].t) && r1.toast1[0].img, '30 roads earn the bronze 筑路工 with a small icon toast: ' + JSON.stringify(r1.toast1));
  ok(r1.f3.join() === 'road3' && r1.kept === 3 && r1.owed === 35, '400 roads jump to gold (5+10+20 points owed), tiers never drop: ' + JSON.stringify(r1));
  ok(r1.unclaimed === 1 && r1.dock === '1' && !r1.dockHidden && await ev(() => document.getElementById('modal').hidden), 'the 收藏 dock button counts the unclaimed badge, no window opens');
  await pg.screenshot({ path: `${OUT}/b4_badge_toast.png`, clip: { x: 340, y: 40, width: 600, height: 150 } });
  // an old save (no badge data): what its stats already earned is granted at once, quietly, then one summary toast
  await clearToasts();
  const r2 = await ev(() => { const g = __g;
    const old = { objs: [], owned: [true], coins: 25000, level: 12, nid: 1, stats: { roads: 200, rent: 700, harvest: 50, shop: 40, thief: 6, thiefMax: 2, help: 12, wheel: 9, built: { cabin: 6, bakery: 4, farm: 5 } } };
    g.S = g.migrate(JSON.parse(JSON.stringify(old))); g.bootWorld(); g.closeModal();
    const fresh = g.checkBadges(), B = g.badgeState();
    return { n: fresh.length, got: B.got, toasts: document.querySelectorAll('#toasts .toast.bt').length, hello: g.badgeHello, unclaimed: g.badgeUnclaimed() }; });
  ok(r2.n >= 10 && r2.got.road === 2 && r2.got.rent === 2 && r2.got.level === 1 && r2.got.bigcatch === 2 && r2.toasts === 0 && r2.hello && r2.unclaimed === r2.n, 'an old save gets the badges it already earned, without a popup each: ' + JSON.stringify(r2));
  await pg.waitForTimeout(2300);   // the loop's next badge tick shows the one summary (no window is open)
  const r3 = await ev(() => [...document.querySelectorAll('#toasts .toast.bt')].map(e => e.textContent));   // badge toasts (an earlier test's wheel spin may still be finishing)
  ok(r3.length === 1 && /徽章册开张啦/.test(r3[0]) && new RegExp(`点亮 ${r2.n} 枚徽章`).test(r3[0]), 'one summary toast for the old save: ' + JSON.stringify(r3));
  // claiming the points, then spending them in the exchange
  const r4 = await ev(() => { const g = __g, B = g.badgeState(), owed = g.BADGES.reduce((a, b) => a + g.badgeOwed(b.k), 0), p0 = B.p;
    const got = g.claimBadges(); return { owed, p0, got, p: B.p, left: g.badgeUnclaimed(), dockHidden: document.getElementById('colBadge').hidden }; });
  ok(r4.owed > 0 && r4.got === r4.owed && r4.p === r4.p0 + r4.owed && r4.left === 0 && r4.dockHidden, 'claiming adds the points and clears the dock count: ' + JSON.stringify(r4));
  const r5 = await ev(() => { const g = __g, B = g.badgeState(), S = g.S; B.p = 200; const inv0 = S.inv.medalclock || 0;
    const a = g.buyBadgeDecor('medalclock'), p1 = B.p, b = g.buyBadgeDecor('trophyfount'), p2 = B.p;
    const t1 = g.badgeTitle('warm'), p3 = B.p, t2 = g.badgeTitle('legend'), worn = B.title;
    g.badgeTitle('warm'); const off = B.title; g.badgeTitle('warm');
    return { a, p1, b, p2, inv: (S.inv.medalclock || 0) - inv0, fount: S.inv.trophyfount || 0, t1, p3, t2, worn, off, on: B.title, p4: B.p }; });
  ok(r5.a && r5.p1 === 80 && !r5.b && r5.p2 === 80 && r5.inv === 1 && !r5.fount, 'badge points buy the flower clock (120); the fountain (260) is refused: ' + JSON.stringify(r5));
  ok(r5.t1 && r5.p3 === 50 && !r5.t2 && r5.worn === 'warm' && r5.off === '' && r5.on === 'warm' && r5.p4 === 50, 'a title is bought once, then worn or taken off for free: ' + JSON.stringify(r5));
  // the 收藏 sheet: 收藏 | 徽章 tabs; the book lists every badge by group with its icon, the exchange its decor and titles
  await ev(() => { __g.closeModal(); __g.closeSheet(); });
  await pg.click('[data-dock=collect]'); await pg.waitForTimeout(200);
  ok((await pg.$$eval('#sheetTabs [data-ctab]', b => b.map(x => x.textContent.trim().slice(0, 2)))).join() === '收藏,徽章', '收藏 sheet has the tabs 收藏 | 徽章');
  await pg.click('[data-ctab=badge]'); await pg.waitForTimeout(400);
  const r6 = await ev(() => ({ title: document.getElementById('sheetTitle').textContent, cells: document.querySelectorAll('#sheetBody .bcell').length, groups: document.querySelectorAll('#sheetBody .bgrp').length,
    lit: document.querySelectorAll('#sheetBody .bcell:not(.lock)').length, imgs: [...document.querySelectorAll('#sheetBody .bcell img')].every(i => i.complete && i.naturalWidth === 96),
    card: document.querySelector('#sheetBody .mcard').textContent, n: __g.BADGES.length }));
  ok(r6.title === '徽章册' && r6.cells === r6.n && r6.n >= 30 && r6.groups === 8 && r6.lit >= 10 && r6.imgs && /热心镇长/.test(r6.card), 'the 徽章 tab lists every badge by group with drawn icons, and the mayor card wears the title: ' + JSON.stringify(r6));
  await pg.screenshot({ path: `${OUT}/b1_badge_book.png` });
  await pg.click('[data-act=badgeSeg][data-v=shop]'); await pg.waitForTimeout(400);
  const r7 = await ev(() => ({ items: document.querySelectorAll('#sheetBody .bshop .item').length, titles: document.querySelectorAll('#sheetBody .btitles button').length, place: !!document.querySelector('#sheetBody [data-act=placeRare][data-v=medalclock]') }));
  ok(r7.items === 4 && r7.titles === 3 && r7.place, 'the exchange lists 4 decor and 3 titles, and offers to place the clock: ' + JSON.stringify(r7));
  await pg.screenshot({ path: `${OUT}/b2_badge_exchange.png` });
  await pg.click('[data-act=badgeSeg][data-v=book]'); await ev(() => __g.closeSheet());
  // no per-frame cost: the save changes every frame for 1.5 s, the check runs at most once (it is on a 2 s tick) and is cheap
  const r8 = await ev(async () => { const g = __g, c0 = g.badgeChecks, t0 = performance.now(); let frames = 0;
    await new Promise(done => { const f = () => { g.S.ts = Date.now() + frames; frames++; if (performance.now() - t0 < 1500) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
    const checks = g.badgeChecks - c0, t1 = performance.now(); for (let i = 0; i < 20; i++) g.checkBadges(); return { frames, checks, ms: +((performance.now() - t1) / 20).toFixed(3) }; });
  const src = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), fr = src.slice(src.indexOf('function frame('), src.indexOf('\n}\n', src.indexOf('function frame(')));   // the whole loop body
  ok(r8.frames >= 20 && r8.checks <= 1 && r8.ms < 2 && !/checkBadges\(/.test(fr) && /\(badgeT\+=dt\)>2/.test(fr), 'the badge check is not per frame: one 2 s tick, re-checking only a changed save, under 2 ms: ' + JSON.stringify(r8));
  // back to the big town: the exclusive decor placed from the store through the real flow, drawn from cached sprites
  await ev(t => { __g.S = JSON.parse(t); __g.bootWorld(); __g.closeModal(); }, town);
  r = await ev(() => { const g = __g, S = g.S, ks = ['sunbuddy', 'medalclock', 'podium', 'trophyfount'], pos = { podium: [0, 0], trophyfount: [2, 0], medalclock: [0, 2], sunbuddy: [2, 2] }; let cx = null;
    const clear = (x, y) => { for (let j = y - 1; j < y + 7; j++) for (let i = x - 1; i < x + 7; i++) if (!g.canPlace(g.HW, 'tree', i, j)) return false; return true; };   // open ground around, nothing in front
    for (let y = 30; y < 60 && !cx; y++) for (let x = 30; x < 60 && !cx; x++) if (clear(x, y)) cx = [x, y];
    for (let y = 36; y < 60 && !cx; y++) for (let x = 36; x < 58 && !cx; x++) if (ks.every(k => g.canPlace(g.HW, k, x + pos[k][0], y + pos[k][1]))) cx = [x, y];
    if (!cx) return null;
    for (const k of ks) { S.inv[k] = (S.inv[k] || 0) + 1; const T = g.TYPES[k]; g.setMode('place', { t: k, inv: true }); g.setGhost({ x: cx[0] + pos[k][0] + Math.floor((T.w - 1) / 2), y: cx[1] + pos[k][1] + Math.floor((T.h - 1) / 2) }); g.confirmPlace(); g.setMode('select'); }
    const placed = ks.filter(k => S.objs.some(o => o.t === k && o.x === cx[0] + pos[k][0] && o.y === cx[1] + pos[k][1]));
    const o = S.objs.find(o => o.t === 'medalclock'), c0 = S.coins; g.demolish(o); const stored = !S.objs.includes(o) && S.inv.medalclock > 0 && S.coins === c0;
    if (stored) { S.inv.medalclock--; g.addObj('medalclock', o.x, o.y); }
    g.centerOn(cx[0] + 2, cx[1] + 2); g.cam.z = 2.2;
    return { placed, stored, rare: ks.every(k => g.TYPES[k].rare && g.TYPES[k].badge && !g.TYPES[k].cost) }; });
  ok(r && r.placed.length === 4 && r.stored && r.rare, 'the four exclusive pieces are placed from the store; demolishing one only stores it: ' + JSON.stringify(r));
  await clearToasts(); await pg.waitForTimeout(600);
  ok(await ev(() => ['sunbuddy', 'medalclock', 'podium', 'trophyfount'].every(k => [...__g.SPRITES.keys()].some(s => s.startsWith('bd|' + k + '|')))), 'exclusive decor is drawn from cached sprites');
  await pg.screenshot({ path: `${OUT}/b3_badge_decor.png` });
  await clearToasts();
}
// ---- crops: through the seed sheet, every crop plants, grows, ripens and harvests; the field shows its stage
{
  await ev(() => { __g.closeModal(); __g.closeSheet(); __g.setMode('select'); __g.S.hlp = {}; });   // no friends' helps on the fields
  const farm = await ev(() => { const g = __g, S = g.S, N = Math.sqrt(g.TERR.length); S.level = 30; S.coins = 1e6; let spot = null;
    for (let y = 0; y < N && !spot; y++) for (let x = 0; x < N && !spot; x++) if (g.HW.owned(x, y) && g.canPlace(g.HW, 'farm', x, y)) spot = [x, y];
    if (!spot) return null; const o = g.addObj('farm', spot[0], spot[1]); g.centerOn(spot[0] + 1, spot[1] + 1); g.cam.z = 1; return { id: o.id }; });
  ok(!!farm, 'a free spot for a farm');
  const keys = await ev(() => Object.keys(__crop.CROPS));
  ok(keys.length >= 16, 'there are plenty of crops: ' + keys.length);
  // the seed sheet: every crop once, each with its drawn icon, grouped by when to come back, shortest first
  await ev(id => __g.interact(__g.HW.byId.get(id)), farm.id);
  const sheet = await ev(() => ({ kind: __g.sheetKind, seeds: [...document.querySelectorAll('#sheetBody [data-seed]')].map(b => b.dataset.seed),
    icons: [...document.querySelectorAll('#sheetBody .row img.ava')].filter(i => i.src.startsWith('data:image/png')).length, groups: document.querySelectorAll('#sheetBody .seedg h3').length }));
  ok(sheet.kind === 'seeds' && sheet.seeds.length === keys.length && keys.every(k => sheet.seeds.includes(k)), 'the seed sheet lists every crop: ' + sheet.seeds.join(','));
  ok(sheet.icons === keys.length && sheet.groups >= 5, 'each seed has a crop icon, in groups: ' + JSON.stringify({ icons: sheet.icons, groups: sheet.groups }));
  const ts = await ev(seeds => seeds.map(k => __crop.CROPS[k].t), sheet.seeds);
  ok(ts.every((t, i) => !i || t >= ts[i - 1]), 'seeds are listed from short to long');
  await pg.screenshot({ path: `${OUT}/c1_seed_sheet.png` });
  await ev(() => __g.closeSheet());
  const bad = [];
  for (const k of keys) {
    await ev(id => __g.interact(__g.HW.byId.get(id)), farm.id);   // empty field → seed sheet
    const c0 = await ev(() => __g.S.coins);
    await pg.click(`#sheetBody [data-seed=${k}]`);
    const r = await ev(([id, k, c0]) => { const o = __g.HW.byId.get(id), C = __crop.CROPS[k], out = { planted: o.c === k && __g.S.coins === c0 - C.cost, sheetClosed: !__g.sheetKind };
      o.p -= C.t * 600; out.half = [__crop.cropState(o), __crop.cropStage(o)];   // time passes for this field only
      o.p -= C.t * 400 + 1000; out.ripe = [__crop.cropState(o), __crop.cropStage(o)];
      const g0 = __g.S.goods; __g.interact(o); out.harvest = __g.S.goods - g0 === C.goods && !o.c;
      // planted again and left too long, it withers and is plowed back to an empty field
      o.c = k; o.p = Date.now() - (__crop.witherAfter(C) + 1) * 1000; out.wither = __crop.cropState(o); __g.interact(o); out.plowed = !o.c;
      return out; }, [farm.id, k, c0]);
    if (!(r.planted && r.sheetClosed && r.half[0] === 'grow' && r.half[1] === 2 && r.ripe[0] === 'ripe' && r.ripe[1] === 3 && r.harvest && r.wither === 'wither' && r.plowed)) bad.push(k + ' ' + JSON.stringify(r));
  }
  ok(bad.length === 0, 'every crop plants, grows, ripens, harvests and withers: ' + bad.join(' | '));
  // the field on the map follows the crop's stage (one cached sprite per crop and stage)
  const stages = [];
  for (const f of [0.3, 1.1]) {
    await ev(([id, f]) => { const o = __g.HW.byId.get(id), C = __crop.CROPS.sunflower; o.c = 'sunflower'; o.p = Date.now() - C.t * 1000 * f; __g.SPRITES.clear(); }, [farm.id, f]);
    await pg.waitForTimeout(250);
    stages.push(await ev(() => [...__g.SPRITES.keys()].filter(k => k.startsWith('fm|sunflower|')).map(k => k.split('|')[2]).join()));
  }
  ok(stages[0] === '1' && stages[1] === '3', "the field is drawn at the crop's stage: " + JSON.stringify(stages));
  await pg.screenshot({ path: `${OUT}/c2_ripe_field.png` });
  await ev(id => { const o = __g.HW.byId.get(id); o.c = null; o.p = 0; }, farm.id);
}
// ---- footpaths 人行道: a house or shop works beside a road, or beside a chain of footpaths that reaches one
{
  await ev(() => { __g.closeModal(); __g.closeSheet(); __g.closeCard(); __g.setMode('select'); });
  // existing towns lose nothing: without footpaths, connected() is exactly "a side touches a road tile"
  let r = await ev(() => { const g = __g, w = g.HW, N = 66, road = (x, y) => { const o = x >= 0 && y >= 0 && x < N && y < N && w.byId.get(w.grid[y * N + x]); return !!o && o.t === 'road'; };
    const old = o => { const T = g.TYPES[o.t]; for (let d = 0; d < T.w; d++) if (road(o.x + d, o.y - 1) || road(o.x + d, o.y + T.h)) return true; for (let d = 0; d < T.h; d++) if (road(o.x - 1, o.y + d) || road(o.x + T.w, o.y + d)) return true; return false; };
    const hs = w.objs.filter(o => ['house', 'shop'].includes(g.TYPES[o.t].cat)); return { n: hs.length, on: hs.filter(old).length, same: hs.every(o => __p.connected(w, o) === old(o)) }; });
  ok(r.n > 3 && r.on > 0 && r.same, 'without footpaths a building is connected exactly when it touches a road: ' + JSON.stringify(r));
  // a fresh town: a cabin by the road, one at the end of a footpath that reaches the road, one beside a footpath that does not
  r = await ev(() => { const g = __g; window.__keepS = g.S; const s = g.newState(); s.coins = 100000; s.level = 20; s.owned = s.owned.map(() => true); s.objs = s.objs.filter(o => g.TYPES[o.t].cat !== 'wild');
    g.S = s; g.bootWorld(); g.closeModal();
    const P = (x, y, v) => __p.paintRoad({ x, y }, { t: 'path', v: v || 0 }), H = (x, y) => { const o = g.addObj('cabin', x, y, { b: 2 }); o.r = Date.now() + 1e9; return o; };
    for (let y = 49; y <= 52; y++) P(45, y, 0);
    P(51, 51, 1); P(51, 52, 1); P(49, 49, 2); P(50, 50, 2);
    const a = H(42, 49), b = H(46, 51), c = H(52, 51), con = o => __p.connected(g.HW, o), A = __p.reach(g.HW).map, at = (x, y) => A[y * 66 + x];
    const res = { a: con(a), b: con(b), c: con(c), d1: at(49, 49), d2: at(50, 50), chain: at(45, 52), bubB: g.bubbleKind(g.HW, b, Date.now(), {}), bubC: g.bubbleKind(g.HW, c, Date.now(), {}),
      paths: s.stats.paths, coins: 100000 - s.coins, ids: [a.id, b.id, c.id] };
    g.openCard(c); res.cardC = document.getElementById('card').textContent; g.closeCard(); return res; });
  ok(r.a && r.b && !r.c, 'by a road, at the end of a footpath that reaches one, beside one that does not: ' + JSON.stringify(r));
  ok(r.d1 === 2 && r.d2 === 0 && r.chain === 2, 'only side-by-side footpaths join a chain (corner to corner does not): ' + JSON.stringify([r.d1, r.d2, r.chain]));
  ok(r.bubB !== 'noroad' && r.bubC === 'noroad' && /旁边的人行道还没连到马路/.test(r.cardC), 'the cut-off cabin shows the noroad bubble and says why: ' + r.bubC + ' ' + r.cardC.slice(0, 60));
  ok(r.paths === 8 && r.coins === 8 * 4, '8 footpath tiles laid at 4 coins each: ' + JSON.stringify([r.paths, r.coins]));
  const [idB, idC] = r.ids.slice(1);
  // joining the cut-off chain to the road through a turn; taking out the linking tile; roads taken up and laid again
  r = await ev(([b, c]) => { const g = __g, B = g.HW.byId.get(b), C = g.HW.byId.get(c), con = o => __p.connected(g.HW, o), at = (x, y) => g.HW.objs.find(o => o.x === x && o.y === y && g.TYPES[o.t].cat === 'road');
    const out = {};
    __p.paintRoad({ x: 51, y: 50 }, { t: 'path', v: 1 }); out.half = con(C);
    __p.paintRoad({ x: 50, y: 49 }, { t: 'path', v: 1 }); out.joined = con(C);
    let c0 = g.S.coins; g.demolish(at(45, 49)); out.refundPath = g.S.coins - c0; out.cutB = con(B); out.bubB = g.bubbleKind(g.HW, B, Date.now(), {});
    c0 = g.S.coins; g.demolish(at(50, 48)); out.refundRoad = g.S.coins - c0; out.viaD1 = con(C);
    g.demolish(at(49, 48)); out.noRoad = con(C);
    __p.paintRoad({ x: 49, y: 48 }); __p.paintRoad({ x: 50, y: 48 }); out.back = con(C);
    __p.paintRoad({ x: 45, y: 49 }, { t: 'path', v: 0 }); out.backB = con(B);
    return out; }, [idB, idC]);
  ok(!r.half && r.joined, 'a chain that turns a corner on its way to the road counts: ' + JSON.stringify(r));
  ok(!r.cutB && r.bubB === 'noroad' && r.refundPath === 2 && r.refundRoad === 5, 'taking out the linking footpath cuts the cabin off (refund 2, a road 5): ' + JSON.stringify(r));
  ok(r.viaD1 && !r.noRoad && r.back && r.backB, 'the chain follows the roads as they are taken up and laid again: ' + JSON.stringify(r));
  // relaying a footpath in another style; no footpath on the railway (a road may cross it)
  r = await ev(() => { const g = __g, o = g.HW.objs.find(o => o.t === 'path' && o.x === 45 && o.y === 50), c0 = g.S.coins;
    __p.paintRoad({ x: 45, y: 50 }, { t: 'path', v: 2 }); const relay = [o.v, c0 - g.S.coins, g.HW.objs.filter(q => q.x === 45 && q.y === 50).length];
    const n = g.HW.paths.length; __p.paintRoad({ x: 40, y: 50 }, { t: 'path', v: 0 }); const rail = g.HW.paths.length - n; return { relay, rail }; });
  ok(r.relay[0] === 2 && r.relay[1] === 4 && r.relay[2] === 1 && r.rail === 0, 'painting over a footpath relays it in the new style; none on the railway: ' + JSON.stringify(r));
  // the quest at the end of the list counts the footpath tiles that reach a road
  r = await ev(() => { const q = __g.QUESTS.find(q => q.t === '铺一段人行道'); return { t: q.t, p: q.p(__p.QG), n: __p.reach(__g.HW).paths.length }; });   // by title: quests are appended after it
  ok(r.t === '铺一段人行道' && r.p === r.n && r.p >= 3, 'the footpath quest counts linked footpath tiles: ' + JSON.stringify(r));
  // road mode: the 马路 / 人行道 picker with prices, painting by dragging the mouse for both
  await ev(() => { __g.centerOn(49, 54.5); __g.cam.z = 1.6; __g.setMode('road'); }); await pg.waitForTimeout(150);
  r = await ev(() => [...document.querySelectorAll('#modePave button')].map(b => b.textContent));
  ok(r.length === 4 && r[0] === '马路10' && r.slice(1).join() === '石板路4,红砖路4,木栈道4', 'road mode offers 马路 and three footpath styles with prices: ' + JSON.stringify(r));
  const scr = (x, y) => ev(([x, y]) => { const c = __g.cam, wx = (x - y) * 32, wy = (x + y + 1) * 16; return [(wx - c.x) * c.z + __g.W / 2, (wy - c.y) * c.z + __g.H / 2]; }, [x, y]);
  const drag = async (a, b) => { const p = await scr(...a), q = await scr(...b); await pg.mouse.move(p[0], p[1]); await pg.mouse.down(); await pg.mouse.move(q[0], q[1], { steps: 16 }); await pg.mouse.up(); };
  await pg.click('#modePave [data-pave="path:1"]');
  c0 = await ev(() => __g.S.coins); await drag([47, 54], [51, 54]);
  r = await ev(() => ({ tiles: [47, 48, 49, 50, 51].map(x => { const o = __g.HW.objs.find(o => o.x === x && o.y === 54); return o ? o.t + o.v : '-'; }), on: document.querySelector('#modePave .on').dataset.pave, text: document.getElementById('modeText').textContent }));
  ok(r.tiles.join() === 'path1,path1,path1,path1,path1' && c0 - await ev(() => __g.S.coins) === 20 && r.on === 'path:1' && /红砖路/.test(r.text), 'dragging in road mode lays a red-brick footpath: ' + JSON.stringify(r));
  await pg.click('#modePave [data-pave="road:0"]');
  c0 = await ev(() => __g.S.coins); await drag([47, 55], [51, 55]);
  r = await ev(() => [47, 48, 49, 50, 51].map(x => { const o = __g.HW.objs.find(o => o.x === x && o.y === 55); return o ? o.t : '-'; }));
  ok(r.join() === 'road,road,road,road,road' && c0 - await ev(() => __g.S.coins) === 50, 'and with 马路 picked it lays road: ' + JSON.stringify(r));
  await pg.click('#modePave [data-pave="path:0"]'); await pg.mouse.move(640, 300); await pg.waitForTimeout(900); await ev(() => { __g.floats.length = 0; document.getElementById('toasts').innerHTML = ''; });
  await pg.screenshot({ path: `${OUT}/z3_road_mode.png` });
  await ev(() => __g.setMode('select'));
  // cars keep to the roads; walkers take the footpaths and prefer them
  r = await ev(() => { const g = __g, R = Math.random; let sd = 7; Math.random = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    __p.paintRoad({ x: 54, y: 48 }, { t: 'path', v: 0 });   // a footpath carries straight on where the main road ends
    let bad = 0, steps = 0, onPath = 0, seen = 0;
    for (let i = 0; i < 2400; i++) { __p.updateCars(0.05); g.updatePeds(0.05);
      for (const c of __p.cars) { steps++; if (!__p.isRoad(g.HW, c.x, c.y) || !__p.isRoad(g.HW, c.nx, c.ny)) bad++; }
      for (const p of g.peds) { const [x, y] = g.pedXY(p); seen++; if (__p.isPath(g.HW, Math.floor(x), Math.floor(y))) onPath++; } }
    Math.random = R;
    const w = (x, y, c, X, Y) => { const e = __p.pedEdges(g.HW, x, y, c).find(e => e[0] === X && e[1] === Y); return e ? e[3] : 0; };
    return { cars: __p.cars.length, steps, bad, onPath, seen, pref: w(45, 48, 2, 45, 49), on: w(45, 48, 2, 44, 48) }; });
  ok(r.cars > 0 && r.steps > 1000 && r.bad === 0, 'cars never drive onto a footpath: ' + JSON.stringify(r));
  ok(r.onPath > 0 && r.pref > r.on, 'walkers go out on the footpaths, and step onto one more readily than along the road: ' + JSON.stringify(r));
  // a street with all three styles, houses along them and walkers (picture)
  await ev(() => { const g = __g, P = (x, y, v) => __p.paintRoad({ x, y }, { t: 'path', v });
    for (let x = 42; x < 54; x++) P(x, 53, 2); for (let x = 46; x < 53; x++) P(x, 56, 0);   // a boardwalk, and a stone pavement along the new road
    for (const [t, x, y] of [['icecream', 48, 51], ['cottage', 42, 51], ['bungalow', 49, 57], ['brick', 47, 57]]) if (g.canPlace(g.HW, t, x, y)) { const o = g.addObj(t, x, y, { b: g.TYPES[t].steps }); o.r = Date.now() + 1e9; o.s = 1; o.e = Date.now() + 1e9; }
    for (const [t, x, y] of [['tree', 44, 51], ['flowers', 44, 52], ['bench', 48, 50], ['lamp', 52, 50], ['sakura', 51, 57], ['flowerbed', 49, 50]]) if (g.canPlace(g.HW, t, x, y)) g.addObj(t, x, y);
    g.updatePeds(1.1); for (let i = 0; i < 400; i++) g.updatePeds(0.05); });
  await ev(() => { __g.centerOn(48.5, 53); __g.cam.z = 1.5; }); await pg.waitForTimeout(900); await ev(() => { __g.floats.length = 0; document.getElementById('toasts').innerHTML = ''; });
  await pg.screenshot({ path: `${OUT}/z2_path_street.png` });
  await ev(() => { __g.centerOn(49, 54.5); __g.cam.z = 2.4; }); await pg.waitForTimeout(700);
  await pg.screenshot({ path: `${OUT}/z1_path_styles.png`, clip: { x: 240, y: 150, width: 800, height: 500 } });
  // an old save without footpaths: loads as before, connected by roads only; a footpath laid later links a cabin
  r = await ev(() => { const g = __g, s = g.newState(); delete s.stats.paths; s.objs = s.objs.filter(o => g.TYPES[o.t].cat !== 'wild');
    s.objs.push({ id: s.nid++, t: 'cabin', x: 44, y: 49, b: 2, r: 0 }, { id: s.nid++, t: 'cabin', x: 44, y: 52, b: 2, r: 0 });
    const m = g.migrate(JSON.parse(JSON.stringify(s))); g.S = m; g.bootWorld(); g.closeModal();
    const near = m.objs.find(o => o.t === 'cabin' && o.y === 49), far = m.objs.find(o => o.t === 'cabin' && o.y === 52), con = o => __p.connected(g.HW, o);
    const out = { paths: m.stats.paths, np: g.HW.paths.length, near: con(near), far: con(far), bub: g.bubbleKind(g.HW, far, Date.now(), {}) };
    for (let y = 49; y <= 52; y++) __p.paintRoad({ x: 46, y }, { t: 'path', v: 0 }); out.linked = con(far); out.count = m.stats.paths;
    g.S.objs = g.S.objs.filter(o => !(o.t === 'path' && o.y === 50)); g.bootWorld(); out.reloaded = con(g.HW.byId.get(far.id));
    return out; });
  ok(r.paths === 0 && r.np === 0 && r.near && !r.far && r.bub === 'noroad', 'an old save without footpaths loads as before: ' + JSON.stringify(r));
  ok(r.linked && r.count === 4 && !r.reloaded, 'a footpath links the far cabin; a reload without the middle tile works it out again: ' + JSON.stringify(r));
  // friends: another player's save keeps footpaths and their style; NPC towns have a few, all reaching their streets
  r = await ev(() => { const g = __g, c = __p.cleanObjs([{ id: 1, t: 'path', x: 44, y: 49, v: 2 }, { id: 2, t: 'path', x: 45, y: 49, v: 9 }, { id: 3, t: 'path', x: 46, y: 49, v: 'x' }, { id: 4, t: 'road', x: 44, y: 48 }]);
    const towns = ['lin', 'zhen', 'mi'].map(id => { const w = g.nbWorld(id); return [w.paths.length, __p.reach(w).paths.length]; });
    g.showTown(g.nbWorld('zhen')); const w = g.VW, hs = w.objs.filter(o => ['house', 'shop'].includes(g.TYPES[o.t].cat)), away = hs.filter(o => __p.connected(w, o)).length;
    g.goHome(); return { c: c.map(o => o.t + (o.v ?? '')), towns, away, hs: hs.length }; });
  ok(r.c.join() === 'path2,path2,path0,road', 'cleanObjs keeps footpaths with a valid style: ' + JSON.stringify(r.c));
  ok(r.towns.every(([n, k]) => n > 0 && n === k) && r.away === r.hs, 'NPC towns have a few footpaths, all leading to a street: ' + JSON.stringify(r));
  await ev(() => { __g.S = window.__keepS; __g.bootWorld(); __g.closeModal(); });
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
// ---- farm buildings (农产建筑): build, produce on a timer, cap, collect (bubble, tap, card), collections, quests, neighbours, saves
{
  await ev(() => { __g.closeSheet(); __g.closeModal(); __g.closeCard(); __g.setMode('select'); });
  const kinds = await ev(() => Object.keys(__g.TYPES).filter(k => __g.TYPES[k].make).map(k => { const T = __g.TYPES[k];
    return { k, cat: T.cat, ok: !!(T.cost && T.steps && T.make > 0 && T.every > 0 && T.hold > 0 && T.product && T.chore && __m.RANCH[T.draw] && __f.DRAW[T.draw] && __m.MAKE_ICONS[T.icon] && __m.MAKE_ICONS[T.icon + '!'] && T.hz) }; }));
  ok(kinds.length >= 6 && kinds.every(k => k.cat === 'farm' && k.ok), 'every farm building has numbers, a painter and a bubble icon: ' + JSON.stringify(kinds));
  // the 农业 tab lists the plot and every farm building with its production line
  await pg.click('[data-dock=build]'); await pg.waitForTimeout(200); await pg.click('[data-tab=farm]'); await pg.waitForTimeout(400);
  const tab = await ev(() => [...document.querySelectorAll('#sheetBody [data-buy]')].map(b => [b.dataset.buy, b.querySelector('.st').textContent]));
  ok(tab.length === kinds.length + 1 && tab.filter(([k, st]) => /每 .+ 产 \d+ 货物 · 攒 \d+ 批/.test(st)).length === kinds.length, 'the 农业 tab lists the farm buildings: ' + JSON.stringify(tab));
  await pg.screenshot({ path: `${OUT}/m0_build_farm_tab.png` });
  await ev(() => __g.closeSheet());
  // place a hen house through the real flow, build it; it starts producing when built, no seeds, and placing does not repeat
  const spot = await ev(() => { for (let y = 40; y < 60; y++) for (let x = 36; x < 60; x++) if (__g.canPlace(__g.HW, 'coop', x, y) && __g.canPlace(__g.HW, 'coop', x + 2, y)) return [x, y]; });
  const c0 = await ev(() => { __g.S.xp = 0; return __g.S.coins; }), cp = await place('coop', spot[0], spot[1]);
  const st0 = await ev(id => { const o = __g.HW.byId.get(id), T = __g.TYPES.coop; return { b: o.b, steps: T.steps, p: o.p, now: Date.now(), n: __m.makeReady(o), bub: __g.bubbleKind(__g.HW, o, Date.now(), {}), make: T.make, every: T.every, hold: T.hold }; }, cp.id);
  ok(cp.ok && st0.b === st0.steps && Math.abs(st0.p - st0.now) < 5000 && st0.n === 0 && st0.bub === null, 'a built hen house starts its first batch: ' + JSON.stringify(st0));
  ok(c0 - await ev(() => __g.S.coins) === await ev(() => __g.TYPES.coop.cost), 'the hen house costs its price');
  r = await ev(([x, y]) => { const g = __g; g.setMode('place', { t: 'coop' }); g.setGhost({ x, y }); g.confirmPlace(); const m = __m.mode, o = g.S.objs[g.S.objs.length - 1];
    g.setMode('select'); const site = o.t === 'coop' && o.b === 0; if (site) g.demolish(o); return { m, site }; }, [spot[0] + 2, spot[1]]);
  ok(r.site && r.m === 'select', 'a farm building is a building site and placing does not repeat like plots: ' + JSON.stringify(r));
  await ev(id => __g.openCard(__g.HW.byId.get(id)), cp.id); await pg.waitForTimeout(150);
  let card = await pg.textContent('#card');
  ok(/后产出下一批/.test(card) && /最多攒 8 批/.test(card) && !(await pg.$('#card [data-act=collectMake]')), 'the card counts down to the next batch: ' + card);
  // two and a half batches later: two are ready, the bubble shows eggs, a tap collects them and keeps the half-made batch
  await ev(e => window.__adv(e * 2500), st0.every);
  r = await ev(id => { const o = __g.HW.byId.get(id), S = __g.S, g0 = S.goods, m0 = S.stats.make || 0, n = __m.makeReady(o), bub = __g.bubbleKind(__g.HW, o, Date.now(), {});
    __g.interact(o); return { n, bub, got: S.goods - g0, made: (S.stats.make || 0) - m0, left: __m.makeReady(o), next: (o.p + __g.TYPES.coop.every * 1000 - Date.now()) / 1000 }; }, cp.id);
  ok(r.n === 2 && r.bub === 'egg' && r.got === 2 * st0.make && r.made === 1 && r.left === 0 && Math.abs(r.next - st0.every / 2) < 5, 'two batches collected by a tap, the half-made one goes on: ' + JSON.stringify(r));
  // left for a long time: it stops at the cap (the bubble gets the 满 badge) and nothing spoils
  await ev(e => window.__adv(e * 1000 * 50), st0.every);
  r = await ev(id => { const o = __g.HW.byId.get(id); return { n: __m.makeReady(o), bub: __g.bubbleKind(__g.HW, o, Date.now(), {}) }; }, cp.id);
  ok(r.n === st0.hold && r.bub === 'egg!', 'a full hen house waits at its cap: ' + JSON.stringify(r));
  await ev(id => { const o = __g.HW.byId.get(id); __g.centerOn(o.x + 1, o.y + 1); __g.cam.z = 2; __g.openCard(o); }, cp.id); await pg.waitForTimeout(400);
  card = await pg.textContent('#card');
  ok(/攒满了/.test(card) && await pg.isVisible('#card [data-act=collectMake]'), 'the card says it is full and offers 收鸡蛋: ' + card);
  await pg.screenshot({ path: `${OUT}/m1_coop_full_card.png` });
  r = await ev(() => ({ g: __g.S.goods }));
  const keep = await ev(() => { window.__rnd = Math.random; Math.random = () => 0.001; __g.S.colDay = { d: '', n: {} }; return true; });
  await pg.click('#card [data-act=collectMake]');
  r = await ev(([id, g0]) => { Math.random = window.__rnd; const o = __g.HW.byId.get(id); return { got: __g.S.goods - g0, p: o.p, now: Date.now(), n: __m.makeReady(o), float: __g.floats.some(f => f.icon), day: __g.S.colDay.n.farm || 0 }; }, [cp.id, r.g]);
  ok(keep && r.got === st0.hold * st0.make && Math.abs(r.p - r.now) < 5000 && r.n === 0, 'collecting a full one restarts its clock: ' + JSON.stringify(r));
  ok(r.float && r.day >= 1, 'collecting can drop a 田园 collection item: ' + JSON.stringify(r));
  await pg.waitForTimeout(300);
  ok(await ev(() => [...__g.SPRITES.keys()].some(k => k.startsWith('rn|coop|0|')) && [...__g.SPRITES.keys()].some(k => k.startsWith('rn|coop|1|'))), 'the hen house is drawn from cached sprites (both looks)');
  // quests at the end of the list: build one, collect 10 times, four kinds
  r = await ev(() => { const Q = __g.QUESTS, i = Q.findIndex(q => q.t === '鸡鸣农家'); return { i, n: Q.length, a: Q[i].p(__m.QG), b: Q[i + 1].p(__m.QG), c: Q[i + 2].p(__m.QG), farmPlot: Q[3].p(__m.QG) }; });
  ok(r.i === 37 && r.n >= 40 && r.a === 1 && r.b === 2 && r.c === 1, 'the three farm-building quests are appended and count: ' + JSON.stringify(r));
  r = await ev(() => { const g = __g; let n = 0; for (const k of ['apiary', 'vegehouse', 'orchard']) for (let y = 38; y < 62 && n < 9; y++) { let done = false; for (let x = 34; x < 62; x++) if (g.canPlace(g.HW, k, x, y)) { g.addObj(k, x, y, { b: g.TYPES[k].steps, p: Date.now() }); n++; done = true; break; } if (done) break; }
    const Q = g.QUESTS, i = Q.findIndex(q => q.t === '田园牧场'); return { n, c: Q[i].p(__m.QG) }; });
  ok(r.n === 3 && r.c === 4, 'four kinds of farm buildings count for 田园牧场: ' + JSON.stringify(r));
  // a neighbour's farm building: help there and bring home a basket of its produce
  r = await ev(() => { const g = __g, w = g.nbWorld('mi'), fb = w.objs.filter(o => g.TYPES[o.t].make); if (!fb.length) return { fb: 0 };
    g.showTown(w); const h = g.nbHelp('mi'); h.left = 5; h.done = []; h.targets = [fb[0].id]; const bub = g.bubbleKind(w, fb[0], Date.now(), h);
    const g0 = g.S.goods; __m.helpNeighbor(fb[0]); const got = g.S.goods - g0; g.centerOn(fb[0].x + 1, fb[0].y + 1); g.cam.z = 1.4;
    return { fb: fb.length, kinds: fb.map(o => o.t), bub, got, want: 4 + g.S.level, toast: document.querySelector('#toasts').textContent }; });
  ok(r.fb >= 1 && r.bub === 'heart' && r.got === r.want && /带回一篮/.test(r.toast), 'helping at a neighbour\'s farm building brings goods home: ' + JSON.stringify(r));
  await pg.waitForTimeout(400); await pg.screenshot({ path: `${OUT}/m2_neighbour_farm.png` });
  await ev(() => __g.goHome());
  // saves: an old save without the counter loads; a farm building without a clock gets one; a stranger's save keeps p
  r = await ev(() => { const s = JSON.parse(JSON.stringify(__g.S)); delete s.stats.make; const o = s.objs.find(o => o.t === 'coop'); delete o.p;
    const m = __g.migrate(s), mo = m.objs.find(q => q.id === o.id); return { make: m.stats.make, p: mo.p > 0, n: __m.makeReady(mo) }; });
  ok(r.make === 0 && r.p && r.n === 0, 'older saves load with farm buildings and the new counter: ' + JSON.stringify(r));
}
// a friend's help left on a farm building (hen house…) is used when its goods are ready, with the bonus
{
  const r = await ev(() => { const g = __g, S = g.S, N = Math.sqrt(g.TERR.length); let spot = null;
    for (let y = 0; y < N && !spot; y++) for (let x = 0; x < N && !spot; x++) if (g.HW.owned(x, y) && g.canPlace(g.HW, 'coop', x, y)) spot = [x, y];
    if (!spot) return null; const T = g.TYPES.coop, o = g.addObj('coop', spot[0], spot[1]); o.b = T.steps; o.p = Date.now() - T.every * 1000 - 500;
    S.hlp = S.hlp || {}; S.hlp[o.id] = { f: 'zhen', n: '阿珍' }; const g0 = S.goods; g.interact(o);
    return { got: S.goods - g0, base: T.make, used: !S.hlp[o.id] }; });
  ok(r && r.used && r.got > r.base, 'a help on a hen house is used when eggs are ready: ' + JSON.stringify(r));
}
// ---- expeditions (探险): the camp unlocks at its level and is unique; regions unlock by level and camp level; teams go out,
// come back and are collected (bubble, tap, panel); sets complete and trade for a region's rare building; pity; upgrades; saves
{
  await ev(() => { __g.closeSheet(); __g.closeModal(); __g.closeCard(); __g.setMode('select'); });
  r = await ev(() => { const T = __g.TYPES, C = __g.COLLECTIONS, X = __x.EXPD;
    return { camp: T.camp && T.camp.cat === 'public' && T.camp.expd && T.camp.unique && T.camp.keep && !!__f.DRAW.camp,
      sets: Object.keys(X.regions).map(k => C[k] && C[k].from === 'explore' && Object.keys(C[k].items).length === 5 && T[C[k].reward] && T[C[k].reward].rare && T[C[k].reward].w === 3 && !!__f.DRAW[C[k].reward] && !T[C[k].reward].cost),
      icons: Object.keys(X.regions).every(k => __x.SET_ICONS[k] && Object.keys(C[k].items).every(it => __x.ITEM_ICONS[it])),
      trips: Object.values(X.trips).map(D => D.t / 3600), npc: ['zhen', 'mi'].map(id => __g.nbWorld(id).objs.filter(o => o.t === 'camp' || Object.keys(X.regions).some(k => C[k].reward === o.t)).length) }; });
  ok(r.camp && r.sets.length === 5 && r.sets.every(Boolean) && r.icons && JSON.stringify(r.trips) === '[1,4,8]' && r.npc.every(n => n === 0), 'the camp, five regions with a 5-item set, a painted rare building and icons each; 1/4/8 h trips; no camp in NPC towns: ' + JSON.stringify(r));
  // unlocking: the 公共 tab shows the camp locked below level 11, the regions open by level and camp level
  await ev(() => { __g.S.level = 10; }); await pg.click('[data-dock=build]'); await pg.waitForTimeout(150); await pg.click('[data-tab=public]'); await pg.waitForTimeout(250);
  const lockTxt = await ev(() => { const b = document.querySelector('#sheetBody [data-buy=camp]'); return b && b.textContent; });
  ok(lockTxt && /11 级/.test(lockTxt) && /派探险队/.test(lockTxt), 'the 公共 tab lists the camp, locked below level 11: ' + lockTxt);
  await ev(() => { __g.closeSheet(); __g.S.level = 11; __g.S.xp = 0; __g.S.coins = 2000000; __g.S.goods = 5000; __g.S.energy = 200; });
  const spot = await ev(() => { for (let y = 30; y < 63; y++) for (let x = 20; x < 60; x++) if (__g.canPlace(__g.HW, 'camp', x, y) && __g.canPlace(__g.HW, 'camp', x + 3, y)) return [x, y]; });
  const c0 = await ev(() => __g.S.coins), cp = await place('camp', spot[0], spot[1]);
  r = await ev(([id, c0]) => { const o = __g.HW.byId.get(id); return { built: __x.isBuilt(o), paid: c0 - __g.S.coins, bub: __g.bubbleKind(__g.HW, o, Date.now(), {}), lv: __x.campLv(o), teams: __x.campTeams(o).length,
    locks: Object.keys(__x.EXPD.regions).map(k => __x.regionLock(o, k)) }; }, [cp.id, c0]);
  ok(cp.ok && r.built && r.paid === 12000 && r.bub === null && r.lv === 1 && r.teams === 1, 'a camp built through the real flow: level 1, one team, no bubble while idle: ' + JSON.stringify(r));
  ok(r.locks[0] === '' && /12 级/.test(r.locks[1]) && /营地 2 级/.test(r.locks[2]) && /营地 2 级/.test(r.locks[3]) && /营地 3 级/.test(r.locks[4]), 'regions open by town level and camp level: ' + JSON.stringify(r.locks));
  r = await ev(([x, y]) => { const g = __g, n = g.S.objs.length; g.setMode('place', { t: 'camp' }); g.setGhost({ x: x + 1, y: y + 1 }); g.confirmPlace(); g.setMode('select'); return g.S.objs.length - n; }, [spot[0] + 3, spot[1]]);
  ok(r === 0, 'only one camp per town');
  // sending: tapping the camp opens its panel; a 4-hour trip to the snow peaks takes coins and goods; locked regions and busy teams refuse
  await ev(id => { const o = __g.HW.byId.get(id); __g.centerOn(o.x + 1.5, o.y + 1.5); __g.cam.z = 1.6; __g.interact(o); }, cp.id); await pg.waitForTimeout(300);
  ok(await ev(() => __g.sheetKind) === 'expd' && (await pg.$$('#sheetBody .exr')).length === 5 && (await pg.$$('#sheetBody [data-ex=send]')).length === 3, 'tapping the camp opens the panel: 5 regions, trip buttons only where open (the snow peaks at level 11)');
  await pg.screenshot({ path: `${OUT}/e1_camp_sheet.png` });
  const g0 = await ev(() => ({ c: __g.S.coins, g: __g.S.goods }));
  await pg.click('#sheetBody [data-ex=send][data-r=snow][data-v=h4]'); await pg.waitForTimeout(150);
  r = await ev(([id, g0]) => { const o = __g.HW.byId.get(id), m = o.tm[0]; return { m: m && m.r + '/' + m.d, back: m && Math.round((m.at - Date.now()) / 60000), c: g0.c - __g.S.coins, g: g0.g - __g.S.goods, bub: __g.bubbleKind(__g.HW, o, Date.now(), {}), busy: document.querySelector('#sheetBody [data-ex=send]').disabled }; }, [cp.id, g0]);
  ok(r.m === 'snow/h4' && r.back === 240 && r.c === 600 && r.g === 120 && r.bub === null && r.busy, 'a team leaves for 4 hours, paying 600 coins and 120 goods; the other buttons wait: ' + JSON.stringify(r));
  r = await ev(id => { const o = __g.HW.byId.get(id), S = __g.S, c = S.coins; __x.sendTeam(o, 'snow', 'h8'); __x.sendTeam(o, 'jungle', 'h1'); return { same: S.coins === c, tm: o.tm.length }; }, cp.id);
  ok(r.same && r.tm === 1, 'no second team at camp level 1, no trip to a locked region: ' + JSON.stringify(r));
  await ev(() => __g.closeSheet()); await pg.waitForTimeout(500); await pg.screenshot({ path: `${OUT}/e2_camp_team_out.png` });
  ok(await ev(() => [...__g.SPRITES.keys()].some(k => k.startsWith('ex|1|o-|'))), 'the camp is drawn from a cached sprite (its bay empty while the team is out)');
  // coming back: the compass bubble, a tap brings in coins/energy/materials/tickets and maybe a snow item; quest 整装出发 counts
  await ev(() => window.__adv(4 * 3600e3 + 1000)); await pg.waitForTimeout(400);
  ok(await ev(id => __g.bubbleKind(__g.HW, __g.HW.byId.get(id), Date.now(), {}), cp.id) === 'expd', 'a team that is back puts a compass over the camp');
  await pg.screenshot({ path: `${OUT}/e3_camp_team_back.png` });
  r = await ev(id => { const o = __g.HW.byId.get(id), S = __g.S, b = { c: S.coins, e: S.energy, t: S.tickets, m: Object.values(S.mats).reduce((a, b) => a + b, 0), it: Object.keys(__g.COLLECTIONS.snow.items).reduce((a, k) => a + (S.col[k] || 0), 0), n: S.stats.expd || 0 };
    const keep = Math.random; let i = 0; Math.random = () => [0.05, 0.4, 0.7, 0.95][i++ % 4]; __g.interact(o); Math.random = keep;
    const Q = __g.QUESTS, q = Q.findIndex(q => q.t === '整装出发');
    return { tm: o.tm[0], gain: S.coins - b.c + (S.energy - b.e) + (S.tickets - b.t) + Object.values(S.mats).reduce((a, b) => a + b, 0) - b.m, item: Object.keys(__g.COLLECTIONS.snow.items).reduce((a, k) => a + (S.col[k] || 0), 0) - b.it, n: (S.stats.expd || 0) - b.n,
      q: Q[q].p(__m.QG), qi: q, toast: document.querySelector('#toasts').textContent, float: __g.floats.some(f => f.icon) }; }, cp.id);
  ok(r.tm === null && r.gain > 0 && r.item === 1 && r.n === 1 && r.float && /1 号探险队从雪山回来了/.test(r.toast), 'tapping the camp brings the team in with supplies and a snow item: ' + JSON.stringify(r));
  ok(r.qi >= 41 && r.q === 1, 'quest 整装出发 is appended and counts the trip: ' + JSON.stringify({ qi: r.qi, q: r.q }));
  // energy trips: 1 hour costs 8 energy and refuses without it
  r = await ev(id => { const o = __g.HW.byId.get(id), S = __g.S; S.energy = 5; __x.sendTeam(o, 'snow', 'h1'); const a = o.tm[0]; S.energy = 20; __x.sendTeam(o, 'snow', 'h1'); return { a, e: S.energy, d: o.tm[0] && o.tm[0].d }; }, cp.id);
  ok(r.a === null && r.e === 12 && r.d === 'h1', 'a 1-hour trip costs 8 energy, refused without it: ' + JSON.stringify(r));
  await ev(id => { const o = __g.HW.byId.get(id); o.tm[0] = null; }, cp.id);
  // odds: long trips find more and rarer items (all missing, many trips)
  r = await ev(id => { const o = __g.HW.byId.get(id), S = __g.S, col = { ...S.col }, p = { ...S.expd.p }, ks = Object.keys(__g.COLLECTIONS.snow.items), out = {};
    for (const d of ['h1', 'h8']) { let n = 0, top = 0; for (let i = 0; i < 1500; i++) { for (const k of ks) delete S.col[k]; S.expd.p.snow = 0; const h = __x.tripHaul(o, { r: 'snow', d }); n += h.items.length; top += h.items.filter(k => k === ks[4]).length; } out[d] = { n: n / 1500, top: top / 1500 }; }
    S.col = col; S.expd.p = p; return out; }, cp.id);
  ok(r.h1.n > 0.2 && r.h1.n < 0.4 && r.h8.n > 1.1 && r.h8.n < 1.3 && r.h8.top > 3 * r.h1.top, 'an 8-hour trip finds more, and treasure items far more often, than a 1-hour one: ' + JSON.stringify(r));
  // pity: 24 hours of exploring in a region without a new item make the next trip bring the rarest one still missing
  r = await ev(id => { const o = __g.HW.byId.get(id), S = __g.S, ks = Object.keys(__g.COLLECTIONS.snow.items), keep = Math.random;
    for (const k of ks) delete S.col[k]; for (const k of ks.slice(0, 3)) S.col[k] = 1; Math.random = () => 0;   // every find lands on an item already owned
    S.expd.p.snow = 10; const a = __x.tripHaul(o, { r: 'snow', d: 'h4' }), pa = S.expd.p.snow;
    S.expd.p.snow = 20; const b = __x.tripHaul(o, { r: 'snow', d: 'h4' }), pb = S.expd.p.snow; Math.random = keep;
    return { a: a.items, pa, af: a.forced, b: b.items, pb, bf: b.forced, top: ks[4] }; }, cp.id);
  ok(r.pa === 14 && !r.af && r.b.includes(r.top) && r.bf && r.pb === 0, 'pity: hours add up per region; at 24 the trip brings the rarest missing item and the count restarts: ' + JSON.stringify(r));
  // the set: complete it through trips' finds, the panel offers the trade, the rare building goes to the store; quest 满载而归
  r = await ev(id => { const S = __g.S; for (const k in __g.COLLECTIONS.snow.items) S.col[k] = Math.max(1, S.col[k] || 0); return __g.colReady('snow'); }, cp.id);
  await ev(id => { __g.closeModal(); __x.openCamp(__g.HW.byId.get(id)); }, cp.id); await pg.waitForTimeout(300);
  ok(r && await pg.isVisible('#sheetBody .exr.ready [data-act=redeem][data-v=snow]'), 'a complete snow set shows 兑换 in the camp panel');
  await pg.screenshot({ path: `${OUT}/e4_camp_set_ready.png` });
  const inv0 = await ev(() => __g.S.inv.icepalace || 0);
  await pg.click('#sheetBody [data-act=redeem][data-v=snow]'); await pg.waitForTimeout(300);
  r = await ev(() => { const Q = __g.QUESTS, q = Q.findIndex(q => q.t === '满载而归'); return { inv: __g.S.inv.icepalace || 0, ready: __g.colReady('snow'), done: __g.S.colDone.snow, q: Q[q].p(__m.QG), modal: !!document.querySelector('#modal [data-act=placeRare]') }; });
  ok(r.inv === inv0 + 1 && !r.ready && r.done === 1 && r.q === 1 && r.modal, 'trading the set puts 冰晶宫 in the store, counts for 满载而归: ' + JSON.stringify(r));
  await pg.click('#modal [data-act=placeRare]'); await pg.waitForTimeout(150);
  const rp = await ev(() => { for (let y = 20; y < 63; y++) for (let x = 20; x < 63; x++) if (__g.canPlace(__g.HW, 'icepalace', x, y)) return [x, y]; });
  await ev(([x, y]) => { __g.setGhost({ x: x + 1, y: y + 1 }); __g.confirmPlace(); __g.setMode('select'); }, rp);
  ok(await ev(() => __g.S.objs.some(o => o.t === 'icepalace')), 'the rare building can be placed from the store');
  // the 收藏 panel lists the region sets once there is a camp
  await ev(() => { __g.closeSheet(); __g.closeModal(); }); await pg.click('[data-dock=collect]'); await pg.waitForTimeout(300);
  if (await ev(() => __g.sheetKind) === 'collect' && !(await pg.$('.cset'))) { await pg.click('[data-ctab=col]'); await pg.waitForTimeout(200); }
  r = await ev(() => ({ sets: document.querySelectorAll('#sheetBody .cset').length, h: [...document.querySelectorAll('#sheetBody h3')].some(h => h.textContent === '探险收藏') }));
  ok(r.sets === 10 && r.h, 'the 收藏 panel lists the five region sets under 探险收藏: ' + JSON.stringify(r));
  await ev(() => __g.closeSheet());
  // upgrade: level 14, coins and materials (bought in the panel), construction steps; then two teams and two more regions; gifts bring materials
  r = await ev(id => { const o = __g.HW.byId.get(id), S = __g.S; S.level = 12; S.mats = {}; const w = __x.matsWanted(); return { w: [...new Set(w)].sort().join(), harbor: __g.S.objs.find(o => o.t === 'harbor').open }; }, cp.id);
  ok(/helmet/.test(r.w) && /rope/.test(r.w), 'friends\' gifts bring what the camp\'s next upgrade lacks: ' + JSON.stringify(r));
  await ev(id => { __g.S.level = 14; __x.openCamp(__g.HW.byId.get(id)); }, cp.id); await pg.waitForTimeout(250);
  ok(await ev(() => document.querySelector('#sheetBody [data-ex=up]').disabled), 'the upgrade waits for its materials');
  for (let i = 0; i < 8; i++) { const b = await pg.$('#sheetBody .mtile [data-act=matBuy]:not([disabled])'); if (!b) break; await b.click(); await pg.waitForTimeout(60); }
  await pg.screenshot({ path: `${OUT}/e5_camp_upgrade.png` });
  await pg.click('#sheetBody [data-ex=up]'); await pg.waitForTimeout(150);
  r = await ev(id => { const o = __g.HW.byId.get(id); const a = { cu: o.cu, bub: __g.bubbleKind(__g.HW, o, Date.now(), {}) }; for (let i = 0; i < 4; i++) __g.interact(o);
    return { ...a, lv: __x.campLv(o), cu2: o.cu, teams: o.tm.length, desert: __x.regionLock(o, 'desert'), ruins: __x.regionLock(o, 'ruins'), mats: JSON.stringify(__g.S.mats) }; }, cp.id);
  ok(r.cu === 0 && r.bub === 'hammer' && r.lv === 2 && r.cu2 === undefined && r.teams === 2 && r.desert === '' && /营地 3 级/.test(r.ruins), 'camp level 2 after its steps: two teams, the desert opens: ' + JSON.stringify(r));
  r = await ev(id => { const o = __g.HW.byId.get(id); __x.sendTeam(o, 'desert', 'h8'); __x.sendTeam(o, 'jungle', 'h4'); return o.tm.map(m => m && m.r); }, cp.id);
  ok(JSON.stringify(r) === '["desert","jungle"]', 'two teams out at once: ' + JSON.stringify(r));
  await ev(id => { const o = __g.HW.byId.get(id); __g.closeSheet(); __g.centerOn(o.x + 1.5, o.y + 1.5); __g.cam.z = 1.6; }, cp.id); await pg.waitForTimeout(500);
  await pg.screenshot({ path: `${OUT}/e6_camp_two_out.png` });
  // a friend's view of the camp keeps the teams that are out; the camp cannot be demolished
  r = await ev(id => { const o = __g.HW.byId.get(id), c = __p.cleanObjs([o, { id: 99, t: 'camp', x: 40, y: 40, b: 6, tm: [{ r: 'nowhere', d: 'h4', at: 5 }, 'x'] }]); __g.demolish(o);
    return { tm: c[0].tm.map(m => m && m.r), bad: c[1].tm, kept: __g.S.objs.includes(o) }; }, cp.id);
  ok(JSON.stringify(r.tm) === '["desert","jungle"]' && JSON.stringify(r.bad) === '[null,null]' && r.kept, 'friends see the teams out; junk is dropped; the camp cannot be demolished: ' + JSON.stringify(r));
  // the rare buildings: every one drawn from a cached sprite
  r = await ev(() => { const S = __g.S, out = []; let x = 0;
    for (const k of ['cascade', 'moonspring', 'pirateship', 'sundial']) { let p = null; for (let y = 20; y < 63 && !p; y++) for (let xx = 20; xx < 63 && !p; xx++) if (__g.canPlace(__g.HW, k, xx, y)) p = [xx, y]; if (p) { __g.addObj(k, p[0], p[1]); out.push(k); } }
    return out; });
  let cached = 0;
  for (const k of ['icepalace', ...r]) { await ev(k => { const o = __g.S.objs.find(o => o.t === k); __g.centerOn(o.x + 1.5, o.y + 1.5); __g.cam.z = 1.8; }, k); await pg.waitForTimeout(350); await pg.screenshot({ path: `${OUT}/e7_rare_${k}.png`, clip: { x: 640 - 230, y: 400 - 290, width: 460, height: 400 } });
    cached += await ev(k => [...__g.SPRITES.keys()].some(s => s.startsWith('xr|' + k + '|')), k) ? 1 : 0; }
  ok(r.length === 4 && cached === 5, 'the five region rare buildings are drawn from cached sprites: ' + cached);
  // saves: an older save (no camp, no counter) loads; a camp without level or teams gets them; a newer version's region is kept aside
  r = await ev(() => { const g = __g, a = g.migrate({ objs: [{ id: 1, t: 'cabin', x: 44, y: 44, b: 2 }], owned: Array(121).fill(true), mapv: 3 });
    const b = g.migrate({ objs: [{ id: 1, t: 'camp', x: 44, y: 44, b: 6 }], owned: Array(121).fill(true), mapv: 3, expd: { p: { snow: 5, x: 'y' } } }), bo = b.objs.find(o => o.t === 'camp');
    const c = g.migrate({ objs: [{ id: 1, t: 'camp', x: 44, y: 44, b: 6, lv: 9, cu: 2, tm: [{ r: 'volcano', d: 'h4', at: 5 }, { r: 'snow', d: 'h8', at: 7 }] }], owned: Array(121).fill(true), mapv: 3 }), co = c.objs.find(o => o.t === 'camp');
    return { a: JSON.stringify(a.expd), stat: a.stats.expd || 0, b: [bo.lv, JSON.stringify(bo.tm), 'cu' in bo, JSON.stringify(b.expd)], c: [co.lv, JSON.stringify(co.tm), co.cu], unk: __s.unknownKeys(c) }; });
  ok(r.a === '{"p":{}}' && r.stat === 0, 'an older save loads with no expedition state: ' + JSON.stringify(r));
  ok(JSON.stringify(r.b) === '[1,"[null]",false,"{\\"p\\":{\\"snow\\":5}}"]', 'a camp without level or teams gets level 1 and one team; the pity hours are kept: ' + JSON.stringify(r.b));
  ok(r.c[0] === 3 && r.c[1] === '[null,{"r":"snow","d":"h8","at":7,"t0":7}]' && r.c[2] === undefined && r.unk.some(k => /expd:volcano/.test(k)), 'odd camp values are clamped; a newer version\'s region counts as unknown (the page stops saving): ' + JSON.stringify(r.c) + ' ' + JSON.stringify(r.unk));
  await ev(() => { __g.closeSheet(); __g.closeModal(); __g.setMode('select'); });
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
ok((await pg.textContent('#modal .about')).includes('非官方开源同人作品'), 'welcome window says it is an unofficial fan remake');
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
const sheetsOK = p => p.evaluate(() => { const bad = []; for (const k of ['shop', 'collect', 'gifts', 'settings', 'friends', 'event']) { try { __s.openSheet(k); } catch (e) { bad.push(k + ': ' + e.message); } }
  try { __s.openSheet('shop'); document.querySelector('[data-tab=inv]').click(); } catch (e) { bad.push('inv: ' + e.message); } __s.closeSheet(); return bad; });

// ---- old saves from every released version load (real saves made in those versions, tests/fixtures/old_saves.json)
await scenario(async () => { const OLD = JSON.parse(fs.readFileSync(new URL('./fixtures/old_saves.json', import.meta.url), 'utf8'));
  for (const [v, save] of Object.entries(OLD)) {
    const ctx = await browser.newContext(); await seed(ctx, JSON.stringify(save)); const p = await openPage(ctx);
    const toasts = await p.evaluate(() => document.getElementById('toasts').textContent);
    const r = await p.evaluate(old => { const S = __g.S, T = __g.TYPES, real = o => !['wild', 'fixed'].includes(T[o.t].cat);
      return { lv: S.level, coins: S.coins, q: S.q, objs: S.objs.filter(real).length, oldObjs: old.objs.filter(o => T[o.t] && real(o)).length, owned: S.owned.filter(Boolean).length,
        tree: S.inv.tree, tickets: S.tickets, pity: S.lucky.pity, days: [S.wheel.d, S.wheel.shown, S.lucky.d, S.giftDay, S.nb.day, S.med.day, S.matDay, S.colDay.d].every(x => typeof x === 'number'),
        unk: S.unk.length, stale: __s.TOWN.stale, fixed: S.objs.filter(o => T[o.t].cat === 'fixed').length, ev: S.level < 3 ? !S.ev : !S.ev || typeof S.ev.k === 'string' }; }, save);
    const lost = r.oldObjs - r.objs, badSheets = await sheetsOK(p);
    ok(r.lv === save.level && r.coins >= save.coins && r.q >= save.q && r.tree >= 2 && r.days && !r.unk && !r.stale && r.fixed === 4 && r.owned >= save.owned.filter(Boolean).length
      && (!('tickets' in save) || r.tickets === save.tickets) && (!save.lucky || r.pity === save.lucky.pity) && (lost <= 0 || toasts.includes('地图变了')) && r.ev && !badSheets.length && !p.errs.length,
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
    return { cabin: m.objs.some(o => o.t === 'cabin'), land: m.owned[Math.floor(44 / 6) * 11 + Math.floor(44 / 6)], fields: [m.ch, m.syncCh, m.unk.length, m.inboxDone.length, m.wheel.d, m.lucky.pity, m.giftDay, m.stats.rent, m.tickets, m.matDay, m.ev === null ? 0 : 1].join(), expd: JSON.stringify(m.expd),
      defLand: e.owned.filter(Boolean).length, wheelD: o.wheel.d === s.today() - 1, shown: o.wheel.shown === s.today(), luckyToday: o.lucky.d === s.today(), gift: o.giftDay === s.today(), nb: o.nb.day === s.today() }; });
  ok(r.cabin && r.land && r.fields === '0,0,0,0,0,0,0,0,0,0,0' && r.defLand === 4 && r.expd === '{"p":{}}', 'a save with only objects loads with every newer field at its start value: ' + JSON.stringify(r));
  ok(r.wheelD && r.shown && r.luckyToday && r.gift && r.nb, 'days saved as text by older versions become day numbers: ' + JSON.stringify(r));
  { const m = await ev(() => { const a = __g.migrate({ objs: [] }), b = __g.migrate({ objs: [], cart: { d: '2026-1-1', n: 'x' }, chase: { d: null, pts: -3, best: 1e3 } }), c = __g.migrate({ objs: [], cart: 5, chase: 'x' }); return [a.cart, a.chase, b.cart, b.chase, c.cart, c.chase]; });   // 收租车, 抓贼大作战
    ok(JSON.stringify([m[0], m[1], m[4], m[5]]) === JSON.stringify([{ d: 0, n: 0 }, { d: 0, pts: 0, best: 0 }, { d: 0, n: 0 }, { d: 0, pts: 0, best: 0 }]) && m[2].n === 0 && m[2].d > 20000 && m[3].pts === 0 && m[3].best === 1000 && m[3].d === 0,
      'cart and chase fields: start values in saves without them, junk cleaned, an old text day read: ' + JSON.stringify(m)); }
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
// ---- 签到日历 and the clock: turning it back and forth signs no day twice; a month back neither resets nor fills anything
await scenario(async () => { const ctx = await browser.newContext(); await ctx.addInitScript(() => { const real = Date.now.bind(Date); window.__off = 0; Date.now = () => real() + window.__off; });
  const p = await openPage(ctx); await shut(p);
  const r = await p.evaluate(() => { const S = __g.S, D = 86400000; S.sign = __c.readSign(null); S.wheel = { d: 0, s: 0, shown: 0 }; const out = { signs: 0, taps: 0 };
    for (const off of [0, -D, 0, -D, 0, D, 0, D, 0]) { window.__off = off;
      if (__c.signReady()) { __c.signToday(); out.signs++; }
      if (__s.wheelReady()) __s.spinWheel();   // a spin on top signs nothing more
      if (__c.signToday()) out.taps++; }
    window.__off = -40 * D; const m = S.sign.m, days = S.sign.days, got = S.sign.got; S.sign.cards = 2;
    out.back = { ready: __c.signReady(), today: !!__c.signToday(), fill: !!__c.signFill(__s.today() - 1).err, same: S.sign.m === m && S.sign.days === days && S.sign.got === got, cards: S.sign.cards };
    window.__off = 0; out.stat = S.stats.sign; return out; });
  ok(r.signs === 2 && r.taps === 0 && r.stat === 2 && !r.back.ready && !r.back.today && r.back.fill && r.back.same && r.back.cards === 2,
    '签到 and nine clock flips: today once, tomorrow once (early, not again); a month back changes nothing: ' + JSON.stringify(r));
  await ctx.close();
});
// ---- 签到日历 on old saves: every released version's save starts with an empty record and can sign today; odd values are cleaned
await scenario(async () => { const OLD = JSON.parse(fs.readFileSync(new URL('./fixtures/old_saves.json', import.meta.url), 'utf8'));
  const r = await ev(olds => { const keep = __g.S, out = [];
    for (const s of olds) { const m = __g.migrate(JSON.parse(JSON.stringify(s))); __g.S = m; const ready = __c.signReady(), a = __c.signToday();
      out.push({ sign: m.sign.m === __c.monthOf(__s.today()) && a.n === 1 && m.sign.cards === 0 && m.sign.hp === 0, stat: m.stats.sign, ready, old: !('sign' in s) }); }
    __g.S = keep;
    const odd = __g.migrate({ objs: [], sign: { m: 'x', days: -5, got: 1e20, last: '2026-11-29', cards: -1, hp: 999 }, stats: { sign: 'x' } }).sign, none = __g.migrate({ objs: [], sign: [1, 2] });
    return { out, odd, none: JSON.stringify(none.sign), noneStat: none.stats.sign, d: __s.dayVal('2026-11-29') }; }, Object.values(OLD));
  ok(r.out.length >= 3 && r.out.every(o => o.sign && o.ready && o.old && o.stat === 1), 'old saves get an empty 签到 record and sign today: ' + JSON.stringify(r.out));
  ok(r.odd.m === 0 && r.odd.days === 0 && r.odd.got === 0x7fffffff && r.odd.last === r.d && r.odd.cards === 0 && r.odd.hp === 20 && r.none === '{"m":0,"days":0,"got":0,"last":0,"cards":0,"hp":0}' && r.noneStat === 0,
    'odd 签到 values in a save are cleaned: ' + JSON.stringify(r));
  // an older content.js still cached next to this page (no WHEEL.sign, no 满月门): the game and the daily window still work
  const ctx = await browser.newContext(); await ctx.addInitScript(() => { Object.defineProperty(window, 'SUNNY_CONTENT', { configurable: true, set(v) { delete v.WHEEL.sign; delete v.TYPES.moongate;
    Object.defineProperty(window, 'SUNNY_CONTENT', { value: v, writable: true, configurable: true }); } }); });
  const p = await openPage(ctx); await shut(p);
  const o = await p.evaluate(() => { __s.openWheel('sign'); const a = __c.signToday(); return { pane: !!document.getElementById('signPane'), n: a && a.n, marks: __c.SIGN.marks.length }; });
  ok(o.pane && o.n === 1 && o.marks === 0 && !p.errs.length, 'with an older cached content.js the calendar still opens and signs: ' + JSON.stringify({ o, errs: p.errs.slice(0, 2) }));
  await ctx.close();
});
// ---- the daily window pops up once a day at most, waits behind another window, and opens on 签到 when only that is left
await scenario(async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { const real = Date.now.bind(Date), off = +(localStorage.getItem('test.off') || 0); Date.now = () => real() + off;
    document.addEventListener('DOMContentLoaded', () => { if (localStorage.getItem('test.other')) __s.showModal('<p>别的窗口</p>', '', { kind: 'other' }); }); });   // a window already open when the game starts
  const raw = await ev(() => { const s = JSON.parse(JSON.stringify(__g.S)); s.welcomed = true; s.wheel = { d: 0, s: 0, shown: 0 }; s.sign = __c.readSign(null); s.giftDay = 0; s.nb = { day: 0, d: {} }; return JSON.stringify(s); });
  await seed(ctx, raw); const p = await openPage(ctx);
  const seen = () => p.evaluate(() => new Promise(ok => setTimeout(() => ok({ kind: !document.getElementById('modal').hidden && __s.modalCur ? __s.modalCur.kind || 'other' : '',
    queued: __s.modalQ.filter(e => e.kind === 'wheel').length, sign: !!document.getElementById('signPane') && !document.getElementById('signPane').hidden }), 1400)));
  const reload = async f => { await p.evaluate(f || (() => {})); await p.evaluate(() => __s.save()); await p.reload(); await p.waitForFunction(() => window.__g && __g.S && window.__s && window.__stBoot); };
  const a = await seen();
  await p.screenshot({ path: `${OUT}/d4_daily_popup_phone.png` });
  await p.click('#modal .dtabs [data-v=sign]'); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/d5_daily_sign_phone.png` });
  const fit = await p.evaluate(() => { const b = document.querySelector('#modal .box').getBoundingClientRect(); return { w: Math.round(b.width), x: Math.round(b.left), right: Math.round(innerWidth - b.right), bottom: Math.round(innerHeight - b.bottom), sx: document.documentElement.scrollWidth <= innerWidth }; });
  await reload(() => __s.closeModal()); const b = await seen();
  await reload(() => { localStorage.setItem('test.off', String(86400000)); localStorage.setItem('test.other', '1'); }); const c = await seen();
  await p.evaluate(() => { localStorage.removeItem('test.other'); __s.closeModal(); }); const c2 = await seen();
  // everything done today: no window; the wheel spun but today not signed (an old save on the day this came out): it opens on 签到
  await reload(() => { __s.spinWheel(); __s.closeModal(); __g.S.wheel.shown = __s.today() - 1; }); const d = await seen();
  await reload(() => { __g.S.sign = __c.readSign(null); __g.S.wheel.shown = __s.today() - 1; }); const e = await seen();
  await reload(() => __s.closeModal()); const f = await seen();
  ok(a.kind === 'wheel' && !a.sign && b.kind === '' && c.kind === 'other' && c.queued === 1 && c2.kind === 'wheel' && d.kind === '' && e.kind === 'wheel' && e.sign && f.kind === '' && !p.errs.length,
    'the daily window: once a day, never on top of another window, on 签到 when only that is left: ' + JSON.stringify({ a, b, c, c2, d, e, f, errs: p.errs.slice(0, 2) }));
  ok(fit.w <= 358 && fit.x >= 16 && fit.right >= 16 && fit.bottom >= 0 && fit.sx, 'the daily window fits a 390 px phone: ' + JSON.stringify(fit));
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
    S.level = Math.min(S.level, 20); S.wheel = { d: 0, s: 0, shown: 0 }; s.openWheel(); S.xp = s.xpNeed(S.level) - 1; s.addXP(5);   // e.g. the wheel's xp prize (below the top level)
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
// ---- friend help left on buildings: NPC helps, using each kind, the avatar badge, friends-list flags, old saves
// (its own page and fresh town, real clock)
{
  const HP = port(8826);
  await serveGame(HP, { hook: 'window.__h={get S(){return S}, set S(v){S=v}, get HW(){return HW}, TYPES, CROPS, NEIGHBORS, addObj, canPlace, interact, buildStep, dailyGifts, addHelp, helpUse, incomeBonus, migrate, bootWorld, save, closeModal, openSheet, closeSheet, openCard, closeCard, centerOn, cam, nbHelp, nbWorld, showTown, goHome, helpNeighbor, get sheetKind(){return sheetKind}};' });
  const hc = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const hp = await hc.newPage(); hp.on('pageerror', e => errs.push('help: ' + e.message)); hp.on('console', m => { if (m.type() === 'error') errs.push('help: ' + m.text()); });
  await hp.goto(`http://localhost:${HP}/`); await hp.waitForFunction(() => window.__h && __h.S && __h.HW);
  const hv = (f, a) => hp.evaluate(f, a);
  const NPCS = await hv(() => __h.NEIGHBORS.map(n => n.id));
  const toasts = () => hv(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent).join(' | '));
  // a town: a villa (rent ready), a cabin (rent later), a cabin being built, a shop sold out, a shop to stock, three farms
  const B = await hv(() => { const g = __h, S = g.S, now = Date.now(); g.closeModal();
    Object.assign(S, { level: 10, coins: 100000, goods: 500, energy: 50 }); S.owned = S.owned.map(() => true); S.objs = S.objs.filter(o => g.TYPES[o.t].cat !== 'wild'); g.bootWorld();
    const mk = (t, x, y, ex) => g.canPlace(g.HW, t, x, y) ? g.addObj(t, x, y, { b: g.TYPES[t].steps || 0, ...ex }).id : null;
    return { villa: mk('villa', 42, 49, { r: 0 }), cabin: mk('cabin', 45, 49, { r: now + 3600e3 }), site: mk('cabin', 47, 49, { b: 0 }), sold: mk('breakfast', 49, 49, { s: 1, e: 0 }),
      empty: mk('breakfast', 51, 49, { s: 0, e: 0 }), ripe: mk('farm', 45, 52, { c: 'wheat', p: now - 700e3 }), dead: mk('farm', 47, 52, { c: 'wheat', p: now - 3 * 3600e3 }), bare: mk('farm', 49, 52, { c: null }) }; });
  ok(Object.values(B).every(Boolean), 'help town built: ' + JSON.stringify(B));
  // NPC friends leave their daily helps on free buildings (one each here); with no free building left it is coins, as before
  let r = await hv(() => { const S = __h.S, keep = Math.random; S.hlp = {}; S.gifts = []; S.giftDay = ''; Math.random = () => 0.1; __h.dailyGifts(); Math.random = keep;
    return { hlp: S.hlp, notes: S.gifts.filter(g => g.note).length }; });
  const froms = Object.values(r.hlp).map(h => h.f);
  ok(froms.length === 6 && new Set(froms).size === 6 && froms.every(f => NPCS.includes(f)) && r.notes === 0, 'six NPC friends left a help each: ' + JSON.stringify(r));
  ok((await toasts()).includes('等 6 位好友来帮过忙：6 座建筑上留了帮忙'), 'NPC help summary toast: ' + await toasts());
  await hp.screenshot({ path: `${OUT}/h0_help_summary.png` });
  r = await hv(() => { const S = __h.S, keep = Math.random; S.gifts = []; S.giftDay = ''; Math.random = () => 0.1; __h.dailyGifts(); Math.random = keep;
    return { n: Object.keys(S.hlp).length, notes: S.gifts.filter(g => g.note).map(g => g.note) }; });
  ok(r.n === 8 && r.notes.length === 4 && r.notes.every(n => n === '帮你忙了 1 次'), 'no free building left → the old coin thank-you: ' + JSON.stringify(r));
  // the badges: a friend's avatar with a heart on each helped building
  await hv(() => { __h.closeSheet(); __h.centerOn(47, 50); __h.cam.z = 1.7; }); await hp.waitForTimeout(1600);   // after the +经验 floats
  await hp.screenshot({ path: `${OUT}/h1_help_badges.png` });
  // each kind of use
  const use = (id) => hv(id => { const S = __h.S, o = S.objs.find(x => x.id === id), b = { c: S.coins, g: S.goods, e: S.energy, b: o.b };
    __h.interact(o); return { coins: S.coins - b.c, goods: S.goods - b.g, energy: S.energy - b.e, step: (o.b || 0) - (b.b || 0), crop: o.c || null, s: o.s, kept: !!S.hlp[id] }; }, id);
  const pay = await hv(id => { const o = __h.S.objs.find(x => x.id === id); return Math.round(__h.TYPES.villa.rent * (1 + __h.incomeBonus(o) / 100)); }, B.villa);
  r = await use(B.villa); ok(r.coins === pay + Math.round(pay * 0.2) && !r.kept, 'villa rent with help: +20%: ' + JSON.stringify(r) + ' pay ' + pay);
  ok((await toasts()).includes('多收 ' + Math.round(pay * 0.2) + ' 金币'), 'the toast says how much more');
  const payS = await hv(id => { const o = __h.S.objs.find(x => x.id === id); return Math.round(__h.TYPES.breakfast.income * (1 + __h.incomeBonus(o) / 100)); }, B.sold);
  r = await use(B.sold); ok(r.coins === payS + 30 && !r.kept, 'small shop with help: at least the old thank-you (10+2×level): ' + JSON.stringify(r) + ' pay ' + payS);
  r = await use(B.ripe); ok(r.goods === 20 + 4 && !r.crop && !r.kept, 'ripe wheat with help: +20% goods: ' + JSON.stringify(r));
  r = await use(B.dead); ok(r.goods === 20 && !r.crop && !r.kept, 'withered wheat saved, harvested in full: ' + JSON.stringify(r));
  ok((await toasts()).includes('救回了枯萎的小麦'), 'the toast says the crop was saved');
  r = await use(B.site); ok(r.step === 1 && r.energy === 0 && !r.kept, 'a free construction step: ' + JSON.stringify(r));
  r = await use(B.site); ok(r.step === 1 && r.energy === -1, 'the next step costs energy again: ' + JSON.stringify(r));
  r = await use(B.empty); ok(r.s === 1 && r.goods < 0 && r.kept, 'a shop to stock: stocked as usual, the help waits: ' + JSON.stringify(r));
  r = await use(B.cabin); ok(r.coins === 0 && r.kept && await hv(() => !document.querySelector('#card').hidden), 'rent not due: the help waits, the card opens');
  ok((await hp.textContent('#card')).includes('帮过忙') && (await hp.textContent('#card')).includes('收租时多收 20%，到时候点它就行'), 'card tells about the help: ' + await hp.textContent('#card'));
  r = await use(B.bare); ok(r.kept, 'an empty farm: the help waits'); await hv(() => __h.closeSheet());
  // the card's button: a withered crop with a help shows 救回来 instead of 犁地
  await hv(id => { const o = __h.S.objs.find(x => x.id === id); o.c = 'corn'; o.p = Date.now() - 5 * 3600e3; __h.openCard(o); }, B.bare);
  ok(await hp.isVisible('#card [data-act=plow]') && (await hp.textContent('#card [data-act=plow]')) === '救回来', 'card: 救回来 button');
  { const g0 = await hv(() => __h.S.goods); await hp.click('#card [data-act=plow]');
    r = await hv(([id, g0]) => ({ goods: __h.S.goods - g0, kept: !!__h.S.hlp[id] }), [B.bare, g0]); ok(r.goods === 45 && !r.kept, 'the card button saves the crop: ' + JSON.stringify(r)); }
  await hv(() => __h.closeCard());
  // a real friend's name is plain text on the card
  await hv(id => { const S = __h.S, o = S.objs.find(x => x.id === id); delete S.hlp[id]; __h.addHelp(o, 'u:x', '<img src=x onerror=window.__xss=1>'); __h.openCard(o); }, B.cabin);
  ok(await hv(() => !document.querySelector('#card img') && !window.__xss) && (await hp.textContent('#card')).includes('<img src=x o'), 'helper name escaped on the card');
  await hv(() => __h.closeCard());
  // friends list: NPC friends flag ripe crops and shops to collect among today's hearts; gone once helped
  await hv(() => __h.openSheet('friends')); await hp.waitForTimeout(150);
  const flags = await hv(() => [...document.querySelectorAll('#sheetBody .row')].map(r => ({ t: r.querySelector('.t1').textContent, needs: [...r.querySelectorAll('.need')].map(n => n.textContent) })));
  ok(flags.length === 6 && flags.some(f => f.needs.some(n => /块地熟了|家店没收钱/.test(n))), 'NPC rows flag what needs help: ' + JSON.stringify(flags));
  await hp.screenshot({ path: `${OUT}/h2_friends_flags.png` });
  r = await hv(() => { const nb = __h.NEIGHBORS.find(n => __h.nbHelp(n.id).k.replace(/-/g, '')), h = __h.nbHelp(nb.id), c0 = __h.S.coins; __h.showTown(__h.nbWorld(nb.id));
    for (const id of h.targets) __h.helpNeighbor(__h.nbWorld(nb.id).byId.get(id)); __h.goHome(); __h.closeModal(); __h.openSheet('friends');
    const row = [...document.querySelectorAll('#sheetBody .row')].find(r => r.textContent.includes(nb.name));
    return { left: h.left, coins: __h.S.coins - c0, needs: row.querySelectorAll('.need').length, lv: __h.S.level }; });
  ok(r.left === 0 && r.needs === 0 && r.coins >= 5 * (20 + 5 * 10), 'helping all five clears the flags; helper rewards as before: ' + JSON.stringify(r));
  await hv(() => __h.closeSheet());
  // old saves: none of this before → nothing changes; junk in a save's helps is dropped; helps survive a reload
  r = await hv(() => { const m = __h.migrate({ objs: [{ id: 1, t: 'cabin', x: 44, y: 44, b: 2, r: 0 }, { id: 2, t: 'farm', x: 47, y: 44, b: 0 }, { id: 3, t: 'road', x: 44, y: 46, b: 0 }], owned: Array(121).fill(true), coins: 10, nid: 4, mapv: 3 });
    const j = __h.migrate({ objs: [{ id: 1, t: 'cabin', x: 44, y: 44, b: 2, r: 0 }, { id: 3, t: 'road', x: 44, y: 46, b: 0 }], owned: Array(121).fill(true), nid: 4, mapv: 3,
      hlp: { 1: { f: 'u:abc', n: '一二三四五六七八九十十一十二十三' }, 3: { f: 'lin' }, 99: { f: 'zhen' }, abc: 5, 2: null } });
    return { old: 'hlp' in m, kept: j.hlp }; });
  ok(r.old === false && JSON.stringify(r.kept) === '{"1":{"f":"u:abc","n":"一二三四五六七八九十十一"}}', 'old saves load; a save\'s helps are cleaned: ' + JSON.stringify(r));
  { const before = await hv(() => JSON.stringify(__h.S.hlp)); await hv(() => __h.save()); await hp.reload(); await hp.waitForFunction(() => window.__h && __h.S && __h.HW);
    const after = await hv(() => JSON.stringify(__h.S.hlp)); ok(before === after && after.length > 2, 'helps survive a reload: ' + after); }
  await hc.close();
}
// ---- 收租车 rent cart and 抓贼大作战 thief chase: their own page and town, a clock the test can turn, rAF counted
// (the cart: the right buildings only, exactly what tapping them gives, friends' helps, daily uses, clock flips, a building
// tapped before the cart gets there, an old save; the chase: start and end, scoring through real clicks and a swipe, the
// boss, the daily reward cap and clock flips, no loop left after closing, the town's events wait, a phone)
{
  const CP = port(8828), D = 86400000;
  const HOOK_C = 'window.__c={get S(){return S}, set S(v){S=v}, get HW(){return HW}, TYPES, CART, CATCH, QUESTS, addObj, canPlace, interact, migrate, bootWorld, save, closeModal, closeCard, openCard, centerOn, cam, P, setMode, get mode(){return mode}, cartMode, cartGo, cartEnd, cartTick, setCartSq, cartAnchor, cartLeft, cartUses, cartTargets, get cartRun(){return cartRun}, get cartPlan(){return cartPlan}, cartAt, cartDist, addHelp, chaseOpen, chaseStart, chaseClose, chaseStep, chaseLeft, get CHASE(){return CHASE}, get chaseFrames(){return chaseFrames}, today, EV, spawnThief, tickEvents, get modalCur(){return modalCur}, get W(){return W}, get H(){return H},'
    + ' put(kind,k,x,lane){ const c=CHASE, L=kind==="ped"?PED_LOOKS[0]:kind==="boss"?LOOK_BOSS:LOOK_THIEF[k-1], a={kind,k,L,lane,x,dir:1,sp:0,hp:kind==="boss"?CATCH.bossHp:kind==="ped"?1:CATCH.thief[k-1].hp,walk:0,stun:0,hitT:0,sid:-1,hop:0}; c.actors.push(a); return c.actors.length-1; },'
    + ' at(i){ const c=CHASE, a=c.actors[i], r=c.cv.getBoundingClientRect(), s=chaseScale(c,a); return [r.left+a.x*c.W, r.top+(a.ly!=null?a.ly:c.lane[a.lane])-7*s]; }};';
  await serveGame(CP, { hook: HOOK_C });
  const clockRaf = () => { const real = Date.now.bind(Date); window.__off = 0; Date.now = () => real() + window.__off;
    const raf = window.requestAnimationFrame.bind(window); window.__raf = { n: 0, fns: new Set() }; window.requestAnimationFrame = f => { window.__raf.n++; window.__raf.fns.add(f); return raf(f); }; };
  const cc = await browser.newContext({ viewport: { width: 1280, height: 800 } }); await cc.addInitScript(clockRaf);
  const cp = await cc.newPage(); cp.on('pageerror', e => errs.push('cart: ' + e.message)); cp.on('console', m => { if (m.type() === 'error') errs.push('cart: ' + m.text()); });
  await cp.goto(`http://localhost:${CP}/`); await cp.waitForFunction(() => window.__c && __c.S && __c.HW);
  const cv = (f, a) => cp.evaluate(f, a);
  const toasts = () => cv(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent).join(' | '));
  // a town around an 8x8 square at (X,Y): a street through its middle (y = Y+3) and, around it, what the cart must and must not take
  const B = await cv(() => { const g = __c, S = g.S, T = g.TYPES, now = Date.now(); g.closeModal();
    Object.assign(S, { level: 8, coins: 100000, goods: 500, energy: 30, hlp: {} }); S.owned = S.owned.map(() => true); S.objs = S.objs.filter(o => T[o.t].cat !== 'wild'); g.bootWorld();
    let X = 0, Y = 0;
    find: for (let y = 20; y < 50; y++) for (let x = 20; x < 50; x++) { let free = true;
      for (let dy = -1; dy < 10 && free; dy++) for (let dx = -3; dx < 13 && free; dx++) free = g.canPlace(g.HW, 'tree', x + dx, y + dy);
      if (free) { X = x; Y = y; break find; } }
    for (let x = X - 2; x < X + 12; x++) g.addObj('road', x, Y + 3);
    const mk = (t, x, y, ex) => g.addObj(t, X + x, Y + y, { b: T[t].steps || 0, ...ex }).id;
    const ids = { helped: mk('cabin', 0, 1, { r: 0 }), later: mk('cabin', 2, 1, { r: now + 3600e3 }), site: mk('cabin', 6, 1, { b: 0 }), outside: mk('cabin', 9, 1, { r: 0 }),
      sold: mk('breakfast', 4, 4, { s: 1, e: 0 }), bare: mk('breakfast', 6, 4, { s: 0, e: 0 }), coop: mk('coop', 2, 4, { p: now - 2 * 900e3 - 5000 }),
      noway: mk('cabin', 0, 6, { r: 0 }), ripe: mk('farm', 2, 6, { c: 'wheat', p: now - 700e3 }), saved: mk('farm', 4, 6, { c: 'wheat', p: now - 3 * 3600e3 }), dead: mk('farm', 6, 6, { c: 'wheat', p: now - 3 * 3600e3 }) };
    const by = id => S.objs.find(o => o.id === id);
    g.addHelp(by(ids.helped), 'lin', null); g.addHelp(by(ids.later), 'zhen', null); g.addHelp(by(ids.saved), 'mei', null);
    return { X, Y, ids }; });
  ok(B.X > 0 && Object.values(B.ids).every(Boolean), 'cart town built: ' + JSON.stringify(B));
  const want = [B.ids.helped, B.ids.sold, B.ids.coop, B.ids.ripe, B.ids.saved].sort((a, b) => a - b);
  // A: the cart. B: the same town, each of those buildings tapped by hand (a sold-out shop tapped twice: collect, restock)
  let r = await cv(([B, want]) => { const g = __c, keep = Math.random; Math.random = () => 0.999;   // no collection drops, so both runs are comparable
    const snap = JSON.stringify(g.S), pick = S => ({ coins: S.coins, goods: S.goods, energy: S.energy, xp: S.xp, stats: ['rent', 'shop', 'stock', 'harvest', 'make'].map(k => S.stats[k]).join(), hlp: Object.keys(S.hlp).join() });
    g.setMode('cart'); g.setCartSq({ x: B.X, y: B.Y });
    const plan = g.cartPlan.map(s => s.o.id).sort((a, b) => a - b), run = g.cartGo(), cost = run && run.cost; g.cartEnd(true);
    const A = pick(g.S), uses = g.S.cart.n, objs = Object.fromEntries(Object.entries(B.ids).map(([k, id]) => { const o = g.S.objs.find(x => x.id === id); return [k, { r: o.r > Date.now(), s: o.s, c: o.c || null }]; }));
    const again = g.cartTargets(B.X, B.Y).length;
    g.S = g.migrate(JSON.parse(snap)); g.bootWorld();
    for (const id of want) { const o = g.S.objs.find(x => x.id === id); g.interact(o); if (g.TYPES[o.t].cat === 'shop' && !o.s) g.interact(o); }
    const Bt = pick(g.S); Math.random = keep;
    return { plan, cost, A, B: Bt, uses, objs, again }; }, [B, want]);
  ok(JSON.stringify(r.plan) === JSON.stringify(want), 'the cart picks exactly the ready, connected buildings in its square (a help saves a withered crop): ' + JSON.stringify({ plan: r.plan, want }));
  ok(r.A.coins === r.B.coins && r.A.goods === r.B.goods && r.A.xp === r.B.xp && r.A.stats === r.B.stats && r.A.hlp === r.B.hlp,
    'the cart gives exactly what tapping those buildings gives, helps and restocking included: ' + JSON.stringify({ A: r.A, B: r.B }));
  ok(r.cost === 1 && r.A.energy === r.B.energy - 1 && r.uses === 1, `1 energy per ${5} buildings, one use counted: ` + JSON.stringify({ cost: r.cost, uses: r.uses }));
  ok(r.objs.helped.r && r.objs.sold.s === 1 && !r.objs.ripe.c && !r.objs.saved.c && r.objs.dead.c === 'wheat' && !r.objs.later.r === false && r.objs.outside.r === false && r.objs.noway.r === false && r.again === 0,
    'collected ones reset (shop restocked), the rest untouched, nothing left to collect twice: ' + JSON.stringify(r.objs));
  ok(r.A.hlp === String(B.ids.later), 'the help on a house whose rent is not due yet stays: ' + r.A.hlp);
  // through the real UI: the dock button, the square, 出发; the cart drives and the summary comes at the end
  await cv(([B]) => { const g = __c, S = g.S, now = Date.now(); S.cart = { d: 0, n: 0 }; S.energy = 30; for (const o of S.objs) { if (g.TYPES[o.t].cat === 'house' && o.b >= 2) o.r = 0; if (o.t === 'breakfast') { o.s = 1; o.e = 0; } if (o.t === 'farm') { o.c = 'wheat'; o.p = now - 700e3; } }
    g.closeCard(); g.centerOn(B.X + 4, B.Y + 4); g.cam.z = 1.3; }, [B]);
  await cp.click('[data-dock=cart]');
  ok(await cv(() => __c.mode) === 'cart' && (await cp.textContent('#modebar')).includes('方框里能收'), 'the 收租车 button opens the cart mode with its count: ' + await cp.textContent('#modebar'));
  await cv(([B]) => __c.setCartSq({ x: B.X, y: B.Y }), [B]); await cp.waitForTimeout(200); await cp.screenshot({ path: `${OUT}/c0_cart_square.png` });
  const n0 = await cv(() => __c.cartPlan.length);
  { const [sx, sy] = await cv(([B]) => { const g = __c, p = g.P(B.X + 3.5, B.Y + 3.5); return [(p[0] - g.cam.x) * g.cam.z + g.W / 2, (p[1] - g.cam.y) * g.cam.z + g.H / 2]; }, [B]);
    await cp.mouse.click(sx, sy); }   // a mouse click on the map sends it from where the pointer is (the square follows the mouse)
  ok(await cv(() => !!__c.cartRun && __c.mode === 'select') && n0 >= 5, '出发: the cart is on its way: ' + n0);
  await cp.waitForTimeout(1300); await cv(() => { const r = __c.cartRun; if (!r) return; const [x, y] = __c.cartAt(r, __c.cartDist(r)); __c.centerOn(x, y); __c.cam.z = 1.7; });
  await cp.waitForTimeout(60); await cp.screenshot({ path: `${OUT}/c1_cart_running.png` });
  await cp.waitForFunction(() => !__c.cartRun, null, { timeout: 12000 });
  ok((await toasts()).includes(`收租车收了 ${n0} 座`), 'the summary toast at the end: ' + await toasts());
  await cp.waitForTimeout(300); await cp.screenshot({ path: `${OUT}/c2_cart_done.png` });
  // daily uses: 3 a day at level 8 (4 from 12), counted by day number; turning the clock back and forth gives nothing extra
  r = await cv(([B]) => { const g = __c, S = g.S, ready = () => { for (const o of S.objs) if (g.TYPES[o.t].cat === 'house' && o.b >= 2) o.r = 0; };
    const go = () => { ready(); g.setMode('cart'); g.setCartSq({ x: B.X, y: B.Y }); const run = g.cartGo(); if (run) g.cartEnd(true); g.setMode('select'); return !!run; };
    S.level = 8; S.cart = { d: 0, n: 0 }; S.energy = 99; const out = { uses: g.cartUses(), ok: 0 };
    while (go()) out.ok++;
    out.left = g.cartLeft(); g.cartMode(); out.modeAfter = g.mode; S.level = 12; out.lv12 = g.cartLeft(); S.level = 8;
    window.__off += 86400000; out.tomorrow = g.cartLeft(); window.__off = 0;
    S.cart = { d: 0, n: 0 }; const flips = []; for (const off of [0, -86400000, 0, -86400000, 0, 86400000, 0, 86400000, 0]) { window.__off = off; let n = 0; while (go()) n++; flips.push(n); }
    window.__off = 0; out.flips = flips; return out; }, [B]);
  ok(r.uses === 3 && r.ok === 3 && r.left === 0 && r.modeAfter === 'select' && r.lv12 === 1 && r.tomorrow === 3, '3 uses a day at level 8, a 4th at level 12, new ones the next day: ' + JSON.stringify(r));
  ok(r.flips.reduce((a, b) => a + b, 0) === 6 && r.flips[0] === 3 && r.flips[5] === 3, 'nine clock flips: today\'s 3 uses and tomorrow\'s 3 (taken early), no more: ' + JSON.stringify(r.flips));
  // a building tapped by hand before the cart gets there: collected once; a run that finds nothing gives energy and the use back
  r = await cv(([B]) => { const g = __c, S = g.S; window.__off = 2 * 86400000; S.energy = 20;
    for (const o of S.objs) { const T = g.TYPES[o.t]; if (T.cat === 'house') o.r = Date.now() + 3600e3; if (T.cat === 'shop') o.s = 0; if (T.make) o.p = Date.now(); else if (T.cat === 'farm') o.c = null; }
    const h = S.objs.find(o => o.id === B.ids.helped); h.r = 0;
    g.setMode('cart'); g.setCartSq({ x: B.X, y: B.Y }); const c0 = S.coins, e0 = S.energy, run = g.cartGo(), n1 = S.cart.n, e1 = S.energy;
    g.interact(h); const hand = S.coins - c0; g.cartEnd(true);
    const res = { stops: run.stops.length, hand, total: S.coins - c0, e: [e0, e1, S.energy], n: [n1, S.cart.n] }; window.__off = 0; return res; }, [B]);
  ok(r.stops === 1 && r.hand > 0 && r.total === r.hand && r.e[1] === r.e[0] - 1 && r.e[2] === r.e[0] && r.n[0] === 1 && r.n[1] === 0,
    'tapped by hand first: no second collection, energy and the use given back: ' + JSON.stringify(r));
  // ---- 抓贼大作战: from the police station's card
  const pol = await cv(([B]) => { const g = __c; g.setMode('select'); let spot = null;
    for (let y = B.Y - 6; y < B.Y + 14 && !spot; y++) for (let x = B.X - 6; x < B.X + 16 && !spot; x++) if (g.canPlace(g.HW, 'police', x, y)) spot = [x, y];
    const o = g.addObj('police', spot[0], spot[1], { b: g.TYPES.police.steps }); g.closeCard(); g.openCard(o); return o.id; }, [B]);
  ok(await cp.isVisible('#card [data-act=chase]') && (await cp.textContent('#card')).includes('今天还能领 3,000 分'), 'the police card offers 抓贼大作战 and the day\'s reward room');
  await cp.click('#card [data-act=chase]'); await cp.waitForTimeout(250);
  ok(await cv(() => !!document.getElementById('chase') && __c.CHASE.phase === 'intro' && document.getElementById('card').hidden), 'the game opens on its intro');
  await cp.screenshot({ path: `${OUT}/g1_chase_intro.png` });
  const c0 = await cv(() => __c.S.coins), lv0 = await cv(() => __c.S.level);
  await cp.click('[data-act=chaseStart]');
  ok(await cv(() => __c.CHASE.phase) === 'count', '开始: a countdown first');
  await cp.waitForFunction(() => __c.CHASE.phase === 'play', null, { timeout: 6000 });
  await cv(() => { window.__raf.fns = new Set(); __c.CHASE.spawnT = 1e9; __c.CHASE.actors = []; });
  // scoring through real clicks: a pickpocket (1 hit), a burglar (2 hits, the 2nd catch in a row counts 10% more), a resident (-5 s)
  const click = async i => { const [x, y] = await cv(i => __c.at(i), i); await cp.mouse.click(x, y); await cp.waitForTimeout(40); };
  let i1 = await cv(() => __c.put('thief', 1, 0.3, 1)); await click(i1);
  r = await cv(() => ({ s: __c.CHASE.score, c: __c.CHASE.caught.join(), combo: __c.CHASE.combo }));
  ok(r.s === 10 && r.c === '1,0,0' && r.combo === 1, 'a pickpocket: one tap, 10 points: ' + JSON.stringify(r));
  await cv(() => { __c.CHASE.actors = []; }); i1 = await cv(() => __c.put('thief', 2, 0.45, 2)); await click(i1);
  const mid = await cv(() => ({ s: __c.CHASE.score, hp: __c.CHASE.actors[0].hp })); await click(i1);
  r = await cv(() => ({ s: __c.CHASE.score, c: __c.CHASE.caught.join(), combo: __c.CHASE.combo }));
  ok(mid.s === 10 && mid.hp === 1 && r.s === 10 + Math.round(25 * 1.1) && r.c === '1,1,0', 'a burglar takes two taps; the 2nd catch in a row: 25 × 1.1: ' + JSON.stringify({ mid, r }));
  await cv(() => { __c.CHASE.actors = []; }); i1 = await cv(() => __c.put('ped', 0, 0.6, 1));
  const tl0 = await cv(() => __c.CHASE.pen); await click(i1);
  r = await cv(() => ({ pen: __c.CHASE.pen, combo: __c.CHASE.combo, s: __c.CHASE.score, miss: __c.CHASE.miss }));
  ok(r.pen === tl0 + 5 && r.combo === 0 && r.s === 38 && r.miss === 1, 'tapping a resident costs 5 seconds and the run of catches: ' + JSON.stringify(r));
  // one swipe through two pickpockets catches both
  await cv(() => { __c.CHASE.actors = []; __c.put('thief', 1, 0.35, 1); __c.put('thief', 1, 0.55, 1); });
  { const [x1, y1] = await cv(() => __c.at(0)), [x2] = await cv(() => __c.at(1));
    await cp.mouse.move(x1 - 60, y1); await cp.mouse.down(); for (let k = 1; k <= 12; k++) await cp.mouse.move(x1 - 60 + (x2 + 60 - x1 + 60) * k / 12, y1); await cp.mouse.up(); }
  r = await cv(() => ({ s: __c.CHASE.score, c: __c.CHASE.caught.join() }));
  ok(r.s === 38 + 10 + 11 && r.c === '3,1,0', 'one swipe catches both pickpockets (10, then 11 for the 2nd in a row): ' + JSON.stringify(r));
  // the boss: 12 hits, 5 points each and 300 for the catch
  await cv(() => { __c.CHASE.actors = []; __c.put('boss', 3, 0.5, 0); });
  for (let k = 0; k < 12; k++) await click(0);
  r = await cv(() => ({ s: __c.CHASE.score, boss: __c.CHASE.bossCaught }));
  ok(r.boss && r.s === 59 + 12 * 5 + 300, 'the boss: 12 taps, 5 a hit and 300 for the catch: ' + JSON.stringify(r));
  await cv(() => { __c.CHASE.spawnT = 0; }); await cp.waitForTimeout(5000); await cp.screenshot({ path: `${OUT}/g2_chase_play.png` });
  r = await cv(() => ({ fns: window.__raf.fns.size, frames: __c.chaseFrames }));
  ok(r.fns === 1 && r.frames > 30, 'while the game runs there is still one animation loop (the town\'s frame): ' + JSON.stringify(r));
  // the end: the score turns into coins and xp
  const score1 = await cv(() => { const c = __c.CHASE; c.t = __c.CATCH.time - c.pen - 0.001; return c.score; });
  await cp.waitForFunction(() => __c.CHASE.phase === 'end', null, { timeout: 4000 }); await cp.waitForTimeout(250);
  r = await cv(c0 => { const S = __c.S; return { coins: S.coins - c0, chase: S.chase, played: S.stats.chase, panel: document.querySelector('#chase .cpanel').textContent }; }, c0);
  const pay = s => Math.round(s * (0.6 + 0.06 * lv0));
  ok(r.coins === pay(score1) && r.chase.pts === score1 && r.chase.best === score1 && r.played === 1 && r.panel.includes(String(score1)) && r.panel.includes('新纪录'),
    'the round ends: coins for the points, the best score kept, the result window: ' + JSON.stringify({ r, score1 }));
  await cp.screenshot({ path: `${OUT}/g3_chase_result.png` });
  await cv(() => __c.closeModal());   // a level-up from the xp waits above the game
  // the day's reward cap: 3000 points; the round that fills it gives a ticket; later rounds only count for the best score
  const round = (s, off) => cv(([s, off]) => { const g = __c; window.__off = off; g.chaseStart(); const c = g.CHASE; c.phase = 'play'; c.spawnT = 1e9; c.actors = []; c.score = s;
    const S = g.S, k0 = S.coins, t0 = S.tickets; c.t = g.CATCH.time - c.pen; g.chaseStep(0.01); g.closeModal(); return { coins: S.coins - k0, tk: S.tickets - t0, pts: S.chase.pts, best: S.chase.best, left: g.chaseLeft(), p: c.res.p }; }, [s, off]);
  const a1 = await round(3000, 0), a2 = await round(500, 0);
  ok(a1.p === 3000 - score1 && a1.tk === 1 && a1.pts === 3000 && a1.best === 3000 && a2.p === 0 && a2.coins === 0 && a2.tk === 0 && a2.best === 3000 && a2.left === 0,
    'a round reaching 3000 points today gets a ticket; after that a round is just for fun: ' + JSON.stringify({ a1, a2 }));
  ok((await cp.textContent('#chase .cpanel')).includes('领满'), 'the result window says today\'s rewards are full');
  const flips = []; for (const off of [D, 0, -D, 0, D, 2 * D]) flips.push((await round(3000, off)).p);
  await cv(() => { window.__off = 0; });
  ok(JSON.stringify(flips) === JSON.stringify([3000, 0, 0, 0, 0, 3000]), 'clock flips: tomorrow\'s 3000 once (taken early), nothing more until the day after: ' + JSON.stringify(flips));
  // closing: no overlay, no frames, still one loop; a round left half way gives nothing
  await cv(() => __c.chaseStart()); await cv(() => { const c = __c.CHASE; c.phase = 'play'; c.score = 999; });
  const k1 = await cv(() => [__c.S.coins, __c.S.stats.chase]);
  await cp.click('#chase [data-act=chaseClose]'); await cp.waitForTimeout(100);
  const f1 = await cv(() => __c.chaseFrames); await cv(() => { window.__raf.fns = new Set(); }); await cp.waitForTimeout(500);
  r = await cv(f1 => ({ gone: !document.getElementById('chase') && !__c.CHASE, frames: __c.chaseFrames - f1, fns: window.__raf.fns.size, coins: __c.S.coins, played: __c.S.stats.chase }), f1);
  ok(r.gone && r.frames === 0 && r.fns === 1 && r.coins === k1[0] && r.played === k1[1], 'closed half way: overlay gone, no frames left, one loop, no reward: ' + JSON.stringify(r));
  // Esc closes it too; a thief in town waits while the game is open
  await cv(id => __c.openCard(__c.HW.byId.get(id)), pol); await cp.click('#card [data-act=chase]'); await cp.keyboard.press('Escape');
  ok(await cv(() => !__c.CHASE && !document.getElementById('chase')), 'Esc closes the game');
  r = await cv(([B]) => { const g = __c, S = g.S, h = S.objs.find(o => o.id === B.ids.outside); S.objs = S.objs.filter(o => o.t !== 'police'); g.bootWorld();
    if (!g.spawnThief(1, h)) return null; const th = g.EV.thief, c0 = S.coins = 5000; g.chaseOpen(); window.__off += 120000; g.tickEvents(); const during = S.coins === c0 && !th.gone;
    g.chaseClose(); g.tickEvents(); const after = S.coins === c0 && th.until > Date.now(); window.__off = 0; g.EV.thief = null; return { during, after }; }, [B]);
  ok(r && r.during && r.after, 'a thief in town waits while 抓贼大作战 is open: ' + JSON.stringify(r));
  // the two new quests sit at the end of the list
  r = await cv(() => { const Q = __c.QUESTS, S = __c.S, at = t => Q.findIndex(q => q.t === t), i = [at('铺一段人行道'), at('收租车'), at('抓贼大作战')];
    return { i, p: i[2] > 0 ? [Q[i[1]].p({ S }), Q[i[2]].p({ S })] : [] }; });
  ok(r.i[0] === 40 && r.i[1] > r.i[0] && r.i[2] === r.i[1] + 1 && r.p[0] >= 1 && r.p[1] === 3000, 'quests 收租车 and 抓贼大作战 appended after the old ones, progress from the save: ' + JSON.stringify(r));
  // an old save (from before both): starts with nothing used, the cart works, the counts survive a reload
  { const OLD = JSON.parse(fs.readFileSync(new URL('./fixtures/old_saves.json', import.meta.url), 'utf8')), [v, save] = Object.entries(OLD).pop();
    const oc = await browser.newContext(); await oc.addInitScript(r => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('sunnytown.save.v1', r); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(save));
    const op = await oc.newPage(); op.on('pageerror', e => errs.push('old: ' + e.message));
    await op.goto(`http://localhost:${CP}/`); await op.waitForFunction(() => window.__c && __c.S && __c.HW);
    r = await op.evaluate(() => { const g = __c, S = g.S; g.closeModal(); const before = { cart: JSON.stringify(S.cart), chase: JSON.stringify(S.chase), left: g.cartLeft() };
      let h = null;   // a new cabin by one of its roads, rent due (this old town's own houses have lost their way in on the bigger map)
      for (const o of S.objs.filter(o => o.t === 'road')) { const at = [[o.x, o.y + 1], [o.x, o.y - 2], [o.x + 1, o.y], [o.x - 2, o.y]].find(([x, y]) => g.canPlace(g.HW, 'cabin', x, y)); if (at) { h = g.addObj('cabin', at[0], at[1], { b: 2, r: 0 }); break; } }
      S.energy = Math.max(S.energy, 5); g.setMode('cart'); g.setCartSq(g.cartAnchor({ x: h.x, y: h.y })); const run = g.cartGo(); if (run) g.cartEnd(true); g.save();
      return { before, ran: !!run && run.done > 0, n: S.cart.n }; });
    await op.reload(); await op.waitForFunction(() => window.__c && __c.S && __c.HW);
    const after = await op.evaluate(() => __c.S.cart.n);
    ok(r.before.cart === '{"d":0,"n":0}' && r.before.chase === '{"d":0,"pts":0,"best":0}' && r.before.left === 4 && r.ran && r.n === 1 && after === 1,
      `old save ${v}: nothing used yet, the cart works, the count survives a reload: ` + JSON.stringify({ r, after }));
    await oc.close(); }
  await cc.close();
  // ---- a phone: the game fills the screen and a finger tap catches a thief
  const pc = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await pc.addInitScript(clockRaf);
  const pp = await pc.newPage(); pp.on('pageerror', e => errs.push('phone: ' + e.message));
  await pp.goto(`http://localhost:${CP}/`); await pp.waitForFunction(() => window.__c && __c.S && __c.HW);
  const PH = await pp.evaluate(() => { const g = __c, S = g.S; g.closeModal(); S.level = 10; S.energy = 30; S.owned = S.owned.map(() => true); S.objs = S.objs.filter(o => g.TYPES[o.t].cat !== 'wild'); g.bootWorld();
    const road = S.objs.find(o => o.t === 'road'), y = road.y, xs = []; for (const x of [road.x, road.x + 2, road.x + 4]) if (g.canPlace(g.HW, 'cabin', x, y + 1)) xs.push(g.addObj('cabin', x, y + 1, { b: 2, r: 0 }).id);
    let spot = null; for (let yy = 40; yy < 56 && !spot; yy++) for (let x = 40; x < 56 && !spot; x++) if (g.canPlace(g.HW, 'police', x, yy)) spot = [x, yy];
    const o = g.addObj('police', spot[0], spot[1], { b: g.TYPES.police.steps }); return { pol: o.id, tile: [road.x + 1, y + 1], houses: xs.length }; });
  // the cart with a finger: a tap moves the square, a second tap on the same spot sends it
  await pp.evaluate(t => { __c.centerOn(t[0] + 2, t[1] + 1); __c.cam.z = 1.2; }, PH.tile); await pp.tap('[data-dock=cart]');
  { const [sx, sy] = await pp.evaluate(t => { const g = __c, p = g.P(t[0] + 0.5, t[1] + 0.5); return [(p[0] - g.cam.x) * g.cam.z + g.W / 2, (p[1] - g.cam.y) * g.cam.z + g.H / 2]; }, PH.tile);
    await pp.touchscreen.tap(sx, sy); await pp.waitForTimeout(80);
    const moved = await pp.evaluate(() => ({ sq: __c.mode === 'cart' && !__c.cartRun, n: __c.cartPlan.length })); await pp.screenshot({ path: `${OUT}/c3_cart_phone_square.png` });
    await pp.touchscreen.tap(sx, sy); await pp.waitForTimeout(1200); await pp.screenshot({ path: `${OUT}/c4_cart_phone_running.png` });
    ok(moved.sq && moved.n === PH.houses && await pp.evaluate(() => !!__c.cartRun || __c.S.cart.n === 1), 'phone: a tap moves the square, a second tap on it sends the cart: ' + JSON.stringify({ moved, PH })); }
  await pp.waitForFunction(() => !__c.cartRun, null, { timeout: 12000 });
  await pp.evaluate(id => { __c.closeModal(); __c.openCard(__c.HW.byId.get(id)); }, PH.pol);
  await pp.tap('#card [data-act=chase]'); await pp.tap('[data-act=chaseStart]');
  await pp.waitForFunction(() => __c.CHASE.phase === 'play', null, { timeout: 6000 });
  r = await pp.evaluate(() => { const b = document.querySelector('#chase .cbox').getBoundingClientRect(); return [b.width, b.height]; });
  ok(r[0] === 390 && r[1] === 844, 'on a phone the game fills the screen: ' + JSON.stringify(r));
  await pp.evaluate(() => { __c.CHASE.actors = []; __c.CHASE.spawnT = 1e9; __c.put('thief', 1, 0.5, 1); });
  { const [x, y] = await pp.evaluate(() => __c.at(0)); await pp.touchscreen.tap(x, y); await pp.waitForTimeout(60); }
  ok(await pp.evaluate(() => __c.CHASE.score) === 10, 'a finger tap catches a pickpocket');
  await pp.evaluate(() => { __c.CHASE.spawnT = 0; }); await pp.waitForTimeout(5000); await pp.screenshot({ path: `${OUT}/g4_chase_phone.png` });
  await pp.evaluate(() => { const c = __c.CHASE; c.t = __c.CATCH.time - c.pen; }); await pp.waitForFunction(() => __c.CHASE.phase === 'end', null, { timeout: 4000 }); await pp.waitForTimeout(250);
  await pp.evaluate(() => __c.closeModal()); await pp.screenshot({ path: `${OUT}/g5_chase_phone_result.png` });
  await pp.tap('#chase [data-act=chaseClose]');
  ok(await pp.evaluate(() => !document.getElementById('chase')), 'phone: 回小镇 closes it');
  await pc.close();
}
// ---- 节日活动 festival events: dates on a virtual clock, token drops and the daily cap, the chain, the exchange, leftover
// tokens to coins, the clock turned back and forth, old saves, the sheet on desktop and phone (its own page and town)
await scenario(async () => {
  const EP = port(8827);
  await serveGame(EP, { hook: 'window.__v={get S(){return S}, set S(v){S=v}, get HW(){return HW}, TYPES, EVENTS, FESTIVALS, DRAW, SPRITES, floats, fevSync, fevCalendar, fevStock, fevClaim, fevBuy, fevProg, fevReady, maybeDrop, today, dayNo, migrate, bootWorld, save, closeModal, closeSheet, openSheet, renderSheet, addObj, canPlace, demolish, centerOn, cam, openCard, closeCard, setMode, setGhost, confirmPlace, rares:()=>BG.rares(), get sheetKind(){return sheetKind}, get modalCur(){return modalCur}};' });
  const D0 = new Date(2026, 11, 10, 9, 0).getTime();   // the last day of December's 小镇集市; the clock survives a reload (sessionStorage)
  const ec = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ec.addInitScript(`(()=>{ const rn=Date.now.bind(Date); let off=(+sessionStorage.getItem('vt')||${D0})-rn(); Date.now=()=>rn()+off; window.__at=t=>{ off=t-rn(); sessionStorage.setItem('vt',t); }; })();`);
  const ep = await ec.newPage(); const eerrs = []; ep.on('pageerror', e => eerrs.push(e.message)); ep.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) eerrs.push(m.text()); });
  await ep.goto(`http://localhost:${EP}/`); await ep.waitForFunction(() => window.__v && __v.S && __v.HW);
  const vv = (f, a) => ep.evaluate(f, a);
  const at = (y, m, d, h) => new Date(y, m - 1, d, h || 10).getTime();
  const toastsE = () => vv(() => document.getElementById('toasts').textContent);
  // the calendar: festival seasons, overlaps (the earlier one first), the monthly 集市 in between, a short piece joining the next month
  let r = await vv(() => { const v = __v, day = (y, m, d) => v.dayNo(new Date(y, m - 1, d, 12).getTime());
    const k = (y, m, d) => { const t = day(y, m, d), e = v.fevCalendar(t).find(e => e.from <= t && t < e.to); return e ? e.k + ':' + (e.from - t) + ':' + (e.to - t) : '-'; };
    const L = v.fevCalendar(day(2026, 6, 1)); let overlap = 0; for (let i = 1; i < L.length; i++) if (L[i].from < L[i - 1].to) overlap++;
    return { dec3: k(2026, 12, 3), dec10: k(2026, 12, 10), dec11: k(2026, 12, 11), jan1: k(2027, 1, 1), jan2: k(2027, 1, 2), feb12: k(2026, 2, 12), feb16: k(2026, 2, 16), feb10y27: k(2027, 2, 10),
      sep29: k(2026, 9, 29), oct5: k(2026, 10, 5), oct22: k(2026, 10, 22), overlap, n: L.length }; });
  ok(r.dec3 === 'market:-2:8' && r.dec10 === 'market:-9:1' && r.dec11 === 'xmas:0:22' && r.jan1 === 'xmas:-21:1' && /^market:0:/.test(r.jan2), 'event calendar: December 集市 1–10, 圣诞 12-11 … 1-1, January 集市 from 1-2: ' + JSON.stringify(r));
  ok(r.feb12 === 'love:-4:4' && r.feb16 === 'spring:0:17' && /^spring:/.test(r.feb10y27) && r.sep29 === 'market:0:23' && r.oct5 === 'market:-6:17' && r.oct22 === 'halloween:0:11' && !r.overlap && r.n > 20,
    'overlapping seasons run one after the other; a 2-day 集市 piece joins the next month; no two events at once: ' + JSON.stringify(r));
  // opens at level 3: the button appears, December's 集市 is on (its last day)
  r = await vv(() => { const v = __v, S = v.S; v.closeModal(); S.welcomed = true; const before = v.fevSync(), btn0 = document.getElementById('zev').hidden;
    S.level = 3; S.coins = 5000; S.owned = S.owned.map(() => true); S.objs = S.objs.filter(o => v.TYPES[o.t].cat !== 'wild'); v.bootWorld(); const E = v.fevSync(); v.closeModal();
    return { before, btn0, k: E && E.k, to: E && E.to, td: v.today(), btn: !document.getElementById('zev').hidden }; });
  ok(r.before === null && r.btn0 && r.k === 'market' && r.to === r.td + 1 && r.btn, 'events open at level 3: the 活动 button shows, December\'s 小镇集市 is on: ' + JSON.stringify(r));
  // token drops: rent at its full chance up to the daily cap, then slower (not stopped)
  r = await vv(() => { const v = __v, S = v.S, E = S.ev, R = Math.random, o = S.objs.find(o => o.t === 'hall');
    Math.random = () => 0.1; for (let i = 0; i < 40; i++) v.maybeDrop('rent', o);   // 0.1: under rent's chance (0.2), over the slowed one (0.02)
    const a = { tok: E.tok, dn: E.dn, rent: E.c.rent };
    Math.random = () => 0.015; for (let i = 0; i < 10; i++) v.maybeDrop('rent', o);
    const b = { tok: E.tok, dn: E.dn };
    Math.random = () => 0.99; for (let i = 0; i < 6; i++) v.maybeDrop('help', o);
    Math.random = R; return { a, b, c: E.tok, help: E.c.help, cap: v.EVENTS.market.cap, float: v.floats.some(f => f.icon === 'ev_market' && /印章/.test(f.text)) }; });
  ok(r.a.tok === r.cap && r.a.dn === r.cap && r.a.rent === 40, 'drops: the first 15 stamps of the day at the full chance, then slower: ' + JSON.stringify(r));
  ok(r.b.tok === r.cap + 10 && r.c === r.cap + 10 && r.help === 6 && r.float, 'past the cap drops go on at a tenth of the chance; a stamp floats up: ' + JSON.stringify(r));
  // the 活动 button's dot and the chain through the sheet: step 1 (收房租 8 次) is done, claim it
  ok(await vv(() => !document.getElementById('evBadge').hidden), 'the 活动 button has a dot when a step can be claimed');
  await ep.click('#zev'); await ep.waitForTimeout(250);
  ok(await vv(() => __v.sheetKind === 'event' && document.getElementById('sheetTitle').textContent === '小镇集市' && /今天是最后一天/.test(document.querySelector('.evban').textContent) && /12月1日～12月10日/.test(document.querySelector('.evban').textContent)),
    'the 活动 button opens the sheet: banner, dates and 今天是最后一天');
  r = await vv(() => ({ c: __v.S.coins, tok: __v.S.ev.tok }));
  await ep.click('#sheetBody [data-ev=claim]'); await ep.waitForTimeout(150);
  r = await vv(r0 => { const S = __v.S, E = S.ev; return { q: E.q, tok: E.tok - r0.tok, coins: S.coins - r0.c, want: 80 + S.level * 15, dot: !document.getElementById('evBadge').hidden, prog: __v.fevProg(E, 1), toast: document.getElementById('toasts').textContent.includes('活动任务「赶集」完成') }; }, r);
  ok(r.q === 1 && r.tok === 4 && r.coins === r.want && !r.dot && r.prog === 0 && r.toast, 'claiming step 1: stamps and coins, the next step opens at 0, the dot goes: ' + JSON.stringify(r));
  // the 集市 exchange: out-of-season festival decor (not the coming festival's) and small things with a limit
  await ep.click('[data-etab=shop]'); await ep.waitForTimeout(200);
  r = await vv(() => { const v = __v, S = v.S, E = S.ev, st = v.fevStock(E); E.tok += 100; S.energy = 0; const e0 = S.energy, t0 = E.tok, out = [];
    for (let i = 0; i < 6; i++) out.push(v.fevBuy('x0'));
    return { decor: st.filter(x => x.t).map(x => v.TYPES[x.t].fest), extra: st.filter(x => !x.t).length, out, energy: S.energy - e0, spent: t0 - E.tok, swap: E.c.swap }; });
  ok(r.decor.length === 3 && new Set(r.decor).size === 3 && !r.decor.includes('xmas') && r.extra === 2, 'the 集市 sells three pieces from three other festivals and two small things: ' + JSON.stringify(r));
  ok(r.out.join() === 'true,true,true,true,true,false' && r.energy >= 40 && r.spent === 75 && r.swap === 5, 'energy packs: five times a 集市, then refused: ' + JSON.stringify(r));
  await vv(() => { __v.S.ev.tok += 60; __v.renderSheet(); document.getElementById('toasts').innerHTML = ''; }); await ep.waitForTimeout(150);
  await ep.screenshot({ path: `${OUT}/e4_market_sheet.png` });
  // the 集市 ends overnight while playing: its stamps become coins (with a message), 圣诞雪夜 starts
  r = await vv(() => ({ c: __v.S.coins, tok: __v.S.ev.tok }));
  await vv(t => { __v.closeSheet(); window.__at(t); __v.fevSync(); }, at(2026, 12, 11));
  r = await vv(r0 => { const S = __v.S, E = S.ev; return { k: E.k, tok: E.tok, q: E.q, coins: S.coins - r0.c, want: r0.tok * __v.EVENTS.rate, toasts: document.getElementById('toasts').textContent }; }, r);
  ok(r.k === 'xmas' && r.tok === 0 && r.q === 0 && r.coins === r.want && r.want > 0, 'when the 集市 ends its stamps turn into coins at 10 each, and the christmas event starts fresh: ' + JSON.stringify(r));
  ok(r.toasts.includes(`剩下的 ${r.want / 10} 个印章按 1 个 10 金币，换成了 ${r.want.toLocaleString('zh-CN')} 金币`) && r.toasts.includes('「圣诞雪夜」开始了'), 'the player is told: ' + r.toasts);
  // the christmas chain: each step counts from when it opened; rent → shop → help → an exchange → 50 more bells
  r = await vv(() => { const v = __v, S = v.S, E = S.ev, R = Math.random, o = S.objs.find(o => o.t === 'hall'), log = [], drop = (k, n) => { for (let i = 0; i < n; i++) v.maybeDrop(k, o); };
    Math.random = () => 0.99;   // no drops: only the counts move
    const t0 = E.tok, c0 = S.coins, k0 = S.tickets, e0 = S.energy;
    drop('rent', 9); log.push(v.fevReady(E)); drop('shop', 3); drop('rent', 1); log.push(v.fevReady(E), v.fevClaim(), v.fevProg(E, 1));
    log.push(v.fevClaim());   // nothing to claim yet
    drop('shop', 8); log.push(v.fevClaim()); drop('help', 5); log.push(v.fevClaim());
    E.tok += 40; log.push(v.fevBuy('giftpile'), v.fevClaim());
    Math.random = () => 0; drop('harvest', 49); log.push(v.fevReady(E)); drop('harvest', 1); log.push(v.fevClaim(), v.fevClaim());
    Math.random = R;
    return { log, q: E.q, gained: E.tok - t0, coins: S.coins - c0, tickets: S.tickets - k0, gift: S.inv.giftpile || 0, lv: S.level }; });
  ok(r.log.join() === 'false,true,true,0,false,true,true,true,true,false,true,false' && r.q === 5, 'the chain: steps open one after another and count from when they open: ' + JSON.stringify(r));
  ok(r.gained === 5 + 8 + 10 + 12 + 30 + 50 + 40 - 20 && r.tickets === 1 && r.coins === (100 + 20 * r.lv) + (300 + 60 * r.lv) && r.gift === 1, 'chain rewards: 65 bells, coins, goods, energy, a ticket; the exchanged piece is in the store: ' + JSON.stringify(r));
  // the grand prize: 150 bells, once per event; then into the store and onto the map
  r = await vv(() => { const v = __v, S = v.S, E = S.ev; E.tok = 120; const a = v.fevBuy('snowglobe'); E.tok = 400; const b = v.fevBuy('snowglobe'), left = E.tok, c = v.fevBuy('snowglobe');
    return { a, b, c, left, inv: S.inv.snowglobe, modal: !document.getElementById('modal').hidden && document.getElementById('modal').textContent }; });
  ok(!r.a && r.b && !r.c && r.left === 250 && r.inv === 1 && /雪花水晶球/.test(r.modal), 'the snow globe costs 150 bells, once per event, and comes with a window: ' + JSON.stringify(r));
  await ep.click('#modal [data-act=placeRare]'); await ep.waitForTimeout(100);
  r = await vv(() => { const v = __v, S = v.S; let spot = null; for (let y = 44; y < 56 && !spot; y++) for (let x = 40; x < 56 && !spot; x++) if (v.canPlace(v.HW, 'snowglobe', x, y)) spot = [x, y];
    v.setGhost({ x: spot[0], y: spot[1] }); v.confirmPlace(); v.setMode('select'); const o = S.objs.find(o => o.t === 'snowglobe'); v.centerOn(o.x + 1, o.y + 1); v.cam.z = 1.6; v.openCard(o);
    return { placed: !!o, inv: S.inv.snowglobe || 0, card: document.getElementById('card').textContent, rares: v.rares(), id: o.id }; });
  ok(r.placed && !r.inv && /圣诞活动大奖/.test(r.card) && r.rares === 0, 'placed from the store; the card says where it comes from; not counted as a 稀世珍藏 rare: ' + JSON.stringify(r));
  await ep.waitForTimeout(400);
  r = await vv(id => { const v = __v, S = v.S, o = S.objs.find(o => o.id === id), sp = [...v.SPRITES.keys()].some(k => k.startsWith('fe|snowglobe|')); v.closeCard(); v.demolish(o); return { sp, back: S.inv.snowglobe, gone: !S.objs.includes(o) }; }, r.id);
  ok(r.sp && r.back === 1 && r.gone, 'drawn from a cached sprite; taking it down puts it back in the store: ' + JSON.stringify(r));
  // the sheet on a desktop and on a phone (390 px): banner, steps, the exchange, nothing wider than the screen
  await vv(() => { const E = __v.S.ev; E.q = 1; E.sb = { ...E.c }; E.c.shop = (E.c.shop || 0) + 5; E.tok = 163; E.buy = {}; document.getElementById('toasts').innerHTML = ''; __v.closeModal(); __v.closeSheet(); });
  await ep.click('#zev'); await ep.waitForTimeout(250); await ep.click('[data-etab=quest]'); await ep.waitForTimeout(200);
  await ep.screenshot({ path: `${OUT}/e1_event_sheet_desktop.png` });
  await ep.setViewportSize({ width: 390, height: 844 }); await ep.waitForTimeout(300);
  r = await vv(() => { const b = document.getElementById('sheetBody'); return { w: b.scrollWidth - b.clientWidth, sheet: document.getElementById('sheet').getBoundingClientRect().width, btn: document.getElementById('zev').getBoundingClientRect().right }; });
  await ep.screenshot({ path: `${OUT}/e2_event_sheet_phone.png` });
  await ep.click('[data-etab=shop]'); await ep.waitForTimeout(200);
  r.w2 = await vv(() => { const b = document.getElementById('sheetBody'); return b.scrollWidth - b.clientWidth; });
  await ep.screenshot({ path: `${OUT}/e2b_event_exchange_phone.png` });
  ok(r.w <= 0 && r.w2 <= 0 && r.sheet <= 390 && r.btn <= 390, 'on a 390 px phone the sheet fits, no sideways scrolling: ' + JSON.stringify(r));
  await ep.setViewportSize({ width: 1280, height: 800 }); await vv(() => __v.closeSheet());
  // the six grand prizes, each painted, cached, and only from its festival's exchange
  r = await vv(() => { const v = __v, S = v.S, T = v.TYPES, ks = Object.keys(T).filter(k => T[k].evt);
    const bad = ks.filter(k => { const D = T[k]; return D.cost || !D.rare || D.cat !== 'decor' || !v.FESTIVALS[D.evt] || v.EVENTS.fest[D.evt].big !== k || !v.DRAW[D.draw]; });
    S.objs = S.objs.filter(o => !T[o.t].evt); v.bootWorld(); ks.forEach((k, i) => v.addObj(k, 42 + (i % 3) * 3, i < 3 ? 51 : 54)); v.centerOn(46, 53.5); v.cam.z = 1.25; return { ks, bad }; });
  ok(r.ks.length === 6 && !r.bad.length, 'six grand prizes, one per festival, buy-only-with-tokens decor with a painter: ' + JSON.stringify(r));
  await ep.waitForTimeout(500); await ep.screenshot({ path: `${OUT}/e3_event_centrepieces.png` });
  ok(await vv(() => Object.keys(__v.TYPES).filter(k => __v.TYPES[k].evt).every(k => [...__v.SPRITES.keys()].some(s => s.startsWith('fe|' + k + '|')))), 'the grand prizes are drawn from cached sprites');
  // turning the clock back and forth: today's cap once and tomorrow's once (taken early, not again)
  r = await vv(t => { const v = __v, S = v.S, D = 86400000, R = Math.random, o = S.objs.find(o => o.t === 'hall'); window.__at(t); v.fevSync(); const E = S.ev, t0 = E.tok; E.day = 0; E.dn = 0;
    Math.random = () => 0.1; for (const off of [0, -D, 0, -D, 0, D, 0, D, 0]) { window.__at(t + off); for (let i = 0; i < 40; i++) v.maybeDrop('rent', o); }
    Math.random = R; window.__at(t); return { got: E.tok - t0, k: E.k }; }, at(2026, 12, 20));
  ok(r.got === 50 && r.k === 'xmas', 'nine clock flips: two days\' caps of bells, no more: ' + JSON.stringify(r));
  // … and across the end of an event: the leftover turns into coins once, the chain and the event never come back
  r = await vv(([t, later]) => { const v = __v, S = v.S, R = Math.random, o = S.objs.find(o => o.t === 'hall'), E0 = S.ev; E0.tok = 33; E0.q = 2; const c0 = S.coins, ids = [], live = [];
    for (const when of [later, t, later, t, later, t]) { window.__at(when); const E = v.fevSync(); ids.push(E && E.k); live.push(E && E.tok); }
    const back = S.ev; Math.random = () => 0; v.maybeDrop('rent', o); Math.random = R;
    const sheet = (v.openSheet('event'), document.querySelector('.evban').textContent); v.closeSheet();
    return { coins: S.coins - c0, ids, tok: back.tok, claim: v.fevClaim(), buy: v.fevBuy('x0'), sheet, from: back.from, td: v.today() }; }, [at(2026, 12, 20), at(2027, 1, 5)]);
  ok(r.coins === 330 && r.ids.join() === 'market,market,market,market,market,market' && r.tok === 0 && !r.claim && !r.buy && r.from > r.td && /1月2日开始/.test(r.sheet),
    'flipping across the end: 33 bells → 330 coins once; back in December the January 集市 waits (no drops, claims or buys) and 圣诞雪夜 does not reopen: ' + JSON.stringify(r));
  // closed while away: the next time the town opens, a window says what the leftover became and offers the new event
  await vv(t => { const v = __v; window.__at(t); v.fevSync(); v.S.ev.tok = 12; v.save(); window.__at(t + 30 * 86400000); }, at(2027, 1, 5));
  await ep.reload(); await ep.waitForFunction(() => window.__v && __v.S && __v.HW); await ep.waitForTimeout(200);
  r = await vv(() => ({ kind: __v.modalCur && __v.modalCur.kind, text: document.getElementById('modal').textContent, k: __v.S.ev && __v.S.ev.k }));
  ok(r.kind === 'evEnd' && r.text.includes('剩下的 12 个印章按 1 个 10 金币，换成了 120 金币') && r.text.includes('新春庙会') && r.k === 'spring', 'opening the town after an event ended: a window with the coins and the new event: ' + JSON.stringify(r));
  await ep.click('#modal [data-ev=open]'); await ep.waitForTimeout(200);
  ok(await vv(() => __v.sheetKind === 'event' && document.getElementById('sheetTitle').textContent === '新春庙会'), '「去看看」 opens the new event');
  await vv(() => __v.closeSheet());
  // old saves: no event state before → none, made on first use; junk is cleaned; a newer version's event is left alone
  r = await vv(() => { const v = __v, m = v.migrate({ objs: [{ id: 1, t: 'cabin', x: 44, y: 44, b: 2 }], owned: Array(121).fill(true), level: 9, mapv: 3 }), old = m.ev === null ? 'none' : 'some';
    const j = [v.migrate({ objs: [], ev: 'x' }).ev, v.migrate({ objs: [], ev: { id: 5 } }).ev, v.migrate({ objs: [], ev: { id: 'a', k: 'market', tok: -5, c: 'x', day: '2026-12-1' } }).ev];
    const keep = v.S; v.S = m; const E = v.fevSync(); v.S = keep;
    const n = v.migrate({ objs: [], level: 9, ev: { id: 'lantern@1', k: 'lantern', from: 1, to: v.today() + 5, tok: 7 } }); v.S = n; const c0 = n.coins, E2 = v.fevSync(); v.S = keep;
    return { old, made: E && E.k, j: JSON.stringify(j), future: E2 && E2.k, tok: E2 && E2.tok, coins: n.coins - c0 }; });
  ok(r.old === 'none' && r.made === 'spring' && r.j === '[null,null,{"id":"a","k":"market","from":0,"to":0,"tok":0,"day":' + await vv(() => __v.dayNo(new Date(2026, 11, 1, 12).getTime())) + ',"dn":0,"q":0,"c":{},"sb":{},"buy":{}}]',
    'a save from before events loads without one and gets the current event; junk in a save\'s event is cleaned: ' + JSON.stringify(r));
  ok(r.future === 'lantern' && r.tok === 7 && r.coins === 0, 'an event from a newer version is kept untouched while it runs: ' + JSON.stringify(r));
  ok(!eerrs.length, 'event page errors: ' + eerrs.join(' | '));
  await ec.close();
});
ok(errs.filter(e => !/404/.test(e)).length === 0, 'errors: ' + errs.join(' | '));
console.log(`PASS ${pass} FAIL ${fail}`);
await browser.close(); process.exit(fail ? 1 : 0);
