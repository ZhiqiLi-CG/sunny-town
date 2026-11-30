// Two players through the real UI against a fake Supabase (PGlite running the real schema): friends, visits, help, gifts,
// cloud save; then the shipped build with no config: offline play, service worker, installability.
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
  pg.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_INTERNET_DISCONNECTED|fonts/.test(m.text())) errs.push(`${name} console: ${m.text()}`); });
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
