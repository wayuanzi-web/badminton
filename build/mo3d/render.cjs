// 離線渲染：骨架蒙皮 → 透視投影 → z-buffer → 灰白寫實著色（漫射、高光、環境遮蔽、交界暗線、肌纖維）＋地面陰影＋目標肌群上紅色
const fs = require('fs');
const { V, Q, B } = require('./pose.cjs');
const C = (process.env.MO3D_CACHE || require('path').join(__dirname, 'cache'));
const ld = (f, T) => new T(fs.readFileSync(C + '/' + f).buffer.slice(0));
const POS = ld('pos.f32', Float32Array), NRM = ld('nrm.f32', Float32Array), IDX = ld('idx.u32', Uint32Array), PID = ld('pid.i32', Int32Array);
const BI = ld('bi.u8', Uint8Array), BW = ld('bw.f32', Float32Array);
const PARTS = JSON.parse(fs.readFileSync(C + '/parts.json', 'utf8'));
const NV = POS.length / 3, NT = IDX.length / 3;
// 區域：沿用肌肉位置圖的分區規則
const VIS = [['delt', /deltoid/i], ['pec', /pectoralis major/i], ['biceps', /biceps brachii/i],
  ['forearm_flex', /brachioradialis|flexor carpi|flexor digitorum superficialis|flexor digitorum profundus|palmaris|pronator|flexor pollicis longus/i],
  ['forearm_ext', /extensor carpi|extensor digitorum(?! longus| brevis)|extensor digiti minimi|extensor indicis|extensor pollicis|abductor pollicis longus|anconeus|supinator/i],
  ['triceps', /triceps/i], ['abs', /Rectus abdominis \(patch\)|Linea alba/i], ['oblique', /external oblique/i],
  ['lat', /Latissimus dorsi \(patch\)/i], ['teres_major', /teres major/i], ['infraspinatus', /infraspinatus/i], ['teres_minor', /teres minor/i],
  ['trap_desc', /Descending part of .*trapezius/i], ['trap_trans', /Transverse part of .*trapezius/i], ['trap_asc', /Ascending part of .*trapezius/i],
  ['erector', /(iliocostalis|longissimus|spinalis) (lumborum|thoracis)|^spinalis$|Thoracolumbar fascia \(patch\)/i],
  ['gmed', /gluteus medius|gluteus minimus/i], ['gmax', /gluteus maximus/i], ['ham', /biceps femoris|semitendinosus|semimembranosus/i],
  ['adductors', /adductor (longus|brevis|magnus|minimus)|gracilis|pectineus/i], ['quad', /rectus femoris|vastus/i], ['tib', /tibialis anterior/i],
  ['gastro', /gastrocnemius|plantaris/i], ['soleus', /soleus/i], ['achilles', /calcaneal tendon/i], ['iliopsoas', /iliacus|psoas/i],
  ['rhomboid', /rhomboid/i], ['supraspinatus', /supraspinatus/i], ['serratus', /serratus anterior/i]];
const REG = {}; VIS.forEach(([k], i) => REG[k] = i + 1);
const partInfo = {};   // id → {kind, reg, axis...}
for (const id in PARTS.names) { const nm = PARTS.names[id] || ''; let r = 0; for (let i = 0; i < VIS.length; i++) if (VIS[i][1].test(nm)) { r = i + 1; break; } partInfo[id] = { kind: PARTS.kinds[id] || 'm', reg: r, name: nm }; }
// 每個頂點的部位編號 → 小編號，方便查表
const pidList = [...new Set(PID)]; const pidMap = new Map(pidList.map((p, i) => [p, i]));
const VP = new Uint16Array(NV); for (let v = 0; v < NV; v++) VP[v] = pidMap.get(PID[v]);
const KIND = new Uint8Array(pidList.length + 64), PREG = new Uint8Array(pidList.length + 64);
const KC = { m: 0, b: 1, s: 2, t: 3 };
pidList.forEach((p, i) => { const inf = partInfo[p] || { kind: 'm', reg: 0 }; KIND[i] = KC[inf.kind] != null ? KC[inf.kind] : 0; PREG[i] = inf.reg; });
// 每塊肌肉的主軸（肌纖維方向），靜止姿勢
const AX = new Float32Array(pidList.length * 12);
{
  const acc = pidList.map(() => ({ n: 0, s: [0, 0, 0], c: [0, 0, 0, 0, 0, 0] }));
  for (let v = 0; v < NV; v++) { const a = acc[VP[v]]; a.n++; a.s[0] += POS[v * 3]; a.s[1] += POS[v * 3 + 1]; a.s[2] += POS[v * 3 + 2]; }
  acc.forEach(a => a.m = a.s.map(x => x / Math.max(1, a.n)));
  for (let v = 0; v < NV; v++) { const a = acc[VP[v]], x = POS[v * 3] - a.m[0], y = POS[v * 3 + 1] - a.m[1], z = POS[v * 3 + 2] - a.m[2]; a.c[0] += x * x; a.c[1] += y * y; a.c[2] += z * z; a.c[3] += x * y; a.c[4] += x * z; a.c[5] += y * z; }
  acc.forEach((a, i) => {
    const M = [[a.c[0], a.c[3], a.c[4]], [a.c[3], a.c[1], a.c[5]], [a.c[4], a.c[5], a.c[2]]];
    let e = [0.3, 1, 0.2]; for (let k = 0; k < 30; k++) { e = V.norm([M[0][0] * e[0] + M[0][1] * e[1] + M[0][2] * e[2], M[1][0] * e[0] + M[1][1] * e[1] + M[1][2] * e[2], M[2][0] * e[0] + M[2][1] * e[1] + M[2][2] * e[2]]); }
    let e1 = V.norm(V.cross(e, Math.abs(e[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = V.cross(e, e1);
    const lam = Math.sqrt(Math.max(1e-8, (M[0][0] + M[1][1] + M[2][2] - V.dot(e, [M[0][0] * e[0] + M[0][1] * e[1] + M[0][2] * e[2], M[1][0] * e[0] + M[1][1] * e[1] + M[1][2] * e[2], M[2][0] * e[0] + M[2][1] * e[1] + M[2][2] * e[2]])) / Math.max(1, a.n) / 2));
    AX.set([...a.m, ...e, ...e1, ...e2], i * 12); AX[i * 12 + 11] = AX[i * 12 + 11]; acc[i].r = lam;
  });
  acc.forEach((a, i) => { partInfo['_r' + i] = Math.max(0.004, a.r); });
}
const SUPER = /pectoralis major|external oblique|serratus anterior|deltoid|trapezius|teres major|infraspinatus|teres minor|gluteus|triceps|biceps|brachi|carpi|digit|pollicis|anconeus|pronator|supinator|tensor fasciae|palmaris|Skin|ear|vastus|rectus femoris|sartorius|gracilis|adductor|semitend|semimem|iliotibial|latissimus/i;
const SUPP = new Uint8Array(pidList.length + 8), UNDERP = new Uint8Array(pidList.length + 8);
const SKINI = pidList.indexOf(900001), SKSM = !process.env.MO3D_NOSKSM;   // 頭、手、腳的皮膚另外畫，邊緣才能修圓
// 前鋸肌在手舉高時會被拉成一片片鋸齒，讓皮膚層蓋住（MO3D_SERR=1 可看原本的樣子）
const XA = +(process.env.MO3D_XA || 0.15), YA = +(process.env.MO3D_YA || 1.04), PXC = !process.env.MO3D_TRICLIP;
const UNI = !process.env.MO3D_NOUNI;   // 補皮各塊之間不畫輪廓線、不畫肌纖維，看起來是同一層皮
const DEEPER = process.env.MO3D_SERR ? /^$/ : /serratus anterior/i;
const SOFT = new Uint8Array(pidList.length), SOFTX = new Uint8Array(pidList.length + 8); pidList.forEach((p, i) => { if (/serratus anterior/i.test((partInfo[p] || {}).name || '')) SOFTX[i] = 1; }); const SOFTRE = process.env.MO3D_SOFT ? /serratus anterior/i : /^$/; pidList.forEach((p, i) => { if (SOFTRE.test((partInfo[p] || {}).name || '')) SOFT[i] = 1; });
pidList.forEach((p, i) => { const nm = (partInfo[p] || {}).name || ''; SUPP[i] = SUPER.test(nm) && !DEEPER.test(nm) && p < 900002 ? 1 : 0; if (p >= 900002 && p <= 900006) { SUPP[i] = 0; UNDERP[i] = 1; } if (p === 900001) SUPP[i] = 1; });
const PR = new Float32Array(pidList.length); pidList.forEach((p, i) => PR[i] = partInfo['_r' + i]);

function skin(G) {
  const nb = B.length, M = new Float32Array(nb * 12);
  for (let b = 0; b < nb; b++) {
    const q = G.q[b], h = G.h[b], r = B[b].head;
    const x = q[0], y = q[1], z = q[2], w = q[3];
    const m = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
    // 列優先: col0 = m[0..2]
    const t = [h[0] - (m[0] * r[0] + m[3] * r[1] + m[6] * r[2]), h[1] - (m[1] * r[0] + m[4] * r[1] + m[7] * r[2]), h[2] - (m[2] * r[0] + m[5] * r[1] + m[8] * r[2])];
    M.set([...m, ...t], b * 12);
  }
  const P = new Float32Array(NV * 3), N = new Float32Array(NV * 3);
  for (let v = 0; v < NV; v++) {
    let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
    const x = POS[v * 3], y = POS[v * 3 + 1], z = POS[v * 3 + 2], a = NRM[v * 3], bb = NRM[v * 3 + 1], c = NRM[v * 3 + 2];
    for (let k = 0; k < 4; k++) {
      const w = BW[v * 4 + k]; if (!w) continue; const o = BI[v * 4 + k] * 12;
      px += w * (M[o] * x + M[o + 3] * y + M[o + 6] * z + M[o + 9]); py += w * (M[o + 1] * x + M[o + 4] * y + M[o + 7] * z + M[o + 10]); pz += w * (M[o + 2] * x + M[o + 5] * y + M[o + 8] * z + M[o + 11]);
      nx += w * (M[o] * a + M[o + 3] * bb + M[o + 6] * c); ny += w * (M[o + 1] * a + M[o + 4] * bb + M[o + 7] * c); nz += w * (M[o + 2] * a + M[o + 5] * bb + M[o + 8] * c);
    }
    P[v * 3] = px; P[v * 3 + 1] = py; P[v * 3 + 2] = pz; const l = Math.hypot(nx, ny, nz) || 1; N[v * 3] = nx / l; N[v * 3 + 1] = ny / l; N[v * 3 + 2] = nz / l;
  }
  return { P, N };
}
function boxBlur(src, W, H, r, out) {
  r = Math.max(1, Math.round(r)); const tmp = new Float32Array(W * H); out = out || new Float32Array(W * H); const d = 2 * r + 1;
  for (let y = 0; y < H; y++) { let s = 0; const o = y * W; for (let x = -r - 1; x < r; x++) s += src[o + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x++) { s += src[o + Math.min(W - 1, x + r)] - src[o + Math.max(0, x - r - 1)]; tmp[o + x] = s / d; } }
  for (let x = 0; x < W; x++) { let s = 0; for (let y = -r - 1; y < r; y++) s += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y++) { s += tmp[Math.min(H - 1, y + r) * W + x] - tmp[Math.max(0, y - r - 1) * W + x]; out[y * W + x] = s / d; } }
  return out;
}
const blur = (a, W, H, r) => { let b = boxBlur(a, W, H, r * 0.58); b = boxBlur(b, W, H, r * 0.58); return boxBlur(b, W, H, r * 0.58); };

/* 場景：{G, props:[{tris:Float32Array(9n), mat}], cam:{target, yaw, pitch, dist, fov}, hi:{reg: level}, W, H, ss} */
function render(sc) {
  const ss = sc.ss || 2, W = sc.W * ss, H = sc.H * ss;
  const { P, N } = skin(sc.G);
  const cam = sc.cam, T = cam.target, yw = cam.yaw * Math.PI / 180, pt = cam.pitch * Math.PI / 180;
  const Cp = V.add(T, V.mul([Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)], cam.dist));
  const f = V.norm(V.sub(T, Cp)), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f);
  const foc = (H / 2) / Math.tan((cam.fov || 24) * Math.PI / 360);
  const cx = W / 2 + (cam.sx || 0) * W, cy = H / 2 + (cam.sy || 0) * H;
  const depth = new Float32Array(W * H).fill(1e9), id = new Int32Array(W * H).fill(-1);
  const nb = new Float32Array(W * H * 3), rb = new Float32Array(W * H * 3), wb = new Float32Array(W * H * 3);
  const FILL = new Uint8Array(W * H); const skD = new Float32Array(W * H).fill(1e9), skI = new Int8Array(W * H).fill(-1), skN = new Float32Array(W * H * 3), skR = new Float32Array(W * H * 3), skW = new Float32Array(W * H * 3); const ud = new Float32Array(W * H).fill(1e9), ui = new Int32Array(W * H).fill(-1), un = new Float32Array(W * H * 3), ur = new Float32Array(W * H * 3), uw = new Float32Array(W * H * 3), us = new Float32Array(W * H);
  // 道具：材質編號從 60000 起
  const extra = []; (sc.props || []).forEach((p, k) => extra.push(p));
  function rasterTri(ax, ay, az, bx, by, bz, cx_, cy_, cz, cb, dep) { /* z 是視線深度 */
    dep = dep || depth;
    const area = (bx - ax) * (cy_ - ay) - (by - ay) * (cx_ - ax); if (Math.abs(area) < 1e-12) return;
    const minx = Math.max(0, Math.floor(Math.min(ax, bx, cx_))), maxx = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx_)));
    const miny = Math.max(0, Math.floor(Math.min(ay, by, cy_))), maxy = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy_)));
    if (minx > maxx || miny > maxy) return;
    const iz0 = 1 / az, iz1 = 1 / bz, iz2 = 1 / cz;
    for (let py = miny; py <= maxy; py++) for (let px = minx; px <= maxx; px++) {
      const qx = px + .5, qy = py + .5;
      const w0 = ((bx - qx) * (cy_ - qy) - (by - qy) * (cx_ - qx)) / area, w1 = ((cx_ - qx) * (ay - qy) - (cy_ - qy) * (ax - qx)) / area, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const iz = w0 * iz0 + w1 * iz1 + w2 * iz2, z = 1 / iz, k = py * W + px;
      if (z >= dep[k]) continue;
      dep[k] = z; cb(k, w0 * iz0 * z, w1 * iz1 * z, w2 * iz2 * z);
    }
  }
  const proj = (x, y, z) => { const dx = x - Cp[0], dy = y - Cp[1], dz = z - Cp[2]; const zz = dx * f[0] + dy * f[1] + dz * f[2]; return [cx + (dx * r[0] + dy * r[1] + dz * r[2]) / zz * foc, cy - (dx * u[0] + dy * u[1] + dz * u[2]) / zz * foc, zz]; };
  const SX = new Float32Array(NV), SY = new Float32Array(NV), SZ = new Float32Array(NV);
  for (let v = 0; v < NV; v++) { const p = proj(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); SX[v] = p[0]; SY[v] = p[1]; SZ[v] = p[2]; }
  for (let t = 0; t < NT; t++) {
    const a = IDX[t * 3], b = IDX[t * 3 + 1], c = IDX[t * 3 + 2];
    const pid = VP[a];
    if (SKSM && pid === SKINI) { rasterTri(SX[a], SY[a], SZ[a], SX[b], SY[b], SZ[b], SX[c], SY[c], SZ[c], (k, w0, w1, w2) => { skI[k] = 1;
        for (let j = 0; j < 3; j++) { skN[k * 3 + j] = w0 * N[a * 3 + j] + w1 * N[b * 3 + j] + w2 * N[c * 3 + j]; skR[k * 3 + j] = w0 * POS[a * 3 + j] + w1 * POS[b * 3 + j] + w2 * POS[c * 3 + j]; skW[k * 3 + j] = w0 * P[a * 3 + j] + w1 * P[b * 3 + j] + w2 * P[c * 3 + j]; } }, skD); continue; }
    if (UNDERP[pid]) {
      // 腋下皮膚皺摺：靜止姿勢時被手臂蓋住、離身體中線較遠的那一片外層皮，手一舉高就變成白色鋸齒破片，不畫
      if (XA > 0 && !PXC) { const cxr = Math.abs(POS[a * 3] + POS[b * 3] + POS[c * 3]) / 3, cyr = (POS[a * 3 + 1] + POS[b * 3 + 1] + POS[c * 3 + 1]) / 3; if (cyr > YA && cxr > XA) continue; }
      // 這塊內層三角形被骨架拉長了多少：手舉高時腋下的補皮會被拉成長條破片
      let st = 0; for (const [m, n] of [[a, b], [b, c], [c, a]]) { const L0 = Math.hypot(POS[m * 3] - POS[n * 3], POS[m * 3 + 1] - POS[n * 3 + 1], POS[m * 3 + 2] - POS[n * 3 + 2]), L1 = Math.hypot(P[m * 3] - P[n * 3], P[m * 3 + 1] - P[n * 3 + 1], P[m * 3 + 2] - P[n * 3 + 2]); if (L0 > 1e-6) st = Math.max(st, L1 / L0); }
      rasterTri(SX[a], SY[a], SZ[a], SX[b], SY[b], SZ[b], SX[c], SY[c], SZ[c], (k, w0, w1, w2) => { ui[k] = pid; us[k] = st;
        for (let j = 0; j < 3; j++) { un[k * 3 + j] = w0 * N[a * 3 + j] + w1 * N[b * 3 + j] + w2 * N[c * 3 + j]; ur[k * 3 + j] = w0 * POS[a * 3 + j] + w1 * POS[b * 3 + j] + w2 * POS[c * 3 + j]; uw[k * 3 + j] = w0 * P[a * 3 + j] + w1 * P[b * 3 + j] + w2 * P[c * 3 + j]; } }, ud); continue; }
    rasterTri(SX[a], SY[a], SZ[a], SX[b], SY[b], SZ[b], SX[c], SY[c], SZ[c], (k, w0, w1, w2) => {
      id[k] = pid;
      for (let j = 0; j < 3; j++) {
        nb[k * 3 + j] = w0 * N[a * 3 + j] + w1 * N[b * 3 + j] + w2 * N[c * 3 + j];
        rb[k * 3 + j] = w0 * POS[a * 3 + j] + w1 * POS[b * 3 + j] + w2 * POS[c * 3 + j];
        wb[k * 3 + j] = w0 * P[a * 3 + j] + w1 * P[b * 3 + j] + w2 * P[c * 3 + j];
      }
    });
  }
  // 皮膚（頭、手、腳）蓋到肌肉上的那條邊：原本是三角形鋸齒（脖子接縫最明顯）。先把皮膚的範圍模糊再取半，
  // 凸出去的齒不畫（露出底下的肌肉），凹進來的缺口用旁邊皮膚的深度和法向量補上；碰到背景的外輪廓不動（手指、耳朵）
  if (SKSM) {
    let dmin = 1e9; for (let k = 0; k < W * H; k++) if (skI[k] >= 0 && skD[k] < dmin) dmin = skD[k];
    const r = Math.max(1.5, +(process.env.MO3D_SKR || 0.008) * foc / Math.max(0.3, dmin + 0.1));
    // 脖子：皮膚往下多留了 3 公分，這裡依每個像素的靜止位置用平滑曲線切，蓋住肌肉頂端的鋸齒
    const NK = +(process.env.MO3D_NK || 0.012);
    for (let k = 0; k < W * H; k++) { if (skI[k] < 0) continue; const x = Math.abs(skR[k * 3]), y = skR[k * 3 + 1];
      if (x < 0.11 && y > 1.3 && y < 1.498 - NK + 0.034 * Math.pow(Math.min(1, x / 0.065), 1.5)) { skI[k] = -1; skD[k] = 1e9; } }
    const m = new Float32Array(W * H), bgm = new Float32Array(W * H);
    for (let k = 0; k < W * H; k++) { m[k] = skI[k] >= 0 ? 1 : 0; bgm[k] = skI[k] < 0 && id[k] < 0 ? 1 : 0; }
    const mb = blur(m, W, H, r), bb = blur(bgm, W, H, r * 1.5);
    const acc = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(j => { const t = new Float32Array(W * H); for (let k = 0; k < W * H; k++) if (skI[k] >= 0) t[k] = j < 3 ? skN[k * 3 + j] : j < 6 ? skR[k * 3 + j - 3] : j < 9 ? skW[k * 3 + j - 6] : skD[k]; return blur(t, W, H, r * 1.5); });
    const mb2 = blur(m, W, H, r * 1.5);
    for (let k = 0; k < W * H; k++) {
      const edgeOK = bb[k] < 0.02;   // 附近沒有背景，才是蓋在肌肉上的邊
      if (skI[k] >= 0) { if (skD[k] >= depth[k]) continue; if (edgeOK && mb[k] < 0.5) continue;
        depth[k] = skD[k]; id[k] = SKINI; for (let j = 0; j < 3; j++) { nb[k * 3 + j] = skN[k * 3 + j]; rb[k * 3 + j] = skR[k * 3 + j]; wb[k * 3 + j] = skW[k * 3 + j]; } continue; }
      if (!edgeOK || mb[k] < 0.5 || id[k] < 0 || mb2[k] < 0.05) continue;
      const d = acc[9][k] / mb2[k]; if (d > depth[k] + 0.01) continue;
      depth[k] = d; id[k] = SKINI; FILL[k] = 1; const nn = [acc[0][k], acc[1][k], acc[2][k]], l = Math.hypot(...nn) || 1;
      for (let j = 0; j < 3; j++) { nb[k * 3 + j] = nn[j] / l; rb[k * 3 + j] = acc[3 + j][k] / mb2[k]; wb[k * 3 + j] = acc[6 + j][k] / mb2[k]; }
    }
  }
  // 軀幹內層：只蓋在深層肌肉、骨頭上，或補空隙；淺層肌肉在 3 公分內就保留
  const mc = new Float32Array(W * H); for (let k = 0; k < W * H; k++) mc[k] = id[k] >= 0 ? 1 : 0;
  const mcb = blur(mc, W, H, Math.max(4, (sc.underR || 14) * H / 1200));
  // 內層的鋸齒邊：可見的內層先做一次模糊再取半，凸出去的細齒就會被削掉
  // 身體輪廓＝肌肉加上看得到的內層；模糊再取半，只削掉凸到背景裡的細齒，不會把內層和肌肉接縫處吃掉
  const UV = process.env.MO3D_UV || 'fix';
  const uc = new Float32Array(W * H); for (let k = 0; k < W * H; k++) uc[k] = (ui[k] >= 0 && ud[k] < depth[k]) || (UV === 'fix' && id[k] >= 0) ? 1 : 0;
  const ucb = blur(uc, W, H, Math.max(2, (sc.underE || 9) * H / 1200));
  const YC = +(process.env.MO3D_YC || 1.2), SC = +(process.env.MO3D_SC || 1.5);
  // 細長破片：身體輪廓（肌肉＋內層）做一次「先縮再放」，寬度不到約 OPM 公尺的細條會消失，腰側這種大片內層不受影響
  let opn = null;
  if (UV === 'fix') {
    let dmin = 1e9; for (let k = 0; k < W * H; k++) { if (id[k] >= 0 && depth[k] < dmin) dmin = depth[k]; if (ui[k] >= 0 && ud[k] < dmin) dmin = ud[k]; }
    const rr = Math.max(1.5, +(process.env.MO3D_OPM || sc.openM || 0.05) * foc / Math.max(0.3, dmin + 0.1));
    const sil = new Float32Array(W * H); for (let k = 0; k < W * H; k++) sil[k] = id[k] >= 0 || (ui[k] >= 0 && ud[k] < depth[k]) ? 1 : 0;
    const er = blur(sil, W, H, rr); for (let k = 0; k < W * H; k++) er[k] = er[k] > 0.8 ? 1 : 0;
    opn = blur(er, W, H, rr);
  }
  const uAny = new Uint8Array(W * H); for (let k = 0; k < W * H; k++) uAny[k] = ui[k] >= 0 ? 1 : 0;   // 切之前的皮膚輪廓
  // 腋下外層皺摺：用每個像素的靜止位置切，邊緣是平滑曲線而不是三角形鋸齒
  // 軀幹皮膚層下緣（腰臀交界）也用每個像素的靜止高度切成平滑的線
  const YB = +(process.env.MO3D_YB || 0); if (YB > 0) for (let k = 0; k < W * H; k++) if (ui[k] >= 0 && ur[k * 3 + 1] < YB) { ui[k] = -1; ud[k] = 1e9; }
  if (XA > 0 && PXC) for (let k = 0; k < W * H; k++) { if (ui[k] < 0) continue; const ax = Math.abs(ur[k * 3]), ay = ur[k * 3 + 1]; if ((ay > YA && ax > XA - 0.01 * Math.min(1, (ay - YA) / 0.06)) || (ay > 1.24 && ax > 0.11 && ur[k * 3 + 2] < -0.06)) { ui[k] = -1; ud[k] = 1e9; } }
  const drawU = new Uint8Array(W * H);
  for (let pass = 0; pass < 2; pass++) {
  let ub2 = null;
  if (pass === 1) { if (UV !== 'fix' || process.env.MO3D_NOEDGESM) break;
    // 皮膚層蓋在肌肉上的那條邊：模糊再取半，三角形的鋸齒變成圓滑的弧線
    let dmin = 1e9; for (let k = 0; k < W * H; k++) if (drawU[k] && ud[k] < dmin) dmin = ud[k];
    const r2 = Math.max(1.5, +(process.env.MO3D_ESM || 0.015) * foc / Math.max(0.3, dmin + 0.1));
    const t = new Float32Array(W * H); for (let k = 0; k < W * H; k++) t[k] = drawU[k] || (id[k] < 0 && false) ? 1 : 0; ub2 = blur(t, W, H, r2); }
  for (let k = 0; k < W * H; k++) { if (ui[k] < 0 || ud[k] >= depth[k]) continue;
    if (pass === 1) { if (!drawU[k]) continue; if (id[k] >= 0 && ub2[k] < 0.5 && pidList[ui[k]] !== 900002 && Math.abs(ur[k * 3]) > 0.06) continue; }
    else {
    if (UV !== 'old') {
      if (ucb[k] < 0.5) continue;
      // 輪廓外的破片只出在腋下：只對靜止姿勢高度在腋下附近的內層做這個檢查，腰側照畫
      if (UV === 'fix') { if (id[k] < 0 && opn[k] < 0.2) continue; }
      else if (id[k] < 0 && mcb[k] < (sc.underT || 0.62) && (UV === 'v4' || (UV === 'fixy' ? ur[k * 3 + 1] > YC : us[k] > SC))) continue;
    }
    if (id[k] >= 0 && SUPP[id[k]] && depth[k] - ud[k] < 0.03) continue;
    drawU[k] = 1; if (UV === 'fix' && !process.env.MO3D_NOEDGESM) continue; }

    depth[k] = ud[k]; id[k] = ui[k]; for (let j = 0; j < 3; j++) { nb[k * 3 + j] = un[k * 3 + j]; rb[k * 3 + j] = ur[k * 3 + j]; wb[k * 3 + j] = uw[k * 3 + j]; } }
  }
  // 合併後再清一次：身體輪廓先縮再放，凸出去的細條如果是補皮或前鋸肌，就不畫（手臂、手指不受影響）
  if (UV === 'fix' && !process.env.MO3D_NOPOST) {
    let dmin = 1e9; for (let k = 0; k < W * H; k++) if (id[k] >= 0 && depth[k] < dmin) dmin = depth[k];
    const rr = Math.max(1.5, +(process.env.MO3D_OPM2 || 0.03) * foc / Math.max(0.3, dmin + 0.1));
    const sil = new Float32Array(W * H); for (let k = 0; k < W * H; k++) sil[k] = id[k] >= 0 ? 1 : 0;
    const er = blur(sil, W, H, rr); for (let k = 0; k < W * H; k++) er[k] = er[k] > 0.85 ? 1 : 0;
    const op2 = blur(er, W, H, rr * 1.15);
    for (let k = 0; k < W * H; k++) if (id[k] >= 0 && (UNDERP[id[k]] || SOFTX[id[k]]) && op2[k] < 0.12) { id[k] = -1; depth[k] = 1e9; }
    // 前鋸肌伸出皮膚輪廓外的尖齒不畫
    if (process.env.MO3D_SERRCUT) { const ua = blur(Float32Array.from(uAny), W, H, Math.max(1.5, rr * 0.4)); for (let k = 0; k < W * H; k++) if (id[k] >= 0 && SOFTX[id[k]] && ua[k] < 0.5) { id[k] = -1; depth[k] = 1e9; } }
    // 細條：皮膚層或前鋸肌的像素，若兩側（左右、上下或對角）在約 2 公分內都碰到背景，就是凸出去的細舌頭，不畫
    if (!process.env.MO3D_NOTHIN) {
      const d = Math.max(3, Math.round(+(process.env.MO3D_THIN || 0.02) * foc / Math.max(0.3, dmin + 0.1)));
      // 四個方向各掃一次，算出往兩邊碰到背景的距離（線性時間）
      const isBg = new Uint8Array(W * H); for (let k = 0; k < W * H; k++) isBg[k] = id[k] < 0 ? 1 : 0;
      const thin = new Uint8Array(W * H); const dA = new Int32Array(Math.max(W, H) * 2), kA = new Int32Array(Math.max(W, H) * 2);
      const scan = (x0, y0, dx, dy) => { let n = 0, x = x0, y = y0; while (x >= 0 && y >= 0 && x < W && y < H) { kA[n++] = y * W + x; x += dx; y += dy; }
        let last = -1e9; for (let i = 0; i < n; i++) { if (isBg[kA[i]]) last = i; dA[i] = i - last; }
        last = 1e9; for (let i = n - 1; i >= 0; i--) { if (isBg[kA[i]]) last = i; if (dA[i] <= d && last - i <= d) thin[kA[i]] = 1; } };
      for (let y = 0; y < H; y++) scan(0, y, 1, 0);
      for (let x = 0; x < W; x++) scan(x, 0, 0, 1);
      for (let x = 0; x < W; x++) scan(x, 0, 1, 1); for (let y = 1; y < H; y++) scan(0, y, 1, 1);
      for (let x = 0; x < W; x++) scan(x, 0, -1, 1); for (let y = 1; y < H; y++) scan(W - 1, y, -1, 1);
      const kill = []; for (let k = 0; k < W * H; k++) if (thin[k] && id[k] >= 0 && (UNDERP[id[k]] || SOFTX[id[k]])) kill.push(k);
      for (const k of kill) { id[k] = -1; depth[k] = 1e9; }
    }
    // 跟身體分開的小塊（大多是背上方、肩胛旁的皮膚層被手臂拉開後留下的），整塊不畫
    if (!process.env.MO3D_NOCC) {
      const lab = new Int32Array(W * H).fill(-1), comps = []; const st = new Int32Array(W * H);
      for (let k0 = 0; k0 < W * H; k0++) { if (id[k0] < 0 || id[k0] >= 60000 || lab[k0] >= 0) continue;
        const c = { n: 0, u: 0, px: [] }; let sp = 0; st[sp++] = k0; lab[k0] = comps.length;
        while (sp) { const k = st[--sp]; c.n++; c.px.push(k); if (UNDERP[id[k]] || SOFTX[id[k]]) c.u++; const x = k % W;
          for (const j of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (j >= 0 && j < W * H && lab[j] < 0 && id[j] >= 0 && id[j] < 60000) { lab[j] = comps.length; st[sp++] = j; } }
        comps.push(c); }
      let big = 0; for (const c of comps) big = Math.max(big, c.n);
      for (const c of comps) if ((c.n < big * 0.01 && c.u > c.n * 0.5) || c.n < big * 0.0015) for (const k of c.px) { id[k] = -1; depth[k] = 1e9; }
    }
    // 前鋸肌一齒一齒之間的縫（露出肋骨、肋間肌）用旁邊的皮膚和前鋸肌補起來，看起來是連續的一片
    if (!process.env.MO3D_NOCLOSE) {
      const rc = Math.max(1.5, +(process.env.MO3D_CLM || 0.05) * foc / Math.max(0.3, dmin + 0.1));
      const M = new Float32Array(W * H); for (let k = 0; k < W * H; k++) M[k] = id[k] >= 0 && (UNDERP[id[k]] || (process.env.MO3D_MSERR && SOFTX[id[k]])) ? 1 : 0;
      const Mb = blur(M, W, H, rc);
      // 補的表面用旁邊皮膚層的深度和法向量（有皮膚就只看皮膚），接縫才不會有一圈陰影
      const MU = new Float32Array(W * H); for (let k = 0; k < W * H; k++) MU[k] = id[k] >= 0 && UNDERP[id[k]] ? 1 : 0;
      const MUb = blur(MU, W, H, rc * 1.6);
      const src = k => MUb[k] > 0.08 ? MU[k] : M[k];
      const SW = new Float32Array(W * H); for (let k = 0; k < W * H; k++) SW[k] = MU[k];
      const SWb = MUb;
      const acc = [0, 1, 2, 3].map(j => { const t = new Float32Array(W * H); for (let k = 0; k < W * H; k++) if (MU[k]) t[k] = j < 3 ? nb[k * 3 + j] : depth[k]; return blur(t, W, H, rc * 1.6); });
      const racc = [0, 1, 2].map(j => { const t = new Float32Array(W * H); for (let k = 0; k < W * H; k++) if (MU[k]) t[k] = rb[k * 3 + j]; return blur(t, W, H, rc * 1.6); });
      const wacc = [0, 1, 2].map(j => { const t = new Float32Array(W * H); for (let k = 0; k < W * H; k++) if (MU[k]) t[k] = wb[k * 3 + j]; return blur(t, W, H, rc * 1.6); });
      let sid = pidList.indexOf(900006);
      for (let k = 0; k < W * H; k++) { if (M[k] || id[k] < 0 || Mb[k] < +(process.env.MO3D_CLT || 0.5) || UNDERP[id[k]] || SUPP[id[k]] || Math.abs(rb[k * 3]) < 0.07) continue;
        if (SWb[k] < 0.05) continue; const d = acc[3][k] / SWb[k]; if (d > depth[k] + 0.004) continue;   // 只補在後面的縫，不蓋前面的東西
        id[k] = sid; FILL[k] = 1; depth[k] = d; const nn = [acc[0][k], acc[1][k], acc[2][k]], l = Math.hypot(...nn) || 1;
        for (let j = 0; j < 3; j++) { nb[k * 3 + j] = nn[j] / l; rb[k * 3 + j] = racc[j][k] / SWb[k]; wb[k * 3 + j] = wacc[j][k] / SWb[k]; } }
    }
  }
  // 道具
  const PROP0 = 60000;
  extra.forEach((pr, pi) => {
    const t9 = pr.tris;
    for (let t = 0; t < t9.length; t += 9) {
      const A = proj(t9[t], t9[t + 1], t9[t + 2]), Bq = proj(t9[t + 3], t9[t + 4], t9[t + 5]), Cq = proj(t9[t + 6], t9[t + 7], t9[t + 8]);
      if (A[2] < 0.05 || Bq[2] < 0.05 || Cq[2] < 0.05) continue;
      let n = V.norm(V.cross(V.sub([t9[t + 3], t9[t + 4], t9[t + 5]], [t9[t], t9[t + 1], t9[t + 2]]), V.sub([t9[t + 6], t9[t + 7], t9[t + 8]], [t9[t], t9[t + 1], t9[t + 2]])));
      const nn = pr.nrm ? null : n;
      rasterTri(A[0], A[1], A[2], Bq[0], Bq[1], Bq[2], Cq[0], Cq[1], Cq[2], (k, w0, w1, w2) => {
        id[k] = PROP0 + pi;
        let m = nn; if (pr.nrm) { const q = pr.nrm; m = V.norm([0, 1, 2].map(j => w0 * q[t + j] + w1 * q[t + 3 + j] + w2 * q[t + 6 + j])); }
        // 面向相機
        const vd = V.sub([wb[k * 3], wb[k * 3 + 1], wb[k * 3 + 2]], Cp);
        for (let j = 0; j < 3; j++) { wb[k * 3 + j] = w0 * t9[t + j] + w1 * t9[t + 3 + j] + w2 * t9[t + 6 + j]; nb[k * 3 + j] = m[j]; }
        const vv = V.sub([wb[k * 3], wb[k * 3 + 1], wb[k * 3 + 2]], Cp); if (V.dot(m, vv) > 0) for (let j = 0; j < 3; j++) nb[k * 3 + j] = -m[j];
      });
    }
  });
  // 陰影圖：方向光
  const lc = sc.lightCam || [-0.45, 0.75, 0.62]; const L = V.norm(V.add(V.add(V.mul(r, lc[0]), V.mul(u, lc[1])), V.mul(f, -lc[2])));
  const lz = V.mul(L, -1), lr = V.norm(V.cross(lz, Math.abs(lz[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), lu = V.cross(lr, lz);
  const SM = 900, sext = sc.shadowExt || 1.6, smC = sc.shadowC || [T[0], 0.8, T[2]];
  const sd = new Float32Array(SM * SM).fill(1e9);
  const lp = (x, y, z) => { const d = [x - smC[0], y - smC[1], z - smC[2]]; return [(V.dot(d, lr) / sext + 0.5) * SM, (0.5 - V.dot(d, lu) / sext) * SM, V.dot(d, lz)]; };
  function sTri(A, Bq, Cq) {
    const area = (Bq[0] - A[0]) * (Cq[1] - A[1]) - (Bq[1] - A[1]) * (Cq[0] - A[0]); if (Math.abs(area) < 1e-12) return;
    const minx = Math.max(0, Math.floor(Math.min(A[0], Bq[0], Cq[0]))), maxx = Math.min(SM - 1, Math.ceil(Math.max(A[0], Bq[0], Cq[0])));
    const miny = Math.max(0, Math.floor(Math.min(A[1], Bq[1], Cq[1]))), maxy = Math.min(SM - 1, Math.ceil(Math.max(A[1], Bq[1], Cq[1])));
    for (let py = miny; py <= maxy; py++) for (let px = minx; px <= maxx; px++) {
      const qx = px + .5, qy = py + .5;
      const w0 = ((Bq[0] - qx) * (Cq[1] - qy) - (Bq[1] - qy) * (Cq[0] - qx)) / area, w1 = ((Cq[0] - qx) * (A[1] - qy) - (Cq[1] - qy) * (A[0] - qx)) / area, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * A[2] + w1 * Bq[2] + w2 * Cq[2], k = py * SM + px; if (z < sd[k]) sd[k] = z;
    }
  }
  { const LP = new Float32Array(NV * 3); for (let v = 0; v < NV; v++) { const p = lp(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); LP[v * 3] = p[0]; LP[v * 3 + 1] = p[1]; LP[v * 3 + 2] = p[2]; }
    for (let t = 0; t < NT; t += 1) { const a = IDX[t * 3], b = IDX[t * 3 + 1], c = IDX[t * 3 + 2]; sTri([LP[a * 3], LP[a * 3 + 1], LP[a * 3 + 2]], [LP[b * 3], LP[b * 3 + 1], LP[b * 3 + 2]], [LP[c * 3], LP[c * 3 + 1], LP[c * 3 + 2]]); }
    extra.forEach(pr => { if (pr.noShadow) return; const t9 = pr.tris; for (let t = 0; t < t9.length; t += 9) sTri(lp(t9[t], t9[t + 1], t9[t + 2]), lp(t9[t + 3], t9[t + 4], t9[t + 5]), lp(t9[t + 6], t9[t + 7], t9[t + 8])); }); }
  const shadowAt = (x, y, z, bias, rad) => { const p = lp(x, y, z); let s = 0, n = 0; const R = rad || 2;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const X = Math.floor(p[0]) + dx * 2, Y = Math.floor(p[1]) + dy * 2; if (X < 0 || Y < 0 || X >= SM || Y >= SM) { n++; continue; } n++; if (sd[Y * SM + X] < p[2] - bias) s++; }
    return s / n; };
  // 著色
  const cov = new Float32Array(W * H); for (let k = 0; k < W * H; k++) cov[k] = id[k] >= 0 ? 1 : 0;
  let base = 1e9; for (let k = 0; k < W * H; k++) if (id[k] >= 0 && depth[k] < base) base = depth[k];
  const dz = new Float32Array(W * H); for (let k = 0; k < W * H; k++) dz[k] = id[k] >= 0 ? base - depth[k] : 0;  // 越近越大
  const pxm = foc / (cam.dist);   // 每公尺幾個像素（目標附近）
  const ao = new Float32Array(W * H);
  const sc_ = H / 1200;
  for (const [rr, w] of [[2 * sc_ * 1.3, .5], [5 * sc_ * 1.3, .38], [14 * sc_ * 1.3, .28]]) {
    const bd = blur(dz, W, H, rr), bc = blur(cov, W, H, rr);
    for (let k = 0; k < W * H; k++) if (id[k] >= 0) ao[k] += w * Math.min(1, Math.max(0, (bd[k] / Math.max(bc[k], 1e-3) - dz[k]) * pxm / (rr * 1.6)));
  }
  const edge = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (id[k] < 0) continue;
    for (const o of [1, -1, W, -W]) { const j = k + o; if (id[j] >= 0 && id[j] !== id[k] && !FILL[j] && !FILL[k] && !(UNI && (UNDERP[id[j]] || SOFT[id[j]]) && (UNDERP[id[k]] || SOFT[id[k]])) && depth[j] > depth[k] + 0.7 / pxm) { edge[k] = 1; break; } } }
  const edgeB = blur(edge, W, H, 1.0 * sc_);
  if (sc.idOut) sc.idOut.push({ id: Int32Array.from(id), depth: Float32Array.from(depth), nb: Float32Array.from(nb), rb: Float32Array.from(rb), W, H, name: k => k < 0 ? 'bg' : k >= 60000 ? 'prop' : ((partInfo[pidList[k]] || {}).name || '?') + ' [' + pidList[k] + ' ' + ((partInfo[pidList[k]] || {}).kind || '') + ']' });
  const out = new Float32Array(W * H * 3);
  const sstepR = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const fsp = Math.max(0.0068, 3.4 / pxm);
  const Hh = V.norm(V.add(L, V.mul(f, -1)));
  const hi = sc.hi || {}; const HL = new Float32Array(256); for (const k in hi) if (REG[k]) HL[REG[k]] = hi[k];
  const bg = sc.bg || [[0.93, 0.935, 0.94], [0.83, 0.845, 0.855]];
  const fogC = bg[0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x; let col;
    if (id[k] < 0) {
      // 地面：射線打到 y=0
      const dirx = r[0] * (x + .5 - cx) / foc - u[0] * (y + .5 - cy) / foc + f[0], diry = r[1] * (x + .5 - cx) / foc - u[1] * (y + .5 - cy) / foc + f[1], dirz = r[2] * (x + .5 - cx) / foc - u[2] * (y + .5 - cy) / foc + f[2];
      const tt = diry < -1e-4 ? -Cp[1] / diry : -1;
      const g = y / H; let b = [0, 1, 2].map(j => bg[0][j] * (1 - g) + bg[1][j] * g);
      if (tt > 0) {
        const fx = Cp[0] + dirx * tt, fz = Cp[2] + dirz * tt;
        const dc = Math.hypot(fx - T[0], fz - T[2]);
        const fl = sc.floor || [0.86, 0.865, 0.87];
        const fade = Math.min(1, Math.max(0, (dc - 1.6) / 1.6));
        const sh = shadowAt(fx, 0, fz, 0.01, 3);
        let mk = 0;   // 地上的點位記號：實心圓點，中心是圓圈
        if (sc.marks) for (const m of sc.marks) { const d = Math.hypot(fx - m.x, fz - m.z), R = m.r || 0.11, aa = 1.2 / pxm;
          mk = Math.max(mk, m.ring ? Math.min(sstepR(R + aa, R - aa, d), sstepR(R - 0.035 - aa, R - 0.035 + aa, d)) : sstepR(R + aa, R - aa, d)); }
        const fadeM = Math.min(1, Math.max(0, (dc - 2.6) / 1.4));
        const fc = fl.map((c, j) => { const base = (c * (1 - 0.42 * sh)) * (1 - fade) + b[j] * fade; const mc = [0.62, 0.66, 0.70][j] * (1 - 0.3 * sh); return base * (1 - mk * (1 - fadeM)) + mc * mk * (1 - fadeM); });
        b = fc;
      }
      col = b;
    } else {
      let nx = nb[k * 3], ny = nb[k * 3 + 1], nz = nb[k * 3 + 2]; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      // 背面朝相機時翻轉
      const vx = wb[k * 3] - Cp[0], vy = wb[k * 3 + 1] - Cp[1], vz = wb[k * 3 + 2] - Cp[2];
      if (nx * vx + ny * vy + nz * vz > 0) { nx = -nx; ny = -ny; nz = -nz; }
      const lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      const fill = Math.max(0, -(nx * f[0] + ny * f[1] + nz * f[2])) * 0.6 + 0.4 * Math.max(0, ny);
      const spec = Math.pow(Math.max(0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2]), 24);
      const shd = sc.noShadow ? 0 : lam > 0 ? shadowAt(wb[k * 3] + nx * 0.006, wb[k * 3 + 1] + ny * 0.006, wb[k * 3 + 2] + nz * 0.006, 0.012, 1) : 0;
      const isProp = id[k] >= PROP0;
      let c, tint = 0, rgb;
      if (isProp) {
        const pr = extra[id[k] - PROP0], m = pr.mat || { c: [0.3, 0.3, 0.32], s: 0.4, sp: 30 };
        const sp2 = Math.pow(Math.max(0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2]), m.sp || 30);
        const li = Math.max((m.amb || 0) * (m.wall ? 1 - 0.3 * shd : 1), (0.25 + 0.75 * lam * (1 - 0.8 * shd) + 0.15 * fill) * (1 - 0.6 * ao[k] * (m.ao == null ? 1 : m.ao)));
        rgb = m.c.map(cc => cc * li + (m.s || 0) * sp2 * (1 - shd));
      } else {
        const pi = id[k], kind = KIND[pi];
        const albedo = kind === 1 ? 0.92 : kind === 2 ? 0.9 : kind === 3 ? 0.97 : 0.9;
        let a = sc.noAO ? 0 : Math.min(0.9, ao[k]);
        // 腹直肌腱劃
        const rx = rb[k * 3], ry = rb[k * 3 + 1], rz = rb[k * 3 + 2];
        if (pidList[pi] === 900002) { let g = 0; for (const yl of [1.185, 1.105, 1.02]) { const wv = yl + 0.004 * Math.sin(Math.abs(rx) * 90); g = Math.max(g, Math.exp(-(((ry - wv) * 684 / 2.6) ** 2))); } g = Math.max(g, Math.exp(-((rx * 684 / 2.2) ** 2))); a = Math.min(0.95, a + 0.55 * g); }
        c = albedo * (0.2 + 0.68 * lam * (1 - 0.75 * shd) + 0.14 * fill) * (1 - 0.72 * a) + 0.13 * spec * (1 - shd);
        if (kind === 0 && pidList[pi] !== 900006 && !SOFT[pi] && !(UNI && UNDERP[pi] && pidList[pi] !== 900002)) { // 肌纖維
          const o = pi * 12, qx = rx - AX[o], qy = ry - AX[o + 1], qz = rz - AX[o + 2];
          const along = qx * AX[o + 3] + qy * AX[o + 4] + qz * AX[o + 5];
          const ang = Math.atan2(qx * AX[o + 9] + qy * AX[o + 10] + qz * AX[o + 11], qx * AX[o + 6] + qy * AX[o + 7] + qz * AX[o + 8]);
          const ph = (pi * 2.399) % 6.28;
          const fb = Math.sin(ang * PR[pi] / fsp * 2 * Math.PI + ph + 0.8 * Math.sin(along / 0.054 + ph)) * (0.6 + 0.4 * Math.sin(along / 0.013 + ph * 2));
          c *= 1 + 0.09 * fb;
        }
        c *= 1 - 0.5 * edgeB[k];
        rgb = [c * 0.99, c * 0.99, c];
        if (kind === 1) rgb = [rgb[0] * 1.02, rgb[1] * 0.99, rgb[2] * 0.93];
        const reg = PREG[pi]; tint = reg ? HL[reg] : 0;
        if (process.env.MO3D_DBG2) { if (edge[k]) rgb = [1, 0, 0]; else if (FILL[k]) rgb = [0, 0.8, 0]; else if (UNDERP[pi]) rgb = [0.3, 0.5, 1]; }
        if (process.env.MO3D_DBG && UNDERP[pi]) rgb = [0.2, 0.4 + 0.3 * Math.min(1, (us[k] || 0) - 1), 1];
        if (tint > 0) {
          const lum = c, red = [1.0, 0.16, 0.08], pale = [1.0, 0.55, 0.45];
          const tc = tint >= 1 ? red : pale, s = tint >= 1 ? 1 : tint;
          const tr = [0, 1, 2].map(j => Math.min(1, tc[j] * (0.25 + 0.95 * lum) + 0.22 * spec * (1 - shd)));
          rgb = rgb.map((v, j) => v * (1 - s) + tr[j] * s);
        }
      }
      col = rgb;
    }
    out[k * 3] = col[0]; out[k * 3 + 1] = col[1]; out[k * 3 + 2] = col[2];
  }
  // 縮小（超取樣）
  const ow = sc.W, oh = sc.H, img = Buffer.alloc(ow * oh * 3);
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) for (let j = 0; j < 3; j++) {
    let s = 0; for (let dy = 0; dy < ss; dy++) for (let dx = 0; dx < ss; dx++) s += out[((y * ss + dy) * W + x * ss + dx) * 3 + j];
    const v = s / (ss * ss); img[(y * ow + x) * 3 + j] = Math.max(0, Math.min(255, Math.round(Math.pow(Math.max(0, v), 1 / 1.0) * 255)));
  }
  return img;
}
function savePNG(img, W, H, file) { require('child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', W + 'x' + H, '-i', '-', file], { input: img }); }
module.exports = { render, savePNG, skin, REG };
