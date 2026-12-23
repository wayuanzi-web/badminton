// 組合靜止姿勢的人體網格：肌肉＋骨頭（深層不要），頭、手、腳換成皮膚，軀幹內側補一層往內推的皮膚
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const MD = (process.env.BODYPARTS_MODEL || require('path').join(__dirname, 'model')), R3 = require('path').join(__dirname, '..', 'anat3d');
const atlas = JSON.parse(fs.readFileSync(path.join(MD, 'atlas.json'), 'utf8'));
const chunks = atlas.chunks.map(c => zlib.gunzipSync(fs.readFileSync(path.join(MD, c.gzip))));
const P = atlas.parts;
function part(i) {
  const p = P[i], buf = chunks[p.chunk];
  const pos = new Float32Array(buf.buffer.slice(buf.byteOffset + p.positions, buf.byteOffset + p.positions + p.vertexCount * 12));
  const nb = new Int16Array(buf.buffer.slice(buf.byteOffset + p.normals, buf.byteOffset + p.normals + p.vertexCount * 6));
  const idx = new Uint32Array(buf.buffer.slice(buf.byteOffset + p.indices, buf.byteOffset + p.indices + p.indexCount * 4));
  return { pos, nb, idx, n: p.vertexCount, name: p.name, system: p.system };
}
const zoneHead = (x, y) => Math.abs(x) < 0.11 && y > 1.498 + 0.034 * Math.pow(Math.min(1, Math.abs(x) / 0.065), 1.5);
const zoneHand = (x, y) => Math.abs(x) > 0.2 && y < 0.872;
const zoneFoot = (x, y) => y < 0.072;
const zone = (x, y) => zoneHead(x, y) || zoneHand(x, y) || zoneFoot(x, y);
const inPoly = (x, y, pl) => { let c = false; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { const a = pl[i], b = pl[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const JT = require(require('path').join(__dirname, 'joints.json'));
const RECT = [[0, .905], [.05, .925], [.078, 1.0], [.085, 1.2], [.08, 1.262], [0, 1.262]];
const ABD = [[0, .875], [.06, .895], [.12, .945], [.152, 1.02], [.165, 1.12], [.158, 1.22], [.11, 1.27], [0, 1.27]];
const LAT = [[.03, 1.265], [.17, 1.315], [.182, 1.22], [.16, 1.08], [.135, .995], [.10, .995], [.03, 1.19]];
const FAS = [[0, 1.19], [.03, 1.19], [.10, .995], [.135, .99], [.12, .955], [0, .935]];

const sel = JSON.parse(fs.readFileSync(path.join(R3, 'select.json'), 'utf8'));
const SKIN = P.findIndex(p => p.name === 'Skin');
const V = [], N = [], I = [], PID = [];   // flat arrays
const names = {}, kinds = {};
let nv = 0;
function add(pi, id, kind, keepTri, off) {
  const p = part(pi); const base = nv; const map = new Int32Array(p.n).fill(-1);
  names[id] = id === pi ? p.name : names[id]; kinds[id] = kind;
  for (let t = 0; t < p.idx.length; t += 3) {
    const a = p.idx[t], b = p.idx[t + 1], c = p.idx[t + 2];
    if (!keepTri(p, a, b, c)) continue;
    for (const v of [a, b, c]) if (map[v] < 0) {
      map[v] = nv++;
      let nx = p.nb[v * 3] / 32767, ny = p.nb[v * 3 + 1] / 32767, nz = p.nb[v * 3 + 2] / 32767;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const o = off || 0;
      V.push(p.pos[v * 3] - nx * o, p.pos[v * 3 + 1] - ny * o, p.pos[v * 3 + 2] - nz * o); N.push(nx, ny, nz); PID.push(id);
    }
    I.push(map[a], map[b], map[c]);
  }
  return nv - base;
}
const cen = (p, a, b, c) => [(p.pos[a * 3] + p.pos[b * 3] + p.pos[c * 3]) / 3, (p.pos[a * 3 + 1] + p.pos[b * 3 + 1] + p.pos[c * 3 + 1]) / 3, (p.pos[a * 3 + 2] + p.pos[b * 3 + 2] + p.pos[c * 3 + 2]) / 3];
// 肌肉、骨頭：頭、手、腳區域內的三角形不要
for (const s of sel) {
  if (s.k === 's') continue;
  add(s.i, s.i, s.k, (p, a, b, c) => { const q = cen(p, a, b, c); return !zone(q[0], q[1]); });
}
// 皮膚：只留頭、手、腳（往外多留一點避免縫）
add(SKIN, 900001, 's', (p, a, b, c) => { const q = cen(p, a, b, c); const x = q[0], y = q[1];
  return zoneHead(x, y + (+process.env.MO3D_SKDOWN || 0.03)) || (Math.abs(x) > 0.195 && y < 0.878) || y < 0.077; });
const EAR = P.findIndex(p => /External ear/.test(p.name)); if (EAR >= 0) { add(EAR, EAR, 's', () => true); }
P.forEach((p, i) => { if (i !== EAR && /External ear/.test(p.name)) add(i, i, 's', () => true); });
// 軀幹內層：皮膚往內推，依位置分成腹直肌、腹外斜肌、背闊肌、胸腰筋膜、其他
const UNDER = [[900002, 'Rectus abdominis (patch)', (x, y, z, nz) => nz > 0.15 && inPoly(x, y, RECT)],
  [900005, 'External oblique (patch)', (x, y, z, nz) => nz > -0.3 && inPoly(x, y, ABD) && !inPoly(x, y, RECT)],
  [900003, 'Latissimus dorsi (patch)', (x, y, z, nz) => nz < 0.3 && inPoly(x, y, LAT)],
  [900004, 'Thoracolumbar fascia (patch)', (x, y, z, nz) => nz < -0.15 && inPoly(x, y, FAS)]];
const pk = part(SKIN);
const triInfo = (p, a, b, c) => { const q = cen(p, a, b, c); const nx = (p.nb[a * 3] + p.nb[b * 3] + p.nb[c * 3]) / 3 / 32767, nz = (p.nb[a * 3 + 2] + p.nb[b * 3 + 2] + p.nb[c * 3 + 2]) / 3 / 32767;
  let out = nx * q[0] + nz * (q[2] + 0.03) > 0;   // 皮膚是內外兩層，只要朝外那層
  // 手臂的皮膚不要：離肱骨、前臂軸近，而且法向量從手臂軸往外
  const ny = (p.nb[a * 3 + 1] + p.nb[b * 3 + 1] + p.nb[c * 3 + 1]) / 3 / 32767;
  for (const S of ['L', 'R']) for (const [h, t] of [[JT['shoulder' + S], JT['elbow' + S]], [JT['elbow' + S], JT['wrist' + S]]]) {
    const ab = [t[0] - h[0], t[1] - h[1], t[2] - h[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    const u = Math.max(0, Math.min(1, ((q[0] - h[0]) * ab[0] + (q[1] - h[1]) * ab[1] + (q[2] - h[2]) * ab[2]) / L2));
    const d = [q[0] - h[0] - ab[0] * u, q[1] - h[1] - ab[1] * u, q[2] - h[2] - ab[2] * u], dl = Math.hypot(...d);
    if (dl < 0.07 && (d[0] * nx + d[1] * ny + d[2] * nz) / (dl || 1) > 0.3) out = false;
  }
  return [Math.abs(q[0]), q[1], q[2], nz, out]; };
for (const [id, nm, f] of UNDER) { names[id] = nm; add(SKIN, id, 'm', (p, a, b, c) => { const [x, y, z, nz, o] = triInfo(p, a, b, c); return o && y > 0.84 && y < 1.33 && x < (y > 1.0 ? 0.172 : 0.2) && f(x, y, z, nz); }, 0.012); }
names[900006] = 'Torso underlayer';
add(SKIN, 900006, 'm', (p, a, b, c) => { const [x, y, z, nz, o] = triInfo(p, a, b, c); return o && y > 0.84 && y < 1.33 && x < (y > 1.0 ? 0.172 : 0.2) && !UNDER.some(u => u[2](x, y, z, nz)); }, 0.012);
names[900001] = 'Skin';
console.log('verts', nv, 'tris', I.length / 3);
const out = (process.env.MO3D_CACHE || require('path').join(__dirname, 'cache'));
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(out + '/pos.f32', Buffer.from(new Float32Array(V).buffer));
fs.writeFileSync(out + '/nrm.f32', Buffer.from(new Float32Array(N).buffer));
fs.writeFileSync(out + '/idx.u32', Buffer.from(new Uint32Array(I).buffer));
fs.writeFileSync(out + '/pid.i32', Buffer.from(new Int32Array(PID).buffer));
fs.writeFileSync(out + '/parts.json', JSON.stringify({ names, kinds }));
