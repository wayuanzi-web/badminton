/* ============================================================
   動作示範動畫的繪製：本專案自繪
   每個肢段畫成粗細漸變的圓柱，橫切方向的漸層做出受光面和陰影面，遠側的手腳顏色較深，
   正在出力的部位上紅色。動作資料在 data-motion.js。
   ============================================================ */
/* 肢段：[名稱, 部位（對照 hi）, 遠近, 起點半徑, 終點半徑] */
const MO_SEGS = [
  ['f_ua', 'ua', 'f', 5.6, 4.6], ['f_fa', 'fa', 'f', 4.6, 3.6], ['f_th', 'th', 'f', 8.6, 6.2], ['f_sh', 'sh', 'f', 6.2, 4.2], ['f_ft', 'sh', 'f', 4.6, 2.6],
  ['tor', 'tor', 'n', 12.5, 14.5], ['neck', 'tor', 'n', 4.8, 4.8],
  ['n_th', 'th', 'n', 8.6, 6.2], ['n_sh', 'sh', 'n', 6.2, 4.2], ['n_ft', 'sh', 'n', 4.6, 2.6], ['n_ua', 'ua', 'n', 5.6, 4.6], ['n_fa', 'fa', 'n', 4.6, 3.6]
];
let moSeq = 0;
const moRun = new WeakMap();
const moF = v => Math.round(v * 10) / 10;

function moPick(id, eq) {
  const alt = (MOTION_EQ[id] && MOTION_EQ[id][eq]) || id;
  return { id: alt, m: MOTION[alt], noEq: eq === 'none' || eq === 'pack' };
}
/* 3D 示範影片：BodyParts3D 人體擺出每個姿勢後離線渲染成影片（產生工具在 build/mo3d），影片放在 mo3d/ 資料夾。
   影片載不到（離線、舊瀏覽器）時改用下面的平面動畫 */
function motionHTML(id, opt) {
  opt = opt || {};
  const alt = (MOTION_EQ[id] && MOTION_EQ[id][opt.eq]) || id, v = typeof MO3D !== 'undefined' ? MO3D[alt] : null;
  if (v && !opt.flat) return mo3HTML(id, alt, v, opt);
  return motion2HTML(id, opt);
}
const MO3_CR = '人體：BodyParts3D © DBCLS（<a href="https://creativecommons.org/licenses/by/4.0/deed.zh-hant" target="_blank" rel="noopener">CC BY 4.0</a>），本 App 改作成動畫';
function mo3HTML(id, alt, v, opt) {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const name = opt.name || (typeof EX !== 'undefined' && EX[id] ? EX[id].n : ''), src = 'mo3d/' + alt;
  return '<figure class="mo3' + (opt.small ? ' sm' : '') + '" data-mo3="' + alt + '" data-id="' + id + '" data-eq="' + esc(opt.eq || '') + '" data-play="' + (reduce ? '0' : '1') + '">' +
    '<div class="mo3-box"><video muted playsinline loop preload="metadata"' + (reduce ? '' : ' autoplay') + ' poster="' + src + '.jpg" aria-label="' + esc('3D 動作示範影片' + (name ? '：' + name : '')) + '">' +
    '<source src="' + src + '.mp4" type="video/mp4"><source src="' + src + '.webm" type="video/webm"></video></div>' +
    '<figcaption><button type="button" class="mo-btn" data-act="mo3Toggle" aria-label="' + (reduce ? '播放示範' : '暫停示範') + '">' + (reduce ? '▶' : 'Ⅱ') + '</button>' +
    '<span class="mo-cue" aria-hidden="true">' + esc((v.q[0] && v.q[0][1]) || '') + '</span><span class="mo-tempo">' + esc(v.t || '') + '</span></figcaption>' +
    '<p class="mo3-cr">' + MO3_CR + '</p></figure>';
}
/* 提示字跟著影片的時間走 */
function mo3Cue(f, sec) {
  const v = MO3D[f.getAttribute('data-mo3')]; if (!v) return;
  const t = ((sec % v.d) + v.d) % v.d; let c = '';
  for (const q of v.q) { if (q[0] <= t + 0.02) { if (q[1]) c = q[1]; } else break; }
  if (!c) for (let i = v.q.length - 1; i >= 0 && !c; i--) if (v.q[i][0] <= t + 0.02 && v.q[i][1]) c = v.q[i][1];
  const el = f.querySelector('.mo-cue'); if (el && c && el.textContent !== c) el.textContent = c;
}
/* 影片載不到：換成平面動畫；沒有平面動畫的動作就把示範收起來 */
function mo3Fail(f) {
  if (!f || !f.parentNode || f.getAttribute('data-fail')) return;
  f.setAttribute('data-fail', '1');
  const id = f.getAttribute('data-id'), h = motion2HTML(id, { eq: f.getAttribute('data-eq') || undefined, small: f.classList.contains('sm') });
  if (h) f.outerHTML = h; else f.hidden = true;
}
if (typeof document !== 'undefined') {
  document.addEventListener('timeupdate', e => { const f = e.target.closest && e.target.closest('.mo3'); if (f) mo3Cue(f, e.target.currentTime); }, true);
  document.addEventListener('error', e => {
    const t = e.target; if (!t || !t.closest) return; const f = t.closest('.mo3'); if (!f) return;
    const vd = f.querySelector('video');
    if (t.tagName === 'VIDEO' || (t.tagName === 'SOURCE' && !t.nextElementSibling) || (vd && vd.networkState === 3)) mo3Fail(f);
  }, true);
}
function motion2HTML(id, opt) {
  opt = opt || {};
  const pk = moPick(id, opt.eq), m = pk.m; if (!m) return '';
  const u = 'mo' + (++moSeq), hi = m.hi || [], vb = moBox(m), fx0 = vb[0], fx1 = vb[0] + vb[2];
  const pal = (part, side) => (hi.indexOf(part) >= 0 ? (side === 'n' ? 'h' : 'g') : side);
  const stops = p => [0, 0.28, 0.62, 1].map((o, i) => '<stop offset="' + o + '" style="stop-color:var(--mo-' + p + i + ')"/>').join('');
  let defs = '<defs>' + MO_SEGS.map(s => '<linearGradient id="' + u + s[0] + '" gradientUnits="userSpaceOnUse">' + stops(pal(s[1], s[2])) + '</linearGradient>').join('') +
    '<radialGradient id="' + u + 'hd" cx="0.38" cy="0.34" r="0.7">' + stops('n') + '</radialGradient>' +
    '<radialGradient id="' + u + 'pl" cx="0.38" cy="0.34" r="0.7">' + stops(pal('pel', 'n')) + '</radialGradient>' +
    '<radialGradient id="' + u + 'db" cx="0.35" cy="0.32" r="0.75"><stop offset="0" style="stop-color:var(--mo-db0)"/><stop offset="1" style="stop-color:var(--mo-db1)"/></radialGradient>' +
    '<radialGradient id="' + u + 'sd"><stop offset="0" style="stop-color:var(--mo-shadow);stop-opacity:.55"/><stop offset="1" style="stop-color:var(--mo-shadow);stop-opacity:0"/></radialGradient>' +
    '<linearGradient id="' + u + 'bn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--mo-bench0)"/><stop offset="1" style="stop-color:var(--mo-bench1)"/></linearGradient></defs>';
  let g = '<rect class="mo-floor" x="' + fx0 + '" y="' + MO_FLOOR + '" width="' + vb[2] + '" height="' + (vb[1] + vb[3] - MO_FLOOR) + '"/><line class="mo-fl" x1="' + fx0 + '" y1="' + MO_FLOOR + '" x2="' + fx1 + '" y2="' + MO_FLOOR + '"/>' +
    '<ellipse data-k="shadow" fill="url(#' + u + 'sd)" cx="120" cy="' + (MO_FLOOR + 1) + '" rx="40" ry="5"/>';
  if (m.bench) { const b = m.bench; g += '<rect fill="url(#' + u + 'bn)" x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + (MO_FLOOR - b[1]) + '" rx="4"/><rect class="mo-pad" x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="7" rx="3.5"/>'; }
  if (m.table) { const t = m.table; g += '<rect fill="url(#' + u + 'bn)" x="' + (t[0] + t[2] - 7) + '" y="' + t[1] + '" width="5" height="' + (MO_FLOOR - t[1]) + '"/><rect class="mo-pad" x="' + t[0] + '" y="' + t[1] + '" width="' + t[2] + '" height="6" rx="2"/>'; }
  if (m.band && !pk.noEq) g += '<line class="mo-band" data-k="band" x1="0" y1="0" x2="' + m.band[0] + '" y2="' + m.band[1] + '"/><circle class="mo-anchor" cx="' + m.band[0] + '" cy="' + m.band[1] + '" r="3"/>';
  const seg = k => '<path data-k="' + k + '" fill="url(#' + u + k + ')"/>';
  const hand = k => '<circle data-k="' + k + '_h" r="4.2" fill="url(#' + u + k + '_fa)"/>';
  const db = k => '<g data-k="' + k + '_db"><circle r="7.5" fill="url(#' + u + 'db)"/><circle r="3" class="mo-dbc"/></g>';
  const dbs = pk.noEq ? '' : m.eq === 'db' ? db('f') : '';
  g += seg('f_ua') + seg('f_fa') + hand('f') + dbs + seg('f_th') + seg('f_sh') + seg('f_ft') +
    '<circle data-k="pel" r="13.5" fill="url(#' + u + 'pl)"/>' + seg('tor') + seg('neck') + '<circle data-k="head" r="' + MO_L.hr + '" fill="url(#' + u + 'hd)"/>' +
    seg('n_th') + seg('n_sh') + seg('n_ft') + seg('n_ua') + seg('n_fa') + hand('n') + (pk.noEq || !m.eq || m.eq === 'band' ? '' : db('n'));
  const name = typeof EX !== 'undefined' && EX[id] ? EX[id].n : '';
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const h = '<figure class="mo' + (opt.small ? ' sm' : '') + '" data-mo="' + pk.id + '" data-u="' + u + '" data-play="' + (reduce ? '0' : '1') + '">' +
    '<svg viewBox="' + vb.join(' ') + '" role="img" aria-label="' + esc('動作示範動畫' + (name ? '：' + name : '')) + '" xmlns="http://www.w3.org/2000/svg">' + defs + g + '</svg>' +
    '<figcaption><button type="button" class="mo-btn" data-act="moToggle" aria-label="' + (reduce ? '播放示範' : '暫停示範') + '">' + (reduce ? '▶' : 'Ⅱ') + '</button>' +
    '<span class="mo-cue" aria-hidden="true"></span><span class="mo-tempo">' + esc(m.cue || '') + '</span></figcaption></figure>';
  moKick();
  return h;
}

/* 畫框：把整個動作會用到的範圍框起來，人物才不會小小一個 */
const moBoxes = {};
function moBox(m) {
  const key = Object.keys(MOTION).find(k => MOTION[k] === m) || '';
  if (moBoxes[key]) return moBoxes[key];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9;
  const add = (p, r) => { x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y0 = Math.min(y0, p[1] - r); };
  const T = moTotal(m) * 1000;
  for (let i = 0; i < 40; i++) {
    const j = moSolve(moAt(m, T * i / 40).pose);
    add(j.head, MO_L.hr + 2); add(j.hip, 15); add(j.sho, 15);
    j.arms.forEach(a => { add(a.e, 6); add(a.h, m.eq ? 9 : 6); });
    j.legs.forEach(l => { add(l.k, 9); add(l.toe, 4); add(l.heel, 5); });
  }
  if (m.bench) { add([m.bench[0], m.bench[1]], 0); add([m.bench[0] + m.bench[2], m.bench[1]], 0); }
  if (m.table) { add([m.table[0], m.table[1]], 0); add([m.table[0] + m.table[2], m.table[1]], 0); }
  if (m.band) add(m.band, 4);
  const pad = 12, bottom = MO_FLOOR + 10;
  let w = x1 - x0 + pad * 2, top = y0 - pad, h = bottom - top;
  if (h < w * 0.5) { top = bottom - w * 0.5; h = w * 0.5; }                 // 太扁的動作（趴、躺）留一點上方空間
  if (w < h * 1.05) { const c = (x0 + x1) / 2; w = h * 1.05; x0 = c - w / 2 + pad; }
  return (moBoxes[key] = [moF(x0 - pad), moF(top), moF(w), moF(h)]);
}

/* 畫出某一刻的姿勢 */
function moCapsule(a, b, r1, r2) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-6, n = [-dy / L, dx / L];
  const p = (c, s, r) => moF(c[0] + n[0] * s * r) + ' ' + moF(c[1] + n[1] * s * r);
  return 'M' + p(a, 1, r1) + 'L' + p(b, 1, r2) + 'A' + r2 + ' ' + r2 + ' 0 0 0 ' + p(b, -1, r2) + 'L' + p(a, -1, r1) + 'A' + r1 + ' ' + r1 + ' 0 0 0 ' + p(a, 1, r1) + 'Z';
}
function moGrad(gr, a, b, r) {                               // 漸層橫切肢段，受光面朝左上
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-6;
  let n = [-dy / L, dx / L]; if (n[0] * -0.55 + n[1] * -0.83 < 0) n = [-n[0], -n[1]];
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  gr.setAttribute('x1', moF(c[0] + n[0] * r)); gr.setAttribute('y1', moF(c[1] + n[1] * r));
  gr.setAttribute('x2', moF(c[0] - n[0] * r)); gr.setAttribute('y2', moF(c[1] - n[1] * r));
}
function moDraw(el, ms) {
  let st = moRun.get(el);
  const m = MOTION[el.getAttribute('data-mo')]; if (!m) return;
  if (!st) {
    const u = el.getAttribute('data-u'), q = {};
    $$('[data-k]', el).forEach(x => { q[x.getAttribute('data-k')] = x; });
    MO_SEGS.forEach(s => { q['g_' + s[0]] = el.querySelector('#' + u + s[0]); });
    st = { q, t0: ms, at: el.getAttribute('data-play') === '1' ? 0 : m.seq[0][1] * 1000, cue: null }; moRun.set(el, st);
  }
  if (el.getAttribute('data-play') === '1') st.at = ms - st.t0; else st.t0 = ms - st.at;
  const r = moAt(m, st.at), j = moSolve(r.pose), q = st.q;
  const n = { ua: [j.arms[0].s, j.arms[0].e], fa: [j.arms[0].e, j.arms[0].w], th: [j.legs[0].hip, j.legs[0].k], sh: [j.legs[0].k, j.legs[0].a], ft: [j.legs[0].heel, j.legs[0].toe] };
  const f = { ua: [j.arms[1].s, j.arms[1].e], fa: [j.arms[1].e, j.arms[1].w], th: [j.legs[1].hip, j.legs[1].k], sh: [j.legs[1].k, j.legs[1].a], ft: [j.legs[1].heel, j.legs[1].toe] };
  const pts = { tor: [j.hip, j.sho], neck: [j.sho, j.neck] };
  Object.keys(n).forEach(k => { pts['n_' + k] = n[k]; pts['f_' + k] = f[k]; });
  MO_SEGS.forEach(s => {
    const p = pts[s[0]], path = q[s[0]];
    if (path) path.setAttribute('d', moCapsule(p[0], p[1], s[3], s[4]));
    if (q['g_' + s[0]]) moGrad(q['g_' + s[0]], p[0], p[1], Math.max(s[3], s[4]));
  });
  const pos = (k, p) => { if (q[k]) { q[k].setAttribute('cx', moF(p[0])); q[k].setAttribute('cy', moF(p[1])); } };
  pos('head', j.head); pos('pel', j.hip); pos('n_h', j.arms[0].h); pos('f_h', j.arms[1].h);
  ['n', 'f'].forEach((s, i) => { if (q[s + '_db']) q[s + '_db'].setAttribute('transform', 'translate(' + moF(j.arms[i].h[0]) + ' ' + moF(j.arms[i].h[1]) + ')'); });
  if (q.band) { q.band.setAttribute('x1', moF(j.arms[0].h[0])); q.band.setAttribute('y1', moF(j.arms[0].h[1])); }
  if (q.shadow) {                                             // 影子：跟著身體在地上的範圍
    const xs = [j.hip[0], j.sho[0], j.legs[0].a[0], j.legs[1].a[0], j.arms[0].h[0]], lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
    q.shadow.setAttribute('cx', moF((lo + hi) / 2)); q.shadow.setAttribute('rx', moF((hi - lo) / 2 + 18));
  }
  if (r.cue !== st.cue && r.cue) { st.cue = r.cue; const c = el.querySelector('.mo-cue'); if (c) c.textContent = r.cue; }
}

/* 一個共用的動畫迴圈：畫面上還有示範動畫就繼續，都關掉了就停 */
let moLive = false;
const moEls = typeof document !== 'undefined' ? document.getElementsByClassName('mo') : [];
function moTick(ms) {
  if (!moEls.length) { moLive = false; return; }
  const open = document.querySelectorAll('dialog[open]'), top = open.length ? open[open.length - 1] : null;
  let busy = false;
  for (let i = 0; i < moEls.length; i++) {
    const el = moEls[i], st = moRun.get(el);
    if (top && !top.contains(el) && st) { if (el.getAttribute('data-play') === '1') busy = true; continue; }   // 被上層面板蓋住的先不畫，關掉後接著播
    if (el.getAttribute('data-play') !== '1') { if (!st || st.dirty !== false) { moDraw(el, ms); moRun.get(el).dirty = false; } continue; }   // 暫停的只畫一次
    moDraw(el, ms); busy = true;
  }
  if (busy || Array.prototype.some.call(moEls, el => !moRun.get(el))) requestAnimationFrame(moTick);
  else moLive = false;                                                 // 全部暫停而且都畫好了：停下迴圈，不耗電
}
function moKick() { if (!moLive && typeof requestAnimationFrame === 'function') { moLive = true; requestAnimationFrame(moTick); } }
const MO_ACT = {
  mo3Toggle: el => {
    const f = el.closest('.mo3'); if (!f) return; const vd = f.querySelector('video'); if (!vd) return;
    const on = vd.paused;
    if (on) { const p = vd.play && vd.play(); if (p && p.catch) p.catch(() => {}); } else if (vd.pause) vd.pause();
    f.setAttribute('data-play', on ? '1' : '0'); el.textContent = on ? 'Ⅱ' : '▶'; el.setAttribute('aria-label', on ? '暫停示範' : '播放示範');
  },
  moToggle: el => {
    const f = el.closest('.mo'); if (!f) return;
    const on = f.getAttribute('data-play') !== '1';
    f.setAttribute('data-play', on ? '1' : '0'); const st = moRun.get(f); if (st) st.dirty = true; el.textContent = on ? 'Ⅱ' : '▶'; el.setAttribute('aria-label', on ? '暫停示範' : '播放示範');
    moKick();
  }
};
