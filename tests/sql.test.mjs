// Online backend: runs supabase/schema.sql in PGlite (Postgres in WASM) with Supabase-like roles and checks every st_* function.
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
const db = new PGlite();
await db.exec(fs.readFileSync(new URL('./supa_stub.sql', import.meta.url),'utf8'));
const schema = fs.readFileSync(new URL('../supabase/schema.sql', import.meta.url),'utf8');
await db.exec(schema);
await db.exec(schema); // idempotent re-run
const A='11111111-1111-1111-1111-111111111111', B='22222222-2222-2222-2222-222222222222', C='33333333-3333-3333-3333-333333333333';
await db.exec(`insert into auth.users values ('${A}'),('${B}'),('${C}')`);
let pass=0, fail=0;
const ok=(c,m)=>{ if(c){pass++;} else {fail++; console.log('FAIL', m);} };
async function as(uid, sql, params=[]){
  return db.transaction(async tx=>{
    if (uid==='anon'){ await tx.exec(`set local role anon`); }
    else { await tx.exec(`set local role authenticated`); await tx.query(`select set_config('request.jwt.claim.sub',$1,true)`,[uid]); }
    const r = await tx.query(sql, params); return r.rows;
  });
}
async function err(uid, sql, params=[]){ try{ await as(uid,sql,params); return null; }catch(e){ return e.message; } }
const one=async(uid,sql,p)=>Object.values((await as(uid,sql,p))[0])[0];

// permissions
ok((await err(A,'select * from public.st_players'))?.includes('permission denied'), 'direct table read blocked');
ok((await err(A,'select public.st_uid()'))?.includes('permission denied'), 'helper not callable');
ok((await err('anon','select public.st_me()'))?.includes('permission denied'), 'anon cannot call');
ok((await err(A,"insert into public.st_inbox(to_id,kind) values ('"+B+"','gift')"))?.includes('permission denied'), 'direct inbox insert blocked');
// me
const ma=await one(A,'select public.st_me()'); const mb=await one(B,'select public.st_me()'); const mc=await one(C,'select public.st_me()');
ok(/^[A-HJ-NP-Z2-9]{6}$/.test(ma.code) && ma.code!==mb.code, 'codes '+ma.code+' '+mb.code);
ok((await one(A,'select public.st_me()')).code===ma.code, 'me stable');
ok(ma.has_save===false, 'no save yet');
ok((await err(A,"select public.st_set_name('','x')"))?.includes('bad_name'), 'empty name rejected');
await as(A,"select public.st_set_name($1,$2)",['小A','苹果镇']); await as(B,"select public.st_set_name($1,$2)",['小B','香蕉村']);
// push
ok(await one(A,'select public.st_push($1,$2,3,40,1)',[JSON.stringify({objs:[{id:1,t:'road',x:1,y:1}],owned:[true]}),1000])===true,'push ok');
ok(await one(A,'select public.st_push($1,$2,3,40,1)',[JSON.stringify({objs:[],owned:[]}),500])===false,'stale push rejected');
ok((await err(A,'select public.st_push($1,$2,3,40,1)',['[1,2]',2000]))?.includes('bad_save'),'non-object save rejected');
await as(B,'select public.st_push($1,$2,7,300,2)',[JSON.stringify({objs:[],owned:[]}),1000]);
const ta=await one(B,'select public.st_town($1)',[A]);
ok(ta.mayor==='小A' && ta.save.objs.length===1 && ta.friend===false, 'read other town');
// discover
const dis=await one(A,'select public.st_discover()'); ok(dis.length===1 && dis[0].id===B && dis[0].code===mb.code, 'discover B only (C has no name/save)');
// friends
ok((await err(A,'select public.st_add_friend($1)',[ma.code]))?.includes('own_code'),'own code');
ok((await err(A,'select public.st_add_friend($1)',['ZZZZZZ']))?.includes('code_not_found'),'bad code');
ok((await err(A,'select public.st_help($1,$2)',[B,'house']))?.includes('not_friend'),'help needs friendship');
const fb=await one(A,'select public.st_add_friend($1)',[mb.code.toLowerCase()+' ']); ok(fb.id===B,'add by code (case/space-insensitive)');
await as(A,'select public.st_add_friend($1)',[mb.code]); // repeat is harmless
ok((await one(B,'select public.st_friends()')).map(f=>f.id).join()===A,'mutual friendship');
ok((await one(A,'select public.st_discover()')).length===0,'discover excludes friends');
// help limit
const rem=[]; for (let i=0;i<6;i++) rem.push(await one(A,'select public.st_help($1,$2)',[B,'farm']));
ok(rem.join()==='4,3,2,1,0,-1','help countdown '+rem.join());
ok((await err(A,'select public.st_help($1,$2)',[B,'road']))?.includes('bad_cat'),'bad cat');
ok((await one(A,'select public.st_friends()'))[0].helps===5,'friends shows helps');
// gifts
ok(await one(A,'select public.st_gift($1,$2,$3)',[B,'item','sakura'])===true,'gift ok');
ok(await one(A,'select public.st_gift($1,$2,$3)',[B,'coins',null])===false,'second gift same day rejected');
ok((await err(B,'select public.st_gift($1,$2,$3)',[A,'item','stadium']))?.includes('bad_gift'),'bad item');
ok((await err(B,'select public.st_gift($1,$2,$3)',[A,'diamonds',null]))?.includes('bad_gift'),'bad kind');
ok((await one(A,'select public.st_friends()'))[0].gifted===true,'friends shows gifted');
// inbox
const ib=await one(B,'select public.st_inbox()');
ok(ib.length===6 && ib.filter(m=>m.kind==='help').length===5 && ib[5].data.it==='sakura' && ib[0].mayor==='小A','inbox contents');
ok((await one(B,'select public.st_inbox()')).length===0,'inbox emptied');
ok((await one(A,'select public.st_inbox()')).length===0,'A inbox empty');
// remove friend
await as(B,'select public.st_remove_friend($1)',[A]);
ok((await one(A,'select public.st_friends()')).length===0 && (await one(B,'select public.st_friends()')).length===0,'unfriend both ways');
// feedback: kept server-side, never readable from the browser, 10 a day per player
ok(await one(A,"select public.st_send_feedback('idea',$1,'a@b.c',$2)",['  多加一些海边的建筑  ',JSON.stringify({lv:5})])===true,'feedback sent');
ok((await err(A,"select public.st_send_feedback('nope','hello')"))?.includes('bad_kind'),'feedback kind checked');
ok((await err(A,"select public.st_send_feedback('bug',' x ')"))?.includes('too_short'),'empty feedback rejected');
ok((await err(A,'select * from public.st_feedback'))?.includes('permission denied'),'feedback table not readable');
ok((await err('anon',"select public.st_send_feedback('idea','hello')"))?.includes('permission denied'),'anon cannot send feedback');
await one(B,"select public.st_send_feedback('art',$1,'',$2)",['x'.repeat(3000),JSON.stringify({big:'y'.repeat(3000)})]);
{ const r=(await db.query(`select body, contact, info from public.st_feedback where player='${A}'`)).rows[0], rb=(await db.query(`select body, info from public.st_feedback where player='${B}'`)).rows[0];
  ok(r.body==='多加一些海边的建筑' && r.contact==='a@b.c' && r.info.lv===5, 'feedback stored trimmed: '+JSON.stringify(r));
  ok(rb.body.length===1000 && JSON.stringify(rb.info)==='{}', 'long feedback cut, oversized info dropped'); }
for (let i=0;i<9;i++) await one(A,"select public.st_send_feedback('other',$1)",['第'+i+'条']);
ok(await one(A,"select public.st_send_feedback('other','再来一条')")===false,'11th feedback in a day refused');
// help that names the building (st_help_at): shares the daily count with st_help; old clients' st_help still works
await as(A,'select public.st_add_friend($1)',[mb.code]);
ok((await err(C,'select public.st_help_at($1,$2,$3)',[A,'farm',3]))?.includes('not_friend'),'help_at needs friendship');
ok((await err('anon','select public.st_help_at($1,$2,$3)',[A,'farm',3]))?.includes('permission denied'),'anon cannot help_at');
ok((await err(B,'select public.st_help_at($1,$2,$3)',[A,'road',3]))?.includes('bad_cat'),'help_at bad cat');
ok((await err(B,'select public.st_help_at($1,$2,$3)',[A,'farm',0]))?.includes('bad_obj') && (await err(B,'select public.st_help_at($1,$2,null)',[A,'farm']))?.includes('bad_obj'),'help_at needs a building id');
{ const r=[await one(B,'select public.st_help_at($1,$2,$3)',[A,'farm',12]), await one(B,'select public.st_help($1,$2)',[A,'house'])];
  for (const o of [7,8,9,10]) r.push(await one(B,'select public.st_help_at($1,$2,$3)',[A,'shop',o]));
  ok(r.join()==='4,3,2,1,0,-1','help_at and help share the 5 a day: '+r.join());
  const ib=(await one(A,'select public.st_inbox()')).filter(m=>m.kind==='help');
  ok(ib.length===5 && JSON.stringify(ib.map(m=>m.data))==='[{"o":12,"cat":"farm"},{"cat":"house"},{"o":7,"cat":"shop"},{"o":8,"cat":"shop"},{"o":9,"cat":"shop"}]' && ib.every(m=>m.from===B && m.mayor==='小B'),
     'inbox: help_at carries the building, help does not: '+JSON.stringify(ib.map(m=>m.data))); }
// the migration file: re-runnable on the full schema, the same SQL as schema.sql's block, and it upgrades an old backend
{ const mig=fs.readFileSync(new URL('../supabase/migrations/2026-11-30_help_tokens.sql', import.meta.url),'utf8');
  const BLOCK=/-- >>> 好友帮忙留在建筑上[^\n]*\n([\s\S]*?)-- <<< 好友帮忙留在建筑上\n/, blk=schema.match(BLOCK);
  const sqlOnly=s=>s.split('\n').filter(l=>!/^\s*--/.test(l) && !/^notify /.test(l)).join('\n').replace(/\s+/g,' ').trim();
  ok(blk && sqlOnly(blk[1])===sqlOnly(mig),'schema.sql block = migration file');
  { const r=await db.exec(mig).then(()=>db.exec(mig)).then(()=>true,e=>e.message); ok(r===true,'migration re-runs on the new schema: '+r); }
  const old=new PGlite(); await old.exec(fs.readFileSync(new URL('./supa_stub.sql', import.meta.url),'utf8')); await old.exec(schema.replace(BLOCK,''));
  await old.exec(`insert into auth.users values ('${A}'),('${B}')`);
  const asOld=(uid,sql,p=[])=>old.transaction(async tx=>{ await tx.exec('set local role authenticated'); await tx.query(`select set_config('request.jwt.claim.sub',$1,true)`,[uid]); return Object.values((await tx.query(sql,p)).rows[0]||{})[0]; });
  await asOld(A,'select public.st_me()'); const cb=await asOld(B,'select public.st_me()'); await asOld(A,'select public.st_add_friend($1)',[cb.code]);
  const miss=await asOld(A,'select public.st_help_at($1,$2,$3)',[B,'farm',5]).then(()=>'',e=>e.message);
  ok(/st_help_at.*does not exist/.test(miss),'old backend has no st_help_at: '+miss);
  ok(await asOld(A,'select public.st_help($1,$2)',[B,'farm'])===4,'old backend: st_help');
  await old.exec(mig); await old.exec(mig);
  ok(await asOld(A,'select public.st_help_at($1,$2,$3)',[B,'farm',5])===3 && await asOld(A,'select public.st_help($1,$2)',[B,'farm'])===2,'after the migration: st_help_at and st_help, one count');
  const ib=await asOld(B,'select public.st_inbox()');
  ok(JSON.stringify(ib.map(m=>m.data))==='[{"cat":"farm"},{"o":5,"cat":"farm"},{"cat":"farm"}]','old backend inbox after the migration: '+JSON.stringify(ib.map(m=>m.data)));
  await old.close(); }
// cascade on user delete
await db.exec(`delete from auth.users where id='${C}'`);
ok((await db.query(`select count(*)::int n from public.st_players where id='${C}'`)).rows[0].n===0,'cascade delete');
console.log(`PASS ${pass} FAIL ${fail}`);
process.exit(fail ? 1 : 0);
