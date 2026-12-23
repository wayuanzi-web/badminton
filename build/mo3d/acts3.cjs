// 羽球：握拍手是右手（R），面向球網 +z
const { AY, HIP, foot, legs } = require('./lib.cjs');
const P = require('./props.cjs');
const { V } = require('./pose.cjs');
const A = {};
const TILT = 35 * Math.PI / 180;
const rArmF = (...x) => rArm(...x);
const arm = (sh, el, pron, extra) => Object.assign({ sh, el, pron: pron == null ? 70 : pron }, extra || {});
const both = (a, b) => ({ L: a, R: b || a });
const base = (o) => Object.assign({ root: { pos: [0, HIP - 0.006, -0.02], pitch: 0 }, spine: { flex: 0 }, neck: { flex: 0 }, leg: legs(0.1, 0, { yaw: 8 }), arm: both(arm([0, 6, 0], 8, 70)), grip: { L: 0.2, R: 0.8 } }, o || {});
// 準備姿勢：雙腳略寬，膝微彎，拍子在身前
const READY = (o) => base(Object.assign({ root: { pos: [0, 0.79, -0.05], pitch: 16 }, spine: { flex: 6 }, neck: { flex: -14 }, leg: legs(0.2, 0, { yaw: 14, kneeOut: 0.25, pitch: -8 }),
  arm: { R: rArmF([-0.2, 1.15, 0.36], [-0.5, -1, -0.4], [-0.15, 0.85, 0.5], [0.2, -0.3, 1]), L: arm([35, 18, 0], 70, 60) } }, o || {}));
const rk = (o) => (G) => P.racket(G, 'R', o || {});
// 右手握拍：給拍子方向 d、拍面法向 n（都在胸口 spC 的靜止座標），反推手掌方向
function rArm(ik, pole, d, n) { d = V.norm(d); n = V.norm(V.sub(n, V.mul(d, V.dot(n, d)))); const e = V.cross(d, n);
  const lat = V.add(V.mul(d, Math.cos(TILT)), V.mul(e, Math.sin(TILT))), fwd = V.sub(V.mul(d, Math.sin(TILT)), V.mul(e, Math.cos(TILT)));
  return { rel: 'spC', ik, pole, hand: { fwd, palm: n } }; }
const _x0 = { keys: { a: READY(), b: base({ root: { pos: [0, HIP - 0.01, -0.02], yaw: -50 }, spine: { twist: -20 }, leg: { L: foot('L', 0.1, 0.18, { yaw: 30 }), R: foot('R', -0.22, -0.2, { yaw: 70 }) }, arm: { R: arm([100, 70, 70], 110, 40), L: arm([120, 10, 0], 10, 60) } }) },
  seq: [['a', 1], ['b', 1]], props: rk(), cam: { yaw: 30 } };
const side = (o) => base(Object.assign({ root: { pos: [-0.02, HIP - 0.03, -0.05], yaw: -55, pitch: 4 }, spine: { twist: -15, side: 6 }, neck: { twist: 40 },
  leg: { L: foot('L', 0.12, 0.22, { yaw: 25 }), R: foot('R', -0.25, -0.22, { yaw: 75, kneeOut: 0.2 }) } }, o));
const _x1 = { keys: {
  prep: side({ arm: { R: rArm([-0.3, 1.6, -0.05], [-1, 0.6, -0.2], [0.1, 1, -0.5], [0.3, 0, 1]), L: arm([150, 20, 0], 10, 60) } }),
  drop: side({ spine: { twist: -25, side: 10, flex: -8 }, arm: { R: rArm([-0.25, 1.55, -0.12], [-0.6, 1, -0.4], [0.2, -0.6, -0.8], [1, 0, -0.1]), L: arm([150, 20, 0], 10, 60) } }),
  hit: side({ root: { pos: [0, HIP - 0.02, 0.02], yaw: 0, pitch: 6 }, spine: { twist: 15, side: -6 }, neck: { twist: 0 }, arm: { R: rArm([-0.12, 2.0, 0.16], [-1, -0.2, -0.4], [0.05, 1, 0.35], [0, -0.3, 1]), L: arm([40, 10, 0], 60, 60) } }),
  fol: side({ root: { pos: [0.05, HIP - 0.06, 0.15], yaw: 20, pitch: 14 }, spine: { twist: 25, flex: 10 }, neck: { twist: -10 }, arm: { R: rArm([0.15, 1.0, 0.3], [-0.5, 0, -1], [0.5, -0.8, -0.2], [-0.2, 0, -1]), L: arm([10, 10, 0], 60, 60) } }) },
  seq: [['prep', 1], ['drop', 1], ['hit', 1], ['fol', 1]], props: rk(), cam: { yaw: 30 } };
// 羽球飛行：接觸點 C（從某個關鍵姿勢的拍面中心算），來球從 inFrom 落下，擊出後飛向 outTo
const { solve } = require('./pose.cjs');
const { total } = require('./anim.cjs');
function withShuttle(act, hitKey, o) {
  o = o || {}; let th = 0; for (const s of act.seq) { if (s[0] === hitKey) break; th += s[1]; }
  if (o.hitAt != null) th = o.hitAt;
  const G = solve(act.keys[hitKey]); const r = P.racket(G, 'R', act.rk || {}); const C = r[2].strings.c;
  const tin = o.tin || 0.9, tout = o.tout || 0.6, inF = V.add(C, o.inFrom || [0.3, 1.4, 3.2]), outT = V.add(C, o.outTo || [0, 2.2, 5]);
  const arc = (a, b, u, h) => V.add(V.lerp(a, b, u), [0, h * 4 * u * (1 - u), 0]);
  const base = act.props;
  act.props = (G2, pose, sec, rr) => {
    const out = [base ? base(G2, pose, sec, rr) : []];
    const tot = total(act); let dt = ((sec - th) % tot + tot) % tot; if (dt > tot / 2) dt -= tot;
    if (o.held != null && dt < -tin) { /* 發球：球在左手 */ const h = P.handFrame(G2, 'L'); out.push(P.shuttle(V.add(h.c, [0, -0.02, 0.03]), [0, -1, 0])); }
    else if (dt >= -tin && dt < 0) { const u = (dt + tin) / tin; const p = o.held != null ? V.lerp(o.heldFrom ? o.heldFrom(G2) : inF, C, u) : arc(inF, C, u, o.inArc == null ? 0.4 : o.inArc); const p2 = o.held != null ? V.lerp(inF, C, Math.min(1, u + 0.05)) : arc(inF, C, Math.min(1, u + 0.02), o.inArc == null ? 0.4 : o.inArc); out.push(P.shuttle(p, V.sub(p2, p))); }
    else if (dt >= 0 && dt < tout) { const u = dt / tout; const p = arc(C, outT, u, o.outArc || 0.2), p2 = arc(C, outT, Math.min(1, u + 0.02), o.outArc || 0.2); const s = P.shuttle(p, V.sub(p2, p)); s.forEach(x => x.noFrame = true); out.push(s); }
    out.flat(3).forEach(x => { if (x && x.mat === P.MAT.cork || x && x.mat === P.MAT.feather) x.noFrame = true; });
    return out;
  };
  return act;
}
const SIDE = (o) => side(o);
const rec = (z) => READY({ root: { pos: [0, 0.79, z || 0], pitch: 16 } });
// 頭頂高遠球
const clearKeys = (power) => ({
  rd: READY(),
  prep: side({ arm: { R: rArm([-0.3, 1.6, -0.05], [-1, 0.6, -0.2], [0.1, 1, -0.5], [0.3, 0, 1]), L: arm([150, 20, 0], 10, 60) } }),
  drop: side({ spine: { twist: -25, side: 10, flex: -8 }, arm: { R: rArm([-0.25, 1.55, -0.12], [-0.6, 1, -0.4], [0.2, -0.6, -0.8], [1, 0, -0.1]), L: arm([150, 20, 0], 10, 60) } }),
  hit: side({ root: { pos: [0, HIP - 0.02, 0.02], yaw: 0, pitch: 6 + power * 10 }, spine: { twist: 15, side: -6, flex: power * 12 }, neck: { twist: 0, flex: power * 10 },
    arm: { R: rArm([-0.12, 2.0 - power * 0.1, 0.16 + power * 0.15], [-1, -0.2, -0.4], [0.05, 1, 0.35 + power * 0.6], [0, -0.3 - power * 0.5, 1]), L: arm([40, 10, 0], 60, 60) } }),
  fol: side({ root: { pos: [0.05, HIP - 0.08, 0.18], yaw: 20, pitch: 14 + power * 10 }, spine: { twist: 25, flex: 10 + power * 8 }, neck: { twist: -10 },
    leg: { L: foot('L', 0.14, 0.2, { yaw: 25, kneeOut: 0.2 }), R: foot('R', -0.14, 0.42, { yaw: 30, pitch: -10 }) },
    arm: { R: rArm([0.15, 1.0, 0.3], [-0.5, 0, -1], [0.5, -0.8, -0.2], [-0.2, 0, -1]), L: arm([10, 10, 0], 60, 60) } }) });
A.tc_clear = withShuttle({ keys: clearKeys(0), seq: [['rd', 0.5, '轉身側對球網'], ['prep', 0.45, '左手指球，拍子舉到頭後'], ['drop', 0.22, '拍頭往下垂'], ['hit', 0.35, '在頭前上方最高點擊球'], ['fol', 0.6, '順勢收拍，右腳往前'], ['rd', 0.5, '回到準備姿勢', 'lin']],
  props: rk(), cam: { yaw: -120, pitch: 8 } }, 'hit', { outTo: [0.2, 3, 6], outArc: 1 });
A.tc_smash = withShuttle({ keys: clearKeys(1), seq: [['rd', 0.5, '轉身側對球網'], ['prep', 0.45, '拍子舉到頭後'], ['drop', 0.2, ''], ['hit', 0.3, '在身體前方擊球，往下壓'], ['fol', 0.6, '拍子收到左側'], ['rd', 0.5, '回到準備姿勢', 'lin']],
  props: rk(), cam: { yaw: -120, pitch: 8 } }, 'hit', { outTo: [0.1, -1.5, 5], outArc: 0 });
A.tc_dropshot = withShuttle({ keys: Object.assign(clearKeys(0.3), {}), seq: [['rd', 0.5, '跟高遠球一樣的準備'], ['prep', 0.45, ''], ['drop', 0.25, ''], ['hit', 0.45, '擊球瞬間放慢、切下去'], ['fol', 0.6, ''], ['rd', 0.5, '回中心', 'lin']],
  props: rk(), cam: { yaw: -120, pitch: 8 } }, 'hit', { outTo: [0.2, -0.6, 3], outArc: 0.6, tout: 0.9 });
// ---------- 步法 ----------
const yawTo = (x, z) => Math.atan2(x, z) / D;
const D = Math.PI / 180;
// 前場：右腳跨到 (tx,tz)，左腳拖在後面；kind: 'fn' 正手網前、'bn' 反手網前、'lift' 挑球、'side' 側邊、'bside' 反手側邊
function lunge(tx, tz, kind, deep) {
  const L = Math.hypot(tx, tz), ux = tx / L, uz = tz / L, yw = yawTo(tx, tz);
  const back = [tx - ux * 1.0 + 0.12 * uz, tz - uz * 1.0 - 0.12 * ux];
  const pel = [tx - ux * 0.45 + 0.08 * uz, tz - uz * 0.45 - 0.08 * ux];
  const low = deep == null ? 1 : deep;
  const o = base({ root: { pos: [pel[0], 0.78 - 0.16 * low, pel[1]], yaw: yw * 0.85, pitch: 14 + 8 * low }, spine: { flex: 8, twist: 0 }, neck: { flex: -12 },
    leg: { R: foot('R', tx, tz, { yaw: -yw - 8, pitch: 12, kneeOut: 0.05 }), L: foot('L', back[0], back[1], { yaw: -yw + 25, pitch: -38, poleY: -0.6 }) }, grip: { L: 0.3, R: 0.8 } });
  const fwdArm = { fn: rArm([-0.12, 1.25, 0.62], [-0.6, -1, -0.2], [-0.15, 0.25, 1], [0, 1, -0.1]), lift: rArm([-0.15, 1.1, 0.6], [-0.6, -1, -0.2], [-0.2, -0.3, 1], [0, 0.7, 0.7]),
    bn: rArm([0.12, 1.25, 0.6], [-0.2, -1, -0.5], [0.15, 0.25, 1], [0, 1, 0.2]), side: rArm([-0.55, 1.3, 0.25], [-0.2, -1, -0.6], [-1, 0.3, 0.4], [0, 0, 1]),
    bside: rArm([0.5, 1.3, 0.3], [0.2, -1, -0.8], [1, 0.3, 0.4], [0, 0, -1]) }[kind];
  o.arm = { R: fwdArm, L: arm([10, 25, 0], 30, 60) };
  return o;
}
const stepTo = (tx, tz) => { const p = lunge(tx * 0.45, tz * 0.45, 'fn', 0.2); p.root.pitch = 14; p.leg.R.foot.pitch = 0; p.leg.L = foot('L', tx * 0.1 + 0.12, tz * 0.1, { yaw: 15, pitch: -30 }); p.arm = { R: arm([50, 18, 0], 70, 90), L: arm([30, 18, 0], 60, 60) }; return p; };
const CTR = () => READY();
const SPL = () => READY({ root: { pos: [0, 0.86, -0.05], pitch: 12 }, leg: legs(0.2, 0, { yaw: 14, lift: 0.05, pitch: -30 }) });
// 後場：轉身、併步退後，起跳擊球（剪刀腳）
function rear(tx, tz, fore) {
  const yw = fore ? -70 : 60;
  return base({ root: { pos: [tx * 0.8, HIP - 0.04, tz * 0.8], yaw: yw, pitch: 4 }, spine: { twist: fore ? -15 : 10, side: fore ? 6 : -4 }, neck: { twist: fore ? 50 : -40 },
    leg: { L: foot('L', tx * 0.8 + 0.12, tz * 0.8 + 0.18, { yaw: fore ? 30 : -40 }), R: foot('R', tx * 0.8 - 0.22, tz * 0.8 - 0.2, { yaw: fore ? 75 : -10, kneeOut: 0.2 }) },
    arm: { R: fore ? rArm([-0.3, 1.6, -0.05], [-1, 0.6, -0.2], [0.1, 1, -0.5], [0.3, 0, 1]) : rArm([0.05, 1.75, 0.0], [-0.6, 0.6, -0.3], [0.5, 1, -0.3], [0.2, 0, 1]), L: arm([150, 20, 0], 10, 60) } });
}
const rearHit = (tx, tz, fore) => { const p = rear(tx, tz, fore); p.root.pos[1] = 1.02; p.root.yaw = fore ? -10 : 10; p.spine = { twist: 15, side: -6 };
  p.leg = { L: foot('L', tx * 0.8 + 0.12, tz * 0.8 - 0.1, { lift: 0.16, pitch: -40 }), R: foot('R', tx * 0.8 - 0.14, tz * 0.8 + 0.05, { lift: 0.2, pitch: -35 }) };
  p.arm = { R: rArm([-0.12, 2.0, 0.16], [-1, -0.2, -0.4], [0.05, 1, 0.35], [0, -0.3, 1]), L: arm([40, 10, 0], 60, 60) }; return p; };
const go = (keys, seq) => ({ keys, seq, props: rk(), cam: { yaw: 30, pitch: 10, minDist: 3 } });
// 步法：鏡頭跟著人，地上標出中心和六個點
const SIX_MARKS = [{ x: 0, z: 0, ring: 1 }, { x: 0.55, z: 1.4 }, { x: -0.7, z: 1.4 }, { x: 0.95, z: 0.25 }, { x: -1.15, z: 0.15 }, { x: 0.6, z: -1.05 }, { x: -0.75, z: -1.05 }];
// 左右來回的步法也跟拍，但不畫六個點
const goT = (keys, seq) => Object.assign(go(keys, seq), { cam: { yaw: 30, pitch: 12, minDist: 2.4, track: 1 } });
const goFw = (keys, seq, marks) => Object.assign(go(keys, seq), { cam: { yaw: 30, pitch: 12, minDist: 2.4, track: 1 }, marks: marks || SIX_MARKS });
A.fw_ready = go({ c: CTR(), s: SPL(), w: READY({ leg: legs(0.26, 0, { yaw: 16, kneeOut: 0.3, pitch: -8 }), root: { pos: [0, 0.74, -0.05], pitch: 18 } }) },
  [['c', 0.6, '重心在前腳掌，拍子舉在身前'], ['c', 0.18, '對手擊球前，小跳一下'], ['s', 0.16, ''], ['w', 0.6, '落地時腳張開，準備往來球方向蹬'], ['c', 0.6, '']]);
A.fw_front = goFw({ c: CTR(), s: SPL(), a1: stepTo(-0.7, 1.4), a: lunge(-0.7, 1.4, 'fn'), b1: stepTo(0.55, 1.4), b: lunge(0.55, 1.4, 'bn') },
  [['c', 0.4, '從中心出發'], ['s', 0.15, '啟動步'], ['c', 0.15, ''], ['a1', 0.3, '墊一小步'], ['a', 0.5, '右腳跨一大步到右前'], ['a', 0.4, '放網或挑球'], ['a1', 0.35, '前腳推蹬退回'], ['c', 0.4, ''],
   ['s', 0.15, ''], ['c', 0.15, ''], ['b1', 0.3, ''], ['b', 0.5, '再跨到左前'], ['b', 0.4, ''], ['b1', 0.35, ''], ['c', 0.4, '回中心']]);
A.fw_side = goFw({ c: CTR(), s: SPL(), a: lunge(-1.15, 0.15, 'side'), b: lunge(0.95, 0.25, 'bside') },
  [['c', 0.4, '從中心出發'], ['s', 0.15, '小跳'], ['c', 0.12, ''], ['a', 0.55, '向右蹬跨一步，壓低重心'], ['a', 0.35, '擋網或挑球'], ['c', 0.55, '蹬回中心'], ['s', 0.15, ''], ['c', 0.12, ''], ['b', 0.55, '向左跨'], ['b', 0.35, ''], ['c', 0.55, '回中心']]);
A.fw_rear = withShuttle(goFw({ c: CTR(), s: SPL(), a1: rear(-0.4, -0.5, true), a: rear(-0.8, -1.2, true), h: rearHit(-0.8, -1.2, true), l: rear(-0.7, -0.9, true) },
  [['c', 0.4, '從中心出發'], ['s', 0.15, ''], ['c', 0.15, ''], ['a1', 0.35, '轉身側對球網，併步往後'], ['a', 0.35, ''], ['h', 0.25, '起跳擊球，空中換腳'], ['l', 0.4, '落地順勢往前'], ['c', 0.6, '回中心']]), 'h', { outTo: [0.3, 2.5, 6], outArc: 1, tin: 0.8 });
const SIXK = { c: CTR(), s: SPL(), fl1: stepTo(0.55, 1.4), fl: lunge(0.55, 1.4, 'bn'), fr1: stepTo(-0.7, 1.4), fr: lunge(-0.7, 1.4, 'fn'), sl: lunge(0.95, 0.25, 'bside'), sr: lunge(-1.15, 0.15, 'side'),
  rl1: rear(0.3, -0.5, false), rl: rear(0.7, -1.2, false), rr1: rear(-0.4, -0.5, true), rr: rear(-0.8, -1.2, true), rrh: rearHit(-0.8, -1.2, true), rlh: rearHit(0.7, -1.2, false) };
const visit = (k, lab, step) => (step ? [[step, 0.3, '']] : []).concat([[k, 0.45, lab], [k, 0.3, ''], ...(step ? [[step, 0.3, '']] : []), ['c', 0.4, ''], ['s', 0.15, ''], ['c', 0.12, '']]);
A.fw_six = goFw(SIXK, [['c', 0.4, '從中心出發，六個點依序跑'], ['s', 0.15, ''], ['c', 0.12, ''],
  ...visit('fl', '左前：反手放網', 'fl1'), ...visit('fr', '右前：正手放網', 'fr1'), ...visit('sl', '左側：反手擋'), ...visit('sr', '右側：正手擋'),
  ['rl1', 0.3, ''], ['rl', 0.35, '左後：頭頂區'], ['rlh', 0.3, ''], ['rl1', 0.35, ''], ['c', 0.4, ''], ['s', 0.15, ''], ['c', 0.12, ''], ['rr1', 0.3, ''], ['rr', 0.35, '右後：正手後場'], ['rrh', 0.3, ''], ['rr1', 0.35, ''], ['c', 0.5, '回中心']]);
A.fw_two = goFw(SIXK, [['c', 0.3, '對角線來回：右後到左前'], ['s', 0.15, ''], ['c', 0.12, ''], ['rr1', 0.3, ''], ['rr', 0.35, ''], ['rrh', 0.3, '後場擊球'], ['rr1', 0.35, ''], ['c', 0.3, '經過中心'], ['fl1', 0.3, ''], ['fl', 0.45, '左前放網'], ['fl', 0.25, ''], ['fl1', 0.3, ''], ['c', 0.4, '回中心']]);
A.fw_random = goFw(SIXK, [['c', 0.4, '聽指示，跑到指定的點'], ['s', 0.15, ''], ['c', 0.12, ''], ...visit('fr', '右前', 'fr1'), ['rl1', 0.3, ''], ['rl', 0.35, '左後'], ['rlh', 0.3, ''], ['rl1', 0.35, ''], ['c', 0.4, ''], ['s', 0.15, ''], ['c', 0.12, ''], ...visit('sl', '左側'), ...visit('fl', '左前', 'fl1')]);
// 邊線折返：側併步左右移動，碰線
const shuf = (x, k) => READY({ root: { pos: [x, 0.74 + (k ? 0.04 : 0), -0.05], pitch: 18 }, leg: { L: foot('L', x + (k ? 0.14 : 0.3), 0, { yaw: 14, kneeOut: 0.3, pitch: k ? -25 : -5, lift: k ? 0.04 : 0 }), R: foot('R', x - (k ? 0.14 : 0.3), 0, { yaw: 14, kneeOut: 0.3, pitch: k ? -25 : -5, lift: k ? 0.04 : 0 }) } });
const touch = (x, sg) => { const p = shuf(x, 0); p.root.pos[1] = 0.6; p.root.pitch = 30; p.spine = { flex: 20, side: sg * 12 }; p.arm = { L: sg > 0 ? arm([60, 40, 0], 10, 90) : arm([30, 18, 0], 60, 60), R: sg < 0 ? rArm([-0.4, 0.7, 0.3], [0, -0.3, -1], [-0.3, -1, 0.2], [0, 0, 1]) : arm([50, 18, 0], 70, 90) };
  if (sg < 0) p.leg.R = foot('R', x - 0.45, 0, { yaw: 30, kneeOut: 0.2 }); else p.leg.L = foot('L', x + 0.45, 0, { yaw: 30, kneeOut: 0.2 }); return p; };
A.fw_line = goT({ m: shuf(0, 0), m1: shuf(-0.45, 1), r0: shuf(-0.9, 0), r: touch(-1.1, -1), l1: shuf(0.45, 1), l0: shuf(0.9, 0), l: touch(1.1, 1) },
  [['m', 0.18, '側併步移動，不要交叉', 'lin'], ['m1', 0.18, '', 'lin'], ['r0', 0.25, ''], ['r', 0.35, '碰到邊線'], ['r0', 0.2, '折返'], ['m1', 0.18, '', 'lin'], ['m', 0.18, '', 'lin'], ['l1', 0.18, '', 'lin'], ['l0', 0.25, ''], ['l', 0.35, '碰另一邊'], ['l0', 0.2, ''], ['l1', 0.18, '', 'lin']]);
// 線上小碎步：前後跨線
const qk = (zL, zR, lL, lR) => READY({ root: { pos: [0, 0.8, (zL + zR) / 2 - 0.05], pitch: 14 }, leg: { L: foot('L', 0.13, zL, { yaw: 10, pitch: -30, lift: lL }), R: foot('R', -0.13, zR, { yaw: 10, pitch: -30, lift: lR }) }, arm: { R: arm([40, 20, 0], 80, 90), L: arm([35, 18, 0], 70, 60) } });
A.fw_quick = go({ a: qk(0.12, 0.12, 0, 0), b: qk(0.05, -0.1, 0.07, 0), c: qk(-0.12, -0.12, 0, 0), d: qk(-0.05, 0.1, 0, 0.07) },
  [['a', 0.13, '腳尖點地，快速跨過線', 'lin'], ['b', 0.13, '', 'lin'], ['c', 0.13, '', 'lin'], ['d', 0.13, '', 'lin']]);
A.fw_quick.loops = 6;
// ---------- 前場擊球 ----------
A.tc_net = withShuttle(go({ c: CTR(), a1: stepTo(-0.7, 1.4), a: lunge(-0.7, 1.4, 'fn'), a2: (() => { const p = lunge(-0.7, 1.4, 'fn'); p.arm.R = rArm([-0.12, 1.3, 0.66], [-0.6, -1, -0.2], [-0.15, 0.45, 1], [0, 1, -0.3]); return p; })() },
  [['c', 0.5, '從中心出發'], ['a1', 0.3, ''], ['a', 0.45, '右腳跨步，拍面朝上'], ['a2', 0.25, '輕輕把球托過網'], ['a2', 0.3, ''], ['a1', 0.4, '推蹬退回'], ['c', 0.5, '']]), 'a2', { inFrom: [0, 0.4, 1.6], inArc: 0.3, outTo: [0, 0.35, 1.1], outArc: 0.3, tin: 0.7, tout: 0.6 });
A.tc_lift = withShuttle(go({ c: CTR(), a1: stepTo(-0.7, 1.4), a: (() => { const p = lunge(-0.7, 1.4, 'lift'); p.arm.R = rArm([-0.25, 1.05, 0.35], [-0.6, -1, -0.4], [-0.6, -0.5, -0.4], [0.3, 0.5, 0.8]); return p; })(), b: lunge(-0.7, 1.4, 'lift'), b2: (() => { const p = lunge(-0.7, 1.4, 'lift'); p.arm.R = rArm([-0.1, 1.55, 0.55], [-0.6, -1, -0.3], [0, 1, 0.4], [0, -0.4, 1]); return p; })() },
  [['c', 0.5, '從中心出發'], ['a1', 0.3, ''], ['a', 0.45, '右腳跨步，拍子在下方'], ['b', 0.15, '由下往上把球挑高'], ['b2', 0.4, '拍子往上順勢收'], ['a1', 0.4, '推蹬退回'], ['c', 0.5, '']]), 'b', { inFrom: [0, 0.4, 1.6], inArc: 0.3, outTo: [0, 3, 5], outArc: 1, tin: 0.7 });
A.tc_net_kill = withShuttle(go({ c: CTR(), a1: stepTo(-0.3, 1.1), a: (() => { const p = lunge(-0.3, 1.2, 'fn', 0.2); p.root.pitch = 10; p.arm.R = rArm([-0.12, 1.75, 0.45], [-0.8, 0, -0.5], [0, 1, 0.2], [0, 0, 1]); return p; })(),
  b: (() => { const p = lunge(-0.3, 1.2, 'fn', 0.3); p.root.pitch = 16; p.arm.R = rArm([-0.1, 1.6, 0.62], [-0.8, -0.3, -0.5], [0, 0.4, 1], [0, -1, 0.3]); return p; })() },
  [['c', 0.5, '看到網前高球'], ['a1', 0.25, '往前一步'], ['a', 0.35, '拍子舉高在身前'], ['b', 0.12, '手腕一點，往下撲'], ['b', 0.35, ''], ['a1', 0.4, '馬上退回'], ['c', 0.5, '']]), 'b', { inFrom: [0, 0.2, 1.4], inArc: 0.2, outTo: [0, -1.5, 1.5], outArc: 0, tin: 0.6, tout: 0.35 });
// 平抽：正手、反手交替
const drv = (fore, k) => READY({ root: { pos: [0, 0.8, -0.03], pitch: 12, yaw: fore ? -12 : 12 }, spine: { twist: (fore ? -1 : 1) * (k ? -6 : 10) }, leg: legs(0.24, 0, { yaw: 14, kneeOut: 0.3 }),
  arm: { R: fore ? (k ? rArm([-0.25, 1.3, 0.5], [-0.3, -1, -0.6], [-0.3, 0.6, 1], [0, 0, 1]) : rArm([-0.45, 1.3, 0.12], [-0.3, -1, -0.6], [-0.8, 0.5, -0.4], [0.3, 0, 0.9])) : (k ? rArm([0.2, 1.3, 0.5], [-0.1, -1, -0.7], [0.3, 0.6, 1], [0, 0, 1]) : rArm([0.25, 1.32, 0.15], [-0.1, -1, -0.5], [0.7, 0.6, -0.3], [-0.6, 0, 0.8])), L: arm([30, 18, 0], 70, 60) } });
A.tc_drive = withShuttle(go({ fb: drv(1, 0), fh: drv(1, 1), bb: drv(0, 0), bh: drv(0, 1) },
  [['fb', 0.22, '拍子舉在胸前，短而快'], ['fh', 0.25, '正手平抽'], ['bb', 0.22, ''], ['bh', 0.25, '反手平抽'], ['fb', 0.0, '']]), 'fh', { inFrom: [0.2, 0.05, 3], inArc: 0.05, outTo: [0, 0.1, 4], outArc: 0.05, tin: 0.45, tout: 0.35 });
// 接殺／擋網：低重心，拍子在身前
const blk = (fore, k) => READY({ root: { pos: [fore ? -0.12 : 0.12, 0.68, -0.05], pitch: 20, yaw: fore ? -18 : 18 }, spine: { flex: 10 }, leg: legs(0.3, 0, { yaw: 18, kneeOut: 0.3 }),
  arm: { R: fore ? rArm([-0.4, 1.05 + k * 0.05, 0.4 + k * 0.1], [-0.2, -1, -0.6], [-0.6, 0.4, 0.7], [0.1, 0.4, 1]) : rArm([0.3, 1.05 + k * 0.05, 0.4 + k * 0.1], [-0.2, -1, -0.8], [0.6, 0.4, 0.7], [-0.1, 0.4, 1]), L: arm([30, 25, 0], 60, 60) } });
A.tc_attack_defend = withShuttle(go({ r: READY({ root: { pos: [0, 0.7, -0.05], pitch: 18 }, leg: legs(0.3, 0, { yaw: 18, kneeOut: 0.3 }), arm: { R: rArm([-0.05, 1.05, 0.38], [-0.2, -1, -0.6], [0, 0.4, 1], [0, 0.4, 1]), L: arm([30, 25, 0], 60, 60) } }), f0: blk(1, 0), f1: blk(1, 1), b0: blk(0, 0), b1: blk(0, 1) },
  [['r', 0.45, '低重心，拍子在身前'], ['f0', 0.2, '正手側擋'], ['f1', 0.25, ''], ['r', 0.35, ''], ['b0', 0.2, '反手側擋'], ['b1', 0.25, ''], ['r', 0.35, '']]), 'f1', { inFrom: [0.1, 1.2, 3], inArc: -0.1, outTo: [0.1, 0.3, 2], outArc: 0.3, tin: 0.4, tout: 0.5 });
// 反手後場：背對球網，右腳往左後跨，反手往上揮
const bh = (k) => base({ root: { pos: [0.55, HIP - 0.06, -0.85], yaw: 160, pitch: 8 }, spine: { twist: k ? -10 : 20, flex: 6 }, neck: { twist: k ? 30 : 10 },
  leg: { R: foot('R', 0.75, -1.15, { yaw: -160, kneeOut: 0.15 }), L: foot('L', 0.35, -0.6, { yaw: 160, pitch: -20 }) },
  arm: { R: k ? rArm([0.05, 1.85, -0.15], [0.5, -0.3, 1], [-0.2, 1, -0.3], [0, 0.2, -1]) : rArm([0.3, 1.2, 0.2], [0.2, -0.5, -1], [0.6, -0.6, 0.4], [-0.2, 0, 1]), L: arm([20, 20, 0], 60, 60) } });
A.tc_backhand = withShuttle(go({ c: CTR(), a: rear(0.3, -0.5, false), b0: bh(0), b1: bh(1) },
  [['c', 0.5, '從中心出發'], ['a', 0.35, '轉身背對球網'], ['b0', 0.4, '右腳跨到左後，手肘領先'], ['b1', 0.2, '反手往上甩'], ['b1', 0.3, ''], ['a', 0.45, '轉回來'], ['c', 0.5, '回中心']]), 'b1', { inFrom: [-0.2, 1.3, 3], outTo: [0, 2.5, 5], outArc: 1, tin: 0.9 });
// 反手發小球：右腳在前，拍子在身前，左手拿球
const sv = (k) => base({ root: { pos: [0, HIP - 0.04, 0], pitch: 6 }, spine: { flex: 4 }, neck: { flex: -10 }, leg: { R: foot('R', -0.08, 0.22, { yaw: 10 }), L: foot('L', 0.16, -0.12, { yaw: 25, pitch: -15 }) },
  arm: { R: rArm([0.08 - k * 0.03, 1.08, 0.3 + k * 0.08], [-0.6, -1, -0.4], [0.9, 0.1, 0.2], [0.1, 0, 1]), L: { rel: 'spC', ik: [0.08, 1.12, 0.44], pole: [1, -0.5, 0], hand: { fwd: [-0.5, -0.5, 0.6], palm: [-0.8, 0, -0.3] } } }, grip: { L: 0.55, R: 0.8 } });
A.tc_serve = withShuttle(go({ a: sv(0), b: sv(1) }, [['a', 1.0, '拍面在身前，左手拿球'], ['a', 0.25, '放球同時往前推'], ['b', 0.5, '球貼網過去'], ['a', 0.8, '']]), 'b', { held: 1, heldFrom: (G) => V.add(P.handFrame(G, 'L').c, [0, -0.02, 0.03]), tin: 0.25, outTo: [0, 0.35, 2.4], outArc: 0.3, tout: 0.6, hitAt: 1.25 });
// ---------- 暖身、有氧 ----------
const jj = (k) => base({ root: { pos: [0, k ? HIP + 0.02 : HIP - 0.01, -0.02] }, leg: k ? legs(0.3, 0, { yaw: 14, pitch: -20, lift: 0.02 }) : legs(0.09, 0, { yaw: 8, pitch: -15 }), arm: k ? both(arm([0, 165, 0], 8, 0)) : both(arm([0, 8, 0], 8, 70)), grip: { L: 0.3, R: 0.3 } });
A.wu_pulse = { keys: { a: jj(0), b: jj(1) }, seq: [['a', 0.35, '開合跳：手腳一起打開'], ['b', 0.35, '再一起收回']], cam: { yaw: 25 } };
const ac = (ang) => base({ arm: both(arm([90 + 75 * Math.sin(ang), 15 + 15 * Math.cos(ang), 0], 6, 40)), grip: { L: 0.3, R: 0.3 } });
A.wu_joint = { keys: { a: ac(0), b: ac(Math.PI / 2), c: ac(Math.PI), d: ac(1.5 * Math.PI) }, seq: [['a', 0.4, '手臂伸直，慢慢繞大圈', 'lin'], ['b', 0.4, '', 'lin'], ['c', 0.4, '', 'lin'], ['d', 0.4, '', 'lin']], cam: { yaw: 50 } };
A.wu_joint.loops = 2;
const ltw = (L, k) => base({ root: { pos: [0, k ? 0.6 : HIP - 0.02, k ? 0.25 : 0], pitch: 4 }, spine: { twist: k ? (L ? 35 : -35) : 0 }, neck: { twist: k ? (L ? 20 : -20) : 0 },
  leg: L ? { L: foot('L', 0.1, k ? 0.58 : 0, { yaw: 6 }), R: foot('R', -0.1, 0, { pitch: k ? -55 : 0, poleY: k ? -1 : 0 }) } : { R: foot('R', -0.1, k ? 0.58 : 0, { yaw: 6 }), L: foot('L', 0.1, 0, { pitch: k ? -55 : 0, poleY: k ? -1 : 0 }) },
  arm: both(arm([80, 10, 0], 100, 80)), grip: { L: 0.4, R: 0.4 } });
A.wu_dynamic = { keys: { a: ltw(1, 0), b: ltw(1, 1), c: ltw(0, 0), d: ltw(0, 1) }, seq: [['a', 0.6, '弓箭步往前'], ['b', 0.8, '上身轉向前腳那側'], ['a', 0.5, '站回來'], ['c', 0.6, '換腳'], ['d', 0.8, ''], ['c', 0.5, '']], cam: { yaw: 40 } };
const hk = (L, air) => base({ root: { pos: [0, air ? HIP + 0.03 : HIP - 0.02, -0.02], pitch: 2 }, leg: L ? { L: { hip: [85, 2, 0], knee: 95, ank: [-20, 0] }, R: foot('R', -0.1, 0, { pitch: -35, lift: air ? 0.03 : 0 }) } : { R: { hip: [85, 2, 0], knee: 95, ank: [-20, 0] }, L: foot('L', 0.1, 0, { pitch: -35, lift: air ? 0.03 : 0 }) },
  arm: L ? { R: arm([55, 10, 0], 85, 80), L: arm([-30, 10, 0], 85, 80) } : { L: arm([55, 10, 0], 85, 80), R: arm([-30, 10, 0], 85, 80) }, grip: { L: 0.6, R: 0.6 } });
A.wu_activate = { keys: { a: hk(1, 0), b: hk(0, 1), c: hk(0, 0), d: hk(1, 1) }, seq: [['a', 0.14, '高抬腿，手腳快速交替', 'lin'], ['b', 0.14, '', 'lin'], ['c', 0.14, '', 'lin'], ['d', 0.14, '', 'lin']], cam: { yaw: 60 }, ground: true };
A.wu_activate.loops = 4;
// 跑步循環
function runK(ph, speed) { const s = speed; const L = Math.sin(ph), R = -L;
  const lg = (v, S) => ({ hip: [v > 0 ? 25 * s + 35 * v * s : 10 * v * s, 2, 0], knee: v > 0 ? 40 + 60 * v * s : 20 + 70 * (-v) * s, ank: [v > 0 ? 10 : -25, 0] });
  return base({ root: { pos: [0, HIP - 0.1 + 0.035 * Math.abs(Math.cos(ph)) * s, -0.02], pitch: 4 + 6 * s }, leg: { L: lg(L, 'L'), R: lg(R, 'R') }, arm: { L: arm([-35 * L * s * 1.2, 8, 0], 85, 80), R: arm([-35 * R * s * 1.2, 8, 0], 85, 80) }, grip: { L: 0.6, R: 0.6 } }); }
const runAct = (s, lab, dur) => ({ keys: { a: runK(0, s), b: runK(Math.PI / 2, s), c: runK(Math.PI, s), d: runK(1.5 * Math.PI, s) }, seq: [['a', dur, lab, 'lin'], ['b', dur, '', 'lin'], ['c', dur, '', 'lin'], ['d', dur, '', 'lin']], cam: { yaw: 70 }, loops: 3, ground: true });
A.cd_easy = runAct(0.7, '輕鬆跑，能講話的速度', 0.17);
A.cd_run_int = runAct(1.2, '快跑一段、慢走一段', 0.12);
// 折返衝刺：往前衝、壓低碰地、轉身跑回
const sprintK = (z, k) => base({ root: { pos: [0, HIP - 0.05, z], pitch: 18 }, leg: k ? { L: { hip: [60, 2, 0], knee: 90, ank: [0, 0] }, R: { hip: [-15, 2, 0], knee: 30, ank: [-30, 0] } } : { R: { hip: [60, 2, 0], knee: 90, ank: [0, 0] }, L: { hip: [-15, 2, 0], knee: 30, ank: [-30, 0] } },
  arm: k ? { R: arm([50, 8, 0], 85, 80), L: arm([-40, 8, 0], 85, 80) } : { L: arm([50, 8, 0], 85, 80), R: arm([-40, 8, 0], 85, 80) }, grip: { L: 0.6, R: 0.6 } });
const tch = () => base({ root: { pos: [-0.05, 0.6, 1.2], pitch: 40 }, spine: { flex: 25 }, neck: { flex: -15 }, leg: { R: foot('R', -0.12, 1.55, { yaw: 0 }), L: foot('L', 0.12, 0.85, { pitch: -40, poleY: -0.5 }) }, arm: { R: { ik: [-0.15, 0.08, 1.75], pole: [-0.5, 0, -1], hand: { fwd: [0, -1, 0.3], palm: [0, 0, -1] } }, L: arm([-20, 10, 0], 60, 70) }, grip: { L: 0.5, R: 0.2 } });
A.cd_shuttle = { keys: { s0: base(), a: sprintK(0.3, 0), b: sprintK(0.8, 1), t: tch(), c: Object.assign(sprintK(0.8, 0), { root: { pos: [0, HIP - 0.05, 0.8], pitch: 18, yaw: 180 } }), d: Object.assign(sprintK(0.3, 1), { root: { pos: [0, HIP - 0.05, 0.3], pitch: 18, yaw: 180 } }), e: Object.assign(base(), { root: { pos: [0, HIP - 0.006, -0.02], yaw: 180 } }) },
  seq: [['s0', 0.3, '往前衝'], ['a', 0.2, '', 'lin'], ['b', 0.25, ''], ['t', 0.35, '壓低身體，手碰地'], ['c', 0.25, '轉身跑回'], ['d', 0.2, '', 'lin'], ['e', 0.4, ''], ['s0', 0.5, '轉回來再一趟']], cam: { yaw: 75 } };
// 跳繩
const rp = (k) => base({ root: { pos: [0, k ? HIP + 0.05 : HIP + 0.0, -0.02] }, leg: legs(0.07, 0, { yaw: 6, pitch: -32, lift: k ? 0.05 : 0 }), arm: both(arm([15, 25, 0], 70, 60)), grip: { L: 0.85, R: 0.85 } });
A.cd_rope = { keys: { a: rp(0), b: rp(1) }, seq: [['a', 0.2, '一跳繞一圈，用手腕轉繩', 'lin'], ['b', 0.2, '', 'lin']], loops: 4, cam: { yaw: 40 },
  props: (G, pose, sec) => { const l = P.handFrame(G, 'L').c, r = P.handFrame(G, 'R').c; const ph = (sec / 0.4) * 2 * Math.PI; const pts = [];
    for (let i = 0; i <= 24; i++) { const u = i / 24, a = Math.PI * u; const mid = [0, 0, 0].map((_, j) => l[j] + (r[j] - l[j]) * u); const rad = Math.sin(a) * 1.0;
      pts.push([mid[0], mid[1] - 0.05 + rad * Math.cos(ph) * 0.95, mid[2] + rad * Math.sin(ph) * 0.6]); }
    pts.forEach(p => { if (p[1] < 0.01) p[1] = 0.01; }); const t = P.tube(pts, 0.004, P.MAT.rope); t.noFrame = true; return [t]; } };
// ---------- 單人練習 ----------
// 握拍轉換：拍子在身前，正手、反手握法來回
const gp = (bk) => base({ arm: { R: rArm([-0.05, 1.15, 0.38], [-0.6, -1, -0.3], [0.1, 0.8, 0.6], bk ? [-0.9, 0, 0.3] : [0.9, 0, 0.3]), L: arm([20, 10, 0], 60, 60) }, grip: { L: 0.3, R: 0.75 }, thumb: { R: bk ? 0.2 : 0.8 } });
A.so_grip = { keys: { f: gp(0), b: gp(1) }, seq: [['f', 0.7, '正手握拍'], ['f', 0.25, '用手指轉動握把'], ['b', 0.7, '反手握拍：拇指貼在握把寬面'], ['b', 0.25, '']], props: rk(), cam: { yaw: -35, pitch: 10, zoom: 0.9 } };
// 顛球：拍面朝上，球上下彈
const jg = (k) => base({ arm: { R: rArm([-0.12, 1.05 + k * 0.06, 0.42], [-0.6, -1, -0.3], [0, 0.1, 1], [0, 1, 0]), L: arm([20, 10, 0], 60, 60) }, grip: { L: 0.3, R: 0.75 } });
A.so_juggle = { keys: { a: jg(0), b: jg(1) }, seq: [['a', 0.35, '拍面朝上，輕輕往上顛'], ['b', 0.12, ''], ['a', 0.25, '']], loops: 3, cam: { yaw: -60, pitch: 24 },
  props: (G, pose, sec) => { const r = P.racket(G, 'R'); const c = r[2].strings.c; const T = 0.72, u = ((sec % T) + T) % T / T; const h = 0.75 * 4 * u * (1 - u);
    const s = P.shuttle(V.add(c, [0, 0.03 + h, 0]), [0, u < 0.5 ? 1 : -1, 0]); s.forEach(x => x.noFrame = true); return [r, s]; } };
// 手指發力：握拍放鬆，瞬間握緊點出去（正手、反手）
const fg = (fore, k) => base({ root: { pos: [0, 0.83, -0.03], pitch: 10 }, leg: legs(0.2, 0, { yaw: 12, kneeOut: 0.2 }), arm: { R: fore ? (k ? rArm([-0.2, 1.25, 0.5], [-0.3, -1, -0.6], [-0.1, 0.6, 1], [0, 0, 1]) : rArm([-0.25, 1.25, 0.42], [-0.3, -1, -0.6], [-0.7, 0.6, 0.2], [0.6, 0, 0.8])) : (k ? rArm([0.15, 1.25, 0.5], [-0.1, -1, -0.7], [0.1, 0.6, 1], [0, 0, 1]) : rArm([0.18, 1.25, 0.42], [-0.1, -1, -0.6], [0.7, 0.6, 0.2], [-0.6, 0, 0.8])), L: arm([30, 18, 0], 70, 60) }, grip: { L: 0.3, R: k ? 0.95 : 0.55 } });
A.so_finger = { keys: { a: fg(1, 0), b: fg(1, 1), c: fg(0, 0), d: fg(0, 1) }, seq: [['a', 0.5, '握拍放鬆'], ['b', 0.12, '手指瞬間握緊，拍頭點出去'], ['b', 0.4, ''], ['c', 0.5, '反手一樣'], ['d', 0.12, ''], ['d', 0.4, '']], props: rk(), cam: { yaw: -35, pitch: 8 } };
// ---------- 收操 ----------
// 原地走路：腳底板往後滑（像跑步機）
function walkK(ph) { const s = Math.sin(ph), c = Math.cos(ph);
  const ft = (v, w, S) => { const sw = w > 0; return foot(S, S === 'L' ? 0.09 : -0.09, 0.22 * v, { yaw: 6, lift: sw ? 0.07 * w : 0, pitch: sw ? 8 * w : (v < -0.6 ? -20 * (-v - 0.6) / 0.4 : 0) }); };
  return base({ root: { pos: [0, HIP - 0.035 - 0.012 * Math.abs(s), -0.02], pitch: 3 }, spine: { twist: 5 * s }, leg: { L: ft(s, c, 'L'), R: ft(-s, -c, 'R') },
    arm: { L: arm([-22 * s, 6, 0], 15, 70), R: arm([22 * s, 6, 0], 15, 70) }, grip: { L: 0.3, R: 0.3 } }); }
A.cl_walk = { keys: { a: walkK(0), b: walkK(Math.PI / 2), c: walkK(Math.PI), d: walkK(1.5 * Math.PI) }, seq: [['a', 0.28, '慢慢走，讓心跳降下來', 'lin'], ['b', 0.28, '', 'lin'], ['c', 0.28, '', 'lin'], ['d', 0.28, '', 'lin']], cam: { yaw: 65 } };
// 下肢伸展：小腿（弓箭步後腳跟踩地）→ 大腿前側（站著抓腳背）→ 大腿後側（前腳伸直、身體前傾）
const calfS = base({ root: { pos: [0, 0.8, 0.16], pitch: 10 }, leg: { L: foot('L', 0.1, 0.45, { yaw: 6, kneeOut: 0.1 }), R: foot('R', -0.1, -0.45, { yaw: 8 }) }, arm: both(arm([60, 8, 0], 20, 90)), grip: { L: 0.2, R: 0.2 } });
const quadS = base({ root: { pos: [0.075, HIP - 0.015, -0.02] }, leg: { L: foot('L', 0.085, 0, { yaw: 6 }), R: { hip: [-8, 2, 0], knee: 140, ank: [-30, 0] } }, arm: { L: arm([10, 25, 0], 10, 60), R: { ik: [-0.13, 0.66, -0.3], pole: [-0.3, 0.5, 1], hand: { fwd: [0, -0.8, 0.3], palm: [0, 0, 1] } } }, grip: { L: 0.2, R: 0.7 } });
const hamS = base({ root: { pos: [0, 0.78, -0.12], pitch: 48 }, spine: { flex: 10 }, neck: { flex: -10 }, leg: { L: foot('L', 0.1, 0.34, { yaw: 4, pitch: 35, poleY: 0.3 }), R: foot('R', -0.1, -0.06, { yaw: 10, kneeOut: 0.15 }) }, arm: both(arm([40, 6, 0], 10, 90)), grip: { L: 0.2, R: 0.2 } });
const stA = base();
A.cl_lower = { keys: { s: stA, a: calfS, b: quadS, c: hamS }, seq: [['s', 0.6, '小腿：後腳伸直，腳跟踩地'], ['a', 2.2, '停 30 秒'], ['s', 0.6, '大腿前側：抓住腳背往後帶'], ['b', 2.2, '膝蓋朝下'], ['s', 0.6, '大腿後側：前腳伸直，身體前傾'], ['c', 2.2, '背打直'], ['s', 0.3, '']], cam: { yaw: 70 } };
// 上肢伸展：手臂橫過胸前 → 過頭拉上臂後側 → 前臂伸展
const crossS = base({ arm: { R: arm([90, -30, 0], 4, 80), L: { rel: 'spC', ik: [-0.12, 1.28, 0.3], pole: [1, -0.5, 0], hand: { fwd: [-1, 0, 0], palm: [0, 0, -1] } } }, grip: { L: 0.3, R: 0.2 } });
const triS = base({ neck: { flex: -6 }, arm: { R: { rel: 'spC', ik: [0.02, 1.62, -0.12], pole: [-0.2, 1, 0.2], hand: { fwd: [0.3, -1, -0.2], palm: [0, 0, -1] } }, L: { rel: 'spC', ik: [-0.08, 1.78, 0.02], pole: [1, 0.5, 0.3], hand: { fwd: [-1, 0.3, 0], palm: [0, -1, 0] } } }, grip: { L: 0.4, R: 0.3 } });
const foreS = base({ arm: { R: { rel: 'spC', ik: [-0.16, 1.32, 0.55], pole: [-0.3, -1, -0.3], hand: { fwd: [0, 0.9, 0.2], palm: [0, 0, 1] } }, L: { rel: 'spC', ik: [-0.12, 1.48, 0.6], pole: [0.6, -1, 0], hand: { fwd: [-0.6, 0, -0.6], palm: [0, 0, -1] } } }, grip: { L: 0.2, R: 0 } });
A.cl_upper = { keys: { s: stA, a: crossS, b: triS, c: foreS }, seq: [['s', 0.6, '肩後側：手臂橫過胸前'], ['a', 2.2, '另一手輕壓，停 30 秒'], ['s', 0.6, '上臂後側：手肘舉過頭'], ['b', 2.2, '另一手把手肘往後帶'], ['s', 0.6, '前臂：手臂伸直'], ['c', 2.2, '把手指往身體方向帶'], ['s', 0.3, '']], cam: { yaw: 35 } };
// 背部放鬆：貓牛式 → 嬰兒式
const qd = (fl) => base({ root: { pos: [0, 0.5, -0.02], pitch: 88 }, spine: { flex: fl }, neck: { flex: fl * 0.8 }, leg: { L: { hip: [90, 3, 0], knee: 90, ank: [-30, 0] }, R: { hip: [90, 3, 0], knee: 90, ank: [-30, 0] } },
  arm: { L: { ik: [0.17, 0.07, 0.5], pole: [0, 0, -1], hand: { fwd: [0, 0, 1], palm: [0, -1, 0] } }, R: { ik: [-0.17, 0.07, 0.5], pole: [0, 0, -1], hand: { fwd: [0, 0, 1], palm: [0, -1, 0] } } }, grip: { L: 0.1, R: 0.1 } });
const child = base({ root: { pos: [0, 0.28, -0.25], pitch: 150 }, spine: { flex: 20 }, neck: { flex: 10 }, leg: { L: { hip: [140, 6, 0], knee: 150, ank: [-40, 0] }, R: { hip: [140, 6, 0], knee: 150, ank: [-40, 0] } },
  arm: { L: { ik: [0.2, 0.05, 0.75], pole: [0, 1, 0], hand: { fwd: [0, 0, 1], palm: [0, -1, 0] } }, R: { ik: [-0.2, 0.05, 0.75], pole: [0, 1, 0], hand: { fwd: [0, 0, 1], palm: [0, -1, 0] } } }, grip: { L: 0.1, R: 0.1 } });
A.cl_back = { keys: { n: qd(0), c: qd(30), w: qd(-22), k: child }, seq: [['n', 0.6, '貓式：吐氣，背往上拱'], ['c', 1.2, ''], ['n', 0.6, '牛式：吸氣，胸口往前'], ['w', 1.2, ''], ['n', 0.8, '嬰兒式：屁股坐向腳跟'], ['k', 2.4, '手往前伸，停 30 秒'], ['n', 0.8, '']], cam: { yaw: 70, pitch: 14 } };
// 滾筒：坐著，滾筒在小腿下，用手撐地前後滾
const rl = (z) => base({ root: { pos: [0, 0.14, -0.15 + z], pitch: -28 }, spine: { flex: 8 }, neck: { flex: 12 }, leg: { L: { hip: [64, 6, 0], knee: 4, ank: [-15, 0] }, R: { hip: [62, 3, 0], knee: 4, ank: [-15, 0] } },
  arm: { L: { ik: [0.2, 0.04, -0.45 + z], pole: [0.3, 0, 1], hand: { fwd: [0.2, 0, -1], palm: [0, -1, 0] } }, R: { ik: [-0.2, 0.04, -0.45 + z], pole: [-0.3, 0, 1], hand: { fwd: [-0.2, 0, -1], palm: [0, -1, 0] } } }, grip: { L: 0.1, R: 0.1 } });
A.cl_roll = { keys: { a: rl(-0.12), b: rl(0.12) }, seq: [['a', 1.6, '滾筒放在小腿下，手撐地'], ['b', 1.6, '前後慢慢滾，痠的點停一下']], cam: { yaw: 65, pitch: 16 },
  props: () => { const o = P.mk(); P.cyl([-0.3, 0.075, 0.4], [0.3, 0.075, 0.4], 0.075, null, 24, o); return [P.fin(o, { c: [0.15, 0.36, 0.55], s: 0.3, sp: 20 })]; } };
// 空揮：高遠球動作，不帶球
A.wu_shadow = Object.assign({}, A.tc_clear, { props: rk(), seq: A.tc_clear.seq.map(s => s.slice()) });
A.wu_shadow.seq[0][2] = '轉身，左手指向來球'; A.wu_shadow.seq[3][2] = '由慢到快揮拍';
module.exports = A;
