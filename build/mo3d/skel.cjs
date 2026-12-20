// 骨架定義：骨頭名稱、父骨、頭尾關節（靜止姿勢座標由 joints.json 來）
const J = require('./joints.json');
const B = [];   // {name, parent, head:[..], tail:[..]}
const mid = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
function add(name, parent, head, tail) { B.push({ name, parent, head: head.slice(), tail: tail.slice() }); }
add('pelvis', null, J.pelvis, J.l5);
add('spA', 'pelvis', J.l5, J.l1);
add('spB', 'spA', J.l1, J.t7);
add('spC', 'spB', J.t7, J.c7);
add('neck', 'spC', J.c7, J.c1);
add('head', 'neck', J.c1, J.top);
for (const S of ['L', 'R']) {
  add('cla' + S, 'spC', J['sc' + S], J['shoulder' + S]);
  add('uarm' + S, 'cla' + S, J['shoulder' + S], J['elbow' + S]);
  const fm = mid(J['elbow' + S], J['wrist' + S], 0.5);
  add('farm' + S, 'uarm' + S, J['elbow' + S], fm);
  add('farm2' + S, 'farm' + S, fm, J['wrist' + S]);
  add('hand' + S, 'farm2' + S, J['wrist' + S], J['mcp_middle' + S]);
  for (const f of ['index', 'middle', 'ring', 'little']) {
    add(f + '1' + S, 'hand' + S, J['mcp_' + f + S], J['pip_' + f + S]);
    add(f + '2' + S, f + '1' + S, J['pip_' + f + S], J['dip_' + f + S]);
    add(f + '3' + S, f + '2' + S, J['dip_' + f + S], J['tip_' + f + S]);
  }
  add('thumb1' + S, 'hand' + S, J['cmc_thumb' + S], J['mcp_thumb' + S]);
  add('thumb2' + S, 'thumb1' + S, J['mcp_thumb' + S], J['ip_thumb' + S]);
  add('thumb3' + S, 'thumb2' + S, J['ip_thumb' + S], J['tip_thumb' + S]);
  add('thigh' + S, 'pelvis', J['hip' + S], J['knee' + S]);
  add('shin' + S, 'thigh' + S, J['knee' + S], J['ankle' + S]);
  add('foot' + S, 'shin' + S, J['ankle' + S], J['toe' + S]);
  add('toes' + S, 'foot' + S, J['toe' + S], J['toeTip' + S]);
}
const IDX = {}; B.forEach((b, i) => { IDX[b.name] = i; b.pi = b.parent == null ? -1 : null; });
B.forEach(b => { b.pi = b.parent == null ? -1 : IDX[b.parent]; });
// 鏈：從身體往外，每個關節的混合寬度（公尺）
const CHAINS = { torso: [['pelvis', 0], ['spA', 0.05], ['spB', 0.07], ['spC', 0.07], ['neck', 0.035], ['head', 0.03]] };
for (const S of ['L', 'R']) {
  CHAINS['leg' + S] = [['pelvis', 0], ['thigh' + S, 0.075], ['shin' + S, 0.05], ['foot' + S, 0.03], ['toes' + S, 0.012]];
  CHAINS['arm' + S] = [['spC', 0], ['cla' + S, 0.04], ['uarm' + S, 0.06], ['farm' + S, 0.045], ['farm2' + S, 0.06], ['hand' + S, 0.022]];
  for (const f of ['index', 'middle', 'ring', 'little']) CHAINS[f + S] = [['hand' + S, 0], [f + '1' + S, 0.009], [f + '2' + S, 0.006], [f + '3' + S, 0.005]];
  CHAINS['thumb' + S] = [['hand' + S, 0], ['thumb1' + S, 0.012], ['thumb2' + S, 0.008], ['thumb3' + S, 0.006]];
}
module.exports = { B, IDX, CHAINS, J };
