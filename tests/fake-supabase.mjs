// Test server: static game files + a fake Supabase (auth stub + rpc over PGlite running the real schema.sql)
import http from 'http'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
import { PGlite } from '@electric-sql/pglite';
import { ROOT, port } from './lib.mjs';
const PORT = port(8791);
export const db = new PGlite();
await db.exec(fs.readFileSync(new URL('./supa_stub.sql', import.meta.url), 'utf8'));
await db.exec(fs.readFileSync(path.join(ROOT, 'supabase', 'schema.sql'), 'utf8'));
const MOCK = `window.SUNNY_CONFIG={supabaseUrl:location.origin,supabaseKey:'test'};
window.supabase={createClient(){ const K='mock.uid', ses=id=>({user:{id,is_anonymous:true,email:null}});
 return {auth:{
   async getSession(){ const id=localStorage.getItem(K); return {data:{session:id?ses(id):null}}; },
   async signInAnonymously(){ const r=await (await fetch('/signup',{method:'POST'})).json(); localStorage.setItem(K,r.id); return {data:{session:ses(r.id)},error:null}; },
   onAuthStateChange(){ return {data:{subscription:{unsubscribe(){}}}}; },
   async updateUser(a){ window.__lastAuth=['updateUser',a.email]; return {error:null}; },
   async signInWithOtp(a){ window.__lastAuth=['otp',a.email]; return {error:null}; } },
  async rpc(fn,args){ await new Promise(r=>setTimeout(r,250)); const r=await fetch('/rpc/'+fn,{method:'POST',headers:{'content-type':'application/json','x-uid':localStorage.getItem(K)},body:JSON.stringify(args||{})}); return r.json(); } }; }};`;
const HOOK = "window.__d={get S(){return S}, set S(v){S=v}, NET, get VW(){return VW}, helpNeighbor, nbHelp, TYPES, visit, goHome, openSheet, renderSheet, get sheetKind(){return sheetKind}, closeModal, dailyGifts, bootWorld, save, addXP, xpNeed, interact};\nstart();\n";
const types = {'.css':'text/css','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, {'content-type': type, 'cache-control': 'no-store'}); res.end(body); };
export const rpcLog = [];
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
  try {
    if (req.method === 'POST' && p === '/signup') { const id = crypto.randomUUID(); await db.query('insert into auth.users values ($1)', [id]); return send(res, 200, JSON.stringify({id})); }
    if (req.method === 'POST' && p.startsWith('/rpc/')) {
      const fn = p.slice(5); if (!/^st_\w+$/.test(fn)) return send(res, 400, '{}');
      let body = ''; for await (const c of req) body += c;
      const args = JSON.parse(body || '{}'); const keys = Object.keys(args).filter(k => /^p_\w+$/.test(k));
      const vals = keys.map(k => args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]);
      const uid = req.headers['x-uid'];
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
}).listen(PORT, () => console.log('listening', PORT));
