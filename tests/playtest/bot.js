// Play-test bot. Runs inside the game page; uses only the game's own action functions (same rules as clicking).
(function () {
  const G = window.__g, T = G.TYPES, CR = G.CROPS, N = G.N, CX = G.HOME_X || 18, CY = G.HOME_Y || 18;
  const S = () => G.S;
  const byCost = cat => Object.keys(T).filter(k => T[k].cat === cat && T[k].cost).sort((a, b) => T[a].cost - T[b].cost);
  const HOUSES = byCost('house'), SHOPS = byCost('shop'), PUBS = byCost('public').filter(k => !T[k].expd), DECOR = byCost('decor'), MAKERS = byCost('farm').filter(k => T[k].make);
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
      const sc = (D.cat === 'farm' || T[t].up ? -dist : dist) + bl.length * 4 - (D.low && view(t, x, y) ? 30 : 0);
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
      else if (D.make) { if (G.makeReady && G.makeReady(o, t)) { G.collectMake(o); log.make = (log.make || 0) + 1; } }
      else if (D.cat === 'farm') { const s = G.cropState(o, t); if (s === 'ripe') G.harvest(o); else if (s === 'wither') { G.plow(o); log.witherPlow++; } } } }
  function stockShops() {
    const shops = S().objs.filter(o => T[o.t].cat === 'shop' && built(o) && !o.s && G.connected(G.HW, o))
      .sort((a, b) => T[b.t].income / T[b.t].goods - T[a.t].income / T[a.t].goods);
    for (const o of shops) if (S().goods >= T[o.t].goods) G.stockShop(o); }
  function construct() {
    const rank = { public: 0, house: 1, shop: 2, farm: 3 };
    const todo = S().objs.filter(o => !built(o)).sort((a, b) => rank[T[a.t].cat] - rank[T[b.t].cat]);
    for (const o of todo) while (!built(o) && S().energy >= 1) G.buildStep(o);
    if (G.upgradeStep) for (const o of S().objs.filter(o => o.up != null)) while (o.up != null && S().energy >= 1) G.upgradeStep(o); }
  // police and health: a police station once thieves come, a clinic early; upgrade them (and hospitals) when rich enough
  function services() {
    if (!G.startUpgrade) return false;
    const has = t => S().objs.some(o => o.t === t);
    const swap = t => {   // put it where a cheap 2x2 public building stands (a park), so it takes no land from houses
      const old = S().objs.find(o => T[o.t].cat === 'public' && !T[o.t].up && !T[o.t].keep && T[o.t].w === T[t].w && T[o.t].cost < T[t].cost && built(o)); if (!old) return false;
      const { x, y } = old; G.demolish(old); S().coins -= T[t].cost; log.spent += T[t].cost; G.addObj(t, x, y); return true; };
    for (const t of ['police', 'clinic']) if (S().level >= T[t].lv && !has(t) && S().coins >= T[t].cost * 2 && (swap(t) || (freeTiles() > 24 && place(t)))) return true;
    for (const o of S().objs) { const D = T[o.t]; if (!D.up || !built(o) || o.up != null) continue;
      const U = D.up[(o.lv || 1) - 1]; if (!U || S().level < U.lv || S().coins < U.coins * 3) continue;
      G.startUpgrade(o); log.facUp = (log.facUp || 0) + 1; return true; }
    return false; }
  function cases() {   // tap the thief and the patient on the street (as soon as they show up, like an attentive player)
    if (!G.tapCase || !G.tickEvents) return;
    G.tickEvents();
    for (const k of ['thief', 'patient']) { const p = G.EV[k]; if (!p || !p.kind) continue;
      const seen = log.seen || (log.seen = {}); seen[k + p.k] = (seen[k + p.k] || 0) + 1;
      G.tapCase(p); if (p.kind) { const m = log.cantHandle || (log.cantHandle = {}); m[k + p.k] = (m[k + p.k] || 0) + 1; } } }
  // farm buildings: one of each kind as it unlocks, once there are coins to spare and free land (collected in collectAll)
  function ranch() {
    const k = unlocked(MAKERS).find(k => !S().objs.some(o => o.t === k));
    if (!k || S().coins < T[k].cost * 3 || freeTiles() < 30) return false;
    if (place(k)) { log.makers = (log.makers || 0) + 1; return true; } return false; }
  // expeditions: the camp once it unlocks and there are coins and land to spare (before 5 stars it must not take the last
  // spot for a public building: with the population at its cap and no land left, the town stops growing); every session, bring teams home, trade full sets and
  // put the rare building up, upgrade the camp when rich, and send idle teams on the longest trip that is back by the next
  // session (8 h over night, 4 h over a long gap, 1 h between short sessions if half the energy is left over for building),
  // to the open region whose set is closest to complete
  function expeditions(R, gap) {
    if (!G.sendTeam || !T.camp) return;
    let o = S().objs.find(q => T[q.t].expd);
    if (!o) { if (S().level >= T.camp.lv && S().coins >= T.camp.cost * 3 && freeTiles() > (G.starsOf(G.popStats().pop) >= 5 ? 12 : 24) && place('camp')) log.camp = (log.camp || 0) + 1; return; }
    if (!built(o)) return;
    const ex = log.expd || (log.expd = { h1: 0, h4: 0, h8: 0, back: 0, sets: 0, up: 0 }), t0 = S().tickets;
    if (G.campTeams(o).some(m => m && Date.now() >= m.at)) { const n = o.tm.filter(m => m && Date.now() >= m.at).length; G.collectTeams(o); ex.back += n; ex.tickets = (ex.tickets || 0) + S().tickets - t0; }
    for (const k of Object.keys(G.EXPD.regions)) if (G.colReady(k)) { G.redeemSet(k); ex.sets++; const rk = G.COLLECTIONS[k].reward, sp = findSpot(rk, false);
      if (sp && S().inv[rk] > 0) { S().inv[rk]--; G.addObj(rk, sp.x, sp.y); } }
    const L = G.campLv(o), U = G.EXPD.camp[L];
    if (U && o.cu == null && S().level >= U.lv && S().coins >= U.coins * 2.5) {
      for (const k in U.mats || {}) while ((S().mats[k] || 0) < U.mats[k]) { S().coins -= G.MATERIALS[k].coins; S().mats[k] = (S().mats[k] || 0) + 1; ex.matsBought = (ex.matsBought || 0) + 1; }
      G.campUpgrade(o); ex.up++; }
    while (o.cu != null && S().energy >= 1) G.campStep(o);
    const left = R + gap, d = left >= 480 ? 'h8' : left >= 240 ? 'h4' : left >= 60 ? 'h1' : null; if (!d) return;
    const D = G.EXPD.trips[d];
    for (let i = 0; i < o.tm.length; i++) { if (o.tm[i]) continue;
      if ((D.energy && S().energy < D.energy + G.maxEnergy() / 2) || S().coins < (D.coins || 0) * 3 || S().goods < (D.goods || 0) * 2) break;   // energy trips only with energy to spare for building
      const open = Object.keys(G.EXPD.regions).filter(k => !G.regionLock(o, k)); if (!open.length) break;
      const miss = k => Object.keys(G.COLLECTIONS[k].items).filter(it => !(S().col[it] > 0)).length || 9;   // the set closest to complete first
      const r = open.sort((a, b) => miss(a) - miss(b))[0]; G.sendTeam(o, r, d); ex[d]++; } }
  function claim() { let q = -1; while (S().q !== q) { q = S().q; G.claimQuest(); } }
  // crop choice: R = minutes left in this session (incl. now), gap = minutes until the next session starts after this one ends.
  // In a session: the most goods per minute among crops ripe before it ends (checked once a minute). Otherwise: the most
  // goods among crops ripe by the next session and not withered by then, i.e. the longest crop that fits the gap. If the
  // pick is too dear, the rest of the fields wait (planting a cheaper crop instead spends the scarce early coins on goods
  // a casual player does not need yet, and slowed the casual play-test). log.crops counts what was planted.
  function plantAll(R, gap) {
    const farms = S().objs.filter(o => o.t === 'farm' && !o.c); if (!farms.length) return;
    const avail = Object.keys(CR).filter(k => CR[k].lv <= S().level), wait = k => Math.max(1, Math.ceil(CR[k].t / 60));
    let pick = null, best = -1;
    for (const k of avail) if (wait(k) < R && CR[k].goods / wait(k) > best) { best = CR[k].goods / wait(k); pick = k; }
    if (!pick) { const el = R + gap;
      for (const k of avail) { const wt = (G.witherAfter ? G.witherAfter(CR[k]) : CR[k].t * 3) / 60; if (CR[k].t / 60 <= el && wt >= el && CR[k].goods > best) { best = CR[k].goods; pick = k; } } }
    if (!pick) { log.blockedBy.noCropFitsGap = (log.blockedBy.noCropFitsGap || 0) + 1; return; }
    const crops = log.crops || (log.crops = {});
    for (const o of farms) { if (S().coins < CR[pick].cost + 20) break; G.plant(o, pick); log.spent += CR[pick].cost; crops[pick] = (crops[pick] || 0) + 1; } }

  function helpNpcs() {
    for (const nb of G.NEIGHBORS) { G.VW = G.nbWorld(nb.id); const h = G.nbHelp(nb.id);
      for (const id of h.targets.slice()) { if (h.left <= 0) break; if (h.done.includes(id)) continue;
        G.helpNeighbor(G.VW.objs.find(o => o.id === id)); } }
    G.goHome(); }
  function takeGifts() { G.dailyGifts(); while (S().gifts.length) G.takeGift(S().gifts[0].id); }
  // 节日活动: claim each step when it is done, take the grand prize as soon as there are tokens for it, and on the event's
  // last day spend what is left on its cheapest pieces (what is still left the game turns into coins). log.ev: a row per event.
  function events() {
    if (!G.fevSync) return; const E = G.fevSync(); if (!E || !G.fevLive(E)) return;
    const L = log.ev || (log.ev = []), md = () => { const d = new Date(Date.now()); return (d.getMonth() + 1) + '/' + d.getDate(); };
    let row = L.find(r => r.id === E.id); if (!row) { row = { id: E.id, start: md(), steps: [], big: null, buys: 0 }; L.push(row); }
    while (G.fevReady(E)) { G.fevClaim(); row.steps.push(md()); }
    const st = G.fevStock(E), big = st.find(x => x.big);
    if (big && !E.buy[big.key] && E.tok >= big.p) { G.fevBuy(big.key); row.big = md(); }
    if (G.today() >= E.to - 1 && (!big || E.buy[big.key])) for (let k = 0; k < 20; k++) { const it = st.filter(x => x.t && !x.big && E.tok >= x.p).sort((a, b) => a.p - b.p)[0]; if (!it) break; G.fevBuy(it.key); row.buys++; }
    row.found = E.c.tok || 0; row.left = E.tok; row.q = E.q;
  }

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
      const cand = S().objs.filter(o => list.includes(o.t) && !T[o.t].up && built(o) && T[o.t].w === D.w && T[o.t].cost * 3 <= D.cost && (D.cat !== 'house' || !!D.low === lowZone(o.t, o.x, o.y))).sort((a, b) => T[a.t].cost - T[b.t].cost)[0];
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
          if (O.cat === 'special' || O.cat === 'fixed' || O.keep || O.cat === 'road' || O.up || o.t === top || ((O.cat === 'house' || O.cat === 'shop' || O.cat === 'public') && (O.cat !== D.cat || O.cost * 2 >= D.cost)) || (O.cat === 'house' && !!O.low !== !!D.low) || !built(o)) { ok = false; break; }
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
      let did = services();
      if (!did && farms < 2 || (farms < 60 && S().goods < demand && farms * 1.2 < shops + 2)) did = place('farm');
      if (!did) did = ranch();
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
      cases();
      if (tickNo % 5 === 0 || R <= 1) events();
      collectAll(); claim(); stockShops(); construct(); plantAll(R, gap); expeditions(R, gap);
      if (tickNo % 3 === 0 || R <= 1) { plan(); construct(); stockShops(); plantAll(R, gap); claim(); }
      G.closeModal();
    },
    stats() {
      const ps = G.popStats(), c = G.expandCost(), cnt = {};
      for (const o of S().objs) { const D = T[o.t]; if (D.cat === 'wild' || D.cat === 'road') continue; cnt[o.t] = (cnt[o.t] || 0) + 1; }
      const value = S().objs.reduce((a, o) => a + (T[o.t].cost || 0), 0);
      const fac = S().objs.filter(o => T[o.t].up).map(o => o.t[0] + (o.lv || 1)).join('');
      const E = S().ev;
      return { ev: E ? `${E.k}:${E.tok}:q${E.q}:${E.dn}` : '-', fac, thief: S().stats.thief, heal: S().stats.heal, level: S().level, coins: Math.floor(S().coins), goods: Math.floor(S().goods), pop: ps.pop, cap: ps.cap, stars: G.starsOf(ps.pop),
        blocks: S().owned.filter(Boolean).length, nextExp: c, quest: S().q, value, free: freeTiles(), cnt,
        wild: S().objs.filter(o => T[o.t].cat === 'wild').length };
    },
  };
})();
