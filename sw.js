/* 羽球訓練手冊：離線快取 */
const PREFIX = 'badminton-handbook-';
const CACHE = PREFIX + 'ffb95a776a74';
const SHELL = './';
const FILES = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
const PAGES = ["about.html","legal.html","learn/","learn/style.css","learn/rules.html","learn/court.html","learn/grip.html","learn/strokes.html","learn/footwork.html","learn/singles.html","learn/doubles.html","learn/gear.html","learn/injury.html","learn/training.html","learn/hyper.html","learn/safety.html","learn/matchday.html","learn/find.html","learn/manners.html","learn/terms.html"];      // 有就存，缺一頁不影響 App 安裝
const scope = self.registration.scope;                 // 這個 App 所在的資料夾網址，結尾是 /

/* 有些主機會把 index.html 轉址到資料夾網址。帶著「轉址過」標記的回應不能拿來回應頁面導覽，存進快取前重包一次 */
const clean = res => !res.redirected ? Promise.resolve(res) : res.blob().then(b => {
  const h = new Headers(res.headers);
  h.delete('content-encoding'); h.delete('content-length');      // 內容已經解壓過，這兩個標頭不再適用
  return new Response(b, { status: res.status, statusText: res.statusText, headers: h });
});
const store = (c, key, res) => clean(res).then(r => c.put(key, r));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all([SHELL].concat(FILES).map(u => fetch(new Request(u, { cache: 'reload' })).then(res => {
      if (!res.ok) throw new Error(u + ' ' + res.status);
      return store(c, u, res);
    }))).then(() => Promise.all(PAGES.map(u => fetch(new Request(u, { cache: 'reload' })).then(res => (res.ok ? store(c, u, res) : null)).catch(() => {})))))
    .then(() => self.skipWaiting()));
});

/* 3D 示範影片和封面：看過就存起來，下次和離線都從這裡播（不跟著版本清掉）。
   影片播放會送分段請求（Range），從快取回應時要自己切出那一段，iPhone 才播得出來 */
const MEDIA = 'badminton-media-v6', MEDIA_MAX = 220;   // 影片重新產生時改版號，舊的那一份在 activate 時清掉
const isMedia = f => /^mo3d\/[a-z0-9_]+\.(mp4|webm|jpg)$/.test(f);
/* 預錄語音：下載過就留著，換一套聲音（資料夾改名）時才清掉舊的 */
const VOICE = 'badminton-voice-none';
const isVoice = f => /^voice\/[a-z0-9]+\/[a-z0-9]+\.mp3$/.test(f);
const ranged = (req, res) => {
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m) return Promise.resolve(res);
  return res.blob().then(b => {
    const a = +m[1], z = m[2] ? Math.min(+m[2], b.size - 1) : b.size - 1;
    if (a >= b.size || a > z) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + b.size } });
    return new Response(b.slice(a, z + 1, res.headers.get('content-type') || ''), { status: 206, statusText: 'Partial Content', headers: {
      'Content-Type': res.headers.get('content-type') || '', 'Content-Range': 'bytes ' + a + '-' + z + '/' + b.size, 'Content-Length': String(z - a + 1), 'Accept-Ranges': 'bytes' } });
  });
};
const trim = c => c.keys().then(ks => (ks.length > MEDIA_MAX ? Promise.all(ks.slice(0, ks.length - MEDIA_MAX).map(k => c.delete(k))) : null));
const media = (req, file, name) => caches.open(name || MEDIA).then(c => c.match(file).then(hit => {
  if (hit) return ranged(req, hit);
  return fetch(new Request(req.url, { credentials: 'same-origin' })).then(res => {
    if (!res.ok || res.status !== 200) return res;
    return c.put(file, res.clone()).then(() => (name ? null : trim(c))).catch(() => {}).then(() => ranged(req, res));
  });
}));

self.addEventListener('activate', e => {
  /* 只清這個 App 自己的舊快取；同一個網域上如果還有別的 App，它們的快取不能動 */
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => (k.startsWith(PREFIX) && k !== CACHE) || (k.startsWith('badminton-media-') && k !== MEDIA) || (k.startsWith('badminton-voice-') && k !== VOICE)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(scope)) return;
  const file = req.url.slice(scope.length).split(/[?#]/)[0];
  if (isMedia(file)) { e.respondWith(media(req, file).catch(() => fetch(req))); return; }
  if (isVoice(file)) { e.respondWith(media(req, file, VOICE).catch(() => fetch(req))); return; }
  const shell = file === '' || file === 'index.html';
  const page = file === 'learn/index.html' ? 'learn/' : file;
  if (!shell && !FILES.includes(file) && !PAGES.includes(page)) return;         // 不是這個 App 的檔案：交還給瀏覽器
  const key = shell ? SHELL : page;
  e.respondWith(caches.open(CACHE).then(c => c.match(key).then(hit => {
    if (hit) {
      /* 先回快取，背景更新 */
      e.waitUntil(fetch(new Request(key, { cache: 'no-cache' })).then(res => (res.ok ? store(c, key, res) : null)).catch(() => {}));
      return hit;
    }
    return fetch(req).then(res => {
      if (res.ok && res.type === 'basic') store(c, key, res.clone()).catch(() => {});
      return res;
    });
  })));
});
