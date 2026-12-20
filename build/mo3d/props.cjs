// 道具網格：圓柱、方塊、啞鈴、椅子、球拍、羽球、彈力帶、跳繩
const { V, Q, boneP, J } = require('./pose.cjs');
function cyl(p0, p1, r0, r1, n, out, caps) {
  n = n || 18; const d = V.norm(V.sub(p1, p0)); const a = V.norm(V.cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = V.cross(d, a);
  const ring = (c, r, i) => { const t = i / n * 2 * Math.PI; return V.add(c, V.add(V.mul(a, Math.cos(t) * r), V.mul(b, Math.sin(t) * r))); };
  const rn = i => { const t = i / n * 2 * Math.PI; return V.add(V.mul(a, Math.cos(t)), V.mul(b, Math.sin(t))); };
  for (let i = 0; i < n; i++) {
    const A = ring(p0, r0, i), B = ring(p0, r0, i + 1), C = ring(p1, r1 == null ? r0 : r1, i), D = ring(p1, r1 == null ? r0 : r1, i + 1);
    out.t.push(...A, ...B, ...C, ...B, ...D, ...C); out.n.push(...rn(i), ...rn(i + 1), ...rn(i), ...rn(i + 1), ...rn(i + 1), ...rn(i));
    if (caps !== false) { out.t.push(...p0, ...B, ...A, ...p1, ...C, ...D); const m = V.mul(d, -1); out.n.push(...m, ...m, ...m, ...d, ...d, ...d); }
  }
  return out;
}
function box(c, ax, ay, az, out) { // c 中心，ax/ay/az 半邊向量
  const s = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]].map(k => V.add(c, V.add(V.mul(ax, k[0]), V.add(V.mul(ay, k[1]), V.mul(az, k[2])))));
  const F = [[0, 1, 3, 2, ax], [4, 6, 7, 5, V.mul(ax, -1)], [0, 4, 5, 1, ay], [2, 3, 7, 6, V.mul(ay, -1)], [0, 2, 6, 4, az], [1, 5, 7, 3, V.mul(az, -1)]];
  for (const [a, b, cc, d, nn] of F) { const n = V.norm(nn); out.t.push(...s[a], ...s[b], ...s[cc], ...s[a], ...s[cc], ...s[d]); for (let i = 0; i < 6; i++) out.n.push(...n); }
  return out;
}
const mk = () => ({ t: [], n: [] });
const fin = (o, mat, extra) => Object.assign({ tris: new Float32Array(o.t), nrm: new Float32Array(o.n), mat }, extra || {});
const MAT = {
  iron: { c: [0.16, 0.165, 0.18], s: 0.55, sp: 40 }, chrome: { c: [0.55, 0.56, 0.58], s: 0.9, sp: 60 },
  pad: { c: [0.26, 0.24, 0.24], s: 0.3, sp: 22 }, wood: { c: [0.56, 0.43, 0.3], s: 0.12, sp: 18 },
  frame: { c: [0.2, 0.21, 0.23], s: 0.5, sp: 40 }, racket: { c: [0.12, 0.3, 0.55], s: 0.7, sp: 50 }, grip: { c: [0.12, 0.12, 0.13], s: 0.15, sp: 15 },
  string: { c: [0.86, 0.87, 0.89], s: 0.15, sp: 20, amb: 0.8 }, feather: { c: [0.97, 0.97, 0.96], s: 0.1, sp: 10 }, cork: { c: [0.85, 0.83, 0.8], s: 0.1, sp: 10 },
  band: { c: [0.85, 0.32, 0.12], s: 0.3, sp: 25 }, rope: { c: [0.15, 0.16, 0.18], s: 0.3, sp: 20 }, table: { c: [0.62, 0.5, 0.36], s: 0.15, sp: 20 },
  net: { c: [0.2, 0.22, 0.24], s: 0.1, sp: 10 }, cone: { c: [0.95, 0.55, 0.12], s: 0.3, sp: 20 }
};
// 手握的位置與方向（全域）：握拳中心、手掌橫向（拇指那邊）、手指方向、掌心方向
function handFrame(G, S) {
  const sg = S === 'L' ? 1 : -1, i = require('./skel.cjs').IDX['hand' + S], q = G.q[i];
  const mcp = J['mcp_middle' + S], wr = J['wrist' + S];
  const c = boneP(G, 'hand' + S, V.add(V.lerp(wr, mcp, 0.82), [0, -0.012, 0.028]));
  return { c, lat: Q.rot(q, [sg, 0, 0]), fwd: Q.rot(q, [0, -1, 0]), palm: Q.rot(q, [0, 0, 1]) };
}
function dumbbell(G, S, opt) {
  opt = opt || {}; const h = handFrame(G, S); const o = mk(); const ax = h.lat, L = opt.len || 0.075, pl = opt.plate || 0.065, pw = opt.pw || 0.045;
  cyl(V.add(h.c, V.mul(ax, -L)), V.add(h.c, V.mul(ax, L)), 0.016, null, 16, o);
  const hexes = [-1, 1].map(s => [V.add(h.c, V.mul(ax, s * L)), V.add(h.c, V.mul(ax, s * (L + pw)))]);
  for (const [a, b] of hexes) cyl(a, b, pl, null, 6, o);
  return fin(o, MAT.iron);
}
// 啞鈴直立捧在胸前（高腳杯）：兩手托住上方那片
function gobletDB(G) {
  const a = handFrame(G, 'L'), b = handFrame(G, 'R'); const IDX = require('./skel.cjs').IDX;
  const top = V.mul(V.add(a.c, b.c), 0.5); const up = Q.rot(G.q[IDX.spC], [0, 1, 0]);
  const o = mk(); const c0 = V.add(top, V.mul(up, 0.02)), c1 = V.add(c0, V.mul(up, -0.2));
  cyl(c0, V.add(c0, V.mul(up, -0.05)), 0.075, null, 6, o); cyl(c1, V.add(c1, V.mul(up, 0.05)), 0.075, null, 6, o);
  cyl(c0, c1, 0.017, null, 14, o);
  return fin(o, MAT.iron);
}
function bench(c, len, wid, h, yaw, out) { // 長凳：c 中心地面位置
  const o = mk(); const ya = (yaw || 0) * Math.PI / 180, ax = [Math.cos(ya), 0, -Math.sin(ya)], az = [Math.sin(ya), 0, Math.cos(ya)];
  box([c[0], h - 0.04, c[2]], V.mul(ax, len / 2), [0, 0.04, 0], V.mul(az, wid / 2), o);
  const p = fin(o, MAT.pad);
  const f = mk(); for (const s of [-1, 1]) { const lc = V.add([c[0], (h - 0.08) / 2, c[2]], V.mul(ax, s * (len / 2 - 0.1))); box(lc, V.mul(ax, 0.02), [0, (h - 0.08) / 2, 0], V.mul(az, wid / 2 - 0.03), f); box(V.add([c[0], 0.015, c[2]], V.mul(ax, s * (len / 2 - 0.1))), V.mul(ax, 0.04), [0, 0.015, 0], V.mul(az, wid / 2 + 0.02), f); }
  return [p, fin(f, MAT.chrome)];
}
function chair(c, yaw) { // 椅子：座高 0.46
  const ya = (yaw || 0) * Math.PI / 180, ax = [Math.cos(ya), 0, -Math.sin(ya)], az = [Math.sin(ya), 0, Math.cos(ya)];
  const o = mk(); box([c[0], 0.445, c[2]], V.mul(ax, 0.22), [0, 0.02, 0], V.mul(az, 0.21), o);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(V.add([c[0], 0.215, c[2]], V.add(V.mul(ax, sx * 0.19), V.mul(az, sz * 0.18))), V.mul(ax, 0.018), [0, 0.215, 0], V.mul(az, 0.018), o);
  box(V.add([c[0], 0.68, c[2]], V.mul(az, -0.2)), V.mul(ax, 0.22), [0, 0.22, 0], V.mul(az, 0.018), o);
  return fin(o, MAT.wood);
}
function table(c, h, w, d) { const o = mk(); box([c[0], h - 0.02, c[2]], [w / 2, 0, 0], [0, 0.02, 0], [0, 0, d / 2], o);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box([c[0] + sx * (w / 2 - 0.05), (h - 0.04) / 2, c[2] + sz * (d / 2 - 0.05)], [0.02, 0, 0], [0, (h - 0.04) / 2, 0], [0, 0, 0.02], o);
  return fin(o, MAT.table); }
// 球拍：手握位置往拇指那側伸出；angle 是拍子相對手掌橫向往手指方向傾斜的角度
function racket(G, S, opt) {
  opt = opt || {}; const h = handFrame(G, S);
  const tilt = (opt.tilt == null ? 35 : opt.tilt) * Math.PI / 180;
  let dir = V.norm(V.add(V.mul(h.lat, Math.cos(tilt)), V.mul(h.fwd, Math.sin(tilt))));
  if (opt.dir) dir = V.norm(opt.dir);
  let face = V.norm(V.sub(h.palm, V.mul(dir, V.dot(h.palm, dir))));
  if (opt.faceRot) { const q = Q.axis(dir, opt.faceRot); face = Q.rot(q, face); }
  const side = V.cross(dir, face);
  const butt = V.add(h.c, V.mul(dir, -0.07)), gEnd = V.add(h.c, V.mul(dir, 0.13)), sEnd = V.add(gEnd, V.mul(dir, 0.27));
  const g = mk(); cyl(butt, gEnd, 0.0145, 0.0125, 8, g);
  const fr = mk(); cyl(gEnd, sEnd, 0.0045, 0.004, 8, fr);
  // 拍框：橢圓
  const hc = V.add(sEnd, V.mul(dir, 0.115)), RA = 0.118, RB = 0.1; const N = 40;
  const pt = i => { const t = i / N * 2 * Math.PI; return V.add(hc, V.add(V.mul(dir, Math.cos(t) * RA - 0.0), V.mul(side, Math.sin(t) * RB))); };
  for (let i = 0; i < N; i++) cyl(pt(i), pt(i + 1), 0.0055, null, 6, fr, false);
  // 拍線：薄片（半透明效果用淡色）
  const st = mk(); for (let i = 0; i < N; i++) { const a = pt(i), b = pt(i + 1); st.t.push(...hc, ...a, ...b); st.n.push(...face, ...face, ...face); }
  const strings = fin(st, MAT.string, { strings: { c: hc, dir, side, face } });
  return [fin(g, MAT.grip), fin(fr, MAT.racket), strings];
}
function shuttle(p, dir) { // p：球頭位置，dir：飛行方向（球頭朝前）
  dir = V.norm(dir || [0, -1, 0]); const o = mk(), f = mk();
  const back = V.mul(dir, -1);
  cyl(p, V.add(p, V.mul(back, 0.025)), 0.012, 0.013, 12, o);
  cyl(V.add(p, V.mul(back, 0.025)), V.add(p, V.mul(back, 0.085)), 0.013, 0.032, 16, f);
  return [fin(o, MAT.cork), fin(f, MAT.feather)];
}
function tube(pts, r, mat) { const o = mk(); for (let i = 0; i < pts.length - 1; i++) cyl(pts[i], pts[i + 1], r, null, 8, o, false); return fin(o, mat); }
function cone(c) { const o = mk(); cyl([c[0], 0.005, c[2]], [c[0], 0.2, c[2]], 0.07, 0.008, 14, o); return fin(o, MAT.cone); }
module.exports = { cyl, box, mk, fin, MAT, handFrame, dumbbell, gobletDB, bench, chair, table, racket, shuttle, tube, cone };
