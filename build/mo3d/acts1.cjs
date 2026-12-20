const { AY, HIP, foot, legs, hang } = require('./lib.cjs');
const P = require('./props.cjs');
const A = {};
// 高腳杯深蹲：啞鈴直立捧在胸前
const gob = { rel: 'spC', pole: [0, -1, -0.2] };
const gobArm = (S, x) => Object.assign({}, gob, { ik: [x * 1.4, 1.2, 0.17], hand: { fwd: [-x * 12, 0.8, 0.3], palm: [0, 0.7, -0.5] } });
A.hy_squat = {
  keys: {
    up: { root: { pos: [0, HIP - 0.006, -0.02], pitch: 0 }, spine: { flex: 0 }, neck: { flex: 0 }, leg: legs(0.13, 0, { yaw: 14 }), arm: { L: gobArm('L', 0.05), R: gobArm('R', -0.05) }, grip: { L: 0.55, R: 0.55 } },
    dn: { root: { pos: [0, 0.5, -0.13], pitch: 30 }, spine: { flex: 8 }, neck: { flex: -25 }, leg: legs(0.13, 0, { yaw: 14, kneeOut: 0.3 }), arm: { L: gobArm('L', 0.05), R: gobArm('R', -0.05) }, grip: { L: 0.55, R: 0.55 } }
  },
  seq: [['up', 2, '啞鈴貼胸，往下坐'], ['dn', 0.3, '上身挺直，手肘在膝蓋內側'], ['dn', 1, '踩地站起來'], ['up', 0.7, '']],
  props: G => [P.gobletDB(G)], cam: { yaw: 35, pitch: 6 }, hi: { quad: 1, gmax: 0.5, adductors: 0.5, erector: 0.5 }
};
module.exports = A;
