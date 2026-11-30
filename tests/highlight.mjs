// Highlight reel for showing the game to new players: a planned showcase town, close-up shots with smooth camera moves and
// visible taps, captured frame by frame on a virtual clock so the video is smooth however slow the machine is.
// usage: node highlight.mjs   → tests/out/highlight/highlight.mp4 (needs ffmpeg with libx264)
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
import { serveGame, launch, port, OUT as OUTROOT } from './lib.mjs';
const OUT = path.join(OUTROOT, 'highlight'), FR = path.join(OUT, 'frames');
fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true });
const FPS = 30, DT = 1000 / FPS, VW_ = 1280, VH_ = 720, DSF = 1.5;
const HOOK = `window.__g={get S(){return S}, set S(v){S=v}, get HW(){return HW}, get VW(){return VW}, set VW(v){VW=v}, regen, interact, buildStep, collectRent, stockShop, collectShop, plant, harvest, plow, clearWild, addObj, removeObj, paintRoad, demolish, buyBlock, claimQuest, dailyGifts, resetNbDay, nbHelp, nbWorld, helpNeighbor, takeGift, popStats, decorBonus, expandCost, blockAvail, canPlace, connected, isBuilt, cropState, witherAfter, EV, pedXY, spawnThief, spawnPatient, tapCase, svcLevel, buildable, hasView, hash2, starsOf, maxEnergy, xpNeed, shopSpeed, closeModal, closeSheet, goHome, visit, centerOn, cam, confetti, bootWorld, save, inMap, setMode, setGhost, confirmPlace, unlockFixed, startTrade, sendShip, buyShip, startOil, fixedTap, renderQuest, objTop, topZ, TYPES, CROPS, QUESTS, NEIGHBORS, N, NB, BLK, HOME_X, HOME_Y, RAIL_X, RAIL_Y0, MOVE_MS, P, clouds, TERR, riverX, floats, puffs,
  maybeDrop, shopStars, buyDock, luckyDraw, openLucky, openWheel, spinWheel, LUCKY, badgeQuiet(){ checkBadges(); badgeHello=false; }, cartMode, cartGo, setCartSq, cartAnchor, setMode, get CHASE(){return CHASE}, chaseOpen, chaseStart, chaseHit, chaseClose, sendTeam, collectTeams, campTeams, EXPD, setQuestMin(v){ questMin=v; hudCache.quest=null; renderQuest(); },
  t2s(x,y,z){ const p=P(x,y,z||0); return {x:(p[0]-cam.x)*cam.z+W/2, y:(p[1]-cam.y)*cam.z+H/2}; }};`;
await serveGame(port(8880), { hook: HOOK });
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
await pg.goto(`http://localhost:${port(8880)}/`); await pg.waitForFunction(() => window.__g && __g.S);
await pg.evaluate(() => __g.closeModal()); await pg.addScriptTag({ path: new URL('./playtest/bot.js', import.meta.url).pathname });
const ev = (f, a) => pg.evaluate(f, a);

// ---------- 1. plan a showcase town ----------
// Streets every 5 tiles make 4x4 lots. The town hall square sits in the middle with a clock tower; around it a
// downtown of mixed high-rises and colourful shop rows; waterfront lots get villas with pools and palms; further out
// garden houses, parks, playgrounds and public buildings; farms by the railway; a riverside park across the bridge.
const stage = await ev(() => {
  const g = __g, S = g.S, T = g.TYPES, N = g.N, now = Date.now();
  __setTime(now + 3 * 3600000);
  const t = Date.now(), H = [47.5, 46.5];
  const hr = (a, b) => g.hash2(a * 13 + 7, b * 29 + 3);
  S.level = 26; S.xp = 1200; S.coins = 286500; S.goods = 3200; S.energy = 44; S.q = g.QUESTS.length;
  for (let by = 0; by < g.NB; by++) for (let bx = 0; bx < g.NB; bx++){ const cx = bx * 6 + 3, cy = by * 6 + 3; S.owned[by * g.NB + bx] = Math.abs(cx - H[0]) <= 19 && Math.abs(cy - H[1]) <= 17; }
  // keep only the town hall and the fixed facilities
  S.objs = S.objs.filter(o => o.t === 'hall' || T[o.t].cat === 'fixed');
  g.bootWorld();
  for (const k of ['station', 'harbor', 'oilrig', 'bridge']){ const o = S.objs.find(o => o.t === k); Object.assign(S.mats, g.TYPES[k].need.mats || {}); g.unlockFixed(g.HW.byId.get(o.id)); }
  const free = (x, y) => g.inMap(x, y) && g.HW.owned(x, y) && g.buildable(x, y) && !g.HW.grid[y * N + x];
  const fails = {}; const put = (k, x, y, ex) => { const D = T[k]; if (!D){ fails['?' + k] = (fails['?' + k] || 0) + 1; return null; } for (let dy = 0; dy < D.h; dy++) for (let dx = 0; dx < D.w; dx++) if (!free(x + dx, y + dy)){ if (D.w > 1) fails[k] = (fails[k] || 0) + 1; return null; }
    const o = g.addObj(k, x, y, { b: D.steps || 0, ...ex }); if (D.cat === 'house') o.r = t + 3600000 * (1 + hr(x, y) * 3); if (D.cat === 'shop'){ o.s = 1; o.e = t + 3600000 * (1 + hr(y, x) * 3); const q = hr(x + 3, y + 5); o.n = q < 0.35 ? 24 : q < 0.7 ? 8 : 0; } return o; };
  // streets (a level crossing where a street meets the railway; no street running along it)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
    if (x % 5 && y % 5) continue; if (!g.HW.owned(x, y) || g.HW.grid[y * N + x]) continue;
    const k = g.TERR[y * N + x]; if (!(g.buildable(x, y) || (k === 2 && y % 5 === 0))) continue;
    if (x === g.RAIL_X && y % 5) continue;
    g.addObj('road', x, y); }
  // the lots
  const lots = [];
  for (let y0 = 1; y0 < N - 4; y0 += 5) for (let x0 = 1; x0 < N - 4; x0 += 5){
    let n = 0; for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) if (free(x0 + dx, y0 + dy)) n++;
    if (!n) continue; const cx = x0 + 2, cy = y0 + 2, d = Math.max(Math.abs(cx - H[0]), Math.abs(cy - H[1]));
    const across = cx > g.riverX(cy) + 1;
    lots.push({ x0, y0, n, d, cx, cy, across, view: g.hasView(T.villa, x0, y0), r: hr(x0, y0) }); }
  const full = l => l.n === 16;
  const strip = (l, kinds) => { let i = 0; for (const [dx, dy] of [[3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3]]) put(kinds[i++ % kinds.length], l.x0 + dx, l.y0 + dy); };
  const quad = (l, kinds) => { let i = 0; for (const [dx, dy] of [[0, 0], [2, 0], [0, 2], [2, 2]]) put(kinds[i++ % kinds.length], l.x0 + dx, l.y0 + dy); };
  const pickN = (arr, n, s) => { const out = []; for (let i = 0; i < n; i++) out.push(arr[Math.floor(hr(s * 7 + i, i * 3 + s) * arr.length)]); return out; };
  const HIGH3 = ['glasstower', 'seaview', 'tower', 'hotel', 'mall', 'cinema', 'market', 'arcade', 'electro', 'ktv', 'condo', 'bowling', 'twin', 'skytower', 'teahouse'];
  const SHOP2 = ['bakery', 'tea', 'dessert', 'burger', 'icecream', 'donut', 'noodle', 'toy', 'pet', 'florist', 'cafe', 'bookstore', 'boutique', 'fruit', 'pizza', 'pharmacy', 'gasstation', 'dumpling', 'barber', 'optician', 'music'];
  const RES2 = ['cottage', 'duplex', 'row', 'farmhouse', 'chalet', 'bungalow', 'brick', 'turret', 'duplex', 'beachhut'];
  const PUB3 = ['school', 'aquarium', 'hospital', 'science', 'university', 'museum', 'stadium'], PUB2 = ['police', 'fire', 'clinic', 'library', 'chapel', 'post', 'kindergarten', 'bank', 'observatory'];
  const STRIPS = { city: ['tree', 'lamp', 'tree', 'busstop', 'tree', 'lamp', 'icecart'], villa: ['palm', 'flowerbed', 'palm', 'parasol', 'palm', 'sandcastle'], pub: ['hedge', 'hedge', 'flagpole', 'streetclock', 'hedge'], green: ['sakura', 'bench', 'maple', 'flowerbed', 'flowercart', 'sakura', 'birdbath'] };
  let luckyLot = null, ranchLot = null, campLot = null, festLots = 0, reserve = null, plaza = false, pubs = 0, shops = 0, farmLots = 0, towers = 0, parks = 0, railLots = 0;
  const park = (l, v) => { const { x0, y0 } = l;
    if (v === 0){ put('treehouse', x0, y0); put('carousel', x0 + 2, y0 + 2); put('swing', x0 + 2, y0); put('seesaw', x0 + 3, y0 + 1); put('icecart', x0, y0 + 2); put('bench', x0 + 1, y0 + 3); put('sakura', x0, y0 + 3); put('maple', x0 + 3, y0); }
    else if (v === 1){ put('maze', x0, y0); put('sakura', x0 + 3, y0); put('lanterns', x0 + 3, y0 + 1); put('sakura', x0 + 3, y0 + 2); put('flowerbed', x0 + 3, y0 + 3); put('bench', x0, y0 + 3); put('flowercart', x0 + 1, y0 + 3); put('topiary', x0 + 2, y0 + 3); }
    else { put('court', x0, y0); put('candyhouse', x0 + 2, y0 + 2); put('slide', x0 + 2, y0); put('maple', x0 + 3, y0); put('picnic', x0, y0 + 2); put('sculpture', x0 + 1, y0 + 3); put('birdbath', x0, y0 + 3); put('sakura', x0 + 3, y0 + 1); } };
  const hallLot = l => l.x0 <= 47 && 47 <= l.x0 + 3 && l.y0 <= 46 && 46 <= l.y0 + 3;
  const order = lots.slice().sort((a, b) => a.d - b.d);
  // a waterfront lot near the centre stays free for the "build a villa" shot; until then it is a little garden
  reserve = order.find(l => full(l) && l.view && !l.across && l.d >= 5 && l.d <= 16);
  const mkFree = l => full(l) && !l.across && !l.view && !hallLot(l) && l !== reserve && !(l.x0 === g.RAIL_X + 1 && l.y0 >= 24 && l.y0 <= 41);
  let mkA = null, mkB = null;
  for (const a of order){ if (a.d < 5 || a.d > 14 || !mkFree(a)) continue;
    const b = lots.find(l => l.x0 === a.x0 + 5 && l.y0 === a.y0 && mkFree(l)) || lots.find(l => l.x0 === a.x0 && l.y0 === a.y0 + 5 && mkFree(l)); if (b){ mkA = a; mkB = b; break; } }
  const temp = [];
  for (const l of order){
    if (l === reserve || l === mkA || l === mkB) continue;
    const { x0, y0 } = l;
    if (l.across){   // riverside park
      if (full(l) && !S.objs.some(o => o.t === 'ferris')){ put('ferris', x0, y0); strip(l, ['palm', 'flowerbed']); continue; }
      if (full(l) && !S.objs.some(o => o.t === 'coaster')){ put('coaster', x0, y0); strip(l, ['palm', 'flowerbed', 'parasol']); continue; }
      if (full(l) && !S.objs.some(o => o.t === 'icepalace')){ put('icepalace', x0, y0); strip(l, ['pine', 'flowerbed', 'pine']); continue; }
      if (full(l) && !S.objs.some(o => o.t === 'castle')){ put('castle', x0, y0); strip(l, ['flowerbed', 'sakura', 'topiary']); continue; }
      if (full(l) && !S.objs.some(o => o.t === 'mermaid')){ put('mermaid', x0 + 1, y0 + 1); for (const [dx, dy] of [[0, 0], [3, 0], [0, 3], [3, 3]]) put('palm', x0 + dx, y0 + dy); for (const [dx, dy] of [[1, 0], [2, 0], [0, 1], [0, 2], [3, 1], [3, 2], [1, 3], [2, 3]]) put('flowerbed', x0 + dx, y0 + dy); continue; }
      if (full(l) && !S.objs.some(o => o.t === 'balloon')){ put('balloon', x0, y0); put('gazebo', x0 + 2, y0 + 2); put('palm', x0 + 2, y0); put('palm', x0, y0 + 2); continue; }
      for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) if ((dx + dy) % 2 === 0) put(['palm', 'parasol', 'sakura', 'flowerbed'][(dx + dy * 2) % 4], x0 + dx, y0 + dy);
      continue; }
    if (!full(l) && !l.across && l.view && !S.objs.some(o => o.t === 'lighthouse') && l.d >= 6 && put('lighthouse', x0 + 1, y0 + 1)){   // the lighthouse on a coastal corner
      for (const [dx, dy] of [[0, 0], [3, 0], [0, 3], [3, 3], [1, 3], [3, 1]]) put(g.TERR[(y0 + dy) * N + x0 + dx] === 4 ? 'sandcastle' : 'palm', x0 + dx, y0 + dy); continue; }
    if (!full(l)){   // coast and riverbank corners: small houses where they fit, then palms, umbrellas and flowers
      for (const [dx, dy] of [[0, 0], [2, 0], [0, 2], [2, 2]]) put(l.view ? ['beachhut', 'cottage', 'beachhut', 'chalet'][Math.floor(hr(x0 + dx, y0 + dy) * 4)] : pickN(RES2, 1, x0 + dx * 5 + dy)[0], x0 + dx, y0 + dy);
      for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) if ((dx * 3 + dy) % 3 === 0) put(g.TERR[(y0 + dy) * N + x0 + dx] === 4 ? (hr(dx, dy) < 0.5 ? 'parasol' : 'palm') : ['tree', 'flowerbed', 'sakura'][(dx + dy) % 3], x0 + dx, y0 + dy);
      continue; }
    // east of the railway, where the train leaves the station, only low houses (taller ones would hide the train)
    const byRail = x0 === g.RAIL_X + 1 && y0 >= 24 && y0 <= 41 && !hallLot(l);
    if (x0 + 3 < g.RAIL_X && x0 + 3 >= g.RAIL_X - 6 && l.d > 9 && farmLots < 1){ farmLots++;   // a few fields by the railway, nearly ripe
      const crops = ['pumpkin', 'grape', 'strawberry', 'corn'];
      let i = 0; for (const [dx, dy] of [[0, 0], [2, 0], [0, 2], [2, 2]]){ const c = crops[(i + x0) % 4], C = g.CROPS[c]; put('farm', x0 + dx, y0 + dy, { c, p: t - C.t * 1000 * (0.8 + 0.04 * i) }); i++; }
      continue; }
    if (hallLot(l)){   // the town hall square
      for (const [dx, dy, k] of [[0, 0, 'flowerbed'], [3, 0, 'flowerbed'], [0, 3, 'flowerbed'], [3, 3, 'flowerbed'], [0, 1, 'lamp'], [3, 1, 'lamp'], [0, 2, 'bench'], [3, 2, 'bench'], [1, 3, 'topiary'], [2, 3, 'topiary'], [1, 0, 'sakura'], [2, 0, 'sakura']]) put(k, x0 + dx, y0 + dy);
      continue; }
    if (full(l) && l.d >= 6 && l.d <= 10 && !l.view && ['pagoda', 'tvtower'].some(k => !S.objs.some(o => o.t === k)) && hr(x0, y0 + 11) < 0.5){   // a landmark square
      const k = !S.objs.some(o => o.t === 'pagoda') ? 'pagoda' : 'tvtower'; put(k, x0 + 1, y0 + 1);
      for (const [dx, dy, d] of [[0, 0, 'sakura'], [3, 0, 'sakura'], [0, 3, 'sakura'], [3, 3, 'sakura'], [1, 0, 'lanterns'], [2, 0, 'flowerbed'], [0, 1, 'flowerbed'], [0, 2, 'lamp'], [3, 1, 'bench'], [3, 2, 'flowercart'], [1, 3, 'topiary'], [2, 3, 'topiary']]) put(k === 'pagoda' ? d : d === 'lanterns' ? 'streetclock' : d, x0 + dx, y0 + dy);
      continue; }
    if (!luckyLot && full(l) && l.d >= 5 && l.d <= 9 && !l.view && !hallLot(l)){ luckyLot = { x: x0, y: y0 }; l.park = true;   // the lucky blossom tree
      put('luckytree', x0, y0); for (const [dx, dy] of [[3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3]]) put('path', x0 + dx, y0 + dy, { v: 1 }); continue; }
    if (!ranchLot && full(l) && l.d >= 7 && l.d <= 13 && !l.view){ ranchLot = { x: x0, y: y0 }; l.park = true;   // the countryside: four farm buildings
      put('coop', x0, y0); put('apiary', x0 + 2, y0); put('vegehouse', x0, y0 + 2); put('mushroom', x0 + 2, y0 + 2); continue; }
    if (!campLot && full(l) && l.d >= 6 && l.d <= 12 && !l.view){ campLot = { x: x0, y: y0 }; l.park = true;   // the expedition camp
      const o = put('camp', x0, y0); if (o) o.lv = 2; strip(l, ['pine', 'flowerbed', 'pine', 'lamp', 'pine', 'flowerbed', 'pine']); continue; }
    if (festLots < 3 && full(l) && l.d >= 6 && l.d <= 14 && !l.view && (festLots < 2 || hr(x0 + 2, y0 + 9) < 0.5)){ const v = festLots++; l.park = true;   // festival squares
      if (v === 0){ put('springgate', x0, y0); strip(l, ['plumlantern', 'firecracker', 'liondance', 'plumlantern', 'firecracker', 'liondance', 'plumlantern']); }
      else if (v === 1){ put('xmastree', x0, y0); strip(l, ['snowman', 'giftpile', 'candycane', 'snowman', 'giftpile', 'candycane', 'snowman']); }
      else { put('icepalace', x0, y0); strip(l, ['pine', 'flowerbed', 'pine', 'lamp', 'pine', 'flowerbed', 'pine']); }
      continue; }
    if (!plaza && l.d <= 5){ plaza = true;   // clock tower square
      put('clocktower', x0 + 1, y0 + 1); put('fountain', x0 + 1, y0 + 1);
      for (const [dx, dy, k] of [[0, 0, 'flowerbed'], [3, 0, 'flowerbed'], [0, 3, 'flowerbed'], [3, 3, 'flowerbed'], [1, 0, 'bench'], [2, 0, 'lamp'], [0, 1, 'lamp'], [0, 2, 'bench'], [3, 1, 'sakura'], [3, 2, 'sakura'], [1, 3, 'topiary'], [2, 3, 'topiary']]) put(k, x0 + dx, y0 + dy);
      continue; }
    if (l.view && hr(y0 + 3, x0) < 0.6){   // waterfront villas (a sea-view tower now and then near the centre)
      if (l.d <= 8 && l.r < 0.3){ put('seaview', x0, y0); strip(l, STRIPS.city); }
      else { put(l.r < 0.35 ? 'villa' : l.r < 0.6 ? 'modern' : l.r < 0.85 ? 'mansion' : 'courtyard', x0, y0); strip(l, STRIPS.villa); }
      continue; }
    // downtown: mostly towers with shop rows between; further out: garden houses with the odd tower, parks and public buildings
    const r = l.r, ring = l.d <= 7 ? 0 : l.d <= 13 ? 1 : 2;
    const [pTower, pShop, pPub] = [[0.6, 0.28, 0.04], [0.34, 0.14, 0.16], [0.1, 0.04, 0.22]][ring];
    if (byRail){   // low things beside the line so the train stays in view: one field, then flat gardens
      railLots++;
      if (railLots === 1){ const crops = ['pumpkin', 'grape', 'corn', 'strawberry']; let i = 0;
        for (const [dx, dy] of [[0, 0], [2, 0], [0, 2], [2, 2]]){ const c = crops[(i + y0) % 4], C = g.CROPS[c]; put('farm', x0 + dx, y0 + dy, { c, p: t - C.t * 1000 * (0.78 + 0.05 * i) }); i++; } }
      else if (railLots % 2 === 0){ put('court', x0, y0); put('pond', x0 + 2, y0 + 2); for (const [dx, dy, k] of [[2, 0, 'flowerbed'], [3, 0, 'flowerbed'], [2, 1, 'hedge'], [3, 1, 'flowerbed'], [0, 2, 'flowerbed'], [1, 2, 'hedge'], [0, 3, 'flowerbed'], [1, 3, 'flowerbed']]) put(k, x0 + dx, y0 + dy); }
      else { for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) put((dx + dy) % 2 ? 'flowers' : 'flowerbed', x0 + dx, y0 + dy); }
      continue; }
    if (ring >= 1 && parks < 3 && !l.view && (parks < 2 || hr(x0 + 5, y0) < 0.6)){ l.park = true; park(l, parks++); continue; }
    if (ring >= 1 && parks >= 1 && full(l) && !l.view && !S.objs.some(o => o.t === 'coaster')){ l.park = true; put('coaster', x0, y0); strip(l, ['flowerbed', 'sakura', 'lamp', 'flowerbed', 'bench', 'sakura', 'flowerbed']); continue; }
    if (ring >= 1 && parks >= 3 && !l.view && !S.objs.some(o => o.t === 'mermaid')){ l.park = true;   // rare buildings from the collections
      if (!S.objs.some(o => o.t === 'castle')){ put('castle', x0, y0); strip(l, ['flowerbed', 'sakura', 'topiary']); continue; }
      put('mermaid', x0 + 1, y0 + 1); for (const [dx, dy] of [[0, 0], [3, 0], [0, 3], [3, 3]]) put('sakura', x0 + dx, y0 + dy); for (const [dx, dy] of [[1, 0], [2, 0], [0, 1], [0, 2], [3, 1], [3, 2], [1, 3], [2, 3]]) put('flowerbed', x0 + dx, y0 + dy); continue; }   // the three kinds of park, close enough to film
    if (ring === 0 || r < pTower){   // the skyline: tall towers round the centre, mixed blocks further out
      const TALL = ['glasstower', 'skytower', 'seaview', 'hotel', 'twin', 'condo', 'tower', 'seaview'];
      put(ring === 0 ? TALL[(towers++) % TALL.length] : HIGH3[Math.floor(hr(y0, x0) * HIGH3.length)], x0, y0); strip(l, hr(x0, 9) < 0.5 ? STRIPS.city : STRIPS.green); continue; }
    if (r < pTower + pShop){ shops++; quad(l, pickN(SHOP2, 4, x0 + y0)); continue; }
    if (r < pTower + pShop + pPub){ pubs++;
      if (pubs % 3 === 0){ park(l, (parks++) % 3); continue; }
      if (pubs % 3 === 1){ put(PUB3[pubs % PUB3.length], x0, y0); strip(l, STRIPS.pub); continue; }
      quad(l, [PUB2[pubs % PUB2.length], PUB2[(pubs + 2) % PUB2.length], 'park', pickN(RES2, 1, x0)[0]]); continue; }
    if (ring === 0){ quad(l, ['brownstone', ...pickN(SHOP2, 2, x0 * 5 + y0), 'apartment']); continue; }
    quad(l, [...pickN(RES2, 3, x0 * 3 + y0), ring === 1 && hr(y0, 5) < 0.5 ? 'apartment' : pickN(RES2, 1, y0)[0]]);   // garden houses, the odd apartment block
  }
  // a ripe field across the street from a row of shops waiting for goods, for the harvest-and-supply shot
  let market = null;
  const inLot = l => S.objs.filter(o => o.x >= l.x0 && o.x < l.x0 + 4 && o.y >= l.y0 && o.y < l.y0 + 4);
  const plain = l => l !== reserve && !l.park && !(l.x0 === g.RAIL_X + 1 && l.y0 >= 24 && l.y0 <= 41) && full(l) && !l.across && !l.view && !hallLot(l) && !inLot(l).some(o => ['landmark', 'fixed'].includes(T[o.t].cat) || o.t === 'fountain');
  for (const a of mkA ? [mkA, ...order] : order){ if (a.d < 5 || a.d > 20 || !plain(a)) continue;
    const b = lots.find(l => l.x0 === a.x0 + 5 && l.y0 === a.y0 && plain(l)) || lots.find(l => l.x0 === a.x0 && l.y0 === a.y0 + 5 && plain(l)); if (!b) continue;
    for (const o of [...inLot(a), ...inLot(b)]) g.removeObj(o);
    const crops = ['strawberry', 'corn', 'pumpkin', 'wheat']; let i = 0;
    for (const [dx, dy] of [[0, 0], [2, 0], [0, 2], [2, 2]]){ const c = crops[i++], C = g.CROPS[c]; put('farm', a.x0 + dx, a.y0 + dy, { c, p: t - C.t * 1000 * 1.1 }); }
    i = 0; for (const [dx, dy] of [[0, 0], [2, 0], [0, 2], [2, 2]]){ const o = put(['icecream', 'bakery', 'donut', 'fruit'][i++], b.x0 + dx, b.y0 + dy); if (o){ o.s = 0; delete o.e; } }
    strip(a, ['flowerbed']); market = { a: { x: a.x0, y: a.y0 }, b: { x: b.x0, y: b.y0 } }; break; }
  if (reserve) for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++){ const o = put(dx < 3 && dy < 3 ? ['flowerbed', 'sakura', 'flowers', 'palm'][(dx + dy * 3) % 4] : (dx + dy) % 2 ? 'palm' : 'flowerbed', reserve.x0 + dx, reserve.y0 + dy); if (o && dx < 3 && dy < 3) temp.push(o.id); }
  // enough public buildings for everyone who lives here
  let ps = g.popStats();
  for (const l of order.slice().reverse()){ if (ps.cap >= ps.pop * 1.05) break; if (l === reserve || l.across || !full(l)) continue;
    const here = S.objs.filter(o => o.x >= l.x0 && o.x < l.x0 + 4 && o.y >= l.y0 && o.y < l.y0 + 4);
    if (l.d <= 9 || !here.length || here.some(o => T[o.t].cat !== 'house' || !T[o.t].low)) continue;   // outer garden-house lots only
    for (const o of here) g.removeObj(o); put(PUB3[(pubs++) % PUB3.length], l.x0, l.y0); strip(l, STRIPS.pub); ps = g.popStats(); }
  for (const o of S.objs){ const D = T[o.t]; if (D.up) o.lv = 1 + D.up.length; if (D.make){ o.b = D.steps || 0; o.p = t - D.every * 1000 * 2 - 5000; } }   // the town's police and hospitals at their top level
  // money to collect around the centre
  for (const o of S.objs){ const D = T[o.t]; if (Math.max(Math.abs(o.x - H[0]), Math.abs(o.y - H[1])) > 9) continue;
    if (D.cat === 'house' && hr(o.x, o.y) < 0.55) o.r = t - 1000; if (D.cat === 'shop' && hr(o.y, o.x) < 0.55) o.e = t - 1000; }
  g.badgeQuiet();   // the planned town's badges light up quietly (no 「徽章册开张啦」 over the opening)
  S.nb = { day: '', d: {} }; S.med = { day: '', n: 0 }; g.EV.next = t + 1e12; g.EV.thief = null; g.EV.patient = null;
  g.bootWorld();
  g.clouds.length = 0; g.floats.length = 0; g.puffs.length = 0; g.closeModal(); g.closeSheet(); g.confetti.length = 0; document.querySelectorAll('#toasts .toast').forEach(e => e.remove());
  document.getElementById('quest').style.display = 'none';
  // tap ripples drawn over the map
  const c = document.createElement('canvas'); c.id = 'tapfx'; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4';
  document.getElementById('app').appendChild(c); window.__taps = [];
  window.__drawTaps = () => { const dpr = devicePixelRatio, W = innerWidth, Hh = innerHeight; if (c.width !== W * dpr){ c.width = W * dpr; c.height = Hh * dpr; }
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, Hh); const tt = Date.now();
    window.__taps = window.__taps.filter(p => tt - p.t0 < 650);
    for (const p of window.__taps){ const s = g.t2s(p.x, p.y, p.z), a = (tt - p.t0) / 650;
      x.beginPath(); x.arc(s.x, s.y, 10 + a * 26, 0, Math.PI * 2); x.strokeStyle = `rgba(255,255,255,${(0.95 * (1 - a)).toFixed(2)})`; x.lineWidth = 4 * (1 - a) + 1; x.stroke();
      if (a < 0.35){ x.beginPath(); x.arc(s.x, s.y, 9 * (1 - a), 0, Math.PI * 2); x.fillStyle = 'rgba(255,255,255,.75)'; x.fill(); } } };
  window.__tapObj = (o, inVisit) => { const D = T[o.t]; window.__taps.push({ x: o.x + D.w / 2, y: o.y + D.h / 2, z: g.topZ(D) * 0.6, t0: Date.now() }); if (inVisit) g.helpNeighbor(o); else g.interact(o); };
  const shows = S.objs.filter(o => ['ferris', 'balloon', 'clocktower', 'lighthouse', 'pagoda', 'tvtower', 'castle', 'luckytree', 'springgate', 'xmastree', 'coaster', 'camp', 'icepalace', 'coop'].includes(o.t)).map(o => ({ t: o.t, x: o.x, y: o.y, id: o.id }));
  ps = g.popStats();
  return { fails, shows, market, temp, spot: reserve && { x: reserve.x0, y: reserve.y0 }, objs: S.objs.length, pop: ps.pop, cap: ps.cap, lots: lots.length };
});
console.log('staged', JSON.stringify(stage));
if (process.env.STAGE_ONLY) { await browser.close(); process.exit(0); }   // STAGE_ONLY=1: just print the plan
await ev(() => window.__manual()); await pg.waitForTimeout(400);

// ---------- 3. film ----------
let frameNo = 0;
const ease = k => k * k * (3 - 2 * k);
// one shot: n frames; cam(k) gives [x, y, z] in tiles for k in 0..1; act(i) runs page code before frame i is drawn
async function shot(seconds, cam, act, speed = 1) {
  const n = Math.round(seconds * FPS);
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? i / (n - 1) : 0, c = await cam(k, i);
    await ev(([c, dt]) => { const p = __g.P(c[0], c[1]); __g.cam.x = p[0]; __g.cam.y = p[1]; __g.cam.z = c[2]; __step(dt); window.__drawTaps(); }, [c, DT * speed]);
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
await shot(5, k => [...lerp([...a0, 1.2], [H[0], H[1], 1.0], k)]);

// 2) collect: tap a row of ready houses and shops
const ready = await ev(([cx, cy]) => { const g = __g, T = g.TYPES, t = Date.now();
  return g.S.objs.filter(o => { const D = T[o.t]; return g.isBuilt(o) && (D.cat === 'house' && t >= o.r || D.cat === 'shop' && o.s && t >= o.e) && Math.abs(o.x + 1 - cx) < 7 && Math.abs(o.y + 1 - cy) < 5; })
    .map(o => ({ id: o.id, s: (o.x - o.y) })).sort((a, b) => a.s - b.s).map(o => o.id); }, [H[0] + 1, H[1] + 2]);
const lucky = await ev(ids => { const T = __g.TYPES; let up = null, drop = null;
  for (const id of ids){ const o = __g.HW.byId.get(id); if (!up && T[o.t].cat === 'shop'){ up = id; o.n = 7; } else if (!drop && T[o.t].cat === 'house') drop = id; }
  return { up, drop }; }, ready);
await shot(6.5, k => [H[0] + 1 + k * 1.2, H[1] + 2 - k * 0.6, 1.08], async i => { if (i >= 10 && (i - 10) % 12 === 0) { const id = ready[(i - 10) / 12];
  if (id) await ev(([id, drop]) => { const keep = Math.random; if (id === drop) Math.random = () => 0.001; window.__tapObj(__g.HW.byId.get(id)); Math.random = keep; }, [id, lucky.drop]); } });

// 2b) harvest the ripe fields, then take the goods to the shops across the street
const mk = stage.market; console.log('market', JSON.stringify(mk));
if (mk) {
  const ids = await ev(([a, b]) => { const S = __g.S, T = __g.TYPES, at = (l, cat) => S.objs.filter(o => T[o.t].cat === cat && o.x >= l.x && o.x < l.x + 4 && o.y >= l.y && o.y < l.y + 4).sort((p, q) => (p.x - p.y) - (q.x - q.y)).map(o => o.id);
    return { farms: at(a, 'farm'), shops: at(b, 'shop') }; }, [mk.a, mk.b]);
  const A = [mk.a.x + 2, mk.a.y + 2.2, 1.34], B = [mk.b.x + 2, mk.b.y + 2.2, 1.34];
  await shot(8, k => k < 0.4 ? [A[0] - 0.4 + k, A[1] - k * 0.5, A[2]] : lerp([A[0], A[1] - 0.2, A[2]], B, Math.min(1, (k - 0.4) / 0.25)), async i => {
    if (i >= 14 && i <= 14 + 13 * 3 && (i - 14) % 13 === 0){ const id = ids.farms[(i - 14) / 13]; if (id) await ev(id => window.__tapObj(__g.HW.byId.get(id)), id); }
    if (i >= 150 && i <= 150 + 13 * 3 && (i - 150) % 13 === 0){ const id = ids.shops[(i - 150) / 13]; if (id) await ev(id => window.__tapObj(__g.HW.byId.get(id)), id); }
  });
  await ev(() => document.querySelectorAll('#toasts .toast').forEach(e => e.remove()));
}

// 2c) the lucky blossom tree: tap it, draw, and it gives the grand prize
const lt = stage.shows.find(s => s.t === 'luckytree');
if (lt) {
  await ev(() => { const S = __g.S; S.lucky = { d: '', n: 0, pity: __g.LUCKY.pity - 1 }; S.tickets = 3; });
  await shot(7.5, k => [lt.x + 1.5 + 1.2 - k * 0.4, lt.y + 1.5 + 1.2 - k * 0.4, 1.25 - k * 0.15], async i => {
    if (i === 54) await ev(id => window.__tapObj(__g.HW.byId.get(id)), lt.id);
    if (i === 78) await ev(() => __g.luckyDraw('auto'));
  });
  await ev(() => { __g.closeModal(); __g.closeSheet(); document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); });
}
// 2d) the daily wheel: one free spin a day
{ let from = 0, to = 0;
  await shot(5, k => [H[0] + 0.5 - k * 0.4, H[1] + 0.5, 0.9], async i => {
    if (i === 0) await ev(() => { __g.S.wheel = { d: '', s: 2, shown: '' }; const y = new Date(Date.now() - 86400000); __g.S.wheel.d = y.getFullYear() + '-' + (y.getMonth() + 1) + '-' + y.getDate(); __g.openWheel(); });
    if (i === 18) [from, to] = await ev(() => { const d = document.getElementById('wheelDisc'), r0 = parseFloat((d.style.transform.match(/-?[\d.]+/) || [0])[0]); __g.spinWheel(); const r1 = parseFloat(d.style.transform.match(/-?[\d.]+/)[0]); d.style.transition = 'none'; return [r0, r1]; });
    if (i > 18 && i <= 18 + 102) await ev(([a, b, k]) => { const d = document.getElementById('wheelDisc'); if (d){ d.style.transition = 'none'; d.style.transform = `rotate(${a + (b - a) * (1 - Math.pow(1 - k, 3))}deg)`; } }, [from, to, (i - 18) / 102]);
  });
  await ev(() => { __g.closeModal(); document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); });
}

// 2e) the countryside: hens, bees, the greenhouse and the mushroom shed, collected one by one
const coop = stage.shows.find(s => s.t === 'coop');
if (coop) {
  const ids = await ev(([x, y]) => __g.S.objs.filter(o => __g.TYPES[o.t].make && o.x >= x && o.x < x + 4 && o.y >= y && o.y < y + 4).sort((a, b) => (a.x - a.y) - (b.x - b.y)).map(o => o.id), [coop.x, coop.y]);
  await shot(5, k => [coop.x + 2 + 0.6 - k * 0.6, coop.y + 2 + 0.3, 1.45], async i => { if (i >= 30 && (i - 30) % 22 === 0) { const id = ids[(i - 30) / 22]; if (id) await ev(id => window.__tapObj(__g.HW.byId.get(id)), id); } });
  await ev(() => document.querySelectorAll('#toasts .toast').forEach(e => e.remove()));
}
// 2f) the rent cart sweeps a block of houses and shops in one go
{ const C = [H[0] + 1, H[1] + 2];
  await ev(([cx, cy]) => { const g = __g, S = g.S, T = g.TYPES, t = Date.now(); S.cart = { d: 0, n: 0 }; S.energy = Math.max(S.energy, 40);
    for (const o of S.objs){ const D = T[o.t]; if (Math.abs(o.x + 1 - cx) > 5 || Math.abs(o.y + 1 - cy) > 5) continue;
      if (D.cat === 'house') o.r = t - 1000; if (D.cat === 'shop' && o.s) o.e = t - 1000; }
    g.cartMode(); g.setCartSq(g.cartAnchor({ x: cx, y: cy })); }, C);
  await shot(7, k => [C[0] + 0.5 - k * 0.6, C[1] + 0.3 - k * 0.3, 1.0], async i => { if (i === 24) await ev(() => __g.cartGo()); });
  await ev(() => { __g.setMode('select'); document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); }); }
// 2g) 抓贼大作战: a quick round of the thief chase
{ await ev(() => { __g.closeCard && __g.closeCard(); __g.chaseOpen(); __g.chaseStart(); __g.CHASE.cnt = 0.4; });
  await shot(6, k => [H[0], H[1], 1.0], async i => { if (i >= 24 && i % 7 === 0) await ev(() => { const c = __g.CHASE; if (!c || c.phase !== 'play') return;
    const a = c.actors.find(a => a.kind !== 'ped' && !a.out && a.x > 0.12 && a.x < 0.88); if (a) __g.chaseHit(c, a, a.x * c.W, c.lane[a.lane]); }); });
  await ev(() => __g.chaseClose()); }
// 2h) the expedition camp: one team back with its crates, the other still out
const camp = stage.shows.find(s => s.t === 'camp');
if (camp) {
  await ev(id => { const g = __g, o = g.HW.byId.get(id); g.S.coins += 5000; g.S.goods += 500; g.sendTeam(o, 'snow', 'h8'); g.sendTeam(o, 'desert', 'h4');
    const tm = g.campTeams(o); if (tm[0]) tm[0].at = Date.now() - 1000; document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); }, camp.id);
  await shot(4.5, k => [camp.x + 1.5 + 0.8 - k * 0.5, camp.y + 1.5 + 0.8 - k * 0.3, 1.3], async i => { if (i === 60) await ev(id => window.__tapObj(__g.HW.byId.get(id)), camp.id); });
  await ev(() => { __g.closeModal(); document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); });
}

// 3) build a villa by the water: the ghost slides in, place it, build it, level up
const spot = stage.spot; console.log('villa spot', JSON.stringify(spot));
if (spot) {
  await ev(ids => { for (const id of ids){ const o = __g.S.objs.find(o => o.id === id); if (o) __g.removeObj(o); } }, stage.temp);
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
  const i = o.trains.findIndex(t => t && t.k === 's1'); o.trains[i].t0 = now - 600; document.querySelectorAll('#toasts .toast').forEach(e => e.remove());
  return { PY, d, t0: o.trains[i].t0, ms: g.MOVE_MS, rx: g.RAIL_X, ry0: g.RAIL_Y0 }; });
// 4) the train pulls out of the station past the fields; the camera rides along
await shot(6, async (k, i) => { const now = await ev(() => Date.now()); const y0 = tr.PY - Math.min(1, (now - tr.t0) / tr.ms) * tr.d; return [tr.rx - 0.8 + k * 0.6, y0 + 1.6, 1.32]; }, null, 1.6);

// 5) the harbour: two cargo ships leave, one comes back and is unloaded
const hb = info.harbor;
await ev(() => { const g = __g, o = g.HW.byId.get(g.S.objs.find(o => o.t === 'harbor').id); g.S.coins += 100000; g.buyDock(o); for (let i = 0; i < 4; i++) g.buyShip(o); const now = Date.now();
  g.sendShip(o, 'near'); g.sendShip(o, 'mid'); o.ships[0].t0 = now - 2500; o.ships[1].t0 = now - 7000;
  o.ships[2] = { k: 'near', at: now - 1000, t0: now - 1800000 - 1000 }; g.closeSheet(); document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); });
await shot(7, k => [hb.x + 1.3 + k * 0.6, hb.y + 3.4 + k * 2.4, 1.3], async i => { if (i === 120) await ev(() => window.__tapObj(__g.HW.byId.get(__g.S.objs.find(o => o.t === 'harbor').id))); });

// 6) the oil rig at work
const oil = info.oilrig;
await ev(() => { const g = __g, o = g.HW.byId.get(g.S.objs.find(o => o.t === 'oilrig').id); g.startOil(o, 'j4'); g.closeSheet(); document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); });


// 7) a thief walking down the street: tap him before he breaks in; then a sick resident on the pavement to treat
const ev2 = await ev(([cx, cy]) => { const g = __g, T = g.TYPES, d = o => Math.abs(o.x - cx) + Math.abs(o.y - cy);
  const live = g.S.objs.filter(o => g.isBuilt(o) && (T[o.t].cat === 'house' || T[o.t].cat === 'shop') && g.connected(g.HW, o)).sort((a, b) => d(a) - d(b));
  const th = live.find(o => g.svcLevel(o, 'safety') < 1), pa = live.find(o => T[o.t].cat === 'house' && o !== th);
  if (th && g.spawnThief(1, th)) g.EV.thief.until = Date.now() + 3600000;
  if (pa && g.spawnPatient(1, pa)) g.EV.patient.until = Date.now() + 3600000;
  return { th: !!g.EV.thief, pa: !!g.EV.patient }; }, [H[0] - 2, H[1] + 1]);
// the camera follows the walker; at frame `at` the player taps him
const follow = async (kind, seconds, at) => { let last = [H[0], H[1]];
  await shot(seconds, async () => { const q = await ev(k => { const p = __g.EV[k]; return p ? __g.pedXY(p) : null; }, kind); if (q) last = q; return [last[0], last[1], 1.6]; },
    async i => { if (i === at) await ev(k => { const p = __g.EV[k]; if (!p) return; const [x, y] = __g.pedXY(p); window.__taps.push({ x, y, z: 8, t0: Date.now() }); __g.tapCase(p); }, kind); }); };
if (ev2.th) await follow('thief', 4.5, 85);
if (ev2.pa) await follow('patient', 3.5, 50);
await ev(() => document.querySelectorAll('#toasts .toast').forEach(e => e.remove()));

// 7b) festival squares: the spring gate with lion dancers and firecrackers, then the Christmas tree
for (const k of ['springgate', 'xmastree']) { const f = stage.shows.find(s => s.t === k); if (f) await shot(3.5, q => [f.x + 1.8 - q * 0.7, f.y + 2.2 - q * 0.3, 1.3]); }

// 8) visit a friend and help out where the hearts are
const hearts = await ev(() => { __g.visit('zhen'); const h = __g.nbHelp(__g.VW.nb.id); return h.targets.map(id => { const o = __g.VW.byId.get(id); return { id, x: o.x, y: o.y }; }); });
const hc = hearts.reduce((a, o) => [a[0] + o.x / hearts.length, a[1] + o.y / hearts.length], [0, 0]);
await shot(6.5, k => [hc[0] + 1 - k * 0.8, hc[1] + 1 - k * 0.4, 1.0], async i => { if (i >= 30 && (i - 30) % 22 === 0) { const h = hearts[(i - 30) / 22]; if (h) await ev(id => window.__tapObj(__g.VW.byId.get(id), true), h.id); } });
await ev(() => { __g.goHome(); document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); });

// 8b) the lighthouse sweeping its light over the bay, then the pagoda square
const lh = stage.shows.find(s => s.t === 'lighthouse'), pgd = stage.shows.find(s => s.t === 'pagoda') || stage.shows.find(s => s.t === 'tvtower');
if (lh) await shot(4, k => [lh.x + 0.4 + k * 0.5, lh.y + 3 - k * 0.5, 1.3]);
if (pgd) await shot(3.5, k => [pgd.x + 1 - k * 0.6, pgd.y + 1.2 - k * 0.3, 1.25]);
const ip = stage.shows.find(s => s.t === 'icepalace');
if (ip) await shot(3, k => [ip.x + 1.8 - k * 0.6, ip.y + 2 - k * 0.3, 1.2]);
const cs = stage.shows.find(s => s.t === 'castle');
if (cs) await shot(3.5, k => [cs.x + 1.8 - k * 0.6, cs.y + 2 - k * 0.3, 1.2]);

// 9) finale: the landmarks, then a gentle pull back over the town (not too far)
const co = stage.shows.find(s => s.t === 'coaster');
if (co) await shot(3.5, k => [co.x + 1.6 - k * 0.6, co.y + 1.8 - k * 0.3, 1.2]);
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
