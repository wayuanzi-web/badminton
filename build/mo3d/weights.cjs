// 皮膚權重：先找最近的骨段決定屬於哪條鏈，鏈內在每個關節用平滑斜坡分配，再用體素模糊讓相鄰的肌肉一起動
const fs = require('fs');
const { B, IDX, CHAINS } = require('./skel.cjs');
const C = (process.env.MO3D_CACHE || require('path').join(__dirname, 'cache'));
const pos = new Float32Array(fs.readFileSync(C + '/pos.f32').buffer.slice(0));
const nv = pos.length / 3;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
function segDist(p, a, b) { const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab))); return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t, p[2] - a[2] - ab[2] * t); }
const chainNames = Object.keys(CHAINS);
// 每根骨頭屬於哪些鏈（用來找最近骨段 → 鏈）
const boneChain = {};
for (const c of chainNames) CHAINS[c].forEach(([b], k) => { if (k > 0 || c === 'torso') boneChain[b] = c; });
const segs = B.filter(b => boneChain[b.name]).map(b => ({ b, c: boneChain[b.name], a: b.head, e: b.tail }));
const NB = B.length;
const W = new Float32Array(nv * NB);
const PID = new Int32Array(fs.readFileSync(C + '/pid.i32').buffer.slice(0));
const PN = JSON.parse(fs.readFileSync(C + '/parts.json', 'utf8')).names;
const ARM = /deltoid|biceps brachii|triceps|brachialis|coracobrachialis|brachioradialis|carpi|digitorum superficialis|digitorum profundus|extensor digitorum$|extensor digitorum(?! longus| brevis)|pronator|supinator|palmaris|anconeus|pollicis|indicis|digiti minimi|of (left|right) hand|lumbrical|interossei|interosseous|humerus|radius|ulna|scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate|metacarpal|finger|thumb|teres|infraspinatus|supraspinatus|subscapularis|scapula|clavicle/i;
const LEG = /gluteus|quadratus femoris|obturator|gemellus|piriformis|vastus|rectus femoris|sartorius|gracilis|adductor (longus|brevis|magnus|minimus)|pectineus|biceps femoris|semitendinosus|semimembranosus|tensor fasciae|iliotibial|popliteus|gastrocnemius|plantaris|soleus|tibialis|fibularis|peroneus|digitorum longus|digitorum brevis|hallucis|of (left|right) foot|calcaneal|femur|patella|tibia|fibula|talus|calcaneus|navicular|cuboid|cuneiform|metatarsal|toe|sesamoid/i;
const PC = {}; for (let v = 0; v < nv; v++) { const p = PID[v]; if (!PC[p]) PC[p] = [0, 0, 0]; PC[p][0] += Math.abs(pos[v * 3]); PC[p][1] += pos[v * 3 + 1]; PC[p][2]++; }
const groupOf0 = v => { const nm = PN[PID[v]] || ''; const y = pos[v * 3 + 1], ax = Math.abs(pos[v * 3]);
  if (nm === 'Skin' || /ear/i.test(nm)) return y < 0.2 ? 'leg' : (ax > 0.19 && y < 0.95) ? 'arm' : 'torso';
  if (ARM.test(nm)) return 'arm'; if (LEG.test(nm)) return 'leg';
  const c = PC[PID[v]], cx = c[0] / c[2], cy = c[1] / c[2]; if (PID[v] < 900000) { if (cx > 0.19 && cy < 1.25) return 'arm'; if (cy < 0.8) return 'leg'; }
  return 'torso'; };
const groupOf = v => groupOf0(v);
const _unused = v => { const nm = PN[PID[v]] || ''; const y = pos[v * 3 + 1], ax = Math.abs(pos[v * 3]);
  if (nm === 'Skin' || /ear/i.test(nm)) return y < 0.2 ? 'leg' : (ax > 0.19 && y < 0.95) ? 'arm' : 'torso';
  if (ARM.test(nm)) return 'arm'; if (LEG.test(nm)) return 'leg'; return 'torso'; };
const own = new Uint8Array(nv), gid = new Uint8Array(nv);
const sstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
for (let v = 0; v < nv; v++) {
  const p = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]];
  let best = 1e9, bc = 'torso';
  const grp = groupOf(v);
  for (const s of segs) {
    const sgrp = s.c === 'torso' ? 'torso' : s.c.startsWith('leg') ? 'leg' : 'arm';
    if (sgrp !== grp) continue;
    if (grp === 'arm' && !s.c.startsWith('arm') && !(Math.abs(p[0]) > 0.2 && p[1] < 0.855)) continue;
    // 左右：身體左側（x>0）不用右邊的骨頭
    const side = s.b.name.slice(-1);
    if ((side === 'L' && p[0] < -0.005) || (side === 'R' && p[0] > 0.005)) continue;
    let d = segDist(p, s.a, s.e);
    if (s.c === 'torso') d *= 1.0;
    if (d < best) { best = d; bc = s.c; }
  }
  own[v] = chainNames.indexOf(bc);
  gid[v] = bc === 'torso' ? 0 : bc === 'legL' ? 1 : bc === 'legR' ? 2 : bc.endsWith('L') ? 3 : 4;
  const ch = CHAINS[bc];
  // ramp k：在第 k 個骨頭的頭部關節
  let prev = 1; const w = [];
  for (let k = 1; k <= ch.length; k++) {
    let r = 0;
    if (k < ch.length) {
      const bn = B[IDX[ch[k][0]]], pb = B[IDX[ch[k - 1][0]]];
      const d = norm([bn.tail[0] - bn.head[0], bn.tail[1] - bn.head[1], bn.tail[2] - bn.head[2]]);
      const dp = k - 1 === 0 && bc !== 'torso' ? d : norm([pb.tail[0] - pb.head[0], pb.tail[1] - pb.head[1], pb.tail[2] - pb.head[2]]);
      const dd = norm([d[0] + dp[0], d[1] + dp[1], d[2] + dp[2]]);
      const s = dot(sub(p, bn.head), dd), wd = ch[k][1];
      r = sstep(-wd, wd, s);
    }
    w.push(prev * (1 - r)); prev = prev * r;
  }
  // w[k] 是第 k 個骨頭（ch[k]）的權重
  const nm = PN[PID[v]] || '';
  if (bc.startsWith('arm') && /scapula|clavicle|supraspinatus|infraspinatus|teres minor|subscapularis|teres major/i.test(nm)) {
    const S = bc.slice(-1), sj = B[IDX['uarm' + S]].head; const d = Math.hypot(p[0] - sj[0], p[1] - sj[1], p[2] - sj[2]);
    const a = /scapula|clavicle/i.test(nm) ? 0 : 1 - sstep(0.035, 0.11, d);
    W[v * NB + IDX['cla' + S]] += 1 - a; W[v * NB + IDX['uarm' + S]] += a; continue;
  }
  if (bc === 'torso' && p[1] > 1.3) {   // 斜方肌、胸鎖乳突肌靠近鎖骨的部分跟著鎖骨
    let best2 = 1, side2 = 'L';
    for (const S of ['L', 'R']) { const cb = B[IDX['cla' + S]]; const d = segDist(p, cb.head, cb.tail); if (d < best2) { best2 = d; side2 = S; } }
    const a = 0.9 * (1 - sstep(0.015, 0.075, best2));
    if (a > 0) { for (let k = 0; k < ch.length; k++) if (w[k] > 0) W[v * NB + IDX[ch[k][0]]] += w[k] * (1 - a); W[v * NB + IDX['cla' + side2]] += a; continue; }
  }
  for (let k = 0; k < ch.length; k++) if (w[k] > 0) W[v * NB + IDX[ch[k][0]]] += w[k];
}
// 體素模糊：1 公分格子，3x3x3 平均兩次；手部不模糊（手指會黏在一起）
const G = 0.01, X0 = -0.4, Y0 = -0.02, Z0 = -0.2, NX = 80, NY = 179, NZ = 40;
const gi = (x, y, z, g) => (((g || 0) * NZ + z) * NY + y) * NX + x;
const cells = new Map();
const vc = new Int32Array(nv);
for (let v = 0; v < nv; v++) {
  const x = Math.floor((pos[v * 3] - X0) / G), y = Math.floor((pos[v * 3 + 1] - Y0) / G), z = Math.floor((pos[v * 3 + 2] - Z0) / G);
  const k = gi(Math.max(0, Math.min(NX - 1, x)), Math.max(0, Math.min(NY - 1, y)), Math.max(0, Math.min(NZ - 1, z)), gid[v]);
  vc[v] = k;
  let c = cells.get(k); if (!c) { c = { n: 0, w: new Float32Array(NB) }; cells.set(k, c); }
  c.n++; for (let b = 0; b < NB; b++) c.w[b] += W[v * NB + b];
}
for (const c of cells.values()) for (let b = 0; b < NB; b++) c.w[b] /= c.n;
let cur = cells;
for (let it = 0; it < 2; it++) {
  const nx = new Map();
  for (const [k, c] of cur) {
    const x = k % NX, y = Math.floor(k / NX) % NY, z = Math.floor(k / NX / NY) % NZ, g = Math.floor(k / NX / NY / NZ);
    const acc = new Float32Array(NB); let n = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (x + dx < 0 || y + dy < 0 || z + dz < 0 || x + dx >= NX || y + dy >= NY || z + dz >= NZ) continue; const o = cur.get(gi(x + dx, y + dy, z + dz, g)); if (!o) continue;
      const f = (dx === 0 && dy === 0 && dz === 0) ? 2 : 1; n += f; for (let b = 0; b < NB; b++) acc[b] += o.w[b] * f;
    }
    for (let b = 0; b < NB; b++) acc[b] /= n; nx.set(k, { w: acc });
  }
  cur = nx;
}
// 每個頂點：手部保留原權重，其他用模糊後的格子；只保留自己這條鏈＋軀幹的骨頭
const allowed = chainNames.map(c => { const s = new Set(CHAINS[c].map(x => x[0])); if (c.startsWith('arm')) ['spB', 'spC'].forEach(x => s.add(x)); if (c.startsWith('leg')) ['pelvis', 'spA'].forEach(x => s.add(x)); if (c === 'torso') { for (const S of 'LR') { s.add('cla' + S); s.add('thigh' + S); } } return [...s].map(n => IDX[n]); });
const BI = new Uint8Array(nv * 4), BW = new Float32Array(nv * 4);
for (let v = 0; v < nv; v++) {
  const x = pos[v * 3], y = pos[v * 3 + 1];
  const hand = Math.abs(x) > 0.205 && y < 0.88;
  const src = hand ? W.subarray(v * NB, v * NB + NB) : cur.get(vc[v]).w;
  const al = allowed[own[v]];
  const side = x > 0.005 ? 'L' : x < -0.005 ? 'R' : '';
  const list = [];
  for (const b of al) { const nm = B[b].name, sd = nm.slice(-1); if ((sd === 'L' || sd === 'R') && side && sd !== side && !/^(pelvis|sp|neck|head)/.test(nm)) continue; if (src[b] > 0.01) list.push([b, src[b]]); }
  list.sort((a, b) => b[1] - a[1]); const top = list.slice(0, 4); const s = top.reduce((a, t) => a + t[1], 0) || 1;
  if (!top.length) top.push([IDX.pelvis, 1]);
  top.forEach((t, k) => { BI[v * 4 + k] = t[0]; BW[v * 4 + k] = t[1] / s; });
}
fs.writeFileSync(C + '/bi.u8', Buffer.from(BI.buffer)); fs.writeFileSync(C + '/bw.f32', Buffer.from(BW.buffer));
const cnt = {}; for (let v = 0; v < nv; v++) { const n = chainNames[own[v]]; cnt[n] = (cnt[n] || 0) + 1; } console.log(cnt);
