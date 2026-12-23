// 由骨頭網格估計關節中心（靜止姿勢，公尺；+x 是身體左側、+y 上、+z 前）
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const MD = (process.env.BODYPARTS_MODEL || require('path').join(__dirname, 'model'));
const atlas = JSON.parse(fs.readFileSync(path.join(MD, 'atlas.json'), 'utf8'));
const chunks = atlas.chunks.map(c => zlib.gunzipSync(fs.readFileSync(path.join(MD, c.gzip))));
const P = atlas.parts;
const byName = n => { const i = P.findIndex(p => p.name.toLowerCase() === n.toLowerCase()); if (i < 0) throw new Error('no ' + n); return i; };
function pts(n, f) { const p = P[byName(n)], b = chunks[p.chunk]; const a = new Float32Array(b.buffer.slice(b.byteOffset + p.positions, b.byteOffset + p.positions + p.vertexCount * 12)); const o = []; for (let i = 0; i < p.vertexCount; i++) { const v = [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]; if (!f || f(v)) o.push(v); } return o; }
const mean = a => a.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]).map(x => x / a.length);
function sphere(a) { // 最小平方球
  const A = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], B = [0, 0, 0, 0];
  for (const v of a) { const r = [2 * v[0], 2 * v[1], 2 * v[2], 1], s = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; for (let i = 0; i < 4; i++) { B[i] += r[i] * s; for (let j = 0; j < 4; j++) A[i][j] += r[i] * r[j]; } }
  // 高斯消去
  for (let i = 0; i < 4; i++) { let m = i; for (let k = i + 1; k < 4; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; [A[i], A[m]] = [A[m], A[i]]; [B[i], B[m]] = [B[m], B[i]];
    for (let k = i + 1; k < 4; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j < 4; j++) A[k][j] -= f * A[i][j]; B[k] -= f * B[i]; } }
  const x = [0, 0, 0, 0]; for (let i = 3; i >= 0; i--) { let s = B[i]; for (let j = i + 1; j < 4; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; }
  return [x[0], x[1], x[2], Math.sqrt(x[3] + x[0] ** 2 + x[1] ** 2 + x[2] ** 2)];
}
const ext = (a, k, hi) => a.reduce((m, v) => hi ? (v[k] > m[k] ? v : m) : (v[k] < m[k] ? v : m));
const J = {};
for (const [s, sg] of [['Left', 1], ['Right', -1]]) {
  const S = s[0];
  const fem = pts(s + ' femur');
  const head = sphere(fem.filter(v => v[1] > 0.865 && Math.abs(v[0]) < 0.105));
  J['hip' + S] = head.slice(0, 3);
  const fb = fem.filter(v => v[1] < 0.475), tt = pts(s + ' tibia', v => v[1] > 0.43);
  J['knee' + S] = mean([mean(fb), mean(tt)]).map((x, i) => i === 1 ? (ext(fem, 1, false)[1] + 0.012) : x);
  const tal = pts(s + ' talus');
  J['ankle' + S] = sphere(tal.filter(v => v[1] > 0.066)).slice(0, 3);
  // 腳趾根：第一到第五蹠骨遠端
  const mts = ['first', 'second', 'third', 'fourth', 'fifth'].map(o => { const a = pts(s + ' ' + o + ' metatarsal bone'); return ext(a, 2, true); });
  J['toe' + S] = mean(mts).map((x, i) => i === 1 ? 0.022 : x);
  J['toeTip' + S] = [J['toe' + S][0], 0.012, ext(pts('Distal phalanx of ' + s.toLowerCase() + ' big toe'), 2, true)[2]];
  const hum = pts(s + ' humerus');
  const hh = sphere(hum.filter(v => v[1] > 1.37 && Math.abs(v[0]) < 0.205));
  J['shoulder' + S] = hh.slice(0, 3);
  J['elbow' + S] = mean(hum.filter(v => v[1] < 1.13));
  const rad = pts(s + ' radius'), uln = pts(s + ' ulna');
  J['wrist' + S] = mean(['lunate', 'capitate', 'scaphoid'].map(n => mean(pts(s + ' ' + n))));
  const cla = pts(s + ' clavicle');
  J['sc' + S] = ext(cla, 0, sg < 0).slice();     // 胸鎖關節：鎖骨最內側
  // 手指：掌骨遠端=MCP、近節遠端=PIP、中節遠端=DIP、末節尖
  const lo = s.toLowerCase();
  for (const [f, mc] of [['index', 'second'], ['middle', 'third'], ['ring', 'fourth'], ['little', 'fifth']]) {
    J['mcp_' + f + S] = ext(pts(s + ' ' + mc + ' metacarpal bone'), 1, false);
    J['pip_' + f + S] = ext(pts('Proximal phalanx of ' + lo + ' ' + f + ' finger'), 1, false);
    J['dip_' + f + S] = ext(pts('Middle phalanx of ' + lo + ' ' + f + ' finger'), 1, false);
    J['tip_' + f + S] = ext(pts('Distal phalanx of ' + lo + ' ' + f + ' finger'), 1, false);
  }
  J['cmc_thumb' + S] = mean(pts(s + ' trapezium'));
  J['mcp_thumb' + S] = ext(pts(s + ' first metacarpal bone'), 1, false);
  J['ip_thumb' + S] = ext(pts('Proximal phalanx of ' + lo + ' thumb'), 1, false);
  J['tip_thumb' + S] = ext(pts('Distal phalanx of ' + lo + ' thumb'), 1, false);
}
const vb = n => mean(pts(n, v => v[2] > -0.06));
J.pelvis = mean([J.hipL, J.hipR]);
J.l5 = mean([mean(pts('Fifth lumbar vertebra')), mean(pts('Sacrum', v => v[1] > 0.98))]);
J.l1 = mean(pts('First lumbar vertebra'));
J.t7 = mean(pts('Seventh thoracic vertebra'));
J.c7 = mean(pts('Seventh cervical vertebra'));
J.c1 = mean(pts('Atlas'));
J.top = [0, 1.745, J.c1[2]];
for (const k in J) J[k] = J[k].map(x => +x.toFixed(4));
fs.writeFileSync('joints.json', JSON.stringify(J, null, 1));
for (const k of ['pelvis', 'hipL', 'kneeL', 'ankleL', 'toeL', 'toeTipL', 'l5', 'l1', 't7', 'c7', 'c1', 'scL', 'shoulderL', 'elbowL', 'wristL', 'mcp_middleL', 'tip_middleL', 'cmc_thumbL', 'tip_thumbL']) console.log(k, J[k]);
