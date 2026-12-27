// 在 3D 裡把每塊肌肉轉成距離場，依部位加厚，再用平滑聯集合成一個連續的身體；輸出正、背面的深度、法向量、部位
// node fuse3d.cjs <out dir>
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const MD = '/tmp/bp3d_dl/x/package/model', R3 = '/home/claude/work/r3d', OUT = process.argv[2] || 'out';
fs.mkdirSync(OUT, { recursive: true });
const atlas = JSON.parse(fs.readFileSync(path.join(MD, 'atlas.json'), 'utf8'));
const chunks = atlas.chunks.map(c => zlib.gunzipSync(fs.readFileSync(path.join(MD, c.gzip))));
const P = atlas.parts;
const sel = JSON.parse(fs.readFileSync(path.join(R3, 'select.json'), 'utf8'));
const SKIN = P.findIndex(p => p.name === 'Skin');
// 格子
const h = +(process.env.VOX || 0.0025), X0 = -0.37, Y0 = -0.01, Z0 = -0.22;
const NX = Math.round(0.74 / h), NY = Math.round(1.77 / h), NZ = Math.round(0.44 / h);
const N = NX * NY * NZ, idx = (x, y, z) => (z * NY + y) * NX + x;
console.log('grid', NX, NY, NZ, (N / 1e6).toFixed(1) + 'M');
const BIG = 0.05;
const G = new Float32Array(N).fill(BIG), LAB = new Int16Array(N).fill(-1), GL = new Float32Array(N).fill(BIG);
function mesh(i) {
  const p = P[i], buf = chunks[p.chunk];
  const pos = new Float32Array(buf.buffer.slice(buf.byteOffset + p.positions, buf.byteOffset + p.positions + p.vertexCount * 12));
  const ix = new Uint32Array(buf.buffer.slice(buf.byteOffset + p.indices, buf.byteOffset + p.indices + p.indexCount * 4));
  return { pos, ix };
}
// 體素化：沿 x、y、z 三個方向各做一次「交點成對填滿」，三票取二，避免網格破洞造成誤填
function voxelize(m, keep, axes, minmax) {
  axes = axes || [2, 0, 1];
  const { pos, ix } = m;
  let b0 = [1e9, 1e9, 1e9], b1 = [-1e9, -1e9, -1e9];
  for (let v = 0; v < pos.length; v += 3) for (let a = 0; a < 3; a++) { const c = pos[v + a]; if (c < b0[a]) b0[a] = c; if (c > b1[a]) b1[a] = c; }
  const O = [X0, Y0, Z0], NN = [NX, NY, NZ];
  const g0 = [0, 1, 2].map(a => Math.max(0, Math.floor((b0[a] - O[a]) / h) - 1)), g1 = [0, 1, 2].map(a => Math.min(NN[a] - 1, Math.ceil((b1[a] - O[a]) / h) + 1));
  const DIM = [0, 1, 2].map(a => g1[a] - g0[a] + 1), W = DIM[0], Hh = DIM[1], D = DIM[2];
  const votes = new Uint8Array(W * Hh * D);
  const gi = [0, 1, 2].map(a => new Float64Array(pos.length / 3));
  for (let v = 0; v < pos.length / 3; v++) for (let a = 0; a < 3; a++) gi[a][v] = (pos[v * 3 + a] - O[a]) / h - g0[a];
  for (const ax of axes) {
    const u = (ax + 1) % 3, w = (ax + 2) % 3, NU = DIM[u], NWd = DIM[w], NA = DIM[ax];
    const cols = new Array(NU * NWd);
    for (let t = 0; t < ix.length; t += 3) {
      const A = ix[t], B = ix[t + 1], C = ix[t + 2];
      const au = gi[u][A], aw = gi[w][A], bu = gi[u][B], bw = gi[w][B], cu = gi[u][C], cw = gi[w][C];
      const area = (bu - au) * (cw - aw) - (bw - aw) * (cu - au); if (Math.abs(area) < 1e-12) continue;
      const mnu = Math.max(0, Math.ceil(Math.min(au, bu, cu) - 0.5)), mxu = Math.min(NU - 1, Math.floor(Math.max(au, bu, cu) - 0.5));
      const mnw = Math.max(0, Math.ceil(Math.min(aw, bw, cw) - 0.5)), mxw = Math.min(NWd - 1, Math.floor(Math.max(aw, bw, cw) - 0.5));
      for (let ww = mnw; ww <= mxw; ww++) for (let uu = mnu; uu <= mxu; uu++) {
        const qu = uu + 0.5, qw = ww + 0.5;
        const w0 = ((bu - qu) * (cw - qw) - (bw - qw) * (cu - qu)) / area, w1 = ((cu - qu) * (aw - qw) - (cw - qw) * (au - qu)) / area, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const za = w0 * gi[ax][A] + w1 * gi[ax][B] + w2 * gi[ax][C], k = ww * NU + uu;
        (cols[k] || (cols[k] = [])).push(za);
      }
    }
    const cell = [0, 0, 0];
    for (let k = 0; k < cols.length; k++) {
      const c = cols[k]; if (!c || c.length < 2) continue; c.sort((p, q) => p - q);
      const uq = [c[0]]; for (let j = 1; j < c.length; j++) if (c[j] - uq[uq.length - 1] > 1e-4) uq.push(c[j]);
      cell[u] = k % NU; cell[w] = (k / NU) | 0;
      if (minmax) { uq.splice(1, uq.length - 2); }
      for (let j = 0; j + 1 < uq.length; j += 2) {
        const a0 = Math.ceil(uq[j] - 0.5), a1 = Math.floor(uq[j + 1] - 0.5);
        for (let aa = Math.max(0, a0); aa <= Math.min(NA - 1, a1); aa++) { cell[ax] = aa; votes[(cell[2] * Hh + cell[1]) * W + cell[0]]++; }
      }
    }
  }
  const occ = new Uint8Array(W * Hh * D);
  for (let k = 0; k < occ.length; k++) occ[k] = votes[k] >= (axes.length >= 3 && !minmax ? 2 : 1) ? 1 : 0;
  if (keep) for (let zz = 0; zz < D; zz++) for (let yy = 0; yy < Hh; yy++) for (let xx = 0; xx < W; xx++) {
    const k = (zz * Hh + yy) * W + xx; if (occ[k] && !keep(X0 + (g0[0] + xx + .5) * h, Y0 + (g0[1] + yy + .5) * h, Z0 + (g0[2] + zz + .5) * h)) occ[k] = 0;
  }
  return { occ, gx0: g0[0], gy0: g0[1], gz0: g0[2], W, H: Hh, D };
}
// 精確歐氏距離轉換（Felzenszwalb）
function edt1(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
function edt3(src, W, H, D) {   // src: 0 at feature, INF elsewhere → squared distance
  const n = Math.max(W, H, D), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const a = Float64Array.from(src);
  for (let zz = 0; zz < D; zz++) for (let yy = 0; yy < H; yy++) { const o = (zz * H + yy) * W; for (let x = 0; x < W; x++) f[x] = a[o + x]; edt1(f, W, d, v, z); for (let x = 0; x < W; x++) a[o + x] = d[x]; }
  for (let zz = 0; zz < D; zz++) for (let x = 0; x < W; x++) { for (let yy = 0; yy < H; yy++) f[yy] = a[(zz * H + yy) * W + x]; edt1(f, H, d, v, z); for (let yy = 0; yy < H; yy++) a[(zz * H + yy) * W + x] = d[yy]; }
  for (let yy = 0; yy < H; yy++) for (let x = 0; x < W; x++) { for (let zz = 0; zz < D; zz++) f[zz] = a[(zz * H + yy) * W + x]; edt1(f, D, d, v, z); for (let zz = 0; zz < D; zz++) a[(zz * H + yy) * W + x] = d[zz]; }
  return a;
}
function sdfOf(vox, pad) {
  // 外擴 pad 格，算有號距離（公尺）
  const W = vox.W + 2 * pad, H = vox.H + 2 * pad, D = vox.D + 2 * pad, n = W * H * D;
  const inF = new Float64Array(n).fill(1e12), outF = new Float64Array(n).fill(0);
  let cnt = 0;
  for (let zz = 0; zz < vox.D; zz++) for (let yy = 0; yy < vox.H; yy++) for (let xx = 0; xx < vox.W; xx++) if (vox.occ[(zz * vox.H + yy) * vox.W + xx]) {
    const k = ((zz + pad) * H + yy + pad) * W + xx + pad; inF[k] = 0; outF[k] = 1e12; cnt++;
  }
  if (!cnt) return null;
  const dOut = edt3(inF, W, H, D), dIn = edt3(outF, W, H, D);
  const s = new Float32Array(n);
  for (let k = 0; k < n; k++) s[k] = dOut[k] > 0 ? (Math.sqrt(dOut[k]) - 0.5) * h : -(Math.sqrt(dIn[k]) - 0.5) * h;
  if (+(process.env.SMOOTH ?? 2) > 0) blur3(s, W, H, D, +(process.env.SMOOTH ?? 2));
  return { s, gx0: vox.gx0 - pad, gy0: vox.gy0 - pad, gz0: vox.gz0 - pad, W, H, D };
}
function blur3(s, W, H, D, passes) {
  const t = new Float32Array(s.length);
  for (let p = 0; p < passes; p++) {
    for (let z = 0; z < D; z++) for (let y = 0; y < H; y++) { const o = (z * H + y) * W; for (let x = 0; x < W; x++) t[o + x] = (s[o + Math.max(0, x - 1)] + s[o + x] + s[o + Math.min(W - 1, x + 1)]) / 3; }
    for (let z = 0; z < D; z++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = z * H * W + x; s[o + y * W] = (t[o + Math.max(0, y - 1) * W] + t[o + y * W] + t[o + Math.min(H - 1, y + 1) * W]) / 3; }
    for (let z = 0; z < D; z++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, sz = H * W; t[o + z * sz] = (s[o + Math.max(0, z - 1) * sz] + s[o + z * sz] + s[o + Math.min(D - 1, z + 1) * sz]) / 3; }
    s.set(t);
  }
}
function smin(a, b, k) { if (k <= 0) return Math.min(a, b); const hh = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b * (1 - hh) + a * hh - k * hh * (1 - hh); }
function merge(sd, lab, infl, k, opts = {}) {
  const { s, gx0, gy0, gz0, W, H, D } = sd;
  for (let zz = 0; zz < D; zz++) { const gz = gz0 + zz; if (gz < 0 || gz >= NZ) continue;
    for (let yy = 0; yy < H; yy++) { const gy = gy0 + yy; if (gy < 0 || gy >= NY) continue;
      for (let xx = 0; xx < W; xx++) { const gx = gx0 + xx; if (gx < 0 || gx >= NX) continue;
        const v = s[(zz * H + yy) * W + xx] - infl, g = idx(gx, gy, gz);
        if (v < GL[g]) { GL[g] = v; LAB[g] = lab; }
        G[g] = smin(G[g], v, k);
      } } }
}
// 各部位加厚（公尺）
const INFL = [[/deltoid/i, .011], [/pectoralis major/i, .009], [/trapezius/i, .007], [/biceps brachii|triceps|brachialis$/i, .007], [/brachioradialis|carpi|digitorum superficialis|extensor digitorum$/i, .004],
  [/gluteus maximus/i, .006], [/gluteus medius/i, .004], [/rectus femoris|vastus/i, .006], [/biceps femoris|semitendinosus|semimembranosus/i, .005], [/gastrocnemius/i, .005], [/soleus/i, .003],
  [/serratus anterior/i, .004], [/infraspinatus|teres major|teres minor/i, .005], [/sternocleidomastoid/i, .003], [/latissimus/i, .006], [/external oblique/i, .004], [/adductor|gracilis|sartorius|tensor fasciae/i, .003]];
const inflOf = nm => { if (/linea alba/i.test(nm)) return -0.004; for (const [r, v] of INFL) if (r.test(nm)) return v; return 0.0015; };
const parts = []; // {id, name, kind}
const t0 = Date.now();
const only = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null;
const ylo = +(process.env.YLO || -1);
let done = 0;
for (const s of sel) {
  const p = P[s.i]; if (s.k === 's') continue;
  if (only && !only.test(p.name)) continue;
  if (p.bounds && p.bounds.max && p.bounds.max[1] < ylo) continue;
  const m = mesh(s.i); const vox = voxelize(m); const isB = s.k === 'b';
  const infl = isB ? (process.env.V7 !== '0' && /sacrum|coccyx/i.test(p.name) ? -0.008 : /sternum|xiphoid|manubrium|costal cartilage|rib|vertebra|sacrum|coccyx|hip bone|ilium|intervertebral|hyoid|thyroid|cricoid/i.test(p.name) ? -0.003 : 0) : inflOf(p.name);
  const sd = sdfOf(vox, Math.ceil((0.012 + infl) / h)); if (!sd) continue;
  if (/trapezius|rhomboid|infraspinatus|levator scapulae|splenius/i.test(p.name)) blur3(sd.s, sd.W, sd.H, sd.D, 4);
  // 第七版：臀部、大腿後側、前臂表面另外抹平（原本有一片片稜角、小凹洞）
  if (process.env.V7 !== '0' && /gluteus maximus|gluteus medius|biceps femoris|semitendinosus|semimembranosus/i.test(p.name)) blur3(sd.s, sd.W, sd.H, sd.D, 5);
  if (process.env.V7 !== '0' && /brachioradialis|carpi|digitorum|pollicis|anconeus|palmaris/i.test(p.name)) blur3(sd.s, sd.W, sd.H, sd.D, 3);
  const lab = parts.length; parts.push({ id: s.id != null ? s.id : s.i, name: p.name, k: s.k });
  merge(sd, lab, infl, isB ? 0.0015 : 0.004);
  if (++done % 50 === 0) console.log(done, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
console.log('muscles+bones', done, ((Date.now() - t0) / 1000).toFixed(0) + 's');
// 皮膚：頭、手、腳直接用皮膚；另外用皮膚內側的殼補上模型缺的背闊肌、腹直肌（分塊）、腹外斜肌、胸腰筋膜
const skm = mesh(SKIN), skv = voxelize(skm, null, [2], true); { let c = 0; for (const v of skv.occ) c += v; console.log('skin occ', c, skv.W, skv.H, skv.D); } const sks = sdfOf(skv, 4);
const inPoly = (x, y, pl) => { let c = false; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { const a = pl[i], b = pl[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const RECT = [[0, 0.905], [0.05, 0.925], [0.078, 1.0], [0.085, 1.2], [0.08, 1.262], [0, 1.262]];
const LAT = [[0.03, 1.265], [0.17, 1.315], [0.182, 1.22], [0.16, 1.08], [0.135, 0.995], [0.10, 0.995], [0.03, 1.19]];
const ABD = [[0, 0.875], [0.06, 0.895], [0.12, 0.945], [0.152, 1.02], [0.163, 1.10], [0.14, 1.16], [0.10, 1.22], [0.08, 1.27], [0, 1.27]];
const FAS = [[0, 1.19], [0.03, 1.19], [0.10, 0.995], [0.135, 0.99], [0.12, 0.955], [0, 0.935]];
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
function polyDist(x, y, pl) { let d = 1e9; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) d = Math.min(d, segDist(x, y, pl[j][0], pl[j][1], pl[i][0], pl[i][1])); return inPoly(x, y, pl) ? d : -d; }
// 皮膚內側的殼：厚度依「離區域邊界多遠」漸變，邊緣薄、中間厚，像真的肌肉一樣圓
function shellPart(name, id, thickFn, infl, k, off) {
  off = off == null ? 0.003 : off;
  const { s, gx0, gy0, gz0, W, H, D } = sks;
  const occ = new Uint8Array(W * H * D); let c = 0;
  for (let zz = 0; zz < D; zz++) for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const v = s[(zz * H + yy) * W + xx]; if (!(v < -off)) continue;
    const x = X0 + (gx0 + xx + .5) * h, y = Y0 + (gy0 + yy + .5) * h, z = Z0 + (gz0 + zz + .5) * h;
    const o = thickFn(x, y, z); if (o != null && v < -o && v > -0.045) { occ[(zz * H + yy) * W + xx] = 1; c++; }
  }
  console.log('shell', name, c); if (!c) return;
  const sd = sdfOf({ occ, gx0, gy0, gz0, W, H, D }, Math.ceil((0.012 + infl) / h));
  blur3(sd.s, sd.W, sd.H, sd.D, 2);
  const lab = parts.length; parts.push({ id, name, k: id === 900001 ? 's' : 'm' }); merge(sd, lab, infl, k);
}
// 回傳「表面要比皮膚往內縮多少」：區域外回傳 null；越靠邊縮越多，中間貼近皮膚
const taper = (d, f, o0, o1) => d <= 0 ? null : o0 + (o1 - o0) * (1 - Math.min(1, d / f)) ** 2;
// 第十二版腹肌：腱劃微斜、彎曲、左右錯開一點；上面兩塊短、往下漸高；肚臍以下一整片往下收窄
// 腱劃高度 = 基準 + 斜率×(離中線) + 微彎；右側（x<0，畫面左）整條往上/下錯開一點，像真人不完全齊平
const LINES = [[0.905, 0, 0], [1.025, -0.06, 0.0015], [1.110, 0.10, -0.002], [1.190, 0.16, 0.003], [1.262, 0, 0]];
const lineY = (j, ax, sgn) => { const [b, sl, off] = LINES[j]; if (j === 0 || j === 4) return b; return b + sl * (ax - 0.02) + 0.004 * Math.sin(ax * 60 + j) + (sgn < 0 ? off : -off * 0.5); };
// 腹直肌底層：整片往內縮 7mm，讓腹肌塊之間只是淺溝，不會露出洞
shellPart('Rectus abdominis (patch)', 900002, (x, y, z) => { if (z <= 0) return null; const d = polyDist(Math.abs(x) + 0.002, y, RECT); return d > 0 ? 0.0075 : null; }, 0.0, 0.004);
for (let sgn of [-1, 1]) for (let j = 0; j < 4; j++) {
  shellPart('Rectus abdominis (patch)', 900002, (x, y, z) => {
    if (z <= 0 || x * sgn <= 0) return null; const ax = Math.abs(x);
    const ya = lineY(j, ax, sgn) + (j === 0 ? 0 : 0.003), yb = lineY(j + 1, ax, sgn) - (j === 3 ? 0 : 0.003);
    const alba = j === 0 ? 0.0025 : 0.0045;                       // 白線肚臍以上寬、以下窄
    const dx = Math.min(ax - alba, polyDist(ax, y, RECT) - 0.001), dy = Math.min(y - ya, yb - y);
    if (j === 0) {                                                 // 肚臍以下：沒有方角，一整片往下收窄、圓弧隆起
      const d = Math.min(dx * 1.4, yb - y + 0.012, y - ya + 0.03); return taper(d, 0.06, 0.0, 0.010);
    }
    const rx = 0.026, ry = 0.014;                                  // 橢圓圓角：橫向圓、縱向的腱劃溝窄
    const ex = Math.max(0, rx - dx) / rx, ey = Math.max(0, ry - dy) / ry;
    const dd = (dx < rx && dy < ry) ? Math.min(rx, ry) * (1 - Math.hypot(ex, ey)) : Math.min(dx, dy * 1.6);
    return taper(dd, 0.035, 0.0, 0.0125);
  }, 0.003, 0.004);
}
// 腹外斜肌：上外側邊緣做成鋸齒，和前鋸肌的肌齒交錯（4 齒）
const OBL_TEETH = (ax, y) => {
  const ux = 0.163 - 0.10, uy = 1.10 - 1.25, L = Math.hypot(ux, uy);   // 沿肋骨側從 (0.10,1.25) 到 (0.163,1.10)
  const t = ((ax - 0.10) * ux + (y - 1.25) * uy) / (L * L); if (t < -0.1 || t > 1.1) return 0;
  const nrm = ((ax - 0.10) * -uy + (y - 1.25) * ux) / L;             // 往外上為正
  const w = Math.max(0, Math.min(1, 1 - Math.abs(nrm + 0.01) / 0.035));
  return w * 0.016 * (0.5 + 0.5 * Math.cos(2 * Math.PI * 4 * t));
};
shellPart('External oblique (patch)', 900005, (x, y, z) => { if (z <= 0) return null; const ax = Math.abs(x); const d = Math.min(polyDist(ax, y, ABD), -polyDist(ax, y, RECT) + 0.002); return taper(d, 0.03, 0.0015, 0.008); }, 0.0, 0.006);
shellPart('Latissimus dorsi (patch)', 900003, (x, y, z) => { if (z >= 0.02) return null; const o = taper(polyDist(Math.abs(x), y, LAT), 0.05, 0.0, 0.012); return o == null ? null : o + 0.014 * Math.max(0, Math.min(1, (y - 1.235) / 0.05)) * Math.max(0, Math.min(1, (Math.abs(x) - 0.11) / 0.03)); }, 0.0, 0.006);
// 喉部：氣管、甲狀腺那一帶模型是空的，用皮膚往內縮 3mm 的形體補起來（算皮膚，不上色）
shellPart('Throat (patch)', 900001, (x, y, z) => { if (z <= 0.0 || y < 1.36 || y > 1.53) return null; return taper(0.05 - Math.abs(x), 0.03, 0.003, 0.012); }, 0.0, 0.006);
shellPart('Thoracolumbar fascia (patch)', 900004, (x, y, z) => { if (z >= 0) return null; return taper(polyDist(Math.abs(x), y, FAS), 0.02, 0.003, 0.008); }, 0.0, 0.006);
// 第七版：薦骨、尾骨那一塊（臀溝上方）用皮膚內縮的形體蓋起來，不再露出骨頭和小洞
const SAC = [[0, 0.975], [0.035, 0.97], [0.04, 0.935], [0.026, 0.895], [0.008, 0.872], [0, 0.867]];
if (process.env.V7 !== '0') shellPart('Sacral fascia (patch)', 900004, (x, y, z) => { if (z >= 0) return null; return taper(polyDist(Math.abs(x), y, SAC), 0.015, 0.006, 0.010); }, 0.0, 0.006);
// 頭、手、腳：皮膚
{
  const { s, gx0, gy0, gz0, W, H, D } = sks; const occ = new Uint8Array(W * H * D);
  for (let zz = 0; zz < D; zz++) for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    if (s[(zz * H + yy) * W + xx] >= 0) continue;
    const x = X0 + (gx0 + xx + .5) * h, y = Y0 + (gy0 + yy + .5) * h, ax = Math.abs(x);
    const cut = 1.498 + 0.034 * Math.min(1, ax / 0.065) ** 1.5;
    const z = Z0 + (gz0 + zz + .5) * h;
    const faceMus = process.env.FACE === 'muscle' && z > 0.02 && y < 1.70;
    if ((y > cut && ax < 0.11 && !faceMus) || (ax > 0.2 && y < 0.848) || y < 0.072) occ[(zz * H + yy) * W + xx] = 1;
  }
  // 頭：皮膚網格後腦有缺口，另外沿 z 和 x 兩個方向取最前最後填滿，再併進來
  const hv = voxelize(skm, (x, y, z) => y > 1.42 && z < 0.01 && Math.abs(x) < 0.068, [2, 0], true);
  for (let zz = 0; zz < hv.D; zz++) for (let yy = 0; yy < hv.H; yy++) for (let xx = 0; xx < hv.W; xx++) {
    if (!hv.occ[(zz * hv.H + yy) * hv.W + xx]) continue;
    const gx = hv.gx0 + xx - gx0, gy = hv.gy0 + yy - gy0, gz = hv.gz0 + zz - gz0;
    if (gx < 0 || gy < 0 || gz < 0 || gx >= W || gy >= H || gz >= D) continue;
    const x = X0 + (hv.gx0 + xx + .5) * h, y = Y0 + (hv.gy0 + yy + .5) * h, ax = Math.abs(x);
    const cut = 1.498 + 0.034 * Math.min(1, ax / 0.065) ** 1.5;
    if (y > cut && ax < 0.11) occ[(gz * H + gy) * W + gx] = 1;
  }
  const sd = sdfOf({ occ, gx0, gy0, gz0, W, H, D }, 6); const lab = parts.length; parts.push({ id: 900001, name: 'Skin', k: 's' }); merge(sd, lab, 0, 0.009);
}
for (const s2 of sel) { if (s2.k !== 's') continue; const p2 = P[s2.i]; if (p2.name === 'Skin') continue;
  const sd = sdfOf(voxelize(mesh(s2.i), null, [2], true), 4); if (!sd) continue; const lab = parts.length; parts.push({ id: s2.id != null ? s2.id : s2.i, name: p2.name, k: 's' }); merge(sd, lab, 0.0025, 0.003); console.log('ear', p2.name); }
// 填平頭頸部的小凹洞（眼窩、胸骨上窩、喉部）：和自己模糊後的距離場取小值
{
  const passes = +(process.env.CLOSEP || 10);
  const y0 = Math.floor((1.30 - Y0) / h), y1 = NY - 1;
  const Hs = y1 - y0 + 1, sub = new Float32Array(NX * Hs * NZ);
  for (let z = 0; z < NZ; z++) for (let y = 0; y < Hs; y++) for (let x = 0; x < NX; x++) sub[(z * Hs + y) * NX + x] = G[idx(x, y + y0, z)];
  const bl = Float32Array.from(sub); blur3(bl, NX, Hs, NZ, passes);
  for (let z = 0; z < NZ; z++) for (let y = 0; y < Hs; y++) { const yy = Y0 + (y + y0 + .5) * h; const wgt = Math.max(0, Math.min(1, (yy - 1.32) / 0.08));
    for (let x = 0; x < NX; x++) { const k = idx(x, y + y0, z), b = bl[(z * Hs + y) * NX + x] + 0.0006; if (b < G[k]) G[k] = G[k] * (1 - wgt) + b * wgt; } }
}
// 第七版：局部抹平。mode 'min' 只填凹處；'blend' 同時磨掉凸起的稜角
function regionSmooth(yLo, yHi, wfn, passes, mode, off) {
  const y0 = Math.max(0, Math.floor((yLo - Y0) / h)), y1 = Math.min(NY - 1, Math.ceil((yHi - Y0) / h));
  const Hs = y1 - y0 + 1, sub = new Float32Array(NX * Hs * NZ);
  for (let z = 0; z < NZ; z++) for (let y = 0; y < Hs; y++) for (let x = 0; x < NX; x++) sub[(z * Hs + y) * NX + x] = G[idx(x, y + y0, z)];
  const bl = Float32Array.from(sub); blur3(bl, NX, Hs, NZ, passes);
  for (let z = 0; z < NZ; z++) for (let y = 0; y < Hs; y++) for (let x = 0; x < NX; x++) {
    const xx = X0 + (x + .5) * h, yy = Y0 + (y + y0 + .5) * h, zz = Z0 + (z + .5) * h; const w = wfn(xx, yy, zz); if (w <= 0) continue;
    const k = idx(x, y + y0, z), b = bl[(z * Hs + y) * NX + x] + off;
    if (mode === 'min') { if (b < G[k]) G[k] = G[k] * (1 - w) + b * w; } else G[k] = G[k] * (1 - w) + b * w;
  }
}
const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
if (process.env.V7 !== '0') {
  // 後腦：皮膚網格後面有缺口，留下一道橫的台階
  regionSmooth(1.48, 1.76, (x, y, z) => ramp(y, 1.50, 1.56) * ramp(-z, -0.005, 0.02), 40, 'min', 0.0005);
  regionSmooth(1.48, 1.76, (x, y, z) => 0.85 * ramp(y, 1.52, 1.58) * ramp(-z, 0.0, 0.03), 16, 'blend', 0.0);
  // 臀部：表面一片片的稜角
  // 第八版：只抹臀部中間。第七版抹到外側，把很薄的髂脛束磨穿，露出底下的股外側肌、股直肌和股骨碎片
  regionSmooth(0.74, 1.00, (x, y, z) => 0.85 * ramp(-z, 0.03, 0.06) * Math.min(ramp(y, 0.76, 0.80), ramp(0.99 - y, 0, 0.03)) * ramp(0.13 - Math.abs(x), 0, 0.03), 8, 'blend', 0.0);
  // 前臂（手肘到手腕）：小凹洞
  regionSmooth(0.82, 1.12, (x, y, z) => ramp(Math.abs(x), 0.15, 0.17) * Math.min(ramp(y, 0.835, 0.85), ramp(1.11 - y, 0, 0.02)), 9, 'min', 0.0003);
  // 第八版：手腕外側（尺骨頭旁）的小凹洞，再填一次、範圍大一點
  regionSmooth(0.80, 0.98, (x, y, z) => ramp(Math.abs(x), 0.16, 0.18) * Math.min(ramp(y, 0.835, 0.848), ramp(0.96 - y, 0, 0.03)), 18, 'min', 0.0002);
}
console.log('all', ((Date.now() - t0) / 1000).toFixed(0) + 's');
fs.writeFileSync(path.join(OUT, 'G.f32'), Buffer.from(G.buffer));
fs.writeFileSync(path.join(OUT, 'LAB.i16'), Buffer.from(LAB.buffer));
fs.writeFileSync(path.join(OUT, 'grid.json'), JSON.stringify({ h, X0, Y0, Z0, NX, NY, NZ, parts }));
console.log('saved');
