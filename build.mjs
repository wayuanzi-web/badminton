// 把 src/ 的原始檔組成兩個版本：
//   out/site/        可獨立使用的網頁 App（index.html、manifest.webmanifest、sw.js、_headers）
//   out/artifact/    發布成 Claude Artifact 用的片段
// 上線：node build.mjs --site .   把網頁 App 複製到 repo 根目錄，GitHub Pages 從那裡發布
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');
/* 公開網址：連結預覽圖（og:image）要寫完整網址。取自 --url，沒給就用 package.json 的 homepage */
const arg = name => { const i = process.argv.indexOf(name); return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : null; };
let BASE = arg('--url') || '';
if (!BASE) { try { BASE = JSON.parse(rd('package.json')).homepage || ''; } catch (e) { BASE = ''; } }
if (BASE && !BASE.endsWith('/')) BASE += '/';
const TITLE = '羽球訓練手冊';
const SHORT = '羽球手冊';              // 手機主畫面圖示下方的名字，太長會被截斷
const DESC = '羽球 12 週訓練計畫、日常菜單、規則與技術知識、計時與計分工具。資料只存在你的裝置。';

/* 1. 資料檢查 */
const dataFiles = ['src/data-ex.js', 'src/data-anat3d.js', 'src/data-anat.js', 'src/data-video.js', 'src/data-plan.js', 'src/data-learn.js', 'src/logic.js', 'src/data-hyper.js', 'src/data-motion.js', 'src/data-parts.js', 'src/data-mo3d.js', 'src/game.js', 'src/data-voice.js', 'src/guide.js', 'src/guide-plan.js'];
const ctx = vm.createContext({ console });
dataFiles.forEach(f => vm.runInContext(rd(f), ctx, { filename: f }));
const errs = vm.runInContext('validateData().concat(validateGame(), validateAnat(), validateVideo(), validateHyper(), validateMotion(), validateMotionEq(), validateParts(), validateMo3d())', ctx);
if (errs.length) { console.error('資料檢查失敗：\n' + [...errs].join('\n')); process.exit(1); }

/* 2. 字型（數字用的窄體，內嵌後離線也能用） */
const face = w => '@font-face{font-family:"Barlow Condensed";font-style:normal;font-weight:' + w + ';font-display:swap;src:url(data:font/woff2;base64,' +
  fs.readFileSync(path.join(root, 'build/fonts/bc-' + w + '.woff2')).toString('base64') + ') format("woff2")}';
const css = '/* 數字字型：Barlow Condensed（子集），© The Barlow Project Authors，SIL Open Font License 1.1 */\n' + face(600) + '\n' + face(700) + '\n' + rd('src/styles.css');

/* 3. 程式 */
const jsFiles = [...dataFiles, 'src/app-core.js', 'src/app-anat.js', 'src/app-motion.js', 'src/app-views.js', 'src/app-game.js', 'src/app-tools.js', 'src/app-guide.js', 'src/app-coach.js', 'src/app-hyper.js', 'src/app-onboard.js', 'src/app-share.js', 'src/app-terms.js', 'src/app-main.js'];
/* 匿名瀏覽統計（Cloudflare Web Analytics）：analytics.json 有 cfToken 才開，只在獨立版網站 */
let CF_TOKEN = '';
try { CF_TOKEN = String(JSON.parse(rd('analytics.json')).cfToken || ''); } catch (e) { CF_TOKEN = ''; }
if (CF_TOKEN && !/^[0-9a-f]{32}$/.test(CF_TOKEN)) { console.error('analytics.json 的 cfToken 格式不對（應為 32 個 0-9a-f）'); process.exit(1); }
const js = standalone => '(function(){\n"use strict";\nconst STANDALONE = ' + standalone + ';\nconst ANALYTICS = ' + !!(standalone && CF_TOKEN) + ';\n' + jsFiles.map(f => rd(f)).join('\n') + '\n})();';
for (const bad of ['</script', '<!--']) if (js(false).includes(bad)) { console.error('程式中不可出現 ' + bad); process.exit(1); }
try { new vm.Script(js(false), { filename: 'bundle.js' }); new vm.Script(js(true), { filename: 'bundle.js' }); }
catch (e) { console.error('程式語法檢查失敗：' + e.message); process.exit(1); }
const body = rd('src/body.html');

/* 4. Artifact 版（不含 doctype/html/head/body，發布時會自動包起來） */
const artifact = '<title>' + TITLE + '</title>\n<style>\n' + css + '\n</style>\n' + body + '\n<script>\n' + js(false) + '\n</script>\n';
fs.mkdirSync(path.join(root, 'out/artifact'), { recursive: true });
fs.writeFileSync(path.join(root, 'out/artifact/badminton-handbook.html'), artifact);

/* 5. 獨立版 */
const CF_JS = 'https://static.cloudflareinsights.com', CF_API = 'https://cloudflareinsights.com';
const CSP = "default-src 'none'; script-src 'unsafe-inline'" + (CF_TOKEN ? ' ' + CF_JS : '') + "; style-src 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; font-src data:; manifest-src 'self'; worker-src 'self'; connect-src 'self'" + (CF_TOKEN ? ' ' + CF_API : '') + "; base-uri 'none'; form-action 'none'";
const beacon = CF_TOKEN ? '<script type="module" src="' + CF_JS + '/beacon.min.js" data-cf-beacon=\'{"token": "' + CF_TOKEN + '", "spa": false}\'></script>\n' : '';
const OG_DESC = '12 週訓練計畫、每日課表、訓練菜單、計時與計分板。不用註冊，點開就能用。';
const iconSvg = rd('src/icon.svg');
const favicon = 'data:image/svg+xml,' + encodeURIComponent(iconSvg.replace(/\s+/g, ' '));
const reset = ':root{color-scheme:light;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}img{max-width:100%}[hidden]{display:none!important}';
const site = '<!doctype html>\n<html lang="zh-Hant-TW">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' +
  '<title>' + TITLE + '</title>\n<meta name="description" content="' + DESC + '">\n' +
  '<meta name="theme-color" content="#f2f5f1" media="(prefers-color-scheme: light)">\n<meta name="theme-color" content="#0d1411" media="(prefers-color-scheme: dark)">\n' +
  (BASE ? '<link rel="canonical" href="' + BASE + '">\n' : '') +   // 開放搜尋引擎收錄
  /* 頁面只能載入和連線到自己的網址（GitHub Pages 不能設定標頭，所以寫在頁面裡）；連出去的連結不帶來源網址 */
  '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">\n<meta name="referrer" content="no-referrer">\n' +
  '<meta property="og:type" content="website">\n<meta property="og:title" content="' + TITLE + '">\n<meta property="og:description" content="' + OG_DESC + '">\n' +
  (BASE ? '<meta property="og:url" content="' + BASE + '">\n<meta property="og:image" content="' + BASE + 'og.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n' : '') +
  '<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="' + SHORT + '">\n' +
  '<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="' + favicon + '">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n' +
  '<style>' + reset + '</style>\n<style>\n' + css + '\n</style>\n</head>\n<body>\n' + body + '\n<script>\n' + js(true) + '\n</script>\n' + beacon + '</body>\n</html>\n';
const siteDir = path.join(root, 'out/site');
fs.mkdirSync(siteDir, { recursive: true });
fs.writeFileSync(path.join(siteDir, 'index.html'), site);

/* 搜尋引擎找得到的知識文章：每個主題一頁靜態網頁，加一頁目錄和 sitemap.xml */
const lctx = vm.createContext({ console });
vm.runInContext('Date.now = () => 0;', lctx);                    // 依日期切換的字（計分制表頭）固定成切換前的寫法，建置結果才會每次相同
vm.runInContext(rd('src/data-learn.js'), lctx, { filename: 'src/data-learn.js' });
const coreSrc = rd('src/app-core.js');
const pick = (a, b) => coreSrc.slice(coreSrc.indexOf(a), coreSrc.indexOf(b));
vm.runInContext(coreSrc.match(/^const esc = .*$/m)[0] + '\n' + pick('function courtDiagram()', '/* ---------- 對話面板'), lctx, { filename: 'learn-helpers' });
const LEARN_PAGES = vm.runInContext('LEARN.map(t => ({ id: t.id, n: t.n, sub: t.sub, html: learnHTML(t.html) }))', lctx)
  .map(p => ({ ...p, html: p.html.replace('21 分制（現行）', '21 分制（到 2027/1/3）') }));
const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const escA = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const CF_BEACON = beacon;
const learnCsp = "default-src 'none'; style-src 'self'; img-src 'self' data:" + (CF_TOKEN ? "; script-src " + CF_JS + "; connect-src " + CF_API : '') + "; base-uri 'none'; form-action 'none'";
const learnHead = (title, desc, url) => '<!doctype html>\n<html lang="zh-Hant-TW">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
  '<title>' + escA(title) + '</title>\n<meta name="description" content="' + escA(desc) + '">\n' +
  (BASE ? '<link rel="canonical" href="' + BASE + url + '">\n<meta property="og:url" content="' + BASE + url + '">\n<meta property="og:image" content="' + BASE + 'og.png">\n' : '') +
  '<meta property="og:type" content="article">\n<meta property="og:title" content="' + escA(title) + '">\n<meta property="og:description" content="' + escA(desc) + '">\n' +
  '<meta http-equiv="Content-Security-Policy" content="' + learnCsp + '">\n<meta name="referrer" content="no-referrer">\n<link rel="icon" href="' + favicon + '">\n' +
  '<link rel="stylesheet" href="style.css">\n</head>\n';
const appBox = '<aside class="cta"><b>想照著練？</b><p>羽球訓練手冊有 12 週訓練計畫、每日課表、步法與肌力菜單、計時器和計分板。免費、不用註冊，資料只存在你的手機。</p><a class="btn" href="../">打開羽球訓練手冊</a></aside>';
const learnNav = '<header class="lt"><a class="brand" href="../">羽球訓練手冊</a><a href="../about.html">介紹</a><a href="./">羽球知識</a></header>';
const learnFoot = '<footer class="lf"><a href="../legal.html#privacy">隱私政策</a><a href="../legal.html#terms">使用條款</a><a href="../legal.html#disclaimer">免責聲明</a></footer>';
const learnDir = path.join(siteDir, 'learn');
fs.mkdirSync(learnDir, { recursive: true });
LEARN_PAGES.forEach((p, i) => {
  const prev = LEARN_PAGES[i - 1], next = LEARN_PAGES[i + 1];
  const desc = (p.sub + '。' + plain(p.html)).slice(0, 110);
  const page = learnHead(p.n + '｜羽球知識｜' + TITLE, desc, 'learn/' + p.id + '.html') + '<body>\n' + learnNav +
    '<main><p class="crumb"><a href="./">羽球知識</a></p><h1>' + p.n + '</h1><p class="lede">' + p.sub + '</p>\n<article class="kb">' + p.html + '</article>\n' + appBox +
    '<nav class="pn">' + (prev ? '<a href="' + prev.id + '.html">← ' + prev.n + '</a>' : '<span></span>') + (next ? '<a href="' + next.id + '.html">' + next.n + ' →</a>' : '') + '</nav></main>' + learnFoot + '\n' + CF_BEACON + '</body>\n</html>\n';
  fs.writeFileSync(path.join(learnDir, p.id + '.html'), page);
});
const learnIndex = learnHead('羽球知識：規則、技術、步法、戰術與訓練｜' + TITLE, '羽球規則速查、握拍與發球、擊球技術、步法、單雙打戰術、裝備選擇、傷害預防與訓練原則，' + LEARN_PAGES.length + ' 個主題一次整理。', 'learn/') + '<body>\n' + learnNav +
  '<main><h1>羽球知識</h1><p class="lede">打羽球會用到的規則、技術、戰術、裝備和保養，整理成 ' + LEARN_PAGES.length + ' 個主題。內容都附出處。</p>\n<ul class="toc">' +
  LEARN_PAGES.map(p => '<li><a href="' + p.id + '.html"><b>' + p.n + '</b><span>' + p.sub + '</span></a></li>').join('') + '</ul>\n' + appBox + '</main>' + learnFoot + '\n' + CF_BEACON + '</body>\n</html>\n';
fs.writeFileSync(path.join(learnDir, 'index.html'), learnIndex);
/* 介紹頁：App 能做什麼、怎麼開始、常見問題（搜尋和分享用） */
const aboutPage = learnHead('羽球訓練手冊：免費的羽球 12 週訓練計畫、3D 動作示範與計分板', '給一般球友的免費羽球訓練 App：12 週訓練計畫、每日課表、步法與肌力菜單、3D 動作示範、計時器和計分板。不用註冊，資料只存在你的手機。', 'about.html')
  .replace('<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="learn/style.css">') +
  '<body>\n<header class="lt"><a class="brand" href="./">羽球訓練手冊</a><a href="learn/">羽球知識</a></header>' + rd('src/about.html') +
  learnFoot.replace(/\.\.\//g, '') + '\n' + CF_BEACON + '</body>\n</html>\n';
fs.writeFileSync(path.join(siteDir, 'about.html'), aboutPage);
fs.writeFileSync(path.join(learnDir, 'style.css'), '/* 知識文章頁：沿用 App 的顏色、表格與圖的樣式 */\n' + rd('src/styles.css') + '\n' + rd('src/learn.css'));
const sitemap = BASE ? '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  ['', 'about.html', 'learn/'].concat(LEARN_PAGES.map(p => 'learn/' + p.id + '.html'), ['legal.html']).map(u => '  <url><loc>' + BASE + u + '</loc></url>').join('\n') + '\n</urlset>\n' : '';
if (sitemap) fs.writeFileSync(path.join(siteDir, 'sitemap.xml'), sitemap);

/* 隱私政策、使用條款、免責聲明：一頁靜態網頁，不跑任何程式 */
const legalCss = 'body{margin:0;font:16px/1.75 system-ui,-apple-system,"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif;color:#17211c;background:#f2f5f1}' +
  'main,header{max-width:720px;margin:0 auto;padding:0 20px}header{padding-top:16px}main{padding-bottom:48px}a{color:#0b6b51}h1{font-size:26px;line-height:1.3;margin:12px 0 4px}' +
  'h2{font-size:21px;margin:36px 0 8px;padding-top:12px;border-top:1px solid #d5ddd7}h3{font-size:17px;margin:20px 0 4px}.meta{color:#56625b;margin:0}' +
  '.toc{display:flex;gap:16px;flex-wrap:wrap;margin:16px 0}.toc a{font-weight:600}li{margin:6px 0}' +
  '@media (prefers-color-scheme:dark){body{color:#e6ece8;background:#0d1411}a{color:#6fd3ae}.meta{color:#9aa8a0}h2{border-color:#2a3a32}}';
const legal = '<!doctype html>\n<html lang="zh-Hant-TW">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
  '<title>隱私政策與使用條款｜' + TITLE + '</title>\n<meta name="description" content="羽球訓練手冊的隱私政策、使用條款與免責聲明。訓練資料只存在你的裝置。">\n' +
  (BASE ? '<link rel="canonical" href="' + BASE + 'legal.html">\n' : '') +
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'">\n<meta name="referrer" content="no-referrer">\n' +
  '<link rel="icon" href="' + favicon + '">\n' +
  '<style>' + legalCss + '</style>\n</head>\n<body>\n' + rd('src/legal.html') + '</body>\n</html>\n';
fs.writeFileSync(path.join(siteDir, 'legal.html'), legal);

const manifest = {
  name: TITLE, short_name: SHORT, description: DESC, lang: 'zh-Hant-TW',
  start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
  background_color: '#f2f5f1', theme_color: '#0e7257',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
};
fs.writeFileSync(path.join(siteDir, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

/* 離線快取：先用快取開啟（球館訊號差也不會卡住），同時在背景抓新版，下次開啟就是新的。
   版本取自內容的雜湊：內容一變，sw.js 就跟著變，瀏覽器會重新安裝並換掉舊快取 */
const iconFiles = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
const dest = arg('--site') ? path.resolve(arg('--site')) : null;      // 另外要更新的上線資料夾
const h = crypto.createHash('sha256').update(site).update(JSON.stringify(manifest));
iconFiles.forEach(f => { const fp = [siteDir, dest].filter(Boolean).map(d => path.join(d, f)).find(x => fs.existsSync(x)); if (fp) h.update(fs.readFileSync(fp)); });
/* 文章網頁版、介紹、隱私與條款：在球館沒訊號時也要打得開 */
const PAGES = ['about.html', 'legal.html', 'learn/', 'learn/style.css'].concat(LEARN_PAGES.map(p => 'learn/' + p.id + '.html'));
PAGES.forEach(f => h.update(fs.readFileSync(path.join(siteDir, f === 'learn/' ? 'learn/index.html' : f))));
const ver = h.digest('hex').slice(0, 12);
const VOICE_VER = vm.runInContext('VOICE.ver', ctx) || 'none';
/* 預錄語音：清單上的每一句都要有檔案，少一個就不讓它上線 */
const noVoice = vm.runInContext('VOICE.ids', ctx).split(',').filter(Boolean).filter(i => !fs.existsSync(path.join(root, 'voice', VOICE_VER, i + '.mp3')));
if (noVoice.length) { console.error('缺少預錄語音：' + noVoice.join(', ')); process.exit(1); }
const sw = `/* 羽球訓練手冊：離線快取 */
const PREFIX = 'badminton-handbook-';
const CACHE = PREFIX + '${ver}';
const SHELL = './';
const FILES = ['manifest.webmanifest', ${iconFiles.map(f => "'" + f + "'").join(', ')}];
const PAGES = ${JSON.stringify(PAGES)};      // 有就存，缺一頁不影響 App 安裝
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
const MEDIA = 'badminton-media-v6', MEDIA_MAX = 260;   // 影片重新產生時改版號，舊的那一份在 activate 時清掉
const isMedia = f => /^mo3d\\/[a-z0-9_]+\\.(mp4|webm|jpg)$/.test(f);
/* 預錄語音：下載過就留著，換一套聲音（資料夾改名）時才清掉舊的 */
const VOICE = 'badminton-voice-${VOICE_VER}';
const isVoice = f => /^voice\\/[a-z0-9]+\\/[a-z0-9]+\\.mp3$/.test(f);
const ranged = (req, res) => {
  const m = /^bytes=(\\d+)-(\\d*)$/.exec(req.headers.get('range') || '');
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
`;
fs.writeFileSync(path.join(siteDir, 'sw.js'), sw);

/* 安全標頭：Cloudflare（Workers、Pages）會讀 _headers 這個檔案，其他主機會忽略它。
   頁面只能載入和連線到自己的網址，不能被別的網站嵌入，連出去的連結也不帶來源網址 */
const headers = `/*
  Content-Security-Policy: ${CSP}; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
`;
fs.writeFileSync(path.join(siteDir, '_headers'), headers);

/* 加上 --site <資料夾>：把剛產生的網頁 App 也複製到那個資料夾。這個 repo 用 GitHub Pages 從根目錄發布，
   所以平常是 node build.mjs --site .（圖示是固定檔案，不會動；_headers 只有 Cloudflare 會讀，留在 out/site） */
if (dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const f of ['index.html', 'about.html', 'legal.html', 'manifest.webmanifest', 'sw.js'].concat(sitemap ? ['sitemap.xml'] : [])) fs.copyFileSync(path.join(siteDir, f), path.join(dest, f));
  fs.mkdirSync(path.join(dest, 'learn'), { recursive: true });
  for (const f of fs.readdirSync(learnDir)) fs.copyFileSync(path.join(learnDir, f), path.join(dest, 'learn', f));
  console.log('已複製到', dest);
}

const kb = s => (Buffer.byteLength(s) / 1024).toFixed(0) + ' KB';
console.log('artifact', kb(artifact), '| site/index.html', kb(site), '| sw', ver);
