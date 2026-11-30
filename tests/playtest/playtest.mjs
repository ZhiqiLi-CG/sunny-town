// Accelerated play-test: a virtual clock and a bot that plays through the game's own actions.
// usage: node playtest/playtest.mjs <hard|active|casual> <days>   → tests/out/playtest/<profile>.json + frames
// Accelerated play-test: virtual clock + bot, one profile per run. Usage: node playtest.mjs <profile> <days> <outdir>
import fs from 'fs'; import path from 'path';
import { serveGame, launch, port, OUT as OUTROOT } from '../lib.mjs';
const [profile = 'active', DAYS = '30'] = process.argv.slice(2), OUT = path.join(OUTROOT, 'playtest');
const days = +DAYS; fs.mkdirSync(`${OUT}/frames_${profile}`, { recursive: true });
const PROFILES = {   // sessions: [start minute of day, length in minutes]; the bot acts once per minute inside a session
  hard:   [[8 * 60, 16 * 60]],
  active: [8, 10, 12, 14, 16, 18, 20, 22].map(h => [h * 60, 15]),
  casual: [[8 * 60, 10], [12 * 60 + 30, 10], [21 * 60, 10]],
};
const sessions = PROFILES[profile];
const PORT = port(8800 + Object.keys(PROFILES).indexOf(profile));
const HOOK = `window.__g={get S(){return S}, get HW(){return HW}, get VW(){return VW}, set VW(v){VW=v}, regen, interact, buildStep, collectRent, stockShop, collectShop, plant, harvest, plow, clearWild, addObj, removeObj, paintRoad, demolish, buyBlock, claimQuest, dailyGifts, resetNbDay, nbHelp, nbWorld, helpNeighbor, takeGift, popStats, decorBonus, expandCost, blockAvail, canPlace, connected, isBuilt, cropState, ...(typeof witherAfter==='function'?{witherAfter}:{}), ...(typeof EV!=='undefined'?{EV}:{}), ...(typeof buildable==='function'?{buildable}:{}), ...(typeof tapCase==='function'?{tapCase, tickEvents, startUpgrade, upgradeStep}:{}), ...(typeof collectMake==='function'?{collectMake, makeReady}:{}), ...(typeof fevSync==='function'?{fevSync, fevLive, fevClaim, fevBuy, fevStock, fevReady, today}:{}), ...(typeof collectTeams==='function'?{EXPD, COLLECTIONS, MATERIALS, campLv, campTeams, regionLock, sendTeam, collectTeams, campUpgrade, campStep, redeemSet, colReady, matsMissing}:{}), starsOf, maxEnergy, xpNeed, shopSpeed, closeModal, closeSheet, goHome, ...(typeof hasView==='function'?{hasView}:{}), hash2, centerOn, cam, confetti, bootWorld, save, inMap, TYPES, CROPS, QUESTS, NEIGHBORS, N, NB, BLK, ...(typeof HOME_X!=='undefined'?{HOME_X,HOME_Y}:{})};\nstart();\n`;
await serveGame(PORT, { hook: HOOK.replace('\nstart();\n', '') });

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const T0 = new Date(2026, 11, 1, 7, 59).getTime();   // virtual calendar starts 1 Dec 2026
await ctx.addInitScript(`(()=>{ let vt=${T0}; Date.now=()=>vt; window.__setTime=t=>{vt=t}; })();`);
const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto(`http://localhost:${PORT}/`);
await pg.waitForFunction(() => window.__g && __g.S);
await pg.evaluate(() => __g.closeModal());
await pg.addScriptTag({ path: new URL('./bot.js', import.meta.url).pathname });

const day0 = new Date(2026, 11, 1).getTime();
const rows = []; const t0 = performance.now();
async function frame(name) {
  // let floating texts/puffs expire (they age by Date.now, which is frozen between ticks) and drop toasts
  await pg.evaluate(() => { __g.closeModal(); __g.closeSheet(); window.__setTime(Date.now() + 5000); __g.confetti.length = 0; __g.centerOn(43, 43); __g.cam.z = 0.42; document.querySelectorAll('#toasts .toast').forEach(e => e.remove()); });
  await pg.waitForTimeout(700);
  await pg.screenshot({ path: `${OUT}/frames_${profile}/${name}.jpg`, type: 'jpeg', quality: 88 });
}
await frame('d000_0');
for (let d = 0; d < days; d++) {
  const base = day0 + d * 86400000;
  // sessions of the day; gap for the last session runs to the first session of the next day
  for (let i = 0; i < sessions.length; i++) {
    const [st, len] = sessions[i];
    const next = i + 1 < sessions.length ? sessions[i + 1][0] : sessions[0][0] + 1440;
    const gap = next - (st + len);
    await pg.evaluate(([base, st, len, gap]) => {
      for (let m = 0; m < len; m++) { window.__setTime(base + (st + m) * 60000); __bot.tick(len - m, gap); }
    }, [base, st, len, gap]);
    if (sessions.length === 1 || i === Math.floor(sessions.length / 2)) { /* midday frame below */ }
    if (i === Math.floor((sessions.length - 1) / 2) && sessions.length > 1) await frame(`d${String(d + 1).padStart(3, '0')}_0`);
  }
  if (sessions.length === 1) await frame(`d${String(d + 1).padStart(3, '0')}_0`);
  const st = await pg.evaluate(() => __bot.stats());
  rows.push({ day: d + 1, ...st });
  await frame(`d${String(d + 1).padStart(3, '0')}_1`);
  console.log(`day ${d + 1} ${st.ev} lv${st.level} pop ${st.pop}/${st.cap} ★${st.stars} blocks ${st.blocks} coins ${st.coins} goods ${st.goods} value ${st.value} free ${st.free} next ${JSON.stringify(st.nextExp)}${st.fac != null ? ` police/health ${st.fac} caught ${st.thief} healed ${st.heal}` : ""} (${((performance.now() - t0) / 1000).toFixed(0)}s)`);
}
const log = await pg.evaluate(() => __bot.log);
fs.writeFileSync(`${OUT}/${profile}.json`, JSON.stringify({ profile, sessions, rows, log, errs }, null, 1));
await pg.evaluate(() => __g.save());
const saveData = await pg.evaluate(() => localStorage.getItem('sunnytown.save.v1'));
fs.writeFileSync(`${OUT}/${profile}_save.json`, saveData);
console.log('log', JSON.stringify(log), 'errors', errs.length ? errs.slice(0, 5) : 'none');
await browser.close(); process.exit(0);
