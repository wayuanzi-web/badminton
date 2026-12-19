/* ============================================================
   肌肉位置對照圖：正面、背面兩個人形（data-body.js，本專案自繪）
   每塊肌肉用放射狀漸層做出隆起的立體感，再疊一層肌纖維紋理；
   主要部位紅色並帶光暈，協同部位橘色，其他肌肉灰色。顏色取自 CSS 變數，深色模式另有一組
   ============================================================ */
let ANAT_N = 0;
function anatSVG(p, s, label) {
  const u = 'an' + (++ANAT_N);
  const stop = (o, v) => '<stop offset="' + o + '" style="stop-color:var(' + v + ')"/>';
  const grad = (id, a, b, c) => '<radialGradient id="' + u + id + '" cx=".36" cy=".28" r=".9" fx=".32" fy=".22">' + stop(0, a) + stop(.55, b) + stop(1, c) + '</radialGradient>';
  const angles = [];
  ['f', 'b'].forEach(v => BODY_ART[v].forEach(r => { if (angles.indexOf(r[2]) < 0) angles.push(r[2]); }));
  let defs = '<defs>' + grad('m', '--an-m0', '--an-m1', '--an-m2') + grad('s', '--an-s0', '--an-s1', '--an-s2') + grad('p', '--an-p0', '--an-p1', '--an-p2') + grad('k', '--an-k0', '--an-k1', '--an-k1') +
    angles.map((a, i) => '<pattern id="' + u + 'f' + i + '" patternUnits="userSpaceOnUse" width="1.15" height="8" patternTransform="rotate(' + a + ')"><path d="M.3 0V8" class="an-fib"/></pattern>').join('') +
    '<filter id="' + u + 'g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.6"/><feFlood flood-color="#ff4b2b" flood-opacity=".55"/><feComposite operator="in" in2="SourceAlpha"/>' +
    '<feGaussianBlur stdDeviation="1.4"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
  const half = (view, ox, sg) => {
    let g = '<g transform="translate(' + ox + ' 4) scale(' + sg + ' 1)">';
    g += '<path class="an-sil" d="' + BODY_SIL + '"/>';
    BODY_ART[view].forEach(r => {
      const m = r[0], d = r[1];
      if (m === 'line') { g += '<path class="an-line" d="' + d + '"/>'; return; }
      if (m === 'skin') { g += '<path class="an-skin" fill="url(#' + u + 'k)" d="' + d + '"/>'; return; }
      const st = p.indexOf(m) >= 0 ? 'p' : s.indexOf(m) >= 0 ? 's' : 'm';
      const t = MUSCLES[m] ? '<title>' + esc(MUSCLES[m].n + (st === 'p' ? '（主要）' : st === 's' ? '（協同）' : '')) + '</title>' : '';
      g += '<g class="an-' + st + '"' + (st === 'p' ? ' filter="url(#' + u + 'g)"' : '') + '>' + t +
        '<path class="an-mus" fill="url(#' + u + st + ')" d="' + d + '"/><path class="an-fo" fill="url(#' + u + 'f' + angles.indexOf(r[2]) + ')" d="' + d + '"/></g>';
    });
    if (view === 'b') g += '<path class="an-line" d="M0 70V118"/>';
    return g + '</g>';
  };
  return '<svg viewBox="0 0 224 262" role="img" aria-label="' + esc(label) + '" xmlns="http://www.w3.org/2000/svg">' + defs +
    half('f', 56, 1) + half('f', 56, -1) + half('b', 168, 1) + half('b', 168, -1) +
    '<text x="56" y="258" text-anchor="middle" class="an-cap">正面</text><text x="168" y="258" text-anchor="middle" class="an-cap">背面</text></svg>';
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
