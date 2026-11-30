// Test server: static game files + a fake Supabase (auth stub + rpc over PGlite running the real schema.sql).
// Importing it starts the default server on port(8791) with the current schema; fakeSupabase(port, schemaFile) starts another
// one, e.g. with tests/schema_before_2026-11-30.sql to play the part of a backend whose owner has not run the migration yet.
import http from 'http'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
import { PGlite } from '@electric-sql/pglite';
import { ROOT, port } from './lib.mjs';
const MOCK = `window.SUNNY_CONFIG={supabaseUrl:location.origin,supabaseKey:'test'};
window.supabase={createClient(){ const K='mock.uid', ses=id=>({user:{id,is_anonymous:true,email:localStorage.getItem('mock.email')||null}});
 return {auth:{
   async getSession(){ const id=localStorage.getItem(K); return {data:{session:id?ses(id):null}}; },
   async signInAnonymously(){ const r=await (await fetch('/signup',{method:'POST'})).json(); localStorage.setItem(K,r.id); return {data:{session:ses(r.id)},error:null}; },
   onAuthStateChange(f){ window.__authCb=f; return {data:{subscription:{unsubscribe(){}}}}; },
   async signOut(o){ window.__lastAuth=['signOut',o&&o.scope]; localStorage.removeItem(K); localStorage.removeItem('mock.email'); return {error:null}; },
   async updateUser(a){ window.__lastAuth=['updateUser',a.email]; window.__authN=(window.__authN||0)+1; await new Promise(r=>setTimeout(r,300)); return {error:window.__authErr||null}; },
   async signInWithOtp(a){ window.__lastAuth=['otp',a.email]; window.__authN=(window.__authN||0)+1; await new Promise(r=>setTimeout(r,300)); return {error:window.__authErr||null}; },
   async verifyOtp(a){ window.__lastAuth=['verify',a.email,a.token,a.type];
     if (window.__otpUser && a.token==='123456'){ const id=window.__otpUser; localStorage.setItem(K,id); setTimeout(()=>window.__authCb&&window.__authCb('SIGNED_IN',ses(id)),0); return {data:{session:ses(id)},error:null}; }
     return {data:{},error:{message:'Token has expired or is invalid',status:403,code:'otp_expired'}}; } },
  async rpc(fn,args){ await new Promise(r=>setTimeout(r,250)); const r=await fetch('/rpc/'+fn,{method:'POST',headers:{'content-type':'application/json','x-uid':localStorage.getItem(K)},body:JSON.stringify(args||{})}); return r.json(); } }; }};`;
export const HOOK = `window.__d={get S(){return S}, set S(v){S=v}, get VW(){return VW}, get sheetKind(){return sheetKind}, get modalCur(){return typeof modalCur!=="undefined"?modalCur:null}, get modalQ(){return typeof modalQ!=="undefined"?modalQ:[]}, ...(typeof NET!=="undefined"?{NET}:{}), ...(typeof TAB!=="undefined"?{TAB}:{}), ...(typeof TOWN!=="undefined"?{TOWN}:{}), ...(typeof helpNeighbor!=="undefined"?{helpNeighbor}:{}), ...(typeof nbHelp!=="undefined"?{nbHelp}:{}), ...(typeof TYPES!=="undefined"?{TYPES}:{}), ...(typeof visit!=="undefined"?{visit}:{}), ...(typeof goHome!=="undefined"?{goHome}:{}), ...(typeof openSheet!=="undefined"?{openSheet}:{}), ...(typeof renderSheet!=="undefined"?{renderSheet}:{}), ...(typeof closeModal!=="undefined"?{closeModal}:{}), ...(typeof dailyGifts!=="undefined"?{dailyGifts}:{}), ...(typeof bootWorld!=="undefined"?{bootWorld}:{}), ...(typeof save!=="undefined"?{save}:{}), ...(typeof touch!=="undefined"?{touch}:{}), ...(typeof addXP!=="undefined"?{addXP}:{}), ...(typeof xpNeed!=="undefined"?{xpNeed}:{}), ...(typeof migrate!=="undefined"?{migrate}:{}), ...(typeof unknownKeys!=="undefined"?{unknownKeys}:{}), ...(typeof encodeSave!=="undefined"?{encodeSave}:{}), ...(typeof encodeSaveZ!=="undefined"?{encodeSaveZ}:{}), ...(typeof readBackup!=="undefined"?{readBackup}:{}), ...(typeof today!=="undefined"?{today}:{}), ...(typeof wheelReady!=="undefined"?{wheelReady}:{}), ...(typeof openWheel!=="undefined"?{openWheel}:{}), ...(typeof cleanObjs!=="undefined"?{cleanObjs}:{}), ...(typeof nbWorlds!=="undefined"?{nbWorlds}:{}), ...(typeof interact!=="undefined"?{interact}:{})};\nstart();\n`;   // (guarded: the same tests can run against an older build)
const types = {'.css':'text/css','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, {'content-type': type, 'cache-control': 'no-store'}); res.end(body); };

export async function fakeSupabase(listenPort, schemaFile) {
  const db = new PGlite(), rpcLog = [];
  await db.exec(fs.readFileSync(new URL('./supa_stub.sql', import.meta.url), 'utf8'));
  await db.exec(fs.readFileSync(schemaFile, 'utf8'));
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
    try {
      if (req.method === 'POST' && p === '/signup') { const id = crypto.randomUUID(); await db.query('insert into auth.users values ($1)', [id]); return send(res, 200, JSON.stringify({id})); }
      if (req.method === 'POST' && p.startsWith('/rpc/')) {
        const fn = p.slice(5); if (!/^st_\w+$/.test(fn)) return send(res, 400, '{}');
        rpcLog.push(fn);
        let body = ''; for await (const c of req) body += c;
        const args = JSON.parse(body || '{}'); const keys = Object.keys(args).filter(k => /^p_\w+$/.test(k));
        const vals = keys.map(k => args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]);
        const uid = req.headers['x-uid'];
        // like PostgREST: a function that is not there (yet) is PGRST202
        const has = (await db.query('select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname=$1 and p.proname=$2', ['public', fn])).rows.length;
        if (!has) return send(res, 200, JSON.stringify({data: null, error: {code: 'PGRST202', message: `Could not find the function public.${fn} in the schema cache`}}));
        try {
          const out = await db.transaction(async tx => {
            await tx.exec('set local role authenticated');
            await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [uid || '']);
            const r = await tx.query(`select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as v`, vals);
            return r.rows[0].v;
          });
          return send(res, 200, JSON.stringify({data: out === undefined ? null : out, error: null}));
        } catch (e) { return send(res, 200, JSON.stringify({data: null, error: {message: e.message}})); }
      }
      // /real/* serves the shipped files untouched; everything else is the test build with the fake backend
      let real = false; if (p.startsWith('/real/')) { real = true; p = p.slice(5); if (p === '/config.js') return send(res, 200, 'window.SUNNY_CONFIG={supabaseUrl:"",supabaseKey:""};', types['.js']); }
      if (p === '/') p = '/index.html';
      if (!real && p === '/config.js') return send(res, 200, MOCK, types['.js']);
      if (!real && p === '/index.html') { const s = fs.readFileSync(ROOT + '/index.html', 'utf8').replace('\nstart();\n', '\n' + HOOK); return send(res, 200, s, types['.html']); }
      const f = path.join(ROOT, path.normalize(p));
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(res, 404, 'nf', 'text/plain');
      return send(res, 200, fs.readFileSync(f), types[path.extname(f)] || 'application/octet-stream');
    } catch (e) { console.error(e); send(res, 500, String(e), 'text/plain'); }
  });
  await new Promise(ok => server.listen(listenPort, ok));
  console.log('listening', listenPort);
  return { db, rpcLog, server };
}
const main = await fakeSupabase(port(8791), path.join(ROOT, 'supabase', 'schema.sql'));
export const db = main.db, rpcLog = main.rpcLog;
