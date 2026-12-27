/* ============================================================
   肌肉位置圖：BodyParts3D 3D 模型渲染的寫實人體（data-anat3d.js）
   先放 canvas，畫面插進頁面後再上色：主要部位依明暗由深紅漸變到橘，協同部位淡紅，邊緣淡入、不畫光暈，
   被蓋住的深層肌肉（菱形肌、棘上肌、髂腰肌、豎脊肌）用稍淡的紅透出來。
   ============================================================ */
/* views：'fb' 正背面都畫（預設），'f'、'b' 只畫一面；crop：'u' 只畫上半身、'l' 只畫下半身 */
function anatSVG(p, s, label, views, crop) {
  views = views || 'fb';
  const H = crop === 'u' ? ANAT3D.upper : crop === 'l' ? ANAT3D.lower : [0, ANAT3D.h];
  const cv = v => '<canvas class="an3d" width="' + ANAT3D.w + '" height="' + (H[1] - H[0]) + '" data-v="' + v + '" data-p="' + p.join(' ') + '" data-s="' + s.join(' ') + '" data-y="' + H[0] + '" aria-hidden="true"></canvas>';
  return '<div class="an3d-fig' + (views.length > 1 ? ' two' : '') + '" role="img" aria-label="' + esc(label) + '">' +
    views.split('').map(v => '<div class="an3d-v">' + cv(v) + (views.length > 1 ? '<span class="an-cap">' + (v === 'f' ? '正面' : '背面') + '</span>' : '') + '</div>').join('') + '</div>';
}
/* 主要部位都在上半身就只畫上半身（頭到大腿中段），都在下半身就只畫下半身，人物比較大 */
const AN3D_LOW = ['quad', 'hamstring', 'glute', 'gmed', 'calf', 'adductor', 'tib', 'hipflex'];
function anatCrop(p) {
  if (!p || !p.length) return '';
  if (p.every(m => AN3D_LOW.indexOf(m) >= 0)) return 'l';
  if (p.every(m => AN3D_LOW.indexOf(m) < 0)) return 'u';
  return '';
}
let AN3D_SRC = null;
function an3dLoad() {
  if (AN3D_SRC) return AN3D_SRC;
  const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const data = i => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height); };
  AN3D_SRC = Promise.all([img(ANAT3D.f), img(ANAT3D.b), img(ANAT3D.fl), img(ANAT3D.bl)])
    .then(a => ({ f: data(a[0]), b: data(a[1]), fl: data(a[2]), bl: data(a[3]) }));
  AN3D_SRC.catch(() => { AN3D_SRC = null; });
  return AN3D_SRC;
}
function an3dRegions(codes) {
  const vis = new Set(), deep = new Set();
  codes.forEach(c => (ANAT3D_MAP[c] || []).forEach(r => { const a = ANAT3D.vis.indexOf(r), b = ANAT3D.deep.indexOf(r); if (a >= 0) vis.add(a + 1); if (b >= 0) deep.add(b + 1); }));
  return { vis, deep };
}
/* 方框模糊（三次近似高斯），用在遮罩淡入和明暗取樣 */
function an3dBlur(a, W, H, r) {
  if (r < 0.5) return a;
  const R = Math.max(1, Math.round(r * 0.58)), n = 2 * R + 1, t = new Float32Array(W * H); let s = a;
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < H; y++) { const o = y * W; let acc = 0;
      for (let x = -R; x <= R; x++) acc += s[o + Math.min(W - 1, Math.max(0, x))];
      for (let x = 0; x < W; x++) { t[o + x] = acc / n; acc += s[o + Math.min(W - 1, x + R + 1)] - s[o + Math.max(0, x - R)]; } }
    const u = new Float32Array(W * H), acc = new Float64Array(W);       // 直向也一列一列掃（每欄各一個累加器），記憶體連續存取，比逐欄快
    for (let y = -R; y <= R; y++) { const o = Math.min(H - 1, Math.max(0, y)) * W; for (let x = 0; x < W; x++) acc[x] += t[o + x]; }
    for (let y = 0; y < H; y++) { const o = y * W, a1 = Math.min(H - 1, y + R + 1) * W, a0 = Math.max(0, y - R) * W;
      for (let x = 0; x < W; x++) { u[o + x] = acc[x] / n; acc[x] += t[a1 + x] - t[a0 + x]; } }
    s = u;
  }
  return s;
}
/* 依明暗的漸層：主要部位深紅→紅→橘，協同部位暗鮭魚→淡鮭魚 */
const AN3D_RED = [[0.08, [0.30, 0.02, 0.02]], [0.42, [0.62, 0.05, 0.035]], [0.64, [0.86, 0.11, 0.05]], [0.80, [0.98, 0.27, 0.09]], [0.92, [1.0, 0.47, 0.18]], [1.0, [1.0, 0.62, 0.32]]];
const AN3D_PALE = [[0.05, [0.35, 0.14, 0.12]], [0.4, [0.68, 0.32, 0.28]], [0.7, [0.92, 0.52, 0.45]], [0.9, [1.0, 0.68, 0.6]], [1.0, [1.0, 0.8, 0.74]]];
function an3dRamp(st, x, j) {
  if (x <= st[0][0]) return st[0][1][j];
  for (let i = 1; i < st.length; i++) if (x <= st[i][0]) { const t = (x - st[i - 1][0]) / (st[i][0] - st[i - 1][0]); return st[i - 1][1][j] * (1 - t) + st[i][1][j] * t; }
  return st[st.length - 1][1][j];
}
function an3dPaint(cv, src) {
  const ctx = cv.getContext && cv.getContext('2d'); if (!ctx) return;
  const v = cv.getAttribute('data-v'), y0 = +cv.getAttribute('data-y'), W = cv.width, H = cv.height;
  const base = src[v], lab = src[v + 'l'], words = a => (a || '').split(' ').filter(Boolean);
  const P = an3dRegions(words(cv.getAttribute('data-p'))), S = an3dRegions(words(cv.getAttribute('data-s')));
  const out = ctx.createImageData(W, H), o = out.data, bd = base.data, ld = lab.data, N = W * H;
  const L = new Float32Array(N), wp = new Float32Array(N), ws = new Float32Array(N);
  for (let q = 0; q < N; q++) {
    const k = (y0 * W + q) * 4, vr = ld[k], dr = ld[k + 1];
    L[q] = (bd[k] + bd[k + 1] + bd[k + 2]) / 765;
    if (P.vis.has(vr)) wp[q] = 1; else if (P.deep.has(dr)) wp[q] = 0.65;
    else if (S.vis.has(vr)) ws[q] = 0.7; else if (S.deep.has(dr)) ws[q] = 0.45;
  }
  const rgb = new Float32Array(N * 3);
  for (let q = 0; q < N; q++) { const k = (y0 * W + q) * 4; rgb[q * 3] = bd[k] / 255; rgb[q * 3 + 1] = bd[k + 1] / 255; rgb[q * 3 + 2] = bd[k + 2] / 255; }
  const feather = Math.max(3, W / 56);
  for (const [w, st] of [[ws, AN3D_PALE], [wp, AN3D_RED]]) {
    // 只在有上色的範圍（加邊）裡做模糊，手機上比較快
    let x0 = W, x1 = -1, yA = H, yB = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (w[y * W + x] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < yA) yA = y; if (y > yB) yB = y; }
    if (x1 < 0) continue;
    const pad = Math.ceil(feather * 2) + 2;
    x0 = Math.max(0, x0 - pad); x1 = Math.min(W - 1, x1 + pad); yA = Math.max(0, yA - pad); yB = Math.min(H - 1, yB + pad);
    const sw = x1 - x0 + 1, sh = yB - yA + 1, sn = sw * sh, ww = new Float32Array(sn), LL = new Float32Array(sn);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const q = (y + yA) * W + x + x0; ww[y * sw + x] = w[q]; LL[y * sw + x] = L[q]; }
    const k = W / 337, b = an3dBlur(ww, sw, sh, feather), b1 = an3dBlur(ww, sw, sh, k), Lb = an3dBlur(LL, sw, sh, 3.5 * k), Lm = an3dBlur(LL, sw, sh, 1.5 * k);   // 半徑跟著圖寬放大，換解析度時樣子不變
    const wb = new Float32Array(sn); let sum = 0, cnt = 0;
    for (let i = 0; i < sn; i++) {                                    // 邊緣淡入，不往外漏，也不畫光暈
      let t = Math.min(1, Math.max(0, (b[i] - 0.05) / 0.85)); t = t * t * (3 - 2 * t);
      wb[i] = Math.min(t, Math.max(ww[i], b1[i]));
      if (wb[i] > 0.3) { sum += LL[i]; cnt++; }
    }
    const mu = cnt ? sum / cnt : 0.62;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const i = y * sw + x, a = wb[i]; if (a <= 0) continue;
      const q = (y + yA) * W + x + x0;
      const Ls = Math.min(0.84, Math.max(0.25, 0.6 + (Lb[i] - mu) * 0.75)), dd = LL[i] - Lm[i], m = Math.min(1.25, Math.max(0.72, Math.pow(LL[i] / Math.max(mu, 1e-3), 0.55))) * Math.min(1.3, Math.max(0.85, 1 + (dd > 0 ? 2.4 : 1.4) * dd / Math.max(mu, 1e-3)));   // 保留纖維紋路；暗的一側收斂，溝不會太黑
      for (let j = 0; j < 3; j++) rgb[q * 3 + j] = rgb[q * 3 + j] * (1 - a) + Math.min(1, an3dRamp(st, Ls, j) * m) * a; }
  }
  for (let q = 0; q < N; q++) { const k = (y0 * W + q) * 4; o[q * 4] = rgb[q * 3] * 255; o[q * 4 + 1] = rgb[q * 3 + 1] * 255; o[q * 4 + 2] = rgb[q * 3 + 2] * 255; o[q * 4 + 3] = bd[k + 3]; }
  ctx.clearRect(0, 0, W, H);
  ctx.putImageData(out, 0, 0);
  cv.setAttribute('data-done', '1');
}
function an3dPaintAll() {
  const list = document.querySelectorAll('canvas.an3d:not([data-done])'); if (!list.length) return;
  let ok = true; try { ok = !!document.createElement('canvas').getContext('2d'); } catch (e) { ok = false; }
  if (!ok) return;
  an3dLoad().then(src => list.forEach(cv => an3dPaint(cv, src))).catch(() => {});
}
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
  let pend = false;
  new MutationObserver(() => { if (pend) return; pend = true; setTimeout(() => { pend = false; an3dPaintAll(); }, 0); })
    .observe(document.documentElement, { childList: true, subtree: true });
}

/* 回傳整段 HTML：圖、圖例、部位清單、原理 */
function anatHTML(id) {
  const a = ANAT[id];
  if (!a) return '';
  const names = list => list.map(m => esc(MUSCLES[m].n)).join('、');
  let html = '<section class="anat"><h3 class="h-sub">原理</h3><p>' + esc(a.why) + '</p>';
  if (a.p.length) {
    const label = '主要用到：' + a.p.map(m => MUSCLES[m].n).join('、') + (a.s.length ? '；協同：' + a.s.map(m => MUSCLES[m].n).join('、') : '');
    html += '<h3 class="h-sub">用到的肌肉</h3><figure class="anat-fig">' +
      anatSVG(a.p, a.s, label, 'fb', anatCrop(a.p)) +
      '<figcaption><span class="an-key"><i class="k-p"></i>主要</span><span class="an-key"><i class="k-s"></i>協同</span>' +
      '<span class="an-credit">人體：BodyParts3D © DBCLS（<a href="https://creativecommons.org/licenses/by/4.0/deed.zh-hant" target="_blank" rel="noopener">CC BY 4.0</a>），本 App 重新渲染上色</span></figcaption></figure>' +
      '<dl class="anat-list"><dt>主要</dt><dd>' + names(a.p) + '</dd>' + (a.s.length ? '<dt>協同</dt><dd>' + names(a.s) + '</dd>' : '') + '</dl>';
  }
  if (a.sys) html += '<p class="small muted">主要訓練：' + esc(a.sys) + '</p>';
  return html + '</section>';
}

/* ---------- 示範影片 ---------- */
function videoHTML(id, e) {
  const v = VIDEO[id];
  let html = '<section class="anat"><h3 class="h-sub">示範影片</h3>';
  if (v) {
    html += '<a class="vcard" href="https://www.youtube.com/watch?v=' + encodeURIComponent(v.v) + '" target="_blank" rel="noopener">' +
      '<span class="v-play" aria-hidden="true">' + icon('play') + '</span><span class="v-m"><b>' + esc(v.t) + '</b>' +
      '<span class="small">' + esc(v.ch) + (v.dur ? '　' + esc(v.dur) : '') + (v.lang === 'en' ? '　英文' : v.lang === 'zh-CN' ? '　簡體中文' : '') + '</span></span></a>';
    if (v.note) html += '<p class="small muted">' + esc(v.note) + '</p>';
  }
  if (e.q) html += '<p class="small">' + ytLink(e.q, v ? '在 YouTube 找其他示範' : '在 YouTube 搜尋示範影片') + '</p>';
  return html + '</section>';
}
