// 肌力、增肌、爆發力動作
const { AY, HIP, foot, legs } = require('./lib.cjs');
const P = require('./props.cjs');
const A = {};
const D = Math.PI / 180;
const arm = (sh, el, pron, extra) => Object.assign({ sh, el, pron: pron == null ? 70 : pron }, extra || {});
const both = (a, b) => ({ L: a, R: b || a });
const mir = (a) => { const o = JSON.parse(JSON.stringify(a)); return o; };
const HANG = both(arm([0, 6, 0], 8, 70));
const G2 = { L: 0.85, R: 0.85 }, GO = { L: 0.2, R: 0.2 };
const stand = (o) => Object.assign({ root: { pos: [0, HIP - 0.006, -0.02], pitch: 0 }, spine: { flex: 0 }, neck: { flex: 0 }, leg: legs(0.1, 0, { yaw: 8 }), arm: HANG, grip: GO }, o || {});
// 身體一直線（棒式、伏地挺身）：S 肩膀中點、An 腳踝中點
function line(S, An) { const L1 = 0.84, L2 = 0.503; const d = [S[0] - An[0], S[1] - An[1], S[2] - An[2]], l = Math.hypot(...d); const u = d.map(x => x / l);
  const p = [An[0] + u[0] * l * L1 / (L1 + L2), An[1] + u[1] * l * L1 / (L1 + L2), An[2] + u[2] * l * L1 / (L1 + L2)];
  return { pos: [p[0], p[1], p[2] - 0.0], pitch: Math.atan2(u[2], u[1]) / D }; }
const HIDB = { gmax: 1 };
// ---------- 深蹲 ----------
A.st_squat = { keys: {
    up: stand({ leg: legs(0.13, 0, { yaw: 14 }), arm: both(arm([10, 6, 0], 15, 70)) }),
    dn: stand({ root: { pos: [0, 0.5, -0.15], pitch: 34 }, spine: { flex: 6 }, neck: { flex: -30 }, leg: legs(0.13, 0, { yaw: 14, kneeOut: 0.3 }), arm: both(arm([88, 4, 0], 5, 90)) }) },
  seq: [['up', 2, '往下坐，膝蓋跟著腳尖'], ['dn', 0.3, '大腿至少到水平'], ['dn', 1, '踩地站起來'], ['up', 0.7, '']], cam: { yaw: 40 } };
// ---------- 羅馬尼亞硬舉（啞鈴）----------
const dbHang = (t) => both(arm([t * 0.95, 4, 0], 6, 85));
A.hy_rdl = { keys: {
    up: stand({ leg: legs(0.1, 0, { yaw: 6 }), arm: dbHang(0), grip: G2 }),
    dn: stand({ root: { pos: [0, 0.83, -0.16], pitch: 72 }, spine: { flex: 6 }, neck: { flex: -22 }, leg: legs(0.1, 0, { yaw: 6, kneeOut: 0.05 }), arm: dbHang(76), grip: G2 }) },
  seq: [['up', 3, '屁股往後推，啞鈴沿大腿滑下'], ['dn', 0.3, '大腿後側拉緊就停'], ['dn', 1.1, '夾臀站直'], ['up', 0.6, '']],
  props: G => [P.dumbbell(G, 'L'), P.dumbbell(G, 'R')], cam: { yaw: 70 } };
// ---------- 單腳硬舉 ----------
A.st_rdl = { keys: {
    up: stand({ root: { pos: [0.08, HIP - 0.012, -0.02], pitch: 0 }, leg: { L: foot('L', 0.085, 0, { yaw: 6 }), R: foot('R', -0.075, -0.04, { lift: 0.06, pitch: -20 }) }, arm: both(arm([5, 8, 0], 10, 70)) }),
    dn: stand({ root: { pos: [0.08, 0.84, -0.12], pitch: 84 }, spine: { flex: 0 }, neck: { flex: -15 }, leg: { L: foot('L', 0.085, 0, { yaw: 6, kneeOut: 0.05 }), R: foot('R', -0.075, -0.9, { lift: 0.64, pitch: -80, poleY: -1 }) }, arm: both(arm([80, 8, 0], 8, 80)) }) },
  seq: [['up', 2, '身體前傾，後腳往後伸直'], ['dn', 0.4, '身體和後腳成一直線'], ['dn', 1.2, '站回來'], ['up', 0.6, '']], cam: { yaw: 80 } };
// ---------- 後腳抬高分腿蹲 ----------
A.st_split = { keys: {
    up: stand({ root: { pos: [0, 0.86, 0.02], pitch: 6 }, leg: { L: foot('L', 0.1, 0.32, { yaw: 4 }), R: foot('R', -0.1, -0.5, { lift: 0.4, pitch: -70, poleY: -0.4 }) }, arm: HANG }),
    dn: stand({ root: { pos: [0, 0.57, -0.06], pitch: 14 }, spine: { flex: 2 }, leg: { L: foot('L', 0.1, 0.32, { yaw: 4 }), R: foot('R', -0.1, -0.5, { lift: 0.4, pitch: -70, poleY: -1 }) }, arm: both(arm([14, 8, 0], 8, 70)) }) },
  seq: [['up', 2, '後腳放椅子上，直直往下'], ['dn', 0.3, '後膝靠近地面，前膝對著腳尖'], ['dn', 1, '用前腳踩起來'], ['up', 0.7, '']],
  props: () => [P.chair([-0.1, 0, -0.66], 0)], cam: { yaw: 70 }, hi: {} };
// ---------- 多方向弓箭步：往前跨 ----------
A.st_lunge = { keys: {
    a: stand({ arm: both(arm([0, 10, 0], 60, 60)) }),
    b: stand({ root: { pos: [0, 0.86, 0.26], pitch: 4 }, leg: { L: foot('L', 0.1, 0.62, { lift: 0.06, pitch: 10 }), R: foot('R', -0.1, 0, { pitch: -25 }) }, arm: both(arm([0, 10, 0], 60, 60)) }),
    c: stand({ root: { pos: [0, 0.55, 0.3], pitch: 6 }, leg: { L: foot('L', 0.1, 0.62, { yaw: 4 }), R: foot('R', -0.1, 0, { pitch: -55, poleY: -1 }) }, arm: both(arm([0, 10, 0], 60, 60)) }) },
  seq: [['a', 0.6, '往前跨一大步'], ['b', 0.5, ''], ['c', 0.4, '後膝靠近地面'], ['c', 0.7, '前腳一推'], ['b', 0.5, '踩回原位'], ['a', 0.6, '']], cam: { yaw: 70 } };
// ---------- 提踵 ----------
A.st_calf = { keys: { dn: stand(), up: stand({ root: { pos: [0, HIP + 0.085, -0.0], pitch: 0 }, leg: legs(0.1, 0, { yaw: 8, pitch: -50 }) }) },
  seq: [['dn', 1, '腳跟往上'], ['up', 1, '停在最高點'], ['up', 3, '慢慢放下'], ['dn', 0.5, '']], cam: { yaw: 60, pitch: 4 } };
// ---------- 臀橋 ----------
const sup = (y, p) => ({ root: { pos: [0, y, -0.02], pitch: p }, spine: { flex: 0 }, neck: { flex: 0 }, grip: GO });
A.st_bridge = { keys: {
    dn: Object.assign(sup(0.12, -90), { leg: legs(0.12, 0.38, { yaw: 6, poleY: 1 }), arm: both(arm([10, 22, 0], 0, 0)) }),
    up: Object.assign(sup(0.33, -62), { spine: { flex: -6 }, neck: { flex: 30 }, leg: legs(0.12, 0.38, { yaw: 6, poleY: 1 }), arm: both(arm([10, 22, 0], 0, 0)) }) },
  seq: [['dn', 1, '腳跟踩地，屁股抬起'], ['up', 2, '肩膀到膝蓋一直線，夾臀'], ['up', 2, '慢慢放下'], ['dn', 0.6, '']], cam: { yaw: 70, pitch: 12 } };
// ---------- 棒式 ----------
const plank = (dip) => { const S = [0, 0.33 + dip, 0.0], An = [0, 0.11, -1.34], L = line(S, An);
  return { root: { pos: L.pos, pitch: L.pitch }, spine: { flex: 0 }, neck: { flex: -8 }, leg: { L: foot('L', 0.09, -1.34, { lift: 0.06, pitch: -62, yaw: 0, poleY: -1 }), R: foot('R', -0.09, -1.34, { lift: 0.06, pitch: -62, yaw: 0, poleY: -1 }) },
    arm: { L: { ik: [0.13, 0.045, 0.27], pole: [0.3, -0.2, -1], hand: { fwd: [-0.2, 0, 1], palm: [0, -1, 0] } }, R: { ik: [-0.13, 0.045, 0.27], pole: [-0.3, -0.2, -1], hand: { fwd: [0.2, 0, 1], palm: [0, -1, 0] } } }, grip: { L: 0.5, R: 0.5 } }; };
A.st_plank = { keys: { a: plank(0), b: plank(0.012) }, seq: [['a', 2, '頭、背、臀一直線'], ['b', 2, '肚子收緊，不要塌腰']], cam: { yaw: 65, pitch: 14 }, hi: {} };
// ---------- 側棒式：左側在下，臉朝 -x，頭往 +z ----------
const sidePlank = (lift) => { const al = Math.asin((0.5 + lift - 0.09) / 1.34) / D;
  return { root: { pos: [0, 0.35 + lift * 0.63, 0], rots: [[[1, 0, 0], 90], [[0, 0, 1], -90], [[1, 0, 0], -al]] }, spine: { flex: 0 }, neck: { flex: -5, side: 10 },
    leg: { L: { hip: [0, 2, 0], knee: 2, ank: [-25, 0] }, R: { hip: [0, -3, 0], knee: 2, ank: [-25, 0] } },
    arm: { L: { rel: 'spC', ik: [0.43, 1.37, 0.2], pole: [1, 0, -0.6], hand: { fwd: [0, 0, 1], palm: [1, 0, 0] } }, R: arm([0, 80, 0], 4, 60) }, grip: { L: 0.45, R: 0.3 } }; };
A.st_side_plank = { keys: { a: sidePlank(0), b: sidePlank(0.03) }, seq: [['a', 2, '用手肘和腳側撐住'], ['b', 2, '屁股別往下掉']], cam: { yaw: -70, pitch: 14 }, hi: {} };
// ---------- 死蟲式 ----------
const tt = { hip: [90, 6, 0], knee: 90, ank: [0, 0] }, ext = { hip: [20, 6, 0], knee: 5, ank: [-20, 0] };
const db = (lA, rA, lL, rL) => Object.assign(sup(0.12, -90), { neck: { flex: 8 }, leg: { L: lL, R: rL }, arm: { L: lA, R: rA } });
const aUp = arm([90, 6, 0], 4, 40), aBack = arm([170, 6, 0], 4, 40);
A.st_deadbug = { keys: { a: db(aUp, aUp, tt, tt), b: db(aBack, aUp, tt, ext), c: db(aUp, aBack, ext, tt) },
  seq: [['a', 1.5, '下背貼地'], ['b', 0.6, '對側手腳伸出去'], ['b', 1.5, '收回'], ['a', 1.5, '換另一側'], ['c', 0.6, ''], ['c', 1.5, '']], cam: { yaw: 60, pitch: 18 }, hi: {} };
// ---------- 鳥狗式 ----------
const quad = (lA, rL) => ({ root: { pos: [0, 0.5, -0.02], pitch: 88 }, spine: { flex: 0 }, neck: { flex: -10 },
  leg: { L: { hip: [90, 3, 0], knee: 90, ank: [-30, 0] }, R: rL }, arm: { L: lA, R: { ik: [-0.17, 0.07, 0.5], pole: [0, 0, -1], hand: { fwd: [0, 0, 1], palm: [0, -1, 0] } } }, grip: { L: 0.15, R: 0.15 } });
A.st_birddog = { keys: { a: quad({ ik: [0.17, 0.07, 0.5], pole: [0, 0, -1], hand: { fwd: [0, 0, 1], palm: [0, -1, 0] } }, { hip: [90, 3, 0], knee: 90, ank: [-30, 0] }),
    b: quad(arm([172, 6, 0], 2, 90), { hip: [-2, 3, 0], knee: 4, ank: [-35, 0] }) },
  seq: [['a', 1.5, '雙手在肩膀下、膝蓋在髖下'], ['b', 2, '對側手腳伸直，背不要扭'], ['b', 1.5, '慢慢收回'], ['a', 0.6, '']], cam: { yaw: 65, pitch: 14 }, hi: {} };
// ---------- 抗旋轉推（彈力帶從左側拉） ----------
const pal = (out) => stand({ root: { pos: [0, 0.83, -0.02], pitch: 4 }, leg: legs(0.14, 0, { yaw: 10, kneeOut: 0.2 }),
  arm: { L: { rel: 'spC', ik: [0.02, 1.2, 0.16 + out * 0.36], pole: [0.3, -1, -0.3], hand: { fwd: [-0.6, 0.2, 0.8], palm: [-0.9, 0, 0.2] } }, R: { rel: 'spC', ik: [-0.02, 1.2, 0.14 + out * 0.36], pole: [-0.3, -1, -0.3], hand: { fwd: [0.6, 0.2, 0.8], palm: [0.9, 0, 0.2] } } }, grip: { L: 0.85, R: 0.85 } });
A.st_antirot = { keys: { a: pal(0), b: pal(1) }, seq: [['a', 1.2, '拉著彈力帶站穩'], ['b', 2, '手推直，身體不被拉轉'], ['b', 1.2, '收回胸口'], ['a', 0.6, '']],
  props: G => { const h = P.handFrame(G, 'L'), h2 = P.handFrame(G, 'R'); const c = h.c.map((x, i) => (x + h2.c[i]) / 2); return [P.tube([[1.4, 1.05, 0.15], c], 0.007, P.MAT.band), P.box ? P.fin(P.box([1.45, 0.6, 0.15], [0.05, 0, 0], [0, 0.6, 0], [0, 0, 0.05], P.mk()), P.MAT.frame) : null]; },
  cam: { yaw: 65, pitch: 8 }, hi: {} };
// ---------- 伏地挺身 ----------
const push = (h) => { const S = [0, h, 0.0], An = [0, 0.11, -1.3], L = line(S, An);
  return { root: { pos: L.pos, pitch: L.pitch }, spine: { flex: 0 }, neck: { flex: -22 }, leg: { L: foot('L', 0.09, -1.3, { lift: 0.06, pitch: -62, yaw: 0, poleY: -1 }), R: foot('R', -0.09, -1.3, { lift: 0.06, pitch: -62, yaw: 0, poleY: -1 }) },
    arm: { L: { ik: [0.24, 0.035, 0.05], pole: [0.4, 0, -1], hand: { fwd: [0.15, 0, 1], palm: [0, -1, 0] } }, R: { ik: [-0.24, 0.035, 0.05], pole: [-0.4, 0, -1], hand: { fwd: [-0.15, 0, 1], palm: [0, -1, 0] } } }, grip: { L: 0.05, R: 0.05 } }; };
A.st_pushup = { keys: { up: push(0.6), dn: push(0.25) }, seq: [['up', 2, '身體一直線往下'], ['dn', 0.3, '胸口接近地面'], ['dn', 1, '推起來'], ['up', 0.7, '']], cam: { yaw: 60, pitch: 14 } };
// ---------- 站姿划船（彈力帶在前方） ----------
const brow = (k) => stand({ root: { pos: [0, 0.86, -0.04], pitch: 6 }, leg: legs(0.13, 0, { yaw: 8, kneeOut: 0.15 }),
  arm: { L: { rel: 'spC', ik: [0.17, 1.08, 0.5 - k * 0.48], pole: [0.2, -0.1, -1], hand: { fwd: [0, 0, 1], palm: [-1, 0, 0] } }, R: { rel: 'spC', ik: [-0.17, 1.08, 0.5 - k * 0.48], pole: [-0.2, -0.1, -1], hand: { fwd: [0, 0, 1], palm: [1, 0, 0] } } }, grip: G2 });
A.st_row = { keys: { a: brow(0), b: brow(1) }, seq: [['a', 1, '先夾肩胛，手肘往後拉'], ['b', 0.5, '停一下'], ['b', 2, '慢慢放回去'], ['a', 0.5, '']],
  props: G => { const L = P.handFrame(G, 'L').c, R = P.handFrame(G, 'R').c; return [P.tube([L, [0.05, 1.0, 1.35], R], 0.007, P.MAT.band), P.fin(P.box([0, 0.55, 1.4], [0.06, 0, 0], [0, 0.55, 0], [0, 0, 0.05], P.mk()), P.MAT.frame)]; }, cam: { yaw: 70 } };
// ---------- 單手啞鈴划船：左手左膝撐長凳，右手拉 ----------
const rowp = (k) => ({ root: { pos: [0.09, 0.72, -0.06], pitch: 84 }, spine: { flex: 0, twist: -k * 6 }, neck: { flex: -8 },
  leg: { L: { ik: [0.13, 0.52, -0.44], pole: [0, -1, 0.2], foot: { pitch: -60 } }, R: foot('R', -0.22, 0.02, { yaw: 12, kneeOut: 0.1 }) },
  arm: { L: { ik: [0.17, 0.5, 0.47], pole: [0.2, 0, -1], hand: { fwd: [0, 0, 1], palm: [0, -1, 0] } }, R: k ? arm([-14, 4, 0], 100, 85) : arm([86, 4, 0], 4, 85) }, grip: { L: 0.2, R: 0.85 } });
A.hy_row = { keys: { dn: rowp(0), up: rowp(1) }, seq: [['dn', 1, '手肘往屁股方向拉'], ['up', 0.4, '夾背'], ['up', 2, '慢慢放下'], ['dn', 0.5, '']],
  props: G => [P.bench([0.16, 0, 0.02], 1.15, 0.3, 0.47, 90), P.dumbbell(G, 'R')], cam: { yaw: -60, pitch: 10 } };
// ---------- 桌下反向划船：頭在桌下（-z），腳往 +z ----------
const trow = (k) => { const S = [0, 0.38 + k * 0.24, 0.0], An = [0, 0.09, 1.25], L = line(S, An);
  return { root: { pos: L.pos, pitch: L.pitch }, spine: { flex: 0 }, neck: { flex: 12 },
    leg: { L: { hip: [0, 4, 0], knee: 0, ank: [-25, 0] }, R: { hip: [0, 4, 0], knee: 0, ank: [-25, 0] } },
    arm: { L: { ik: [0.21, 0.79, 0.05], pole: [0.4, -1, 0.3], hand: { fwd: [0, 0, -1], palm: [0, 1, 0] } }, R: { ik: [-0.21, 0.79, 0.05], pole: [-0.4, -1, 0.3], hand: { fwd: [0, 0, -1], palm: [0, 1, 0] } } }, grip: { L: 0.85, R: 0.85 } }; };
A.hy_row_table = { keys: { dn: trow(0), up: trow(1) }, seq: [['dn', 1, '身體一直線，胸口拉向桌緣'], ['up', 0.4, '夾背'], ['up', 2, '慢慢放下'], ['dn', 0.5, '']],
  props: () => [P.table([0, 0, -0.29], 0.82, 0.95, 0.7)], cam: { yaw: 75, pitch: 10 }, hi: {} };
// ---------- 啞鈴臥推（長凳） ----------
const press = (k) => ({ root: { pos: [0, 0.57, 0.0], pitch: -90 }, spine: { flex: 0 }, neck: { flex: 0 },
  leg: legs(0.24, 0.36, { yaw: 12, poleY: 0.5 }),
  arm: { L: k ? arm([90, 8, 0], 4, 90) : arm([18, 62, 0], 92, 90), R: k ? arm([90, 8, 0], 4, 90) : arm([18, 62, 0], 92, 90) }, grip: G2 });
A.hy_press = { keys: { up: press(1), dn: press(0) }, seq: [['up', 2, '啞鈴慢慢放到胸口旁'], ['dn', 0.3, '手肘略低於胸'], ['dn', 1, '往上推'], ['up', 0.7, '']],
  props: G => [P.bench([0, 0, -0.3], 1.25, 0.3, 0.45, 90), P.dumbbell(G, 'L'), P.dumbbell(G, 'R')], cam: { yaw: 55, pitch: 18 } };
const fpress = (k) => Object.assign(press(k), { root: { pos: [0, 0.12, 0.0], pitch: -90 }, leg: legs(0.18, 0.4, { yaw: 8, poleY: 1 }),
  arm: { L: k ? arm([90, 8, 0], 4, 90) : arm([10, 48, 0], 90, 90), R: k ? arm([90, 8, 0], 4, 90) : arm([10, 48, 0], 90, 90) } });
A.hy_press_floor = { keys: { up: fpress(1), dn: fpress(0) }, seq: [['up', 2, '躺在地上，啞鈴慢慢放下'], ['dn', 0.3, '上臂輕碰地面'], ['dn', 1, '往上推'], ['up', 0.7, '']],
  props: G => [P.dumbbell(G, 'L'), P.dumbbell(G, 'R')], cam: { yaw: 55, pitch: 20 }, hi: {} };
// ---------- 彎舉 ----------
A.hy_curl = { keys: { dn: stand({ arm: both(arm([2, 5, 0], 6, 0)), grip: G2 }), up: stand({ arm: both(arm([10, 5, 0], 138, 0)), grip: G2 }) },
  seq: [['dn', 1, '手肘貼身體，彎起來'], ['up', 0.4, ''], ['up', 2, '慢慢放下'], ['dn', 0.5, '']], props: G => [P.dumbbell(G, 'L'), P.dumbbell(G, 'R')], cam: { yaw: 40 } };
// ---------- 坐姿過頭三頭肌屈伸 ----------
const tri = (k) => ({ root: { pos: [0, 0.6, -0.05], pitch: 0 }, spine: { flex: -2 }, neck: { flex: 4 }, leg: legs(0.17, 0.38, { yaw: 10, poleY: 0.4 }),
  arm: { L: { rel: 'spC', ik: k ? [0.025, 1.98, 0.02] : [0.03, 1.5, -0.12], pole: [0.15, 0.2, 1], hand: k ? { fwd: [0, 1, 0], palm: [-1, 0, 0] } : { fwd: [0, -0.6, -0.8], palm: [-1, 0, 0] } },
    R: { rel: 'spC', ik: k ? [-0.025, 1.98, 0.02] : [-0.03, 1.5, -0.12], pole: [-0.15, 0.2, 1], hand: k ? { fwd: [0, 1, 0], palm: [1, 0, 0] } : { fwd: [0, -0.6, -0.8], palm: [1, 0, 0] } } }, grip: { L: 0.6, R: 0.6 } });
A.hy_tri = { keys: { up: tri(1), dn: tri(0) }, seq: [['up', 2, '坐穩，手肘朝前，啞鈴放到頭後'], ['dn', 0.3, ''], ['dn', 1, '推直'], ['up', 0.7, '']],
  props: G => { const a = P.handFrame(G, 'L'), b = P.handFrame(G, 'R'); const c = a.c.map((x, i) => (x + b.c[i]) / 2); const up = [(a.fwd[0] + b.fwd[0]) / 2, (a.fwd[1] + b.fwd[1]) / 2, (a.fwd[2] + b.fwd[2]) / 2];
    const l = Math.hypot(...up); const u = up.map(x => x / l); const o = P.mk(); const c0 = c.map((x, i) => x + u[i] * 0.05), c1 = c.map((x, i) => x - u[i] * 0.17);
    P.cyl(c0, c0.map((x, i) => x - u[i] * 0.05), 0.075, null, 6, o); P.cyl(c1, c1.map((x, i) => x + u[i] * 0.05), 0.075, null, 6, o); P.cyl(c0, c1, 0.017, null, 12, o);
    return [P.fin(o, P.MAT.iron), P.chair([0, 0, -0.08], 0)]; }, cam: { yaw: 60, pitch: 6 } };
// ---------- 俯臥 Y-T-W（做 Y） ----------
const prone = (lift) => ({ root: { pos: [0, 0.1, 0], pitch: 90 }, spine: { flex: -lift * 0.25 }, neck: { flex: -10 - lift * 0.3 }, leg: { L: { hip: [0, 4, 0], knee: 0, ank: [-60, 0] }, R: { hip: [0, 4, 0], knee: 0, ank: [-60, 0] } },
  arm: both(arm([166 + lift, 32, 0], 0, 20)), grip: { L: 0.35, R: 0.35 }, thumb: { L: 0, R: 0 } });
A.st_ytw = { keys: { dn: prone(0), up: prone(24) }, seq: [['dn', 1, '趴著，大拇指朝上'], ['up', 2, '手臂離地，夾肩胛'], ['up', 1.2, '放下'], ['dn', 0.6, '']], cam: { yaw: 50, pitch: 22 } };
// ---------- 單腳平衡 ----------
A.st_ankle = { keys: { a: stand({ root: { pos: [0.075, HIP - 0.02, -0.02] }, leg: { L: foot('L', 0.085, 0, { yaw: 6, kneeOut: 0.1 }), R: { hip: [45, 2, 0], knee: 75, ank: [-15, 0] } }, arm: { L: arm([10, 30, 0], 15, 60), R: arm([10, 30, 0], 15, 60) } }),
    b: stand({ root: { pos: [0.08, HIP - 0.022, -0.02], roll: 2 }, spine: { side: -2 }, leg: { L: foot('L', 0.085, 0, { yaw: 6, kneeOut: 0.1, roll: 3 }), R: { hip: [45, 4, 0], knee: 78, ank: [-15, 0] } }, arm: { L: arm([10, 36, 0], 15, 60), R: arm([10, 26, 0], 15, 60) } }) },
  seq: [['a', 1.6, '單腳站穩，膝蓋微彎'], ['b', 1.6, '眼睛看前面']], cam: { yaw: 35 } };
// ---------- 爆發力 ----------
const air = (y, lift, armsUp, o) => stand(Object.assign({ root: { pos: [0, y, -0.02], pitch: 2 }, leg: legs(0.11, 0, { yaw: 8, lift, pitch: -35 }), arm: armsUp ? both(arm([160, 12, 0], 15, 60)) : HANG }, o || {}));
A.pw_squat_jump = { keys: {
    st: stand({ leg: legs(0.12, 0, { yaw: 10 }) }),
    dn: stand({ root: { pos: [0, 0.66, -0.1], pitch: 32 }, spine: { flex: 8 }, neck: { flex: -25 }, leg: legs(0.12, 0, { yaw: 10, kneeOut: 0.2 }), arm: both(arm([-45, 10, 0], 15, 70)) }),
    to: stand({ root: { pos: [0, 0.955, -0.02], pitch: 2 }, leg: legs(0.12, 0, { yaw: 10, pitch: -45 }), arm: both(arm([150, 12, 0], 15, 60)) }),
    up: air(1.16, 0.24, 1, { leg: legs(0.12, 0.02, { yaw: 10, lift: 0.22, pitch: -40 }) }),
    ld: stand({ root: { pos: [0, 0.63, -0.1], pitch: 32 }, spine: { flex: 8 }, neck: { flex: -25 }, leg: legs(0.12, 0, { yaw: 10, kneeOut: 0.2 }), arm: both(arm([60, 12, 0], 30, 70)) }) },
  seq: [['st', 0.7, '蹲下，手往後擺'], ['dn', 0.22, '用力往上跳'], ['to', 0.22, ''], ['up', 0.3, '腳尖先著地'], ['ld', 0.6, '膝蓋彎曲吸收'], ['st', 0.8, '站好再下一下']], cam: { yaw: 40 } };
A.pw_pogo = { keys: {
    g: stand({ root: { pos: [0, 0.94, -0.02] }, leg: legs(0.1, 0, { yaw: 8, pitch: -32 }), arm: both(arm([20, 10, 0], 70, 60)) }),
    a: stand({ root: { pos: [0, 1.05, -0.02] }, leg: legs(0.1, 0, { yaw: 8, pitch: -38, lift: 0.1 }), arm: both(arm([24, 10, 0], 70, 60)) }) },
  seq: [['g', 0.18, '用腳踝彈，膝蓋幾乎不彎', 'lin'], ['a', 0.18, '']], cam: { yaw: 60, pitch: 4 } };
// 單腳跳停：左腳跳出去停 2 秒，再跳回原位
const hopS = (z, dn, armF) => stand({ root: { pos: [0.075, dn ? 0.74 : HIP - 0.03, z - (dn ? 0.1 : 0.02)], pitch: dn ? 30 : 2 }, spine: { flex: dn ? 8 : 0 }, neck: { flex: dn ? -20 : 0 },
  leg: { L: foot('L', 0.09, z, { yaw: 6, kneeOut: 0.15 }), R: { hip: [dn ? 50 : 30, 2, 0], knee: 85, ank: [-25, 0] } }, arm: armF ? both(arm([45, 12, 0], 40, 60)) : dn ? both(arm([-35, 10, 0], 20, 70)) : HANG });
const hopA = (z) => stand({ root: { pos: [0.075, 1.0, z], pitch: 10 }, leg: { L: foot('L', 0.09, z + 0.05, { lift: 0.12, pitch: -40, yaw: 6 }), R: { hip: [40, 2, 0], knee: 90, ank: [-25, 0] } }, arm: both(arm([80, 12, 0], 30, 60)) });
A.pw_hop_stick = { keys: { s0: hopS(0, 0), d0: hopS(0, 1), a1: hopA(0.3), l1: hopS(0.6, 1, 1), a0: hopA(0.3), l0: hopS(0, 1, 1) },
  seq: [['s0', 0.6, '單腳站，膝蓋微彎'], ['d0', 0.28, '往前跳'], ['a1', 0.3, ''], ['l1', 0.5, '屁股往後坐，膝蓋對腳尖'], ['l1', 1.6, '停住 2 秒不晃'], ['l1', 0.28, '再跳回原位'],
    ['a0', 0.3, ''], ['l0', 0.5, '一樣停穩'], ['l0', 1.4, ''], ['s0', 0.5, '']], cam: { yaw: 75 } };
const spl = (L) => stand({ root: { pos: [0, 0.58, 0.02], pitch: 6 }, leg: L ? { L: foot('L', 0.11, 0.38, { yaw: 4 }), R: foot('R', -0.11, -0.42, { pitch: -55, poleY: -1 }) } : { R: foot('R', -0.11, 0.38, { yaw: 4 }), L: foot('L', 0.11, -0.42, { pitch: -55, poleY: -1 }) },
  arm: L ? { L: arm([-30, 10, 0], 20, 60), R: arm([40, 10, 0], 60, 60) } : { R: arm([-30, 10, 0], 20, 60), L: arm([40, 10, 0], 60, 60) } });
const splA = (L) => stand({ root: { pos: [0, 1.06, 0.0], pitch: 2 }, leg: { L: foot('L', 0.11, L ? 0.15 : -0.12, { lift: 0.28, pitch: -40, poleY: -0.3 }), R: foot('R', -0.11, L ? -0.12 : 0.15, { lift: 0.28, pitch: -40, poleY: -0.3 }) }, arm: both(arm([10, 12, 0], 40, 60)) });
A.pw_split_jump = { keys: { a: spl(1), b: splA(1), c: spl(0), d: splA(0) },
  seq: [['a', 0.5, '弓箭步蹲低'], ['b', 0.35, '跳起來空中換腳'], ['c', 0.5, '軟著地'], ['d', 0.35, ''], ['a', 0.1, '']], cam: { yaw: 70 } };
// 側向跳：右腳往左跳、左腳落地停 1 秒；再跳回右邊
const skL = (x, S) => { const sg = S === 'L' ? 1 : -1; return stand({ root: { pos: [x - sg * 0.02, 0.73, -0.06], pitch: 28, roll: -sg * 4 }, spine: { flex: 8, side: sg * 4 }, neck: { flex: -18 },
  leg: S === 'L' ? { L: foot('L', x + 0.03, 0, { yaw: 10, kneeOut: 0.2 }), R: foot('R', x - 0.05, -0.32, { lift: 0.12, pitch: -40, poleY: -1 }) } : { R: foot('R', x - 0.03, 0, { yaw: 10, kneeOut: 0.2 }), L: foot('L', x + 0.05, -0.32, { lift: 0.12, pitch: -40, poleY: -1 }) },
  arm: S === 'L' ? { L: arm([-20, 20, 0], 30, 60), R: arm([50, 10, 0], 50, 60) } : { R: arm([-20, 20, 0], 30, 60), L: arm([50, 10, 0], 50, 60) } }); };
const skA = () => stand({ root: { pos: [0, 0.98, -0.04], pitch: 14 }, leg: { L: foot('L', 0.14, -0.05, { lift: 0.16, pitch: -35 }), R: foot('R', -0.14, -0.05, { lift: 0.16, pitch: -35 }) }, arm: both(arm([30, 25, 0], 40, 60)) });
A.pw_skater = { keys: { r: skL(-0.45, 'R'), m: skA(), l: skL(0.45, 'L') },
  seq: [['r', 1, '右腳落地停穩 1 秒'], ['r', 0.25, '往左蹬'], ['m', 0.3, ''], ['l', 1, '左腳落地停穩'], ['l', 0.25, '再蹬回來'], ['m', 0.3, '']], cam: { yaw: 15, pitch: 6 } };
// ---------- 肩外旋（彈力帶在兩手間）----------
const er = (k) => stand({ arm: { L: arm([0, 4, -20 + k * 85], 90, 0), R: arm([0, 4, -20 + k * 85], 90, 0) }, grip: G2 });
A.st_er = { keys: { a: er(0), b: er(1) }, seq: [['a', 1, '手肘貼身體，彎 90 度'], ['b', 0.6, '前臂往外旋開'], ['b', 2, '慢慢放回'], ['a', 0.4, '']],
  props: G => [P.tube([P.handFrame(G, 'L').c, P.handFrame(G, 'R').c], 0.008, P.MAT.band)], cam: { yaw: 20, pitch: 12 } };
// ---------- 前臂：坐著，前臂放大腿上，啞鈴做腕屈伸 ----------
const fa = (k) => ({ root: { pos: [0, 0.59, -0.04], pitch: 26 }, spine: { flex: 6 }, neck: { flex: -14 }, leg: legs(0.17, 0.38, { yaw: 10, poleY: 0.4 }),
  arm: { L: arm([40, 6, 0], 70, 60), R: { ik: [-0.16, 0.6, 0.44], pole: [-0.3, -1, -0.3], hand: { fwd: [0, -Math.sin(k * 0.9), Math.cos(k * 0.9)], palm: [0, Math.cos(k * 0.9), Math.sin(k * 0.9)] } } }, grip: { L: 0.3, R: 0.85 } });
A.st_forearm = { keys: { a: fa(-0.7), b: fa(0.9) }, seq: [['a', 1, '手腕往上捲'], ['b', 0.3, ''], ['b', 1.5, '慢慢放下'], ['a', 0.3, '']],
  props: G => [P.dumbbell(G, 'R', { len: 0.06, plate: 0.045, pw: 0.03 }), P.chair([0, 0, -0.1], 0)], cam: { yaw: -55, pitch: 18 } };
module.exports = A;
