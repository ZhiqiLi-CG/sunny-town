// Two players through the real UI against a fake Supabase (PGlite running the real schema): friends, visits, help, gifts,
// cloud save; then the ways a cloud save used to lose progress (several devices, wrong clocks, save codes, a stale cached
// page, lost replies), the same game on a backend without the 2026-11-30 migration; then the shipped build with no config:
// offline play, service worker, installability.
// End-to-end: two players through the real UI against the fake Supabase; then PWA/offline and no-config checks.
import fs from 'fs'; import path from 'path';
import { launch, port, OUT as OUTROOT } from './lib.mjs';
const PORT = port(8791), base = `http://localhost:${PORT}`;
const fake = await import('./fake-supabase.mjs');
const browser = await launch();
const SHOT = path.join(OUTROOT, 'online'); fs.mkdirSync(SHOT, { recursive: true });
let pass = 0, fail = 0; const errs = [];
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
async function player(name, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 800 } });
  if (opts.init) await ctx.addInitScript(opts.init);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(`${name}: ${e.message}`));
  pg.on('requestfailed', r => { if (!/favicon/.test(r.url())) console.log('REQFAIL', name, r.url().slice(0, 90), r.failure() && r.failure().errorText); });
  pg.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_INTERNET_DISCONNECTED|ERR_FAILED|fonts/.test(m.text())) errs.push(`${name} console: ${m.text()}`); });   // ERR_FAILED: replies dropped on purpose (route.abort)
  await pg.goto(opts.url || base + '/');
  if (!opts.noWait) await pg.waitForFunction(() => window.__d && __d.NET.on, null, { timeout: 15000 });
  return { ctx, pg };
}
const ev = (pg, f, a) => pg.evaluate(f, a);
async function dock(pg, k) { if (await pg.isVisible('#sheet')) await pg.click('#sheetClose'); await pg.click(`[data-dock=${k}]`); }
const lastToast = pg => ev(pg, () => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent).join(' | '));

// ---------- two players ----------
const A = await player('A'), B = await player('B');
for (const [P, mayor, town] of [[A, '小A', '苹果镇'], [B, '<img src=x>', '香蕉村']]) {
  await P.pg.click('[data-act=closeModal]');
  await dock(P.pg,'friends');
  ok(await P.pg.isVisible('#nmMayor'), 'name form shown first');
  await P.pg.fill('#nmMayor', mayor); await P.pg.fill('#nmTown', town);
  await P.pg.click('[data-act=saveName]');
  await P.pg.waitForFunction(m => __d.NET.me.mayor === m, mayor);
}
const npcRows = await ev(A.pg, () => [...document.querySelectorAll('#sheetBody .row')].filter(r => r.textContent.includes('人机')).length);
ok(npcRows === 6, 'six NPC friends tagged 人机: ' + npcRows);
const aId = await ev(A.pg, () => __d.NET.me.id), aCode = await ev(A.pg, () => __d.NET.me.code);
const bId = await ev(B.pg, () => __d.NET.me.id);
ok(/^[A-Z2-9]{6}$/.test(aCode), 'friend code shown ' + aCode);
ok((await A.pg.textContent('#sheetBody')).includes(aCode), 'code visible in sheet');

// A builds something helpable and syncs it to the cloud
await ev(A.pg, () => { const S = __d.S; for (const [t, x, y] of [['cabin', 43, 49], ['cabin', 45, 49], ['breakfast', 49, 49], ['farm', 43, 43], ['farm', 46, 43], ['brick', 51, 49]]) S.objs.push({ id: S.nid++, t, x, y, b: __d.TYPES[t].steps || 0, r: Date.now() });
  const fm = S.objs.filter(o => o.t === 'farm'); Object.assign(fm[0], { c: 'wheat', p: Date.now() - 700e3 }); Object.assign(fm[1], { c: 'lettuce', p: Date.now() - 3 * 3600e3 });   // ripe, withered
  S.level = 4; S.q = 6; S.ts = Date.now(); __d.bootWorld(); });
const farmIds = await ev(A.pg, () => __d.S.objs.filter(o => o.t === 'farm').map(o => o.id));
await ev(A.pg, () => __d.NET.push(true));

// B adds A by code through the UI
await B.pg.fill('#fcode', aCode.toLowerCase());
await B.pg.click('[data-act=addFriend]');
await B.pg.waitForFunction(id => __d.NET.friends.some(f => f.id === id), aId);
ok((await lastToast(B.pg)).includes('小A成了你的邻居'), 'add-friend toast');
ok(await B.pg.isVisible(`[data-visit="u:${aId}"]`), 'friend row with visit button');
// friends list flags: away for hours → 去看看; after a visit, what the town needs, from the town we loaded (no new query)
const rowOf = (pg, id) => ev(pg, id => { const b = document.querySelector(`[data-visit="u:${id}"]`), r = b && b.closest('.row'); return r ? { text: r.textContent, alert: !!r.querySelector('.ava.alert') } : null; }, id);
await fake.db.query("update public.st_players set seen_at = now() - interval '5 hours' where id = $1", [aId]);
await ev(B.pg, () => __d.NET.loadFriends()); await B.pg.waitForTimeout(200);
{ const r = await rowOf(B.pg, aId); ok(r && r.text.includes('5 小时没上线了') && !r.alert, 'away friend flagged: ' + JSON.stringify(r)); }

// A sees B (escaped name, no XSS)
await dock(A.pg,'friends'); await dock(A.pg,'friends');
await A.pg.waitForFunction(id => __d.NET.friends.some(f => f.id === id), bId);
await A.pg.waitForTimeout(300);
ok(await ev(A.pg, () => !document.querySelector('#sheetBody img') && !window.__xss), 'hostile name rendered as text');
ok((await A.pg.textContent('#sheetBody')).includes('<img src=x'), 'hostile name visible literally');
await A.pg.screenshot({ path: SHOT + '/e2e_friends.png' });

// B visits A and helps 5 times (server-limited), then a 6th is refused
await B.pg.click(`[data-visit="u:${aId}"]`);
await B.pg.waitForFunction(() => __d.VW && __d.VW.nb && __d.VW.nb.real);
ok((await B.pg.textContent('#visit')).includes('小A的苹果镇'), 'visit bar names friend town');
await B.pg.click('[data-act=goHome]'); await dock(B.pg, 'friends'); await B.pg.waitForTimeout(400);
{ const r = await rowOf(B.pg, aId); ok(r && r.text.includes('1 块地枯萎了') && r.text.includes('1 块地熟了') && r.alert, 'visited friend: ripe and withered crops flagged: ' + JSON.stringify(r)); }
await B.pg.screenshot({ path: SHOT + '/e2e_friend_flags.png' });
await B.pg.click(`[data-visit="u:${aId}"]`);
await B.pg.waitForFunction(() => __d.VW && __d.VW.nb && __d.VW.nb.real);
const coins0 = await ev(B.pg, () => __d.S.coins);
const targets = await ev(B.pg, () => __d.nbHelp(__d.VW.nb.id).targets);
ok(targets.length === 5 && farmIds.every(id => targets.includes(id)), 'five help targets, the crops first: ' + targets.join());
await B.pg.screenshot({ path: SHOT + '/e2e_visit.png' });
for (const id of targets) { await ev(B.pg, id => __d.helpNeighbor(__d.VW.objs.find(o => o.id === id)), id); await B.pg.waitForFunction(() => !__d.NET.busy); }
ok(await ev(B.pg, () => __d.nbHelp(__d.VW.nb.id).left) === 0, 'help count reaches 0');
ok(await ev(B.pg, c => __d.S.coins > c, coins0), 'helper got coins');
ok((await B.pg.textContent('#visit')).includes('今天的忙都帮完了'), 'visit bar shows done');
// server enforces the cap even if the client forgets
await ev(B.pg, () => { const h = __d.nbHelp(__d.VW.nb.id); h.left = 5; h.done = []; });
await ev(B.pg, id => __d.helpNeighbor(__d.VW.objs.find(o => o.id === id)), targets[0]); await B.pg.waitForFunction(() => !__d.NET.busy);
ok((await lastToast(B.pg)).includes('今天已经帮小A够多忙了'), 'server refuses 6th help');

// B sends a gift from the visit bar (helping levelled B up → close that modal first)
ok(await B.pg.isVisible('#modal') && (await B.pg.textContent('#modal')).includes('升级'), 'helping levelled up B');
await B.pg.click('#modal [data-act=closeModal]');
await B.pg.click('#visit [data-sendgift]');
await B.pg.click('[data-gk=coins]');
await B.pg.waitForFunction(id => __d.NET.friends.find(f => f.id === id).gifted, aId);
ok(await B.pg.isDisabled('#visit [data-sendgift]'), 'gift button disabled after sending');

// A receives: help coins + gift, shown in the gift box
const g0 = await ev(A.pg, () => __d.S.gifts.length);
await ev(A.pg, () => __d.NET.pull());
const got = await ev(A.pg, () => __d.S.gifts.filter(g => g.from && g.from.startsWith('u:')));
ok(got.length === 1 && got[0].k === 'coins' && !got[0].note, 'inbox → gifts: only the gift: ' + JSON.stringify(got));
const hl = await ev(A.pg, () => __d.S.hlp);
ok(Object.keys(hl).length === 5 && targets.every(id => hl[id] && hl[id].f === 'u:' + bId && hl[id].n === '<img src=x>'), 'inbox → the five helps wait on the helped buildings: ' + JSON.stringify(hl));
ok((await lastToast(A.pg)).includes('来帮过忙：5 座建筑上留了帮忙'), 'help summary toast: ' + await lastToast(A.pg));
await A.pg.click('#sheetClose'); await A.pg.waitForTimeout(300); await A.pg.screenshot({ path: SHOT + '/e2e_help_summary.png' });
await dock(A.pg,'gifts');
const giftText = await A.pg.textContent('#sheetBody');
ok(giftText.includes('还有 5 份好友帮忙留在建筑上') && giftText.includes('<img src=x'), 'gift box shows the sender and where the helps are');
ok(await ev(A.pg, () => !document.querySelector('#sheetBody img') && !window.__xss), 'no XSS in gift box');
const coinsA = await ev(A.pg, () => __d.S.coins);
await A.pg.click('[data-act=takeAll]');
ok(await ev(A.pg, c => __d.S.coins > c, coinsA), 'taking gifts pays out');
await A.pg.screenshot({ path: SHOT + '/e2e_gifts.png' });
// A uses the helps: the withered lettuce is saved, the ripe wheat pays 20% more, the cabin's rent too
await A.pg.click('#sheetClose'); await ev(A.pg, () => __d.goHome()); await A.pg.waitForTimeout(300);
await A.pg.screenshot({ path: SHOT + '/e2e_help_tokens.png' });
{ const r = await ev(A.pg, ([w, rp]) => { const S = __d.S, o = id => S.objs.find(x => x.id === id), g0 = S.goods;
    __d.interact(o(w)); const g1 = S.goods; __d.interact(o(rp)); const g2 = S.goods;
    const cab = S.objs.find(x => x.t === 'cabin' && S.hlp[x.id]), c0 = S.coins; __d.interact(cab);
    return { saved: g1 - g0, ripe: g2 - g1, rent: S.coins - c0, left: Object.keys(S.hlp).length, wc: o(w).c, cab: !!S.hlp[cab.id] }; }, farmIds.slice().reverse());
  ok(r.saved === 6 && r.ripe === 20 + 4 && r.rent > 25 && !r.wc && !r.cab && r.left === 2, 'A uses the helps on the farms and a cabin: ' + JSON.stringify(r));
  ok((await lastToast(A.pg)).includes('用上了<img src=x>的帮忙'), 'using a help says whose: ' + await lastToast(A.pg)); }
// an owner who has not run the migration: the new client falls back to st_help, and A gets coins as before;
// an old cached client keeps calling st_help
await fake.db.exec('drop function public.st_help_at(uuid, text, int)');
await fake.db.exec('update public.st_daily set helps = 0');
await ev(B.pg, () => { const h = __d.nbHelp(__d.VW.nb.id); h.left = 5; h.done = []; });
await ev(B.pg, id => __d.helpNeighbor(__d.VW.objs.find(o => o.id === id)), targets[4]); await B.pg.waitForFunction(() => !__d.NET.busy);
ok(await ev(B.pg, () => __d.NET.oldHelp === true && __d.nbHelp(__d.VW.nb.id).left === 4), 'old backend: the new client falls back to st_help');
ok(await ev(B.pg, id => __d.NET.rpc('st_help', { p_id: id, p_cat: 'house' }), aId) === 3, 'old client: st_help still works');
await fake.db.exec(fs.readFileSync(new URL('../supabase/migrations/2026-11-30_help_tokens.sql', import.meta.url), 'utf8'));
ok(await ev(B.pg, id => __d.NET.rpc('st_help_at', { p_id: id, p_cat: 'farm', p_obj: 999999 }), aId) === 2, 'after the migration st_help_at works again, same count');
{ const r = await ev(A.pg, async () => { const n0 = Object.keys(__d.S.hlp).length; await __d.NET.pull(); return { n0, n1: Object.keys(__d.S.hlp).length, g: __d.S.gifts.filter(g => g.note).map(g => g.note) }; });
  ok(r.n1 === r.n0 && JSON.stringify(r.g) === '["帮你忙了 3 次"]', 'helps without a (usable) building come as coins, as before: ' + JSON.stringify(r)); }

// settings: online section + email binding call
await dock(A.pg,'settings');
const st = await A.pg.textContent('#sheetBody');
ok(st.includes('联机') && st.includes(aCode) && st.includes('绑定邮箱'), 'settings online section');
await A.pg.fill('#emBind', 'a@example.com'); await A.pg.click('[data-act=bindEmail]');
ok((await ev(A.pg, () => window.__lastAuth))[0] === 'updateUser', 'bind email calls updateUser');

// cloud restore on a fresh device logged in as A
await ev(A.pg, () => { __d.S.coins = 77777; __d.S.ts = Date.now(); return __d.NET.push(); });
const C = await player('C', { init: `localStorage.setItem('mock.uid','${aId}')` });
ok(await ev(C.pg, () => __d.S.coins === 77777 && __d.S.level === 4 && __d.S.uid), 'fresh device adopts cloud town');
// device with its own progress → asks
const D = await player('D', { init: `localStorage.setItem('mock.uid','${aId}'); if(!sessionStorage.x){ sessionStorage.x=1; localStorage.setItem('sunnytown.save.v1', JSON.stringify({objs:[],owned:Array(36).fill(true),level:7,q:9,coins:5,ts:1})); }` });
await D.pg.waitForTimeout(400);
ok(await D.pg.isVisible('[data-act=useCloud]') && await D.pg.isVisible('[data-act=useLocal]'), 'asks cloud vs local');
await D.pg.click('[data-act=useCloud]');
await D.pg.waitForFunction(() => __d.S.coins === 77777);
ok(true, 'choose cloud');

// discover + unfriend
const E = await player('E');
await E.pg.click('[data-act=closeModal]');
await ev(E.pg, () => __d.NET.setName('小E', '橙子港'));
await B.pg.click('[data-act=goHome]');
await dock(B.pg,'friends'); await B.pg.waitForTimeout(500);
const bSheet = await B.pg.textContent('#sheetBody');
ok(bSheet.includes('最近上线的镇长') && bSheet.includes('小E'), 'discover lists new player');
await B.pg.click(`[data-unfriend="${aId}"]`); await B.pg.click(`[data-unfriend="${aId}"]`);
await B.pg.waitForFunction(() => __d.NET.friends.length === 0);
ok(true, 'unfriend via two taps');
await B.pg.screenshot({ path: SHOT + '/e2e_discover.png' });

// feedback: the 建议 button, a short note refused, a real one stored with the player's id
await A.pg.click('#zfb'); await A.pg.waitForTimeout(200);
ok(await ev(A.pg, () => __d.sheetKind) === 'feedback' && await A.pg.isVisible('#fbBody'), 'feedback sheet opens from the 建议 button');
await A.pg.click('[data-act=fbKind][data-v=bug]'); await A.pg.fill('#fbBody', '码'); await A.pg.click('[data-act=sendFb]');
ok((await lastToast(A.pg)).includes('再多写几个字'), 'too-short feedback asks for more');
await A.pg.fill('#fbBody', '码头卸货以后货物好像没有增加'); await A.pg.fill('#fbContact', 'mayor@example.com');
await A.pg.click('[data-act=fbKind][data-v=idea]');
ok(await A.pg.inputValue('#fbBody') === '码头卸货以后货物好像没有增加', 'switching the kind keeps the text');
await A.pg.click('[data-act=sendFb]');
await A.pg.waitForFunction(() => [...document.querySelectorAll('#toasts .toast')].some(t => t.textContent.includes('谢谢你的建议')), null, { timeout: 8000 });
{ const rows = (await fake.db.query('select player, kind, body, contact, info from public.st_feedback')).rows;
  ok(rows.length === 1 && rows[0].player === aId && rows[0].kind === 'idea' && rows[0].contact === 'mayor@example.com' && rows[0].info.lv >= 1, 'feedback reached the server: ' + JSON.stringify(rows));
  ok(await ev(A.pg, () => !localStorage.getItem('sunnytown.feedback') || JSON.parse(localStorage.getItem('sunnytown.feedback')).length === 0), 'nothing left waiting on the device'); }
await A.pg.screenshot({ path: SHOT + '/e2e_feedback.png' });
// offline: kept on the device, sent after reconnecting
await A.ctx.setOffline(true);
await ev(A.pg, () => { __d.NET.state = 'error'; });
await A.pg.fill('#fbBody', '离线时写的建议'); await A.pg.click('[data-act=sendFb]'); await A.pg.waitForTimeout(300);
ok((await lastToast(A.pg)).includes('联网后会自动发出去') && await ev(A.pg, () => JSON.parse(localStorage.getItem('sunnytown.feedback')).length === 1), 'offline feedback waits on the device');
await A.ctx.setOffline(false);
await ev(A.pg, () => __d.NET.boot());
await A.pg.waitForFunction(() => __d.NET.on && JSON.parse(localStorage.getItem('sunnytown.feedback') || '[]').length === 0, null, { timeout: 15000 });
ok((await fake.db.query("select count(*)::int n from public.st_feedback where body = '离线时写的建议'")).rows[0].n === 1, 'queued feedback sent after reconnecting');
await A.pg.click('#sheetClose');

// mobile layout of the friends sheet
const M = await player('M', { viewport: { width: 390, height: 844 } });
await M.pg.click('[data-act=closeModal]');
await dock(M.pg,'friends'); await M.pg.waitForTimeout(300);
ok(await ev(M.pg, () => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#sheetBody .row')].every(r => r.scrollWidth <= r.clientWidth + 1)), 'mobile: no horizontal overflow');
await M.pg.screenshot({ path: SHOT + '/e2e_mobile.png' });

// first visit: the welcome window offers to register, to log in, or to play as a guest first
const G = await player('G');
ok(await G.pg.isVisible('#modal #regEmail') && await G.pg.isVisible('#modal [data-act=regLogin]') && await G.pg.isVisible('#modal [data-act=closeModal]'), 'welcome offers register / log in / play first');
await G.pg.screenshot({ path: SHOT + '/e2e_welcome.png' });
await G.pg.fill('#regEmail', 'not-an-email'); await G.pg.click('[data-act=regBind]');
ok((await lastToast(G.pg)).includes('邮箱格式不对') && await G.pg.isVisible('#modal #regEmail'), 'a bad email is refused, the window stays');
await G.pg.fill('#regEmail', 'g@example.com'); await G.pg.click('[data-act=regBind]');
await G.pg.waitForFunction(() => document.querySelector('#modal').textContent.includes('确认邮件已发到'));
ok(JSON.stringify(await ev(G.pg, () => window.__lastAuth)) === '["updateUser","g@example.com"]', 'register binds the email to the guest account');
await G.pg.click('#modal [data-act=closeModal]');
await ev(G.pg, () => { __d.S.welcomed = false; }); await G.pg.reload(); await G.pg.waitForFunction(() => window.__d && __d.NET.on);
await G.pg.click('#modal [data-act=regLogin]');
ok(await G.pg.isVisible('#modal [data-act=regSendLogin]'), 'log-in view');
await G.pg.fill('#regEmail', 'old@example.com'); await G.pg.click('[data-act=regSendLogin]');
await G.pg.waitForFunction(() => document.querySelector('#modal').textContent.includes('登录邮件已发到'));
ok(JSON.stringify(await ev(G.pg, () => window.__lastAuth)) === '["otp","old@example.com"]', 'log in sends a magic link');
await G.pg.click('#modal [data-act=closeModal]');
// a guest who skipped is reminded inside the level-5 window, once
const lv5 = await ev(G.pg, () => { const S = __d.S; S.level = 4; S.xp = 0; __d.addXP(__d.xpNeed(4)); return { lv: S.level, reg: !!document.querySelector('#modal .reg #regEmail'), asked: S.regAsk }; });
ok(lv5.lv === 5 && lv5.reg && lv5.asked === 1, 'level 5 reminds a guest to register: ' + JSON.stringify(lv5));
const lv6 = await ev(G.pg, () => { __d.closeModal(); __d.addXP(__d.xpNeed(5)); return !!document.querySelector('#modal .reg'); });
ok(!lv6, 'no reminder at level 6');
await G.ctx.close();

// a scenario that throws counts as a failure and the next one still runs
async function scenario(f) { try { await f(); } catch (e) { ok(false, 'scenario crashed: ' + String((e && e.message) || e).split('\n')[0]); } }
// ---------- cloud save safety (ISSUES.md #2–#7, #12, #15, B): each block is a way players used to lose progress ----------
// test.off in localStorage moves this device's clock (ms); window.__off changes it while the page runs
const CLOCK = `(()=>{ const real=Date.now.bind(Date); window.__off=+(localStorage.getItem('test.off')||0); Date.now=()=>real()+window.__off; })();`;
const asUser = id => `if (!sessionStorage.getItem('as')){ sessionStorage.setItem('as','1'); localStorage.setItem('mock.uid', ${JSON.stringify(id)}); }`;
// ready: online, sync steps done, and the day's wheel (it pops up 0.9 s after start) closed
const settle = async pg => { await pg.waitForFunction(() => window.__d && __d.NET.on, null, { timeout: 15000 }); for (let i = 0; i < 2; i++) { await ev(pg, () => __d.NET.q); await pg.waitForTimeout(500); }
  await ev(pg, () => { while (__d.modalCur && !__d.modalCur.lock && !document.getElementById('modal').hidden) __d.closeModal(); }); };
const reload = async pg => { await pg.reload(); await settle(pg); };
const fresh = async (name, init, url) => { const P = await player(name, { init: CLOCK + (init || ''), url }); await settle(P.pg); return P; };
const cloudOf = db => async id => (await db.query(`select p.save_ts::text, (to_jsonb(p)->>'rev')::bigint as rev, (p.save->>'coins')::bigint as coins, (p.save->>'level')::int as level,
  coalesce(to_jsonb(p)->'prev_save','null'::jsonb) <> 'null'::jsonb as prev from public.st_players p where p.id=$1`, [id])).rows[0];   // (also on the old schema, without rev)
const cloud = cloudOf(fake.db);
const modalKind = pg => ev(pg, () => (__d.modalCur && !document.getElementById('modal').hidden) ? __d.modalCur.kind || 'other' : '');
const asked = async pg => await modalKind(pg) === 'pick';
const push = (pg, f) => ev(pg, async f => { (new Function('S', f))(__d.S); __d.touch(); await __d.NET.push(); }, f);

// #2 / G2: a tab left open on the PC must not overwrite newer progress made on the phone
await scenario(async () => { const pc = await fresh('pc'); const id = await ev(pc.pg, () => __d.NET.me.id);
  await push(pc.pg, 'S.level=6; S.q=8; S.coins=1000;');
  const phone = await fresh('phone', asUser(id));
  ok(await ev(phone.pg, () => __d.S.coins) === 1000, 'second device adopts the cloud town');
  await push(phone.pg, 'S.coins=50000; S.level=9;');
  await ev(pc.pg, async () => { document.dispatchEvent(new Event('visibilitychange')); await new Promise(r => setTimeout(r, 1500)); await __d.NET.q; __d.S.coins += 5; __d.touch(); await __d.NET.push(); });
  const c = await cloud(id); await reload(phone.pg);
  ok(c.coins === 50005 && c.level === 9 && await ev(phone.pg, () => __d.S.coins + '/' + __d.S.level) === '50005/9' && !await asked(pc.pg), '#2 the stale PC tab takes the phone\'s progress before adding to it: ' + JSON.stringify(c));
  // both devices changed the town: nothing is overwritten, the player is asked, and the town not picked is kept
  await ev(pc.pg, () => { __d.S.coins = 111; __d.touch(); });
  await push(phone.pg, 'S.coins=222;');
  await ev(pc.pg, () => __d.NET.push());
  ok(await modalKind(pc.pg) === 'pick' && (await cloud(id)).coins === 222, 'both changed: the PC asks which town to keep, the cloud is untouched');
  await pc.pg.click('[data-act=useCloud]'); await ev(pc.pg, () => __d.NET.q);
  ok(await ev(pc.pg, () => __d.S.coins === 222 && __d.readBackup().save.coins === 111 && !__d.NET.hold), 'picking the cloud keeps the PC\'s town as the backup');
  // the reply to an upload got lost (the page closed right after sending): the next start must not ask about its own upload
  await pc.ctx.route('**/rpc/st_push_rev', async r => { await r.fetch(); await r.abort(); });
  await push(pc.pg, 'S.coins=4242;');
  await pc.ctx.unroute('**/rpc/st_push_rev');
  ok((await cloud(id)).coins === 4242 && await ev(pc.pg, () => __d.NET.syncErr) !== '', 'upload landed, its reply did not');
  await reload(pc.pg);
  ok(await ev(pc.pg, () => __d.S.coins) === 4242 && !await asked(pc.pg), 'a lost reply is recognised as this device\'s own upload (no question)');
  await pc.ctx.close(); await phone.ctx.close();
});

// #3 / A: a device whose clock was a day fast once keeps uploading after the clock is corrected
await scenario(async () => { const P = await fresh('clock'); const id = await ev(P.pg, () => __d.NET.me.id);
  await ev(P.pg, () => localStorage.setItem('test.off', String(86400000))); await reload(P.pg);
  await push(P.pg, 'S.coins=1111;');
  await ev(P.pg, () => localStorage.setItem('test.off', '0')); await reload(P.pg);
  await push(P.pg, 'S.coins=777777;');
  const c = await cloud(id); await reload(P.pg);
  ok(c.coins === 777777 && await ev(P.pg, () => __d.S.coins) === 777777, '#3 progress after a clock correction is uploaded and survives a reload: ' + c.coins);
  // B: a second device with a correct clock: its progress is not discarded for the first one's fast clock
  await ev(P.pg, () => localStorage.setItem('test.off', '600000')); await reload(P.pg);
  await push(P.pg, 'S.level=6; S.q=8; S.coins=5000;');
  const d2 = await fresh('clock2', asUser(id));
  await push(d2.pg, 'S.coins=999999;');
  const c2 = await cloud(id); await reload(d2.pg);
  ok(c2.coins === 999999 && await ev(d2.pg, () => __d.S.coins) === 999999, '#3 the device with the correct clock keeps its progress: ' + c2.coins);
  // #10 online: today comes from the server, so turning this device's clock back and forth gives nothing
  const r = await ev(d2.pg, () => { const out = []; for (const off of [0, -86400000, 0, 86400000 * 2]) { window.__off = off; out.push(__d.wheelReady()); if (__d.wheelReady()) { __d.openWheel(); document.querySelector('[data-act=spinWheel]').click(); } } window.__off = 0; return out; });
  ok(r.filter(Boolean).length <= 1, '#10 online: one wheel spin a day whatever the device clock says: ' + r);
  await P.ctx.close(); await d2.ctx.close();
});

// #6 / C: a save code read into this device replaces the cloud copy instead of being undone by it; a code from another account
// does not take this device away from its own account
await scenario(async () => { const P = await fresh('code'); const id = await ev(P.pg, () => __d.NET.me.id);
  await push(P.pg, 'S.coins=1000; S.level=4;');
  const code = await ev(P.pg, () => { const s = JSON.parse(JSON.stringify(__d.S)); s.uid = '00000000-0000-0000-0000-00000000beef'; s.rev = 99; return btoa(unescape(encodeURIComponent(JSON.stringify(s)))); });
  await push(P.pg, 'S.coins=5000; S.level=7;');
  await dock(P.pg, 'settings'); await P.pg.fill('#loadCode', code); await P.pg.click('[data-act=loadSave]');
  await P.pg.waitForSelector('#modal [data-act=townOk]');
  ok((await P.pg.textContent('#modal')).includes('4 级') && (await P.pg.textContent('#modal')).includes('7 级'), '#6 reading a code asks first, naming both towns');
  await P.pg.click('#modal [data-act=townOk]'); await ev(P.pg, () => __d.NET.q);
  const c = await cloud(id); await reload(P.pg);
  ok(c.coins === 1000 && await ev(P.pg, () => __d.S.coins === 1000 && __d.S.uid === __d.NET.me.id && __d.readBackup().save.coins === 5000), '#6 the code survives a reload, stays on this account, the old town is the backup: ' + c.coins);
  // the backup can be swapped back from 设置
  await dock(P.pg, 'settings'); await P.pg.click('[data-act=useBak]'); await P.pg.click('#modal [data-act=townOk]'); await ev(P.pg, () => __d.NET.q);
  ok(await ev(P.pg, () => __d.S.coins) === 5000 && (await cloud(id)).coins === 5000, 'settings swaps the backup back (and uploads it)');
  // #6 / D: 重新开始 replaces the cloud copy too
  await dock(P.pg, 'settings'); await P.pg.click('#resetBtn');
  ok((await P.pg.textContent('#modal')).includes('7 级'), '#6 a reset asks first, naming the level');
  await P.pg.click('#modal [data-act=townOk]'); await ev(P.pg, () => __d.NET.q);
  await push(P.pg, 'S.coins=650;');
  await reload(P.pg);
  ok(await ev(P.pg, () => __d.S.level === 1 && __d.S.coins === 650 && __d.readBackup().save.level === 7) && (await cloud(id)).level === 1, '#6 the new town survives a reload, the old one is the backup');
  await P.ctx.close();
});
// 重新开始 with an email account can start a new guest instead and leave the town in that account
await scenario(async () => { const P = await fresh('guest2', `localStorage.setItem('mock.email','g2@example.com');`); const id = await ev(P.pg, () => __d.NET.me.id);
  await push(P.pg, 'S.level=5; S.coins=4321;');
  await dock(P.pg, 'settings'); await P.pg.click('#resetBtn'); await P.pg.click('#modal [data-act=newGuest]');
  await P.pg.waitForFunction(id => __d.NET.on && __d.NET.me && __d.NET.me.id !== id, id, { timeout: 15000 }); await settle(P.pg);
  ok(await ev(P.pg, () => __d.S.level === 1 && __d.S.uid === __d.NET.me.id) && (await cloud(id)).coins === 4321 && JSON.stringify(await ev(P.pg, () => window.__lastAuth)) === '["signOut","local"]', 'a new guest account gets the new town, the old one stays in the email account');
  await P.ctx.close();
});

// #7 / E: the 「云端有一座小镇」 choice cannot be dismissed; nothing is uploaded or taken from the inbox until the player picks
await scenario(async () => { const d1 = await fresh('pick1'); const id = await ev(d1.pg, () => __d.NET.me.id);
  await ev(d1.pg, (n) => __d.NET.setName('小E', '橙子港'));
  await push(d1.pg, 'S.level=9; S.q=12; S.coins=8888;'); await d1.ctx.close();
  await fake.db.query(`insert into public.st_inbox (to_id, kind, data) values ($1, 'gift', '{"k":"coins"}')`, [id]);
  const d2 = await fresh('pick2'); await push(d2.pg, 'S.level=3; S.q=5;');
  await ev(d2.pg, id => { localStorage.setItem('mock.uid', id); return __d.NET.login({ id }); }, id);
  const txt = await d2.pg.textContent('#modal');
  ok(await modalKind(d2.pg) === 'pick' && txt.includes('橙子港') && txt.includes('9 级') && txt.includes('3 级') && txt.includes('最后保存'), '#7 the choice names both towns: ' + txt.slice(0, 120));
  await d2.pg.keyboard.press('Escape');
  const before = await cloud(id);
  await ev(d2.pg, async () => { __d.S.coins = 123; __d.touch(); await __d.NET.push(); await __d.NET.push(true); await __d.NET.pull(); __d.addXP(100000); });
  const inbox = (await fake.db.query('select count(*)::int n from public.st_inbox where to_id=$1', [id])).rows[0].n;
  ok(await modalKind(d2.pg) === 'pick' && (await cloud(id)).rev === before.rev && inbox === 1 && await ev(d2.pg, () => __d.modalQ.some(e => e.kind === 'lv')), '#7 Esc and a level-up do not close it; no upload and no inbox meanwhile');
  await d2.pg.click('[data-act=useLocal]'); await ev(d2.pg, () => __d.NET.q);
  const after = await cloud(id), lv = await ev(d2.pg, () => __d.S.level);
  ok(after.level === lv && after.prev && await ev(d2.pg, () => __d.readBackup().save.level === 9 && __d.S.uid === __d.NET.me.id) && await modalKind(d2.pg) === 'lv', 'this device\'s town goes up, the cloud one is the backup, the level-up shows next');
  await ev(d2.pg, () => __d.NET.pull()); await ev(d2.pg, () => __d.NET.q);
  ok((await fake.db.query('select count(*)::int n from public.st_inbox where to_id=$1', [id])).rows[0].n === 0 && await ev(d2.pg, () => __d.S.gifts.some(g => g.from && g.from.startsWith('u:'))), 'after the choice the inbox arrives');
  await d2.ctx.close();
});

// #4 / F: a page whose content.js lacks a building type (stale cache) must not delete those buildings from the cloud
await scenario(async () => { const d1 = await fresh('new1'); const id = await ev(d1.pg, () => __d.NET.me.id);
  await push(d1.pg, `S.level=12; S.q=9; S.objs.push({id:S.nid++, t:'coaster', x:44, y:50, b:99}); S.objs.push({id:S.nid++, t:'dragonlantern', x:50, y:50, b:0});`);
  const has = async () => (await fake.db.query(`select (select count(*) from jsonb_array_elements(coalesce(save->'objs','[]')||coalesce(save->'unk','[]')) o where o->>'t' in ('coaster','dragonlantern'))::int n from public.st_players where id=$1`, [id])).rows[0].n;
  const strip = `Object.defineProperty(window,'SUNNY_CONTENT',{configurable:true,set(v){ for (const k of ['coaster','dragonlantern']) delete v.TYPES[k]; Object.defineProperty(window,'SUNNY_CONTENT',{value:v,writable:true,configurable:true}); }});`;
  const d2 = await player('old2', { init: CLOCK + strip + asUser(id) }); await settle(d2.pg);
  const rev0 = (await cloud(id)).rev;
  ok(await modalKind(d2.pg) === 'stale' && await ev(d2.pg, () => __d.TOWN.stale), '#4 the older page sees newer content and offers to update');
  await ev(d2.pg, async () => { __d.S.coins += 10; __d.touch(); await __d.NET.push(true); });
  ok(await has() === 2 && (await cloud(id)).rev === rev0, '#4 it uploads nothing meanwhile');
  // 更新: here the reloaded page still lacks them (as if they had been taken out of the game): it carries on and keeps them aside
  await Promise.all([d2.pg.waitForEvent('load'), d2.pg.click('[data-act=update]')]); await settle(d2.pg);
  await push(d2.pg, 'S.coins+=10;');
  ok(await modalKind(d2.pg) !== 'stale' && await has() === 2 && await ev(d2.pg, () => __d.S.unk.length) === 2, '#4 after updating it plays on and the unknown buildings stay in the save');
  await reload(d1.pg);
  ok(await ev(d1.pg, () => __d.S.objs.filter(o => ['coaster', 'dragonlantern'].includes(o.t)).length) === 2, '#4 the up-to-date device still has them');
  await d1.ctx.close(); await d2.ctx.close();
});

// #12: help and gifts wait on the server until the cloud copy has them; a lost reply loses nothing and nothing arrives twice
await scenario(async () => { const R = await fresh('inbox'); const id = await ev(R.pg, () => __d.NET.me.id), F = await fresh('sender'); const fid = await ev(F.pg, () => __d.NET.me.id);
  await fake.db.query(`insert into public.st_friends (a,b) values ($1,$2),($2,$1)`, [id, fid]);
  await fake.db.query(`insert into public.st_inbox (to_id, from_id, kind, data) values ($1,$2,'help','{"cat":"house"}'),($1,$2,'help','{"cat":"farm"}'),($1,$2,'gift','{"k":"goods"}')`, [id, fid]);
  const g0 = await ev(R.pg, () => __d.S.gifts.length);
  await R.ctx.route(/\/rpc\/st_(poll|inbox)$/, async r => { await r.fetch(); await r.abort(); });
  await ev(R.pg, () => __d.NET.pull()); await R.ctx.unroute(/\/rpc\/st_(poll|inbox)$/);
  const left = (await fake.db.query('select count(*)::int n from public.st_inbox where to_id=$1', [id])).rows[0].n;
  ok(left === 3, '#12 a lost reply leaves the messages on the server: ' + left);
  await ev(R.pg, () => __d.NET.pull()); await ev(R.pg, () => __d.NET.q);
  const g1 = await ev(R.pg, () => __d.S.gifts.length), left2 = (await fake.db.query('select count(*)::int n from public.st_inbox where to_id=$1', [id])).rows[0].n;
  ok(g1 === g0 + 2 && left2 === 0, '#12 then they arrive once and are deleted after the upload: ' + [g0, g1, left2]);
  await reload(R.pg); await ev(R.pg, () => __d.NET.pull()); await ev(R.pg, () => __d.NET.q);
  ok(await ev(R.pg, () => __d.S.gifts.length) === g1, '#12 nothing twice after a reload');
  // polish: a friend's town keeps shop stars, facility levels, trains and ships
  await push(F.pg, `const sh=S.objs.find(o=>o.t==='station'); sh.open=true; sh.trains=[null,{k:Object.keys(window.SUNNY_CONTENT.TRADES)[0],at:Date.now()+9e5,t0:Date.now()}]; S.objs.push({id:S.nid++,t:'police',x:44,y:50,b:9,lv:2}); S.objs.push({id:S.nid++,t:'icecream',x:47,y:50,b:9,n:30,s:1,e:Date.now()});`);
  await ev(R.pg, fid => __d.NET.visit(fid), fid); await R.pg.waitForFunction(() => __d.VW && !__d.VW.home);
  const vw = await ev(R.pg, () => { const o = t => __d.VW.objs.find(x => x.t === t) || {}; return { st: (o('station').trains || []).length, lv: o('police').lv, n: o('icecream').n }; });
  ok(vw.st === 2 && vw.lv === 2 && vw.n === 30, 'a friend\'s town keeps trains, facility levels and shop stars: ' + JSON.stringify(vw));
  await R.ctx.close(); await F.ctx.close();
});

// a device last played with the old game: its save names no cloud version, so the copy that was played more is kept;
// if both were played on (different action counters went up), the player is asked
await scenario(async () => { const P = await fresh('legacy'); const id = await ev(P.pg, () => __d.NET.me.id);
  await P.ctx.addInitScript(() => { const l = sessionStorage.getItem('legacy'); if (l) { localStorage.setItem('sunnytown.save.v1', l); sessionStorage.removeItem('legacy'); } });
  const legacy = f => ev(P.pg, ([id, f]) => { const s = JSON.parse(JSON.stringify(__d.S)); for (const k of ['rev', 'cts', 'ch', 'syncCh', 'pid', 'unk', 'inboxDone']) delete s[k]; s.uid = id; (new Function('s', f))(s); sessionStorage.setItem('legacy', JSON.stringify(s)); }, [id, f]);
  await push(P.pg, 'S.level=5; S.q=6; S.coins=500; S.stats.rent=10; S.stats.harvest=0;');
  await legacy('s.coins=600; s.stats.rent=20;'); await reload(P.pg);
  ok(await ev(P.pg, () => __d.S.coins) === 600 && (await cloud(id)).coins === 600 && !await asked(P.pg), 'an old-game save played more here is kept and uploaded');
  await push(P.pg, 'S.coins=700; S.stats.rent=30;');
  await legacy('s.coins=650; s.stats.rent=25;'); await reload(P.pg);
  ok(await ev(P.pg, () => __d.S.coins === 700 && __d.readBackup().save.coins === 650) && !await asked(P.pg), 'an old-game save the cloud has gone past is replaced by the cloud copy (and kept as the backup)');
  await push(P.pg, 'S.coins=800; S.stats.rent=40;');
  await legacy('s.coins=750; s.stats.rent=35; s.stats.harvest=10;'); await reload(P.pg);
  ok(await asked(P.pg) && (await cloud(id)).coins === 800, 'both copies played on: the player is asked, nothing is overwritten');
  await P.ctx.close();
});

// #15: sign-in messages and buttons, the sync line in 设置
await scenario(async () => { const P = await fresh('mail'); const other = await fresh('mail2'); const oid = await ev(other.pg, () => __d.NET.me.id); await other.ctx.close();
  await dock(P.pg, 'settings');
  ok((await P.pg.textContent('#syncLine')).includes('已同步'), '#15 settings shows the sync state: ' + await P.pg.textContent('#syncLine'));
  await ev(P.pg, () => { window.__authErr = { message: 'For security purposes, you can only request this after 58 seconds.', status: 429 }; });
  await P.pg.fill('#emLogin', 'a@example.com'); await P.pg.click('[data-act=emailLogin]');
  ok(await P.pg.isDisabled('[data-act=emailLogin]'), '#15 the button is disabled while the request runs');
  await P.pg.click('[data-act=emailLogin]', { force: true }).catch(() => {});
  await P.pg.waitForFunction(() => !__d.NET.authBusy);
  ok(await ev(P.pg, () => window.__authN) === 1 && (await lastToast(P.pg)).includes('请 1 分钟后再试'), '#15 a rate limit says to wait a minute (one request for a double tap): ' + await lastToast(P.pg));
  await ev(P.pg, () => { window.__authErr = { message: 'Signups not allowed for otp', status: 422 }; }); await P.pg.click('[data-act=emailLogin]'); await P.pg.waitForFunction(() => !__d.NET.authBusy);
  ok((await lastToast(P.pg)).includes('还没有注册过'), '#15 an unknown email is named as such');
  await ev(P.pg, oid => { window.__authErr = null; window.__otpUser = oid; }, oid); await P.pg.click('[data-act=emailLogin]'); await P.pg.waitForFunction(() => !__d.NET.authBusy);
  await P.pg.waitForSelector('#emCode'); await P.pg.fill('#emCode', '111111'); await P.pg.click('[data-act=emailCode]'); await P.pg.waitForFunction(() => !__d.NET.authBusy);
  ok((await lastToast(P.pg)).includes('验证码不对'), '#15 a wrong code says so');
  await P.pg.fill('#emCode', '123456'); await P.pg.click('[data-act=emailCode]');
  await P.pg.waitForFunction(oid => __d.NET.me && __d.NET.me.id === oid, oid, { timeout: 15000 });
  ok(JSON.stringify(await ev(P.pg, () => window.__lastAuth)) === `["verify","a@example.com","123456","email"]`, '#15 the 6-digit code from the mail logs in (for links that open in another browser)');
  ok(await ev(P.pg, () => __d.NET.errText({ message: 'permission denied for table x' })) === '服务器出了点问题，稍后再试' && await ev(P.pg, () => __d.NET.errText(new TypeError('Failed to fetch'))) === '网络不太好，稍后再试', 'server errors are not called a bad network');
  await P.ctx.close();
});

// the new game on a backend whose owner has not run supabase/migrations/2026-11-30_sync_safety.sql yet
await scenario(async () => { const OLD = await fake.fakeSupabase(port(8793), path.join(path.dirname(new URL(import.meta.url).pathname), 'schema_before_2026-11-30.sql'));
  const oldBase = `http://localhost:${port(8793)}/`, ocloud = cloudOf(OLD.db);
  const O1 = await fresh('old-a', '', oldBase); const id = await ev(O1.pg, () => __d.NET.me.id);
  ok(await ev(O1.pg, () => __d.NET.mode) === 'old', 'old backend detected from st_me (no rev)');
  await push(O1.pg, 'S.coins=3333; S.level=5; S.q=6;');
  await reload(O1.pg);
  ok((await ocloud(id)).coins === 3333 && await ev(O1.pg, () => __d.S.coins) === 3333 && !await asked(O1.pg), 'old backend: upload and reload');
  // the clock fix works without the migration too
  await ev(O1.pg, () => localStorage.setItem('test.off', String(86400000))); await reload(O1.pg); await push(O1.pg, 'S.coins=4444;');
  await ev(O1.pg, () => localStorage.setItem('test.off', '0')); await reload(O1.pg); await push(O1.pg, 'S.coins=5555;');
  await reload(O1.pg);
  ok((await ocloud(id)).coins === 5555 && await ev(O1.pg, () => __d.S.coins) === 5555, 'old backend: progress after a clock correction is kept');
  const O2 = await fresh('old-b', asUser(id), oldBase);
  ok(await ev(O2.pg, () => __d.S.coins) === 5555, 'old backend: second device adopts');
  await push(O2.pg, 'S.coins=6666;');
  await ev(O1.pg, async () => { document.dispatchEvent(new Event('visibilitychange')); await new Promise(r => setTimeout(r, 1500)); await __d.NET.q; __d.S.coins += 1; __d.touch(); await __d.NET.push(); });
  ok((await ocloud(id)).coins === 6667, 'old backend: the stale tab takes the other device\'s progress first');
  ok(!OLD.rpcLog.some(f => f === 'st_push_rev' || f === 'st_poll' || f === 'st_inbox_ack'), 'old backend: no calls to functions it does not have');
  await O1.ctx.close(); await O2.ctx.close(); OLD.server.close();
});

// ---------- shipped build: no config, service worker, offline ----------
const R = await player('R', { url: base + '/real/', noWait: true });
await R.pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller || false, null, { timeout: 15000 }).catch(() => {});
if (!(await ev(R.pg, () => !!navigator.serviceWorker.controller))) { await R.pg.reload(); await R.pg.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 }); }
ok(await ev(R.pg, () => !!navigator.serviceWorker.controller), 'service worker controls page');
const cached = await ev(R.pg, async () => (await (await caches.open('sunnytown-v2')).keys()).map(r => new URL(r.url).pathname));
ok(['/real/index.html', '/real/content.js', '/real/vendor/supabase.js', '/real/manifest.webmanifest'].every(p => cached.includes(p)), 'shell cached: ' + cached.join(','));
await R.pg.click('[data-act=closeModal]');
await dock(R.pg,'friends');
ok(await ev(R.pg, () => document.querySelectorAll('#sheetBody .row').length === 6 && !document.querySelector('#fcode')), 'no config: only NPC friends, no code box');
await dock(R.pg,'settings');
ok((await R.pg.textContent('#sheetBody')).includes('没有开启联机'), 'no config: settings explains');
ok(await ev(R.pg, () => !document.querySelector('script[src="vendor/supabase.js"]')), 'no config: supabase not loaded');
await R.ctx.setOffline(true);
await R.pg.reload();
await R.pg.waitForSelector('#dock', { timeout: 10000 });
ok(await ev(R.pg, () => document.title === '晴天小镇' && !!document.querySelector('#view') && document.querySelector('#coins').textContent !== ''), 'offline reload works');
const cdp = await R.ctx.newCDPSession(R.pg);
await R.ctx.setOffline(false);
const man = await cdp.send('Page.getAppManifest');
ok(man.errors.length === 0 && man.url.endsWith('manifest.webmanifest'), 'manifest parses: ' + JSON.stringify(man.errors));
const inst = await cdp.send('Page.getInstallabilityErrors').catch(e => ({ installabilityErrors: [{ errorId: 'cdp:' + e.message }] }));
ok(inst.installabilityErrors.length === 0, 'installable: ' + JSON.stringify(inst.installabilityErrors));

ok(errs.length === 0, 'page errors: ' + errs.join(' || '));
console.log(`PASS ${pass} FAIL ${fail}`);
await browser.close(); process.exit(fail ? 1 : 0);
