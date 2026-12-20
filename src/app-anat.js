/* ============================================================
   肌肉位置圖：BodyParts3D 3D 模型渲染的寫實人體（data-anat3d.js）
   先放 canvas，畫面插進頁面後再上色：主要部位鮮紅加一圈光暈，協同部位淡紅，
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
function an3dPaint(cv, src) {
  const ctx = cv.getContext && cv.getContext('2d'); if (!ctx) return;
  const v = cv.getAttribute('data-v'), y0 = +cv.getAttribute('data-y'), W = cv.width, H = cv.height;
  const base = src[v], lab = src[v + 'l'], words = a => (a || '').split(' ').filter(Boolean);
  const P = an3dRegions(words(cv.getAttribute('data-p'))), S = an3dRegions(words(cv.getAttribute('data-s')));
  const out = ctx.createImageData(W, H), glow = ctx.createImageData(W, H), o = out.data, g = glow.data, bd = base.data, ld = lab.data;
  const RED = [255, 42, 20], PALE = [255, 140, 115];
  let any = false;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = ((y + y0) * W + x) * 4, q = (y * W + x) * 4;
    let r = bd[k], gg = bd[k + 1], b = bd[k + 2];
    const a = bd[k + 3], vr = ld[k], dr = ld[k + 1];
    let col = null, w = 0;
    if (P.vis.has(vr)) { col = RED; w = 1; } else if (P.deep.has(dr)) { col = RED; w = .72; }
    else if (S.vis.has(vr)) { col = PALE; w = .85; } else if (S.deep.has(dr)) { col = PALE; w = .6; }
    if (col) {
      const L = (r + gg + b) / 765, lit = Math.min(1, L * 1.2), hi = Math.max(0, L - .82) * 1.3;
      r = r * (1 - w) + Math.min(255, col[0] * lit + 255 * hi) * w;
      gg = gg * (1 - w) + Math.min(255, col[1] * lit + 255 * hi) * w;
      b = b * (1 - w) + Math.min(255, col[2] * lit + 255 * hi) * w;
      if (col === RED) { g[q] = 255; g[q + 1] = 40; g[q + 2] = 16; g[q + 3] = Math.round(a * w); any = true; }
    }
    o[q] = r; o[q + 1] = gg; o[q + 2] = b; o[q + 3] = a;
  }
  ctx.clearRect(0, 0, W, H);
  if (any) {                                            // 光暈：紅色區域模糊後墊在底下
    const t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d').putImageData(glow, 0, 0);
    ctx.save(); ctx.filter = 'blur(' + Math.round(W / 40) + 'px)'; ctx.globalAlpha = .75; ctx.drawImage(t, 0, 0); ctx.restore();
  }
  const t2 = document.createElement('canvas'); t2.width = W; t2.height = H; t2.getContext('2d').putImageData(out, 0, 0);
  ctx.drawImage(t2, 0, 0);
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
      anatSVG(a.p, a.s, label) +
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
