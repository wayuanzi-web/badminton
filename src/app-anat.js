/* ============================================================
   肌肉位置對照圖：正面、背面兩個人形（data-body.js，本專案自繪）
   人形底色是深灰，肌肉之間留一點縫，看起來就是肌肉之間的溝；
   每塊肌肉用放射狀漸層做出隆起的立體感，疊一層很淡的肌纖維紋理，再整體加一層外側較暗的光影。
   主要部位鮮紅並帶光暈，協同部位淡紅，其他肌肉灰白。顏色取自 CSS 變數，深色模式另有一組
   ============================================================ */
let ANAT_N = 0, BODY_D = null;
function bodyD() {                                      // 控制點轉成路徑，只算一次
  if (BODY_D) return BODY_D;
  BODY_D = {};
  ['f', 'b'].forEach(v => { BODY_D[v] = BODY_ART[v].map(r => [r[0], r[0] === 'line' ? bodyPath(r[1], true) : bodyPath(r[1]), r[2]]); });
  return BODY_D;
}
/* views：'fb' 正背面都畫（預設），'f' 只畫正面，'b' 只畫背面 */
function anatSVG(p, s, label, views) {
  views = views || 'fb';
  const u = 'an' + (++ANAT_N), D = bodyD();
  const stop = (o, v, op) => '<stop offset="' + o + '" style="stop-color:var(' + v + ')' + (op != null ? ';stop-opacity:' + op : '') + '"/>';
  const grad = (id, a, b, c) => '<radialGradient id="' + u + id + '" cx=".4" cy=".32" r=".78" fx=".36" fy=".26">' + stop(0, a) + stop(.45, b) + stop(1, c) + '</radialGradient>';
  const angles = [];
  ['f', 'b'].forEach(v => D[v].forEach(r => { if (angles.indexOf(r[2]) < 0) angles.push(r[2]); }));
  const defs = '<defs>' + grad('m', '--an-m0', '--an-m1', '--an-m2') + grad('s', '--an-s0', '--an-s1', '--an-s2') + grad('p', '--an-p0', '--an-p1', '--an-p2') + grad('k', '--an-k0', '--an-k1', '--an-k2') +
    '<linearGradient id="' + u + 'L" gradientUnits="userSpaceOnUse" x1="-2" y1="0" x2="-50" y2="0">' + stop(0, '--an-shade', 0) + stop(.55, '--an-shade', .05) + stop(1, '--an-shade', .34) + '</linearGradient>' +
    '<linearGradient id="' + u + 'V" x1="0" y1="0" x2="0" y2="1">' + stop(0, '--an-shade', 0) + stop(.7, '--an-shade', .04) + stop(1, '--an-shade', .2) + '</linearGradient>' +
    '<radialGradient id="' + u + 'G" cx=".5" cy=".5" r=".5">' + stop(0, '--an-glow', .55) + stop(1, '--an-glow', 0) + '</radialGradient>' +
    angles.map((a, i) => '<pattern id="' + u + 'f' + i + '" patternUnits="userSpaceOnUse" width="1.3" height="8" patternTransform="rotate(' + a + ')"><path d="M.3 0V8" class="an-fib"/></pattern>').join('') +
    '<filter id="' + u + 'g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.8"/><feFlood flood-color="#ff2a10" flood-opacity=".6"/><feComposite operator="in" in2="SourceAlpha"/>' +
    '<feGaussianBlur stdDeviation="1.2"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
  const half = (view, ox, sg) => {
    let g = '<g transform="translate(' + ox + ' 4) scale(' + sg + ' 1)">';
    g += '<path class="an-sil" d="' + BODY_SIL + '"/>';
    D[view].forEach(r => {
      const m = r[0], d = r[1];
      if (m === 'line') { g += '<path class="an-line" d="' + d + '"/>'; return; }
      if (m === 'skin') { g += '<path class="an-skin" fill="url(#' + u + 'k)" d="' + d + '"/>'; return; }
      const st = p.indexOf(m) >= 0 ? 'p' : s.indexOf(m) >= 0 ? 's' : 'm';
      const t = MUSCLES[m] ? '<title>' + esc(MUSCLES[m].n + (st === 'p' ? '（主要）' : st === 's' ? '（協同）' : '')) + '</title>' : '';
      g += '<g class="an-' + st + '">' + t + '<path class="an-mus" fill="url(#' + u + st + ')" d="' + d + '"/><path class="an-fo" fill="url(#' + u + 'f' + angles.indexOf(r[2]) + ')" d="' + d + '"/></g>';
    });
    g += '<path class="an-lit" fill="url(#' + u + 'L)" d="' + BODY_SIL + '"/><path class="an-lit" fill="url(#' + u + 'V)" d="' + BODY_SIL + '"/>';
    /* 主要部位最後再畫一次，光影不會把紅色壓暗，光暈也不會被旁邊的肌肉蓋住 */
    D[view].forEach(r => { if (p.indexOf(r[0]) >= 0) g += '<path class="an-mus an-top" fill="url(#' + u + 'p)" filter="url(#' + u + 'g)" d="' + r[1] + '"/><path class="an-fo" fill="url(#' + u + 'f' + angles.indexOf(r[2]) + ')" d="' + r[1] + '"/>'; });
    if (view === 'b') g += '<path class="an-line" d="M0 74V118"/>';
    return g + '</g>';
  };
  const vs = views.split(''), W = 112 * vs.length;
  let body = '';
  vs.forEach((v, i) => {
    const cx = 56 + i * 112;
    body += '<ellipse cx="' + cx + '" cy="244" rx="30" ry="4" fill="url(#' + u + 'G)"/>' + half(v, cx, 1) + half(v, cx, -1);
    if (vs.length > 1) body += '<text x="' + cx + '" y="258" text-anchor="middle" class="an-cap">' + (v === 'f' ? '正面' : '背面') + '</text>';
  });
  return '<svg viewBox="0 0 ' + W + ' ' + (vs.length > 1 ? 262 : 250) + '" role="img" aria-label="' + esc(label) + '" xmlns="http://www.w3.org/2000/svg">' + defs + body + '</svg>';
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
      '<figcaption><span class="an-key"><i class="k-p"></i>主要</span><span class="an-key"><i class="k-s"></i>協同</span><span class="small muted">示意圖，標出大致位置</span></figcaption></figure>' +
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
