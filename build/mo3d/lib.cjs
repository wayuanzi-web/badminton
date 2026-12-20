// 姿勢小幫手
const { J } = require('./pose.cjs');
const AY = 0.0611, HIP = 0.8894;   // 腳掌平放時踝關節高度、站立時骨盆高度
// 腳：x 左右（正＝左）、z 前後、lift 腳離地高度、yaw 腳尖外開（度，正＝往外）、pitch（正＝腳尖上翹、負＝踮腳）
function foot(S, x, z, o) { o = o || {}; const sg = S === 'L' ? 1 : -1; const yaw = (o.yaw == null ? 8 : o.yaw) * sg;
  const pitch = o.pitch || 0; const rp = pitch < 0 ? 0.085 * Math.sin(-pitch * Math.PI / 180) : 0;   // 踮腳時踝關節升高
  return { ik: [x, AY + (o.lift || 0) + rp, z], pole: o.pole || [Math.sin(yaw * Math.PI / 180) * 1.0 + sg * (o.kneeOut || 0.12), o.poleY || 0, Math.cos(yaw * Math.PI / 180)], foot: { yaw: yaw + (o.turn || 0), pitch, roll: o.roll || 0 }, toes: o.toes }; }
const legs = (w, z, o) => ({ L: foot('L', w, z || 0, o), R: foot('R', -w, z || 0, o) });
const hang = (o) => ({ L: Object.assign({ sh: [0, 4, 0], el: 8, pron: 30 }, o), R: Object.assign({ sh: [0, 4, 0], el: 8, pron: 30 }, o) });
module.exports = { AY, HIP, foot, legs, hang, J };
