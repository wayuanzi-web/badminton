// 動畫：關鍵姿勢內插、自動取景、輸出影片
const { solve, V, Q, B } = require('./pose.cjs');
const { render } = require('./render.cjs');
const { spawn, execFileSync } = require('child_process');
function lerp(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => lerp(x, b[i], t));
  if (a && b && typeof a === 'object' && typeof b === 'object') { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = k in a && k in b ? lerp(a[k], b[k], t) : (k in a ? a[k] : b[k]); return o; }
  return t < 0.5 ? a : b;
}
const ease = u => 0.5 - Math.cos(Math.PI * u) / 2;
const total = act => act.seq.reduce((s, x) => s + x[1], 0);
function at(act, sec) {
  const seq = act.seq, tot = total(act); let t = ((sec % tot) + tot) % tot, i = 0;
  while (t > seq[i][1] && i < seq.length - 1) { t -= seq[i][1]; i++; }
  const a = act.keys[seq[i][0]], b = act.keys[seq[(i + 1) % seq.length][0]];
  const u = seq[i][1] ? Math.min(1, t / seq[i][1]) : 0, e = seq[i][3] === 'lin' ? u : seq[i][3] === 'in' ? 1 - Math.cos(Math.PI * u / 2) : seq[i][3] === 'out' ? Math.sin(Math.PI * u / 2) : ease(u);   // in、out：經過中間姿勢不停頓
  return { pose: lerp(a, b, e), seg: i, u };
}
function frameScene(act, sec) {
  const r = at(act, sec); const pose = act.mod ? act.mod(r.pose, sec, r) : r.pose; let G = solve(pose);
  if (act.ground) {   // 最低的腳碰地
    const { IDX } = require('./pose.cjs'); let m = 1e9;
    for (const S of ['L', 'R']) m = Math.min(m, G.h[IDX['foot' + S]][1] - 0.061, G.h[IDX['toes' + S]][1] - 0.022);
    pose.root = Object.assign({}, pose.root, { pos: [pose.root.pos[0], pose.root.pos[1] - m, pose.root.pos[2]] }); G = solve(pose);
  }
  const props = act.props ? act.props(G, pose, sec, r) : [];
  return { G, props: props.flat().filter(Boolean), pose };
}
// 跟拍：步法類在場上移動範圍大，鏡頭跟著人走（平滑後的骨盆水平位置 × TK），人在畫面裡才夠大
const TK = 0.9;
function rootAt(act, sec) { const { IDX } = require('./pose.cjs'); const s = frameScene(act, sec); const p = s.G.h[IDX.pelvis]; return [p[0], p[2]]; }
function trackOff(act, sec) {
  if (!act.cam || !act.cam.track) return [0, 0, 0];
  const tot = total(act); let x = 0, z = 0, n = 0;
  for (let i = -4; i <= 4; i++) { const w = 5 - Math.abs(i), r = rootAt(act, Math.min(tot, Math.max(0, sec + i * 0.09))); x += r[0] * w; z += r[1] * w; n += w; }
  return [x / n * TK, 0, z / n * TK];
}
// 跟拍時距離和中心也逐段算：平常人放大，跳起來揮拍那幾格再慢慢拉遠，整個人和拍子都不會出框
function trackPlan(act, cam, W, H) {
  if (act._tp) return act._tp;
  const { IDX } = require('./pose.cjs');
  const yw = cam.yaw * Math.PI / 180, pt = cam.pitch * Math.PI / 180, back = [Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)];
  const f = V.mul(back, -1), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f);
  const tot = total(act), dt = 1 / 15, n = Math.ceil(tot / dt) + 1, th = Math.tan(cam.fov * Math.PI / 360), raw = [];
  for (let i = 0; i < n; i++) {
    const sec = Math.min(tot, i * dt), s = frameScene(act, sec), to = trackOff(act, sec), pv = s.G.h[IDX.pelvis], pts = s.G.h.slice();
    pts.push(V.add(s.G.h[IDX.head], Q.rot(s.G.q[IDX.head], [0, 0.2, 0])));
    for (const p of s.props) if (!p.noFrame) for (let k = 0; k < p.tris.length; k += 27) { const q = [p.tris[k], p.tris[k + 1], p.tris[k + 2]]; if (Math.hypot(q[0] - pv[0], q[2] - pv[2]) <= 1.1) pts.push(q); }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const q of pts) { const d = V.sub(q, to), x = V.dot(d, r), y = V.dot(d, u); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    x0 -= 0.16; x1 += 0.16; y0 -= 0.14; y1 += 0.16;
    raw.push({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, d: Math.max((y1 - y0) / 2 / (0.9 * th), (x1 - x0) / 2 / (0.9 * th * W / H)) + 0.35 });
  }
  const wmax = Math.round(0.4 / dt), wavg = Math.round(0.3 / dt), at = i => raw[Math.max(0, Math.min(n - 1, i))];
  const need = raw.map((_, i) => { let m = 0, cx = 0, cy = 0, w = 0; for (let k = -wmax; k <= wmax; k++) { const o = at(i + k); if (o.d > m) m = o.d; } for (let k = -wmax; k <= wmax; k++) { const o = at(i + k), ww = o.d; cx += o.cx * ww; cy += o.cy * ww; w += ww; } return { d: m, cx: cx / w, cy: cy / w }; });
  const plan = need.map((_, i) => { let d = 0, cx = 0, cy = 0, c = 0; for (let k = -wavg; k <= wavg; k++) { const o = need[Math.max(0, Math.min(n - 1, i + k))]; d += o.d; cx += o.cx; cy += o.cy; c++; } return { d: Math.max(d / c, need[i].d * 0.97, cam.minDist || 0), cx: cx / c, cy: cy / c }; });
  act._tp = { plan, dt, r, u, n };
  return act._tp;
}
function camAt(act, cam, sec) {
  if (!cam.track) return cam;
  const tp = trackPlan(act, cam, cam.W || 720, cam.H || 540), x = sec / tp.dt, i = Math.max(0, Math.min(tp.n - 1, Math.floor(x))), j = Math.min(tp.n - 1, i + 1), t = Math.max(0, Math.min(1, x - i));
  const a = tp.plan[i], b = tp.plan[j], cx = a.cx + (b.cx - a.cx) * t, cy = a.cy + (b.cy - a.cy) * t, d = a.d + (b.d - a.d) * t;
  const o = trackOff(act, sec);
  return Object.assign({}, cam, { target: V.add(o, V.add(V.mul(tp.r, cx), V.mul(tp.u, cy))), dist: d });
}
// 自動取景：把所有影格的關節、道具框進畫面
function autoCam(act, W, H) {
  const c = act.cam || {}; const yaw = c.yaw == null ? 35 : c.yaw, pitch = c.pitch == null ? 8 : c.pitch, fov = c.fov || 26;
  const yw = yaw * Math.PI / 180, pt = pitch * Math.PI / 180;
  const back = [Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)];
  const f = V.mul(back, -1), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f);
  const pts = []; const tot = total(act);
  for (let i = 0; i < 24; i++) { const s = frameScene(act, tot * i / 24), to = trackOff(act, tot * i / 24); for (const h of s.G.h) pts.push(V.sub(h, to)); { const { IDX, Q: QQ } = require('./pose.cjs'); const hq = s.G.q[IDX.head]; pts.push(V.sub(V.add(s.G.h[IDX.head], QQ.rot(hq, [0, 0.2, 0])), to)); } for (const p of s.props) if (!p.noFrame) for (let k = 0; k < p.tris.length; k += 27) { const q = [p.tris[k], p.tris[k + 1], p.tris[k + 2]]; if (c.track) { const { IDX: I2 } = require('./pose.cjs'); const pv = s.G.h[I2.pelvis]; if (Math.hypot(q[0] - pv[0], q[2] - pv[2]) > 1.1) continue; } pts.push(V.sub(q, to)); } }
  // 頭頂、腳底多留一點
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const cen = [0, 0, 0];
  pts.forEach(p => { cen[0] += p[0] / pts.length; cen[1] += p[1] / pts.length; cen[2] += p[2] / pts.length; });
  pts.forEach(p => { const d = V.sub(p, cen), x = V.dot(d, r), y = V.dot(d, u); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  const pad = 0.14; x0 -= pad; x1 += pad; y0 -= pad * 0.9; y1 += pad * 1.2;
  const target = V.add(cen, V.add(V.mul(r, (x0 + x1) / 2), V.mul(u, (y0 + y1) / 2)));
  const th = Math.tan(fov * Math.PI / 360);
  // 透視投影下所有點都要在畫面裡（靠近鏡頭的點會變大），用二分法找最近的距離
  const fits = (d) => { const C = V.add(target, V.mul(back, d)); for (const p of pts) { const q = V.sub(p, C), z = V.dot(q, f); if (z < 0.3) return false;
      const sx = Math.abs(V.dot(q, r)) / z / th * H / W, sy = Math.abs(V.dot(q, u) - 0) / z / th; if (sx > 0.9 || sy > 0.9) return false; } return true; };
  let lo = 1, hi = 30; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
  const dist = Math.max(c.minDist || 2.2, hi * (c.zoom || 1));
  return Object.assign({ target, target0: target, yaw, pitch, dist, fov, track: !!c.track, W, H }, c.fixed || {});
}
function sceneAt(act, sec, cam, W, H, ss) {
  const s = frameScene(act, sec);
  return render({ G: s.G, props: s.props, cam: camAt(act, cam, sec), W, H, ss: ss || 2, hi: act.hi || {}, court: act.court, floor: act.floor, marks: typeof act.marks === 'function' ? act.marks(sec) : act.marks });
}
function sheet(act, n, file, W, H) {
  W = W || 320; H = H || 240; const cam = autoCam(act, W, H); const tot = total(act); const fs = require('fs');
  const files = []; for (let i = 0; i < n; i++) { const img = sceneAt(act, tot * i / n, cam, W, H, 2); const f = `/tmp/sh_${process.pid}_${i}.png`; require('./render.cjs').savePNG(img, W, H, f); files.push(f); }
  const cols = Math.min(n, 4), rows = Math.ceil(n / cols);
  const layout = files.map((_, i) => `${(i % cols) * W}_${Math.floor(i / cols) * H}`).join('|');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', `xstack=inputs=${n}:layout=${layout}:fill=white`, file]);
  files.forEach(f => fs.unlinkSync(f));
}
async function video(act, base, W, H, fps) {
  W = W || 720; H = H || 540; fps = fps || 30; const cam = autoCam(act, W, H); const tot = total(act); const n = Math.round(tot * fps);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', W + 'x' + H, '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p', '-profile:v', 'main', '-movflags', '+faststart', base + '.mp4']);
  const w = buf => new Promise(res => { if (!ff.stdin.write(buf)) ff.stdin.once('drain', res); else res(); });
  let poster = null; const done = new Map();   // 停住不動或重複的一圈：畫面一樣就不重畫
  const key = sec => { const s = frameScene(act, sec), h = require('crypto').createHash('md5'), r = a => { for (const v of a) h.update(v.toFixed(4) + ' '); }; s.G.q.forEach(r); s.G.h.forEach(r); s.props.forEach(p => r(p.tris)); if (typeof act.marks === 'function') act.marks(sec).forEach(m => r([m.x, m.z])); return cam.track ? 'f' + sec : h.digest('hex'); };
  for (let i = 0; i < n; i++) { const kk = key(i / fps); let img = done.get(kk); if (!img) { img = sceneAt(act, i / fps, cam, W, H, 2); done.set(kk, img); } if (i === (act.posterFrame != null ? Math.round(act.posterFrame * fps) : 0)) poster = img; await w(img); }
  ff.stdin.end(); await new Promise(res => ff.on('close', res));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', base + '.mp4', '-c:v', 'libvpx-vp9', '-crf', '36', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', base + '.webm']);
  require('./render.cjs').savePNG(poster, W, H, base + '_poster.png');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', base + '_poster.png', '-q:v', '5', base + '.jpg']);
  return { n, tot, cam };
}
module.exports = { camAt, trackOff, lerp, ease, at, total, frameScene, autoCam, sceneAt, sheet, video };
