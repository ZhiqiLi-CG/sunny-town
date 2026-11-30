// 晴天小镇 service worker：打开过一次之后，没网也能玩。
// 本站文件走「网络优先、断网用缓存」，所以发布新版本后联网打开就是最新的；
// 字体走缓存优先；其他请求（联机用的 Supabase 接口）不经过缓存。
const CACHE = 'sunnytown-v2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'config.js', 'content.js', 'vendor/supabase.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && url.pathname.includes('/media/')) return;   // videos: straight from the network, never cached
  if (url.origin === self.location.origin) e.respondWith(networkFirst(req));
  else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(cacheFirst(req));
});

// 联网时每个文件都向服务器确认一次（no-cache：没变就是 304，很快）。GitHub Pages 给文件 10 分钟的浏览器缓存，
// 不这样做的话，发布后的几分钟里 index.html 和 content.js 可能一新一旧。
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req.mode === 'navigate' ? req : new Request(req, { cache: 'no-cache' }));
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') return cache.match('index.html');
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
    return res;
  } catch (err) {
    // 第一次打开时字体还没缓存、又断了网：给一张空样式表，页面退回系统字体，不报错
    if (req.destination === 'style') return new Response('', { headers: { 'content-type': 'text/css' } });
    throw err;
  }
}
