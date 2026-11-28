// Play-test bot. Runs inside the game page; uses only the game's own action functions (same rules as clicking).
(function () {
  const G = window.__g, T = G.TYPES, CR = G.CROPS, N = G.N, CX = G.HOME_X || 18, CY = G.HOME_Y || 18;
  const S = () => G.S;
  const byCost = cat => Object.keys(T).filter(k => T[k].cat === cat && T[k].cost).sort((a, b) => T[a].cost - T[b].cost);
  const HOUSES = byCost('house'), SHOPS = byCost('shop'), PUBS = byCost('public'), DECOR = byCost('decor');
  const unlocked = list => list.filter(k => T[k].lv <= S().level);
  const isRoadRow = y => y % 4 === 2;               // street grid: a road every 4th row, 3-row building strips between
  const objAt = (x, y) => { const id = G.HW.grid[y * N + x]; return id ? G.HW.byId.get(id) : null; };
  const roadAt = (x, y) => { if (!G.inMap(x, y)) return false; const o = objAt(x, y); return !!o && o.t === 'road'; };
  const built = o => G.isBuilt(o);
  const log = { spent: 0, demolished: 0, upgrades: 0, witherPlow: 0, blockedBy: {} };

  function adjRoad(t, x, y) { const D = T[t];
    for (let d = 0; d < D.w; d++) if (roadAt(x + d, y - 1) || roadAt(x + d, y + D.h)) return true;
    for (let d = 0; d < D.h; d++) if (roadAt(x - 1, y + d) || roadAt(x + D.w, y + d)) return true;
    return false; }
  function footprint(t, x, y) { const D = T[t], out = new Set();
    for (let dy = 0; dy < D.h; dy++) for (let dx = 0; dx < D.w; dx++) {
      const X = x + dx, Y = y + dy; if (!G.inMap(X, Y) || !G.HW.owned(X, Y) || isRoadRow(Y) || (G.buildable && !G.buildable(X, Y))) return null;
      const o = objAt(X, Y); if (o) out.add(o); }
    return [...out]; }
  const view = (t, x, y) => !!(G.hasView && G.hasView(T[t], x, y));
  const gardenBlock = (x, y) => G.hash2(Math.floor(x / 6) * 3 + 1, Math.floor(y / 6) * 5 + 7) < 0.3;
  const lowZone = (t, x, y) => view(t, x, y) || gardenBlock(x + T[t].w / 2, y + T[t].h / 2);
  function findSpot(t, allowWild) {
    const D = T[t], needRoad = T[t].cat === 'house' || T[t].cat === 'shop'; let best = null, bs = Infinity;
    for (let y = 0; y <= N - D.h; y++) for (let x = 0; x <= N - D.w; x++) {
      const bl = footprint(t, x, y); if (!bl) continue;
      if (bl.some(o => T[o.t].cat !== 'wild')) continue;
      if (bl.length && !allowWild) continue;
      if (needRoad && !adjRoad(t, x, y)) continue;
      if (D.cat === 'house' && !!D.low !== lowZone(t, x, y) && S().level >= 4) continue;
      const dist = Math.abs(x + D.w / 2 - CX) + Math.abs(y + D.h / 2 - CY);
      const sc = (t === 'farm' ? -dist : dist) + bl.length * 4 - (D.low && view(t, x, y) ? 30 : 0);
      if (sc < bs) { bs = sc; best = { x, y, wild: bl }; } }
    return best; }
  function canAfford(t) { const D = T[t];
    if (S().level < D.lv || S().coins < D.cost) return false;
    if (D.pop) { const ps = G.popStats(); if (ps.planned + D.pop > ps.cap) return false; }
    return true; }
  function place(t) {                                  // mirrors confirmPlace(): level, coins, pop-cap checks, then pay + addObj
    if (!canAfford(t)) return false;
    let sp = findSpot(t, false);
    if (!sp) { sp = findSpot(t, true); if (!sp || S().energy < sp.wild.length + 1) return false; for (const o of sp.wild) G.clearWild(o); }
    if (!canAfford(t)) return false;
    S().coins -= T[t].cost; log.spent += T[t].cost; G.addObj(t, sp.x, sp.y); return true; }

  function paveRoads() {
    for (let y = 2; y < N; y += 4) for (let x = 0; x < N; x++) {
      if (!G.HW.owned(x, y) || (G.buildable && !G.buildable(x, y))) continue; const o = objAt(x, y);
      if (!o) { if (S().coins >= 10) { G.paintRoad({ x, y }); log.spent += 10; } }
      else if (T[o.t].cat === 'wild' && S().energy > 0) G.clearWild(o); } }

  function collectAll() { const t = Date.now();
    for (const o of S().objs.slice()) { const D = T[o.t]; if (!built(o)) continue;
      if (D.cat === 'house' && t >= o.r && G.connected(G.HW, o)) G.collectRent(o);
      else if (D.cat === 'shop' && o.s && t >= o.e) G.collectShop(o);
      else if (D.cat === 'farm') { const s = G.cropState(o, t); if (s === 'ripe') G.harvest(o); else if (s === 'wither') { G.plow(o); log.witherPlow++; } } } }
  function stockShops() {
    const shops = S().objs.filter(o => T[o.t].cat === 'shop' && built(o) && !o.s && G.connected(G.HW, o))
      .sort((a, b) => T[b.t].income / T[b.t].goods - T[a.t].income / T[a.t].goods);
    for (const o of shops) if (S().goods >= T[o.t].goods) G.stockShop(o); }
  function construct() {
    const rank = { public: 0, house: 1, shop: 2 };
    const todo = S().objs.filter(o => !built(o)).sort((a, b) => rank[T[a.t].cat] - rank[T[b.t].cat]);
    for (const o of todo) while (!built(o) && S().energy >= 1) G.buildStep(o); }
  function claim() { let q = -1; while (S().q !== q) { q = S().q; G.claimQuest(); } }
  // crop choice: R = minutes left in this session (incl. now), gap = minutes until the next session starts after this one ends
  function plantAll(R, gap) {
    const farms = S().objs.filter(o => o.t === 'farm' && !o.c); if (!farms.length) return;
    const avail = Object.keys(CR).filter(k => CR[k].lv <= S().level);
    let pick = null, best = -1;
    for (const k of avail) { const ts = CR[k].t / 60, wait = Math.max(1, Math.ceil(ts));   // checked once a minute
      if (wait < R) { const v = CR[k].goods / wait; if (v > best) { best = v; pick = k; } } }
    if (!pick) { const el = R + gap;                          // will be harvested at the next session: must be ripe and not withered
      for (const k of avail) { const ts = CR[k].t / 60, wt = (G.witherAfter ? G.witherAfter(CR[k]) : CR[k].t * 3) / 60; if (ts <= el && wt >= el && CR[k].goods > best) { best = CR[k].goods; pick = k; } } }
    if (!pick) { log.blockedBy.noCropFitsGap = (log.blockedBy.noCropFitsGap || 0) + 1; return; }
    for (const o of farms) { if (S().coins < CR[pick].cost + 20) break; G.plant(o, pick); log.spent += CR[pick].cost; } }

  function helpNpcs() {
    for (const nb of G.NEIGHBORS) { G.VW = G.nbWorld(nb.id); const h = G.nbHelp(nb.id);
      for (const id of h.targets.slice()) { if (h.left <= 0) break; if (h.done.includes(id)) continue;
        G.helpNeighbor(G.VW.objs.find(o => o.id === id)); } }
    G.goHome(); }
  function takeGifts() { G.dailyGifts(); while (S().gifts.length) G.takeGift(S().gifts[0].id); }

  function chooseTop(list) {   // build the best of the top two unlocked tiers that we can afford and place; else save up
    const u = unlocked(list), top = u.slice(Math.max(0, u.length - 3)).reverse();
    if (top.length > 1 && Math.random() < 0.45) top.push(top.shift());   // some variety: not always the very best tier
    for (const k of top) if (place(k)) return true; return false; }
  function chooseHouse() {
    const u = unlocked(HOUSES), lows = u.filter(k => T[k].low).slice(-2).reverse(), highs = u.filter(k => !T[k].low).slice(-3).reverse();
    const ps = G.popStats(), needPop = G.starsOf(ps.pop) < 5 || ps.pop < G.expandCost().pop;
    const order = needPop && Math.random() < 0.6 ? [...highs, ...lows] : [...lows, ...highs];
    for (const k of order) if (place(k)) return true; return false; }
  function upgrade(list) {     // land-limited: replace the cheapest same-footprint building with the top unlocked tier
    const u = unlocked(list); if (!u.length) return false;
    for (const top of [...u].reverse()) {
      const D = T[top]; if (S().coins < D.cost * 1.5) continue;
      const cand = S().objs.filter(o => list.includes(o.t) && built(o) && T[o.t].w === D.w && T[o.t].cost * 3 <= D.cost && (D.cat !== 'house' || !!D.low === lowZone(o.t, o.x, o.y))).sort((a, b) => T[a.t].cost - T[b.t].cost)[0];
      if (!cand) continue;
      if (D.pop) { const ps = G.popStats(); if (ps.planned - (T[cand.t].pop || 0) + D.pop > ps.cap) continue; }
      const { x, y } = cand; G.demolish(cand); log.demolished++;
      S().coins -= D.cost; log.spent += D.cost; G.addObj(top, x, y); log.upgrades++; return true; }
    return false; }
  // Clear a 3x3 strip spot of cheaper buildings/decor/farms and put the top 3x3 building of this category there.
  function consolidate(list) {
    const u = unlocked(list).filter(k => T[k].w === 3); if (!u.length) return false;
    const topOf = low => { const c = u.filter(k => T[k].cat !== 'house' || !!T[k].low === low); return c[c.length - 1]; };
    let best = null, bc = Infinity;
    for (let y = 0; y <= N - 3; y++) { if (y % 4 !== 3) continue;
      for (let x = 0; x <= N - 3; x++) {
        const top = topOf(lowZone(u[0], x, y)); if (!top) continue; const D = T[top]; if (S().coins < D.cost * 1.5) continue;
        const needRoad = D.cat === 'house' || D.cat === 'shop';
        const occ = footprint(top, x, y); if (!occ) continue;
        if (needRoad && !adjRoad(top, x, y)) continue;
        let cost = 0, ok = true;
        for (const o of occ) { const O = T[o.t];
          if (O.cat === 'special' || O.cat === 'fixed' || O.cat === 'road' || o.t === top || ((O.cat === 'house' || O.cat === 'shop' || O.cat === 'public') && (O.cat !== D.cat || O.cost * 2 >= D.cost)) || (O.cat === 'house' && !!O.low !== !!D.low) || !built(o)) { ok = false; break; }
          cost += O.cost || 1; }
        if (!ok || !occ.length) continue;
        if (D.pop) { const ps = G.popStats(); const lost = occ.reduce((a, o) => a + (T[o.t].pop || 0), 0); if (ps.planned - lost + D.pop > ps.cap) continue; }
        if (cost < bc) { bc = cost; best = { x, y, occ, top }; } } }
    if (!best) return false; const top = best.top, D = T[top];
    for (const o of best.occ) { if (T[o.t].cat === 'wild') G.clearWild(o); else { G.demolish(o); log.demolished++; } }
    if (!canPlace3(top, best.x, best.y)) return false;
    S().coins -= D.cost; log.spent += D.cost; G.addObj(top, best.x, best.y); log.upgrades++; return true; }
  function canPlace3(t, x, y) { const fp = footprint(t, x, y); return !!fp && fp.length === 0; }
  function placeDecor() {
    const u = unlocked(DECOR).filter(k => T[k].w === 1).sort((a, b) => T[b.bonus] - T[a.bonus]); if (!u.length) return false;
    const afford = u.filter(k => S().coins > T[k].cost * 6); if (!afford.length) return false; const k = afford[Math.floor(Math.random() * afford.length)];
    const earners = S().objs.filter(o => (T[o.t].cat === 'house' || T[o.t].cat === 'shop') && built(o) && G.decorBonus(o) < 60);
    if (!earners.length) return false;
    let best = null, bv = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (isRoadRow(y) || !G.HW.owned(x, y) || objAt(x, y) || (G.buildable && !G.buildable(x, y))) continue;
      let v = 0; for (const o of earners) { const D = T[o.t];
        const gx = Math.max(0, x - (o.x + D.w - 1), o.x - x), gy = Math.max(0, y - (o.y + D.h - 1), o.y - y);
        if (Math.max(gx, gy) <= 2) v += (D.cat === 'shop' ? D.income : D.rent) / D.time; }
      if (v > bv) { bv = v; best = { x, y }; } }
    if (!best) return false;
    S().coins -= T[k].cost; log.spent += T[k].cost; G.addObj(k, best.x, best.y); return true; }
  function freeTiles() { let n = 0; for (let y = 0; y < N; y++) if (!isRoadRow(y)) for (let x = 0; x < N; x++) if (G.HW.owned(x, y) && !objAt(x, y) && (!G.buildable || G.buildable(x, y))) n++; return n; }
  function expand() {
    const c = G.expandCost(), ps = G.popStats();
    if (ps.pop < c.pop) { log.blockedBy.expandPop = (log.blockedBy.expandPop || 0) + 1; return false; }
    if (S().coins < c.coins) { log.blockedBy.expandCoins = (log.blockedBy.expandCoins || 0) + 1; return false; }
    if (freeTiles() > 40 && S().coins < c.coins * 2) return false;
    let best = null, bd = Infinity;
    for (let by = 0; by < G.NB; by++) for (let bx = 0; bx < G.NB; bx++) if (G.blockAvail(bx, by)) { const d = Math.hypot(bx - (CX / 6 - 0.5), by - (CY / 6 - 0.5)); if (d < bd) { bd = d; best = [bx, by]; } }
    if (!best) return false;
    G.buyBlock(best[0], best[1]); log.spent += c.coins; return true; }

  function plan() {
    for (let guard = 0; guard < 12; guard++) {
      expand(); paveRoads();
      const ps = G.popStats(), hs = unlocked(HOUSES).filter(k => !T[k].low), topHouse = hs[hs.length - 1] || unlocked(HOUSES).slice(-1)[0];
      const shops = S().objs.filter(o => T[o.t].cat === 'shop').length, houses = S().objs.filter(o => T[o.t].cat === 'house').length;
      const farms = S().objs.filter(o => o.t === 'farm').length;
      const demand = S().objs.filter(o => T[o.t].cat === 'shop').reduce((a, o) => a + T[o.t].goods, 0);
      let did = false;
      if (farms < 2 || (farms < 60 && S().goods < demand && farms * 1.2 < shops + 2)) did = place('farm');
      if (!did && ps.cap - ps.planned < T[topHouse].pop) did = chooseTop(PUBS) || upgrade(PUBS) || consolidate(PUBS);
      if (!did && shops * 2 < houses) did = chooseTop(SHOPS);
      if (!did) did = chooseHouse();
      if (!did) did = chooseTop(SHOPS);
      if (!did) did = upgrade(HOUSES) || upgrade(SHOPS) || consolidate(HOUSES) || consolidate(SHOPS);
      if (!did) did = placeDecor();
      if (!did) break; } }

  let tickNo = 0, lastDay = '';
  window.__bot = {
    log, findSpot, canAfford, lowZone, pave: () => paveRoads(),
    tick(R, gap) {
      G.regen(); tickNo++;
      const d = new Date(Date.now()).toDateString();
      if (d !== lastDay) { lastDay = d; G.resetNbDay(); takeGifts(); helpNpcs(); }
      if (G.EV) for (const k of ['thief', 'patient']) { const e = G.EV[k]; const o = e && G.HW.byId.get(e.id); if (o) G.interact(o); }
      collectAll(); claim(); stockShops(); construct(); plantAll(R, gap);
      if (tickNo % 3 === 0 || R <= 1) { plan(); construct(); stockShops(); plantAll(R, gap); claim(); }
      G.closeModal();
    },
    stats() {
      const ps = G.popStats(), c = G.expandCost(), cnt = {};
      for (const o of S().objs) { const D = T[o.t]; if (D.cat === 'wild' || D.cat === 'road') continue; cnt[o.t] = (cnt[o.t] || 0) + 1; }
      const value = S().objs.reduce((a, o) => a + (T[o.t].cost || 0), 0);
      return { level: S().level, coins: Math.floor(S().coins), goods: Math.floor(S().goods), pop: ps.pop, cap: ps.cap, stars: G.starsOf(ps.pop),
        blocks: S().owned.filter(Boolean).length, nextExp: c, quest: S().q, value, free: freeTiles(), cnt,
        wild: S().objs.filter(o => T[o.t].cat === 'wild').length };
    },
  };
})();
