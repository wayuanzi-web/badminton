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
  const u = seq[i][1] ? Math.min(1, t / seq[i][1]) : 0, e = seq[i][3] === 'lin' ? u : ease(u);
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
// 自動取景：把所有影格的關節、道具框進畫面
function autoCam(act, W, H) {
  const c = act.cam || {}; const yaw = c.yaw == null ? 35 : c.yaw, pitch = c.pitch == null ? 8 : c.pitch, fov = c.fov || 26;
  const yw = yaw * Math.PI / 180, pt = pitch * Math.PI / 180;
  const back = [Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)];
  const f = V.mul(back, -1), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f);
  const pts = []; const tot = total(act);
  for (let i = 0; i < 24; i++) { const s = frameScene(act, tot * i / 24); for (const h of s.G.h) pts.push(h); { const { IDX, Q: QQ } = require('./pose.cjs'); const hq = s.G.q[IDX.head]; pts.push(V.add(s.G.h[IDX.head], QQ.rot(hq, [0, 0.2, 0]))); } for (const p of s.props) if (!p.noFrame) for (let k = 0; k < p.tris.length; k += 27) pts.push([p.tris[k], p.tris[k + 1], p.tris[k + 2]]); }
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
  return Object.assign({ target, yaw, pitch, dist, fov }, c.fixed || {});
}
function sceneAt(act, sec, cam, W, H, ss) {
  const s = frameScene(act, sec);
  return render({ G: s.G, props: s.props, cam, W, H, ss: ss || 2, hi: act.hi || {}, court: act.court, floor: act.floor });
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
  let poster = null;
  for (let i = 0; i < n; i++) { const img = sceneAt(act, i / fps, cam, W, H, 2); if (i === (act.posterFrame != null ? Math.round(act.posterFrame * fps) : 0)) poster = img; await w(img); }
  ff.stdin.end(); await new Promise(res => ff.on('close', res));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', base + '.mp4', '-c:v', 'libvpx-vp9', '-crf', '36', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', base + '.webm']);
  require('./render.cjs').savePNG(poster, W, H, base + '_poster.png');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', base + '_poster.png', '-q:v', '5', base + '.jpg']);
  return { n, tot, cam };
}
module.exports = { lerp, ease, at, total, frameScene, autoCam, sceneAt, sheet, video };
