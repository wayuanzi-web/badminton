// 暖身、收操拆出來的小動作（src/data-parts.js 裡 mv_ 開頭的代碼），每個動作一支短片
const { AY, HIP, foot, legs } = require('./lib.cjs');
const P = require('./props.cjs');
const { solve, V, Q, B, IDX, J, restLen } = require('./pose.cjs');
const { total } = require('./anim.cjs');
const X3 = require('./acts3.cjs');
const A = {};
const D = Math.PI / 180, TAU = 2 * Math.PI, sin = Math.sin, cos = Math.cos;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// pron：正＝掌心朝內（旋前）。pose.cjs 的正負號相反，這裡換過來
const arm = (sh, el, pron) => ({ sh, el, pron: -(pron == null ? 70 : pron) });
const both = (a, b) => ({ L: a, R: b || a });
// 內插時兩個姿勢的欄位要一樣，不然少的那一邊會在最後一格跳一下
const full = p => { p.root = Object.assign({ pitch: 0 }, p.root.rots ? {} : { yaw: 0, roll: 0 }, p.root); for (const k of ['spine', 'neck']) p[k] = Object.assign({ flex: 0, twist: 0, side: 0 }, p[k]); return p; };
const base = (o) => full(Object.assign({ hinge: 1, root: { pos: [0, HIP - 0.006, -0.02], pitch: 0 }, spine: { flex: 0 }, neck: { flex: 0 }, leg: legs(0.1, 0, { yaw: 8 }), arm: both(arm([0, 6, 0], 8, 70)), grip: { L: 0.2, R: 0.2 } }, o || {}));
const THIGH = restLen('thighL'), SHIN = restLen('shinL'), UARM = restLen('uarmL'), FARM = V.len(V.sub(J.wristL, J.elbowL));
// 依時間算姿勢的動作（繞圈、擺動、跑步）：f(秒) → 姿勢；seq 只放時間和提示字
function proc(f, seq, o) { const a = Object.assign({ keys: { a: f(0) }, seq: seq.map(s => ['a', s[0], s[1] || '', 'lin']) }, o || {}); const tot = total(a);
  a.mod = (p, sec) => f(((sec % tot) + tot) % tot); return a; }
// 骨頭頭端在這個姿勢下的位置
const at = (pose, bone) => solve(pose).h[IDX[bone]];
// 移動骨盆，讓某個關節落在指定位置（mask：哪幾個方向要對齊）
function pin(pose, bone, target, mask) { mask = mask || [1, 1, 1]; for (let k = 0; k < 4; k++) { const h = at(pose, bone), d = V.sub(target, h); pose.root.pos = pose.root.pos.map((x, i) => x + d[i] * mask[i]); } return pose; }
// 腳：給腳掌前端（蹠趾關節）的位置，腳跟抬起或腳踝轉動時腳尖不會滑
function footToe(S, x, z, o) { o = o || {}; const sg = S === 'L' ? 1 : -1, yaw = (o.yaw == null ? 8 : o.yaw) * sg, pitch = o.pitch || 0, roll = o.roll || 0;
  const q = Q.mul(Q.axis([0, 1, 0], yaw), Q.mul(Q.axis([1, 0, 0], -pitch), Q.axis([0, 0, 1], roll * sg)));
  const t = [x, J['toe' + S][1] + (o.lift || 0), z], ik = V.sub(t, Q.rot(q, V.sub(J['toe' + S], J['ankle' + S])));
  return { ik, pole: o.pole || [sin(yaw * D) + sg * (o.kneeOut || 0.12), o.poleY || 0, cos(yaw * D)], foot: { yaw, pitch, roll }, toes: o.toes }; }
// 手叉腰（跟著骨盆動）
const hipHand = (S) => { const sg = S === 'L' ? 1 : -1; return { rel: 'pelvis', ik: [sg * 0.212, 0.985, -0.035], pole: [sg, 0.1, -0.55], hand: { fwd: [-sg * 0.25, -0.35, 0.9], palm: [-sg, -0.1, -0.25] } }; };
const HIPS = { L: hipHand('L'), R: hipHand('R') };
// 牆：平面在 at 位置、法向 n，不參與取景
const WALL = { c: [0.86, 0.87, 0.89], s: 0.03, sp: 10, amb: 0.8, ao: 0.2, wall: 1 };
function wall(c, ax, az, h) { const o = P.mk(); P.box([c[0], h / 2, c[2]], ax, [0, h / 2, 0], az, o); return P.fin(o, WALL, { noFrame: true }); }

// 左右鏡像
const mx = v => v && [-v[0], v[1], v[2]];
function mirror(p) { const o = JSON.parse(JSON.stringify(p)), r = o.root; r.pos = mx(r.pos); r.yaw = -(r.yaw || 0); r.roll = -(r.roll || 0);
  for (const k of ['spine', 'neck']) if (o[k]) { o[k].twist = -(o[k].twist || 0); o[k].side = -(o[k].side || 0); }
  for (const k of ['leg', 'arm', 'grip']) if (o[k]) o[k] = { L: o[k].R, R: o[k].L };
  for (const S of ['L', 'R']) { const l = o.leg[S], a = o.arm[S]; if (l.ik) { l.ik = mx(l.ik); l.pole = mx(l.pole); } if (l.foot) l.foot.yaw = -(l.foot.yaw || 0);
    if (a.ik) { a.ik = mx(a.ik); a.pole = mx(a.pole); } if (a.hand) a.hand = { fwd: mx(a.hand.fwd), palm: mx(a.hand.palm) }; }
  return o; }
// 整個人平移（世界座標的目標一起動）：往前走的動作讓鏡頭跟著人，影片首尾才接得起來
function shift(p, d) { const o = JSON.parse(JSON.stringify(p)); o.root.pos = V.add(o.root.pos, d);
  for (const S of ['L', 'R']) { if (o.leg[S].ik) o.leg[S].ik = V.add(o.leg[S].ik, d); if (o.arm[S].ik && !o.arm[S].rel) o.arm[S].ik = V.add(o.arm[S].ik, d); } return o; }
// 地上的小圓點跟著往後退，看得出在前進；gap 要能整除一輪前進的距離
const dots = (z, gap) => { const o = []; for (let i = -9; i <= 9; i++) for (const x of [-0.42, 0.42]) o.push({ x, z: i * gap - ((z % gap) + gap) % gap, r: 0.032 }); return o; };
// 手的世界座標目標 → 寫成跟著胸口動的座標，才能和垂手姿勢內插
function toRel(pose, ik, pole, hand) { const G = solve(pose), i = IDX.spC, q = Q.conj(G.q[i]); const r = v => Q.rot(q, v);
  return { rel: 'spC', ik: V.add(B[i].head, r(V.sub(ik, G.h[i]))), pole: r(pole), hand: { fwd: r(hand.fwd), palm: r(hand.palm) } }; }
// 自然垂手（z：前後擺的位置）
const hangR = (S, z) => { const sg = S === 'L' ? 1 : -1; z = z || 0; return { rel: 'spC', ik: [sg * 0.25, 0.885 + z * z * 0.6, 0.03 + z], pole: [sg * 0.25, -0.1, -1], hand: { fwd: [-sg * 0.05, -1, 0.25 + z * 1.5], palm: [-sg, 0, -0.15] } }; };
/* 步態：每隻腳的著地時間、位置，中間自動擺動。c：[{a, b, x, z, yaw}]（a 著地、b 離地，秒），一輪 T 秒前進 d=[dx, dz]
   o：lift 抬腳高度、pin/pout 著地和離地時的腳掌角度、knee 膝蓋朝向 */
function footAt(S, c, T, d, t, o) { const n = c.length; const get = k => { const m = Math.floor(k / n), e = c[k - m * n]; return { a: e.a + m * T, b: e.b + m * T, x: e.x + m * d[0], z: e.z + m * d[1], yaw: e.yaw == null ? 8 : e.yaw, lift: e.lift, pin: e.pin, pout: e.pout, bz: e.bz }; };
  let k = -n; while (get(k + 1).a <= t) k++; const p = get(k), q = get(k + 1), pin_ = p.pin == null ? o.pin : p.pin, po = p.pout == null ? o.pout : p.pout, qi = q.pin == null ? o.pin : q.pin;
  const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  if (t <= p.b) { const u = (t - p.a) / (p.b - p.a), fl = o.flat == null ? pin_ : o.flat; const pt = u < 0.25 ? pin_ + (fl - pin_) * sm(u / 0.25) : fl + (po - fl) * sm((u - 0.4) / 0.6); return footToe(S, p.x, p.z, { yaw: p.yaw, pitch: pt, kneeOut: o.kneeOut, poleY: o.poleY }); }
  const u = (t - p.b) / (q.a - p.b), e = sm(u) * 0.75 + u * 0.25, L = q.lift == null ? o.lift : q.lift, up = Math.pow(Math.sin(Math.PI * Math.pow(u, o.skew || 0.8)), o.sharp || 1);
  const pm = o.pmid == null ? po : o.pmid, pt = u < 0.45 ? po + (pm - po) * sm(u / 0.45) : pm + (qi - pm) * sm((u - 0.45) / 0.55);
  return footToe(S, p.x + (q.x - p.x) * e, p.z + (q.z - p.z) * e + (q.bz || 0) * up, { yaw: p.yaw + (q.yaw - p.yaw) * e, pitch: pt, lift: L * up, kneeOut: o.kneeOut, poleY: o.poleY }); }
// 步伐清單 → 每隻腳的著地時間：{S, t0 離地, t1 著地, x, z, yaw}
function plan(steps, T, d) { d = d || [0, 0]; const c = { L: [], R: [] }; for (const S of ['L', 'R']) { const l = steps.filter(s => s.S === S); l.forEach((s, i) => { const n = l[i + 1]; c[S].push(Object.assign({}, s, { a: s.t1, b: n ? n.t0 : l[0].t0 + T })); }); } return c; }
// 兩腳中點（前後時間平均過），骨盆跟著它走
function midFeet(c, T, d, t, o, w) { let x = 0, z = 0, n = 0; for (let i = -8; i <= 8; i++) { const k = 9 - Math.abs(i); for (const S of ['L', 'R']) { const f = footAt(S, c[S], T, d, t + i / 8 * (w || 0.22), o); x += f.ik[0] * k; z += f.ik[2] * k; n += k; } } return [x / n, z / n]; }
// 跑步的擺動腿：用大腿、膝蓋角度內插。nodes：[[u, 大腿往前的角度, 膝蓋彎曲, 腳踝], …]；hip(t) → 髖關節位置
function runLeg(S, c, T, d, t, o, hip, nodes) { const n = c.length; let k = -n; const get = k => { const m = Math.floor(k / n), e = c[k - m * n]; return { a: e.a + m * T, b: e.b + m * T, nodes: e.nodes }; }; while (get(k + 1).a <= t) k++; const p = get(k), q = get(k + 1);
  if (t <= p.b) return footAt(S, c, T, d, t, o);
  const ang = tt => { const f = footAt(S, c, T, d, tt, o), h = hip(tt, S), y = f.ik[1] - h[1], z = f.ik[2] - h[2], L = Math.min(THIGH + SHIN - 1e-4, Math.hypot(y, z)), kn = 180 - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - L * L) / (2 * THIGH * SHIN), -1, 1)) / D;
    const th = Math.atan2(z, -y) / D + Math.acos(clamp((THIGH * THIGH + L * L - SHIN * SHIN) / (2 * THIGH * L), -1, 1)) / D; return [th, kn, f.foot.pitch - (th - kn), f.ik[0] - h[0], f.foot.yaw]; };
  const A0 = ang(p.b), A1 = ang(q.a), u = (t - p.b) / (q.a - p.b), N = [[0, ...A0], ...(q.nodes || nodes).map(m => [m[0], m[1], m[2], m[3], A0[3] + (A1[3] - A0[3]) * m[0], A0[4] + (A1[4] - A0[4]) * m[0]]), [1, ...A1]];
  let i = 0; while (i < N.length - 2 && u > N[i + 1][0]) i++; const a = N[i], b = N[i + 1], w = b[0] - a[0], x = (u - a[0]) / w;
  const v = [1, 2, 3, 4, 5].map(j => { const sl = m => (m <= 0 || m >= N.length - 1) ? 0 : (N[m + 1][j] - N[m][j]) * (N[m][j] - N[m - 1][j]) <= 0 ? 0 : (N[m + 1][j] - N[m - 1][j]) / (N[m + 1][0] - N[m - 1][0]);
    const s0 = i === 0 ? 0.45 * (N[1][j] - N[0][j]) / N[1][0] : sl(i), s1 = i + 1 === N.length - 1 ? 0.6 * (b[j] - a[j]) / w : sl(i + 1), x2 = x * x, x3 = x2 * x; return a[j] * (2 * x3 - 3 * x2 + 1) + b[j] * (3 * x2 - 2 * x3) + s0 * w * (x3 - 2 * x2 + x) + s1 * w * (x3 - x2); });
  const h = hip(t, S), th = v[0] * D, sn = (v[0] - v[1]) * D, ik = [h[0] + v[3], h[1] - THIGH * cos(th) - SHIN * cos(sn), h[2] + THIGH * sin(th) + SHIN * sin(sn)];
  const fp = v[0] - v[1] + v[2], we = clamp(Math.max(1 - u / 0.2, 1 - (1 - u) / 0.2), 0, 1), fq = Q.axis([1, 0, 0], -fp), low = ik[1] + Math.min(Q.rot(fq, V.sub(J.toeL, J.ankleL))[1], Q.rot(fq, V.sub(V.lerp(J.toeTipL, J.toeL, we), J.ankleL))[1] - 0.008 * (1 - we)) - J.toeL[1] - 0.01 * sin(Math.PI * u);
  if (low < 0) ik[1] -= low;   // 腳尖不能低於地面
  return { ik, pole: [v[3] * 0.2, sin(th + 0.0) * 1, cos(th)], foot: { yaw: v[4], pitch: fp, roll: 0 }, toes: clamp(-fp, 0, 60) * we }; }

// ---------- 腳踝繞圈：右腳尖點地，腳跟繞圈 ----------
A.mv_ankle = proc(t => { const a = t / 1.6 * TAU;
  return base({ root: { pos: [0.07, HIP - 0.012, -0.02], pitch: 0 }, leg: { L: foot('L', 0.085, 0, { yaw: 8 }), R: footToe('R', -0.2, 0.08, { yaw: 14 + 16 * cos(a), pitch: -56 + 16 * sin(a), roll: 26 * cos(a), kneeOut: 0.3 + 0.3 * cos(a) }) }, arm: HIPS }); },
  [[1.6, '腳尖點地，腳踝慢慢繞圈'], [1.6, '']], { cam: { yaw: -125, pitch: 8 }, hi: { gastro: 1, soleus: 1, achilles: 1, tib: 0.5 } });
// ---------- 膝蓋繞圈：雙手扶膝，兩膝一起繞 ----------
A.mv_knee = proc(t => { const a = t / 2.2 * TAU, dx = 0.085 * cos(a), dz = 0.19 + 0.075 * sin(a), pz = -0.12 + 0.02 * sin(a), px = 0.25 * dx;
  const K = {}, lg = {}; let y = 0;
  for (const S of ['L', 'R']) { const sg = S === 'L' ? 1 : -1, an = [sg * 0.087, AY, 0]; K[S] = [an[0] + dx, AY + Math.sqrt(SHIN * SHIN - dx * dx - dz * dz), dz];
    y = K[S][1] + Math.sqrt(THIGH * THIGH - (dx - px) ** 2 - (dz - pz) ** 2); lg[S] = Object.assign(foot(S, an[0], 0, { yaw: 4 }), { pole: V.sub(K[S], V.lerp([sg * 0.087 + px, y, pz], an, 0.5)) }); }
  const hd = S => { const sg = S === 'L' ? 1 : -1; return { ik: V.add(K[S], [sg * 0.02, 0.115, 0.01]), pole: [sg * 0.8, 0.1, -0.5], hand: { fwd: [-sg * 0.15, -0.75, 0.6], palm: [0, -0.6, -0.8] } }; };
  return base({ root: { pos: [px, y, pz], pitch: 52 }, spine: { flex: 14 }, neck: { flex: -34 }, leg: lg, arm: { L: hd('L'), R: hd('R') }, grip: { L: 0.2, R: 0.2 } }); },
  [[2.2, '雙手扶膝，膝蓋一起慢慢繞圈'], [2.2, '']], { cam: { yaw: 35, pitch: 12 }, hi: { quad: 1, gastro: 0.5, soleus: 0.5 } });
// ---------- 髖部繞圈：右膝抬起，從前面往外打開再放下 ----------
A.mv_hip = proc(t => { // u：抬起 → 打開 → 放下
  const s = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const up = s(t / 0.7) * (1 - s((t - 1.6) / 0.75)), open = s((t - 0.65) / 0.85) * (1 - s((t - 2.0) / 0.45));
  const el = (-84 + 82 * up) * D, ph = (6 + 66 * open) * D, dir = [-sin(ph) * cos(el), sin(el), cos(ph) * cos(el)];
  const o = base({ root: { pos: [0.055 * Math.min(1, up * 1.6) + 0.02, HIP - 0.012, -0.02], pitch: 0, roll: -3 * up }, spine: { side: -2 * up }, arm: HIPS, leg: { L: foot('L', 0.087, 0, { yaw: 8 }), R: foot('R', -0.1, 0) } });
  const h = at(o, 'thighR'), k = V.add(h, V.mul(dir, THIGH)), sw = 0.1 * up * (1 - open), an = V.add(k, V.mul(V.norm([0, -1, -0.12 - sw]), SHIN));
  const flat = 1 - clamp(up * 4, 0, 1);
  o.leg.R = { ik: [an[0], Math.max(an[1], AY), an[2]], pole: V.norm(V.add(dir, [0, 0, 0.05])), foot: { yaw: -(8 + 50 * open), pitch: -18 * (1 - flat), roll: 0 } };
  if (up < 0.02) o.leg.R = Object.assign(foot('R', an[0], an[2]), {});
  return o; },
  [[0.7, '抬起膝蓋'], [0.95, '往外打開'], [0.75, '慢慢放下'], [0.3, '']], { cam: { yaw: 0, pitch: 8 }, hi: { iliopsoas: 1, gmed: 1, adductors: 1, quad: 0.5 } });
// ---------- 腰部繞圈 ----------
A.mv_waist = proc(t => { const a = t / 2.4 * TAU, dx = 0.1 * cos(a), dz = 0.085 * sin(a);
  return base({ root: { pos: [dx, HIP - 0.035, -0.02 + dz], pitch: -dz / 0.62 / D * 1.0 + 3, roll: dx / 0.62 / D }, spine: { flex: -dz * 40, side: dx * 60 }, neck: { flex: dz * 90, side: -dx * 60 }, leg: legs(0.17, 0, { yaw: 12, kneeOut: 0.15 }), arm: HIPS }); },
  [[2.4, '雙手叉腰，腰慢慢繞圈'], [2.4, '']], { cam: { yaw: 25, pitch: 10 }, hi: { oblique: 1, abs: 0.5, erector: 1 } });
// ---------- 手肘和手腕繞圈 ----------
A.mv_elbow = proc(t => { const a = t / 1.2 * TAU;
  const one = S => { const sg = S === 'L' ? 1 : -1, sh = J['shoulder' + S], E = V.add(sh, V.mul(V.norm([sg * 0.45, -1, 0.45]), UARM));
    const cone = (ang, half) => { const ax = V.norm([sg * 0.22, 0.35, 1]), u = V.norm(V.cross([0, 1, 0], ax)), v = V.cross(ax, u); return V.norm(V.add(V.mul(ax, cos(half * D)), V.mul(V.add(V.mul(u, cos(ang) * sg), V.mul(v, sin(ang))), sin(half * D)))); };
    const f = cone(a, 32), W = V.add(E, V.mul(f, FARM)), h = cone(a + 0.6, 56);
    return { rel: 'spC', ik: W, pole: V.sub(E, V.lerp(sh, W, 0.5)), hand: { fwd: h, palm: [-sg * 0.5, -1, 0.2] } }; };
  return base({ arm: { L: one('L'), R: one('R') }, grip: { L: 0.55, R: 0.55 } }); },
  [[1.2, '手肘彎著，前臂和手腕一起繞圈'], [1.2, '']], { cam: { yaw: 25, pitch: 8 }, hi: { forearm_flex: 1, forearm_ext: 1, biceps: 0.5 } });
// ---------- 腿前後擺：右腳前後擺，手扶牆 ----------
A.mv_leg_fb = proc(t => { const a = t / 1.7 * TAU, s = sin(a), fl = 14 + 42 * s;
  return base({ root: { pos: [0.075, HIP - 0.008, -0.02], pitch: -3 * s, roll: -5 }, spine: { flex: 3 * s, side: -5 }, leg: { L: foot('L', 0.085, 0, { yaw: 8 }), R: { hip: [fl, 3, 0], knee: 20 - 12 * s, ank: [-8, 0] } },
    arm: { L: hipHand('L'), R: arm([14 - 22 * s, 10, 0], 14, 70) } }); },
  [[1.7, '站穩，一腳放鬆前後擺'], [1.7, '上身不要跟著晃']], { cam: { yaw: -62, pitch: 8 }, hi: { ham: 1, iliopsoas: 1, quad: 1, gmax: 0.5 } });
// ---------- 腿左右擺：面向牆，手扶牆，右腳在身體前面左右擺 ----------
A.mv_leg_lr = proc(t => { const a = t / 1.7 * TAU, s = sin(a), ab = 6 + 32 * s;
  const w = S => { const sg = S === 'L' ? 1 : -1; return { ik: [sg * 0.2, 1.3, 0.545], pole: [sg * 0.5, -1, -0.2], hand: { fwd: [0, 1, 0.1], palm: [0, 0, 1] } }; };
  return base({ root: { pos: [0.06, HIP - 0.01, 0.0], pitch: 6, roll: -5 - 2 * s }, spine: { side: -5 - 2 * s }, neck: { flex: -4 }, leg: { L: foot('L', 0.085, 0, { yaw: 8 }), R: { hip: [24, ab, 0], knee: 8, ank: [-5, 0] } }, arm: { L: w('L'), R: w('R') }, grip: { L: 0.05, R: 0.05 } }); },
  [[1.7, '手扶牆站穩，一腳左右擺'], [1.7, '腿從身體前面擺過去']], { cam: { yaw: 158, pitch: 10 }, hi: { adductors: 1, gmed: 1, gmax: 0.5 }, props: () => [wall([0, 0, 0.63], [1.0, 0, 0], [0, 0, 0.05], 2.3)] });
// ---------- 抱膝走 ----------
{ const st = 0.52;
  const plant = base({ root: { pos: [0.02, HIP - 0.045, -0.2], pitch: 2 }, leg: { L: foot('L', 0.09, 0, { yaw: 6 }), R: footToe('R', -0.12, -st + 0.1, { yaw: 6, pitch: -32 }) } });
  plant.arm = { L: hangR('L', -0.1), R: hangR('R', 0.12) };
  const hug = base({ root: { pos: [0.07, HIP - 0.012, -0.02], pitch: -2 }, neck: { flex: 4 }, leg: { L: foot('L', 0.088, 0, { yaw: 6 }), R: foot('R', -0.1, 0) } });
  const h = at(hug, 'thighR'), dir = d => [0.04, sin(d * D), cos(d * D)], K = V.add(h, V.mul(dir(38), THIGH)), An = V.add(K, V.mul(dir(-94), SHIN));
  hug.leg.R = { ik: An, pole: [0, 0.6, 1], foot: { yaw: -4, pitch: -12, roll: 0 } };
  const c = V.add(V.lerp(K, An, 0.2), [0, 0, 0.055]);
  hug.arm = {}; for (const S of ['L', 'R']) { const sg = S === 'L' ? 1 : -1; hug.arm[S] = toRel(hug, V.add(c, [sg * 0.085, S === 'L' ? 0.0 : -0.05, 0.015]), [sg * 1, -0.7, -0.3], { fwd: [-sg, 0, 0.0], palm: [-sg * 0.25, 0, -1] }); }
  hug.grip = { L: 0.35, R: 0.35 };
  const plant2 = shift(mirror(plant), [0, 0, st]), hug2 = shift(mirror(hug), [0, 0, st]), plant3 = shift(plant, [0, 0, 2 * st]);
  A.mv_knee_hug = { keys: { a: plant, b: hug, c: plant2, d: hug2, e: plant3 }, seq: [['a', 0.6, '走一步，抱起膝蓋'], ['b', 0.45, '雙手把膝蓋抱向胸口'], ['b', 0.65, '放下，往前踩'], ['c', 0.6, '換另一腳'], ['d', 0.45, ''], ['d', 0.65, ''], ['e', 0, '']],
    mod(p) { this._z = p.root.pos[2]; return shift(p, [0, 0, -p.root.pos[2]]); }, cam: { yaw: 58, pitch: 8 }, hi: { gmax: 1, ham: 0.5, gastro: 0.5 } };
  A.mv_knee_hug.marks = s => { const r = require('./anim.cjs').at(A.mv_knee_hug, s); return dots(r.pose.root.pos[2], st); }; }
// ---------- 後踢臀 ----------
{ const T = 0.6, v = 1.1, d = v * T, c = { L: [{ a: 0, b: 0.2, x: 0.105, z: 0.2, yaw: 5 }], R: [{ a: T / 2, b: T / 2 + 0.2, x: -0.105, z: 0.2 + d / 2, yaw: 5 }] }, o = { pin: -12, pout: -42, flat: -8, kneeOut: 0.05 };
  const nodes = [[0.42, -2, 146, -30], [0.72, 20, 84, -15]];
  const root = t => ({ pos: [0.012 * sin(t / T * TAU + 0.35), HIP - 0.035 - 0.022 * cos(2 * t / T * TAU - 1.9), v * t], pitch: 7 }), hip = (t, S) => at({ root: root(t) }, 'thigh' + S);
  const run = t => { const s = sin(t / T * TAU + 0.35);
    return shift(base({ root: root(t), spine: { twist: 5 * s }, neck: { flex: -4 }, leg: { L: runLeg('L', c.L, T, [0, d], t, o, hip, nodes), R: runLeg('R', c.R, T, [0, d], t, o, hip, nodes) },
      arm: { L: arm([4 - 26 * s, 8, 0], 85, 80), R: arm([4 + 26 * s, 8, 0], 85, 80) }, grip: { L: 0.6, R: 0.6 } }), [0, 0, -v * t]); };
  A.mv_butt_kick = proc(run, [[T, '小跑步，腳跟踢向臀部'], [T, '']], { cam: { yaw: 66, pitch: 7 }, hi: { ham: 1, quad: 0.5, gastro: 0.5 }, marks: s => dots(v * s, d / 2) }); }
// ---------- 毛毛蟲走 ----------
{ const D0 = 0.86, T = 6.6, HZ = 0.41, sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, WY = 0.04;
  const HS = [['R', 1.3, 0.22], ['L', 1.6, 0.43], ['R', 1.9, 0.65], ['L', 2.2, D0], ['R', 2.5, D0]], FS = [['L', 3.3, 0.13], ['R', 3.5, 0.26], ['L', 3.7, 0.39], ['R', 3.9, 0.52], ['L', 4.1, 0.65], ['R', 4.3, 0.77], ['L', 4.48, D0], ['R', 4.64, D0]];
  const walk = (list, S, t, dur) => { let z = 0, h = 0; for (const s of list) if (s[0] === S && t > s[1]) { const u = (t - s[1]) / dur, z0 = z; z = z0 + (s[2] - z0) * sm(u); h = u < 1 ? sin(Math.PI * u) : 0; } return [z, h]; };
  const hand = (S, x, y, z, k) => { const sg = S === 'L' ? 1 : -1; return { ik: [sg * x, y, z], pole: [sg * 0.35, 0.2 * k, -1], hand: { fwd: [0, -1 + 1.25 * k, 0.25 + 0.75 * k], palm: [-sg * (1 - k), -k, -0.2 * (1 - k) + 0.25 * k] } }; };
  const floor = t => { const lg = {}, ar = {}, hz = {}, fz = {}; for (const S of ['L', 'R']) { hz[S] = walk(HS, S, t, 0.28); fz[S] = walk(FS, S, t, 0.24); }
    const d = (hz.L[0] + hz.R[0] - fz.L[0] - fz.R[0]) / 2, u = clamp(d / D0, 0, 1), al = -5 + 74 * Math.pow(u, 1.15), ank = {}, ft = {};
    for (const S of ['L', 'R']) { const sg = S === 'L' ? 1 : -1; ft[S] = footToe(S, sg * 0.13, 0.1 + fz[S][0], { yaw: 4, pitch: -Math.max(0, al - 14) * 0.95, lift: fz[S][1] * 0.05, pole: [sg * 0.05, -sin(al * D) - 0.05, cos(al * D)] });
      ar[S] = hand(S, 0.19, WY + 0.05 * hz[S][1], HZ + 0.1 + hz[S][0], 1); }
    const az = (ft.L.ik[2] + ft.R.ik[2]) / 2, ay = Math.min(ft.L.ik[1], ft.R.ik[1]), df = Math.abs(ft.L.ik[2] - ft.R.ik[2]), r = THIGH + SHIN - 0.02 - df * 0.5 * sin(Math.abs(al) * D) - df * df * 0.3 - 0.02 * (1 - u);
    const W = [0, WY, HZ + 0.1 + (hz.L[0] + hz.R[0]) / 2], o = base({ root: { pos: [0, ay + r * cos(al * D), az + r * sin(al * D)], pitch: 90 }, spine: { flex: 42 * (1 - u) }, neck: { flex: 12 - 30 * u }, leg: ft, arm: ar, grip: { L: -0.15, R: -0.15 } });
    const dist = p => { o.root.pitch = p; const g = solve(o), a = g.h[IDX.uarmL], b = g.h[IDX.uarmR]; return Math.hypot((a[1] + b[1]) / 2 - W[1], (a[2] + b[2]) / 2 - W[2]); };
    let hi = 60, best = 1e9; for (let p = 60; p <= 170; p += 4) { const q = dist(p); if (q < best) { best = q; hi = p; } } let lo = hi - 80; const tg = 0.512 - 0.06 * Math.abs(hz.L[0] - hz.R[0]);
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (dist(m) > tg) lo = m; else hi = m; } dist((lo + hi) / 2); return o; };
  const stand_ = z => base({ root: { pos: [0, HIP - 0.008, z - 0.0], pitch: 0 }, leg: { L: footToe('L', 0.13, z + 0.1, { yaw: 4, pole: [0.05, 0, 1] }), R: footToe('R', -0.13, z + 0.1, { yaw: 4, pole: [-0.05, 0, 1] }) }, arm: { L: hand('L', 0.25, 0.89, z + 0.05, 0), R: hand('R', 0.25, 0.89, z + 0.05, 0) }, grip: { L: 0.05, R: 0.05 } });
  const { lerp } = require('./anim.cjs');
  const a0 = armQ(stand_(0)), a1 = armQ(floor(0), a0), b0 = armQ(stand_(D0)), b1 = armQ(floor(4.9), b0);
  const f = t => t < 0.3 ? a0 : t < 1.28 ? lerp(a0, a1, sm((t - 0.3) / 0.95)) : t < 4.9 ? floor(t) : lerp(b1, b0, sm((t - 4.92) / 1.15));
  A.mv_inchworm = proc(t => { const p = f(t); return shift(p, [0, 0, -p.root.pos[2]]); }, [[0.3, '彎腰，手撐地'], [1.0, ''], [1.5, '手往前走'], [0.6, '走到平板，肚子收緊'], [1.45, '把腳走回來'], [1.75, '站直']],
    { cam: { yaw: 66, pitch: 10 }, hi: { ham: 1, abs: 0.5, delt: 0.5, gastro: 0.5, pec: 0.5 }, marks: s => dots(f(((s % T) + T) % T).root.pos[2], D0 / 2) }); }
// ---------- 小碎步 ----------
{ const T = 4 / 15, c = { L: [{ a: 0, b: 0.155, x: 0.19, z: 0.08, yaw: 10 }], R: [{ a: T / 2, b: T / 2 + 0.155, x: -0.19, z: 0.08, yaw: 10 }] }, o = { lift: 0.055, pin: -20, pout: -24, flat: -16, pmid: -28, kneeOut: 0.28 };
  A.mv_fast_feet = proc(t => { const s = sin(t / T * TAU); return base({ root: { pos: [0.012 * s, 0.775 + 0.006 * cos(2 * t / T * TAU), -0.05], pitch: 20 }, spine: { flex: 6 }, neck: { flex: -16 }, leg: { L: footAt('L', c.L, T, [0, 0], t, o), R: footAt('R', c.R, T, [0, 0], t, o) },
      arm: { L: arm([32 - 9 * s, 14, 0], 82, 75), R: arm([32 + 9 * s, 14, 0], 82, 75) }, grip: { L: 0.5, R: 0.5 } }); },
    [[T * 2, '前腳掌著地，越快越好'], [T * 2, '膝蓋微彎，重心放低']], { cam: { yaw: 40, pitch: 8 }, hi: { gastro: 1, soleus: 1, quad: 1, gmed: 0.5 } }); }
// ---------- 側併步：往左併三步，再往右併三步 ----------
{ const st = [], W = 0.23, X = 0.36, half = 1.65; for (const g of [1, -1]) for (let i = 0; i < 3; i++) { const t0 = (g > 0 ? 0 : half) + 0.12 + i * 0.44, c = g * (-1.5 + i + 1) * X, a = g > 0 ? 'L' : 'R', b = g > 0 ? 'R' : 'L';
    st.push({ S: a, t0, t1: t0 + 0.2, x: c + g * (W + 0.05), z: 0.08, yaw: 14 }, { S: b, t0: t0 + 0.2, t1: t0 + 0.4, x: c - g * (i < 2 ? W - 0.09 : W), z: 0.08, yaw: 14 }); }
  st.sort((a, b) => a.t0 - b.t0); const T = 2 * half, c = plan(st, T), o = { lift: 0.045, pin: -6, pout: -20, flat: -5, kneeOut: 0.3 };
  A.mv_shuffle = proc(t => { const m = midFeet(c, T, [0, 0], t, o, 0.2), m2 = midFeet(c, T, [0, 0], t + 0.08, o, 0.2), m1 = midFeet(c, T, [0, 0], t - 0.08, o, 0.2), v = (m2[0] - m1[0]) / 0.16;
      return base({ root: { pos: [m[0] + 0.02 * v, 0.735, -0.06], pitch: 24, roll: -2.5 * v }, spine: { flex: 8, side: 1.5 * v }, neck: { flex: -20 }, leg: { L: footAt('L', c.L, T, [0, 0], t, o), R: footAt('R', c.R, T, [0, 0], t, o) }, arm: both(arm([40, 20, 0], 75, 70)), grip: { L: 0.35, R: 0.35 } }); },
    [[half, '壓低重心，往側邊併步'], [half, '兩腳不要交叉']], { cam: { yaw: 18, pitch: 8 }, hi: { quad: 1, gmed: 1, adductors: 0.5, gastro: 0.5 } }); }
// ---------- 交叉步：往左，右腳一前一後交叉；再往右 ----------
{ const h = 0.27, half = 5 * h + 0.1, st = []; for (const g of [1, -1]) { const t = (g > 0 ? 0 : half), a = g > 0 ? 'L' : 'R', b = g > 0 ? 'R' : 'L', q = (S, i, x, z, bz, lift) => st.push({ S, t0: t + i * h, t1: t + (i + 1) * h - 0.02, x: g * x, z: 0.08 + z, yaw: 10, bz, lift });
    q(b, 0, -0.13, 0.17, 0.12, 0.12); q(a, 1, 0.15, 0, -0.05); q(b, 2, 0.35, -0.2, -0.2); q(a, 3, 0.63, 0, 0.05); q(b, 4, 0.33, 0, 0); }
  const T = 2 * half, c = plan(st, T), o = { lift: 0.06, pin: -14, pout: -26, flat: -12, kneeOut: 0.12 };
  A.mv_cross = proc(t => { const m = midFeet(c, T, [0, 0], t, o, 0.2), fL = footAt('L', c.L, T, [0, 0], t, o), fR = footAt('R', c.R, T, [0, 0], t, o); let yw = 0, n = 0; for (let i = -4; i <= 4; i++) { const a = footAt('L', c.L, T, [0, 0], t + i * 0.025, o), b = footAt('R', c.R, T, [0, 0], t + i * 0.025, o), k = 5 - Math.abs(i); yw += (b.ik[2] - a.ik[2]) * k; n += k; } yw = clamp(yw / n * 190, -34, 34);
      for (const [S, f] of [['L', fL], ['R', fR]]) f.foot.yaw += yw * 0.5;
      return base({ root: { pos: [m[0], 0.835, m[1] - 0.05], pitch: 8, yaw: yw }, spine: { twist: -yw * 0.95 }, neck: { flex: -4 }, leg: { L: fL, R: fR }, arm: both(arm([24, 42, 0], 45, 80)), grip: { L: 0.3, R: 0.3 } }); },
    [[half, '往側邊移動，後腳一前一後交叉'], [half, '上身朝前，換方向']], { cam: { yaw: 14, pitch: 9 }, hi: { gmed: 1, adductors: 1, oblique: 0.5, gastro: 0.5 } }); }
// ---------- 短距離加速 ----------
{ const T = 3.1, VN = [[0, 0], [0.3, 0], [0.9, 2.0], [1.5, 3.1], [1.8, 3.0], [2.45, 0.35], [2.65, 0], [T, 0]];
  const vel = t => { for (let i = 1; i < VN.length; i++) if (t <= VN[i][0]) { const a = VN[i - 1], b = VN[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return 0; };
  const pz_ = t => { let z = 0; for (let i = 1; i < VN.length; i++) { const a = VN[i - 1], b = VN[i]; if (t <= a[0]) break; const e = Math.min(t, b[0]), v1 = a[1] + (b[1] - a[1]) * (e - a[0]) / (b[0] - a[0]); z += (a[1] + v1) / 2 * (e - a[0]); } return z; };
  const dz = pz_(T), pz = t => { const m = Math.floor(t / T); return pz_(t - m * T) + m * dz; }, vm = t => vel(((t % T) + T) % T);
  const N = (k) => [[0.38, 5, 70 + 35 * k, -20], [0.72, 28 + 38 * k, 70 + 25 * k, 0]];
  const ct = (S, a, b, off, k, pin) => ({ S, a, b, x: (S === 'L' ? 1 : -1) * (k == null ? 0.2 : 0.1), z: pz((a + b) / 2) + off, yaw: k == null ? 14 : 5, nodes: N(k == null ? 0 : k), pin, pout: k == null ? -30 : -46 });
  const c = { L: [Object.assign(ct('L', 0.62, 0.82, 0.1, 0.5), { nodes: [[0.5, 54, 92, -10]] }), ct('L', 1.09, 1.25, 0.1, 0.9), ct('L', 1.53, 1.69, 0.12, 1), ct('L', 2.0, 2.2, 0.26, 0.6, 4), Object.assign(ct('L', 2.5, T + 0.4, 0, null), { z: dz + 0.1, pin: -8, nodes: [[0.45, 22, 84, -18]] })],
    R: [Object.assign(ct('R', 0.86, 1.04, 0.1, 0.8), { nodes: [[0.48, 36, 98, -18]] }), ct('R', 1.31, 1.47, 0.12, 1), ct('R', 1.76, 1.94, 0.2, 0.8, 2), Object.assign(ct('R', 2.26, T + 0.58, 0, null), { z: dz + 0.1, nodes: [[0.4, 10, 86, -22], [0.72, 38, 78, -4]], pin: -4 })] };
  const o = { pin: -10, pout: -46, flat: -8, kneeOut: 0.06 }, rr = t => { let s = 0; for (let i = -4; i <= 4; i++) s += clamp(vm(t + i * 0.04) / 1.7, 0, 1); return s / 9; };
  const root = t => { const r = rr(t), ac = (vm(t + 0.08) - vm(t - 0.08)) / 0.16; return { pos: [0, 0.79 + (HIP - 0.055 - 0.79) * r - 0.012 * r * cos((t - 0.72) / 0.23 * TAU), pz(t) - 0.05 * (1 - r)], pitch: 17 - 7 * r + clamp(ac, -4, 4) * 2.6 }; };
  const hip = (t, S) => at({ root: root(t) }, 'thigh' + S), lg = (S, t) => { const r = rr(t), oo = Object.assign({}, o, { kneeOut: 0.06 + 0.19 * (1 - r), flat: -8 }); return runLeg(S, c[S], T, [0, dz], t, oo, hip, null); };
  const sw = t => { let s = 0; for (let i = -3; i <= 3; i++) { const u = t + i * 0.025; s += clamp((lg('R', u).ik[2] - lg('L', u).ik[2]) / 0.55, -1.2, 1.2); } return s / 7; };
  A.mv_sprint = proc(t => { const r = rr(t), s = sw(t); const a = g => arm([(32 * (1 - r) + 4 * r) + g * 42 * r * s, 16 - 8 * r, 0], 72 + 15 * r, 70 + 8 * r);
      return shift(base({ root: root(t), spine: { flex: 6 - 3 * r, twist: -6 * r * s }, neck: { flex: -14 + 4 * r }, leg: { L: lg('L', t), R: lg('R', t) }, arm: { L: a(1), R: a(-1) }, grip: { L: 0.5, R: 0.5 } }), [0, 0, -pz(t)]); },
    [[0.4, '從準備姿勢出發'], [1.4, '往前加速跑幾步'], [1.3, '慢慢停下來']], { cam: { yaw: 64, pitch: 7 }, hi: { quad: 1, gmax: 1, gastro: 1, ham: 0.5 }, marks: s => dots(pz(s), dz / 8) }); }
// ---------- 空揮：平抽、挑球、放網（姿勢同場上擊球，不帶球）----------
{ const rk = G => P.racket(G, 'R', {}); let last = null; const swing = (ks, seq) => { const o = {}; last = null; for (const [k] of seq) if (!o[k]) last = o[k] = handQ(full(Object.assign({}, ks[k], { hinge: 1 })), last); return o; };
  const dry = (src, seq, hi) => ({ keys: swing(src.keys, seq), seq, props: rk, cam: Object.assign({}, src.cam), hi });
  // 右手拿拍的準備手勢：拍頭朝上，在身體前面（d 拍子方向、n 拍面方向，寫在胸口座標）
  const ready = (p, ikp, d, n) => { d = V.norm(d); n = V.norm(V.sub(n, V.mul(d, V.dot(n, d)))); const e = V.cross(d, n), c = cos(35 * D), k = sin(35 * D); const o = Object.assign({}, p); o.arm = Object.assign({}, p.arm, { R: { rel: 'spC', ik: ikp, pole: [-0.5, -1, -0.4], hand: { fwd: V.sub(V.mul(d, k), V.mul(e, c)), palm: n } } }); return o; };
  const DK = X3.tc_drive.keys, mid = ready(full(JSON.parse(JSON.stringify(require('./anim.cjs').lerp(DK.fb, DK.bb, 0.5)))), [-0.12, 1.24, 0.36], [0.02, 0.9, 0.55], [1, 0, 0.3]);
  const drive = Object.assign({}, X3.tc_drive, { keys: Object.assign({}, DK, { m: mid, fb: ready(DK.fb, [-0.44, 1.26, 0.14], [-0.35, 0.95, 0.0], [0.8, 0.2, 0.6]), fh: ready(DK.fh, [-0.27, 1.3, 0.47], [-0.35, 0.6, 0.9], [0.45, -0.3, 1]), bb: ready(DK.bb, [0.2, 1.3, 0.22], [0.75, 0.75, 0.0], [0.1, 0.1, -1]), bh: ready(DK.bh, [0.1, 1.3, 0.5], [0.35, 0.65, 0.9], [-0.2, 0.4, -1]) }) });
  A.mv_drive = dry(drive, [['m', 0.26, '拍子舉在胸前'], ['fb', 0.15, '', 'in'], ['fh', 0.24, '正手短而快往前揮', 'out'], ['m', 0.26, ''], ['bb', 0.15, '', 'in'], ['bh', 0.24, '反手短而快往前揮', 'out']], { forearm_flex: 1, forearm_ext: 1, delt: 1, triceps: 0.5, infraspinatus: 0.5 });
  const step = (src, n, o) => Object.assign({}, src, { keys: Object.assign({}, src.keys, { c: ready(src.keys.c, [-0.15, 1.17, 0.38], [-0.1, 0.8, 0.6], [1, 0, 0.3]), a1: ready(src.keys.a1, [-0.2, 1.17, 0.38], [-0.15, 0.6, 0.8], n) }, o) });
  A.mv_lift = dry(step(X3.tc_lift, [1, 0, 0.3], { b2: ready(X3.tc_lift.keys.b2, [-0.1, 1.53, 0.53], [0.05, 0.85, 0.5], [0.8, -0.2, 0.7]), a: ready(X3.tc_lift.keys.a, [-0.42, 1.06, 0.26], [-0.8, -0.62, 0.05], [0.15, 0.2, 1]) }), [['c', 0.3, '從中心出發'], ['a1', 0.4, '跨步，拍子在下方'], ['a', 0.18, '由下往上揮', 'in'], ['b', 0.32, '拍子往上順勢收', 'out'], ['b2', 0.35, ''], ['b2', 0.45, '推蹬退回'], ['a1', 0.4, ''], ['c', 0.4, '']], { quad: 1, gmax: 1, delt: 1, forearm_flex: 1, forearm_ext: 0.5 });
  A.mv_net = dry(step(X3.tc_net, [0.7, 0.6, 0.0]), [['c', 0.3, '從中心出發'], ['a1', 0.45, '跨步，拍面朝上'], ['a', 0.35, '輕輕往前托'], ['a2', 0.45, ''], ['a2', 0.45, '推蹬退回'], ['a1', 0.4, ''], ['c', 0.4, '']], { quad: 1, gmax: 1, forearm_flex: 1, forearm_ext: 1, delt: 0.5 }); }
// ========== 收操伸展 ==========
// 把姿勢全部換成目標位置的寫法（手跟著胸口、腳在地上），兩個姿勢之間才能平順內插
function ik(p, world) { const G = solve(p), o = JSON.parse(JSON.stringify(p)), uv = v => V.norm(v);
  for (const S of ['L', 'R']) {
    const h = n => G.h[IDX[n + S]], el = h('farm'), w = h('hand'), sh = h('uarm'), hq = G.q[IDX['hand' + S]], a = p.arm[S];
    const pole = V.sub(el, V.lerp(sh, w, 0.5)), t = { ik: w, pole: V.len(pole) > 0.02 ? uv(pole) : uv((a.rel ? null : a.pole) || [0, -0.2, -1]), hand: { fwd: Q.rot(hq, [0, -1, 0]), palm: Q.rot(hq, [0, 0, 1]) } };
    o.arm[S] = world && world[S] ? t : toRel(p, t.ik, t.pole, t.hand);
    const l = p.leg[S]; if (!l.ik && l.ank && l.keepAnk) { const kn = h('shin'), an = h('foot'), pl = V.sub(kn, V.lerp(h('thigh'), an, 0.5)); o.leg[S] = { ik: an, pole: uv(V.len(pl) > 0.004 ? pl : [0, 0, 1]), ank: l.ank, toes: 0 }; }
    else if (!l.ik) { const kn = h('shin'), an = h('foot'), hp = h('thigh'), q = G.q[IDX['foot' + S]], z = Q.rot(q, [0, 0, 1]), sg = S === 'L' ? 1 : -1, yaw = Math.atan2(z[0], z[2]) / D, pitch = Math.asin(clamp(z[1], -1, 1)) / D;
      const q2 = Q.mul(Q.conj(Q.mul(Q.axis([0, 1, 0], yaw), Q.axis([1, 0, 0], -pitch))), q), pl = V.sub(kn, V.lerp(hp, an, 0.5));
      o.leg[S] = { ik: an, pole: V.len(pl) > 0.02 ? uv(pl) : [0, 0, 1], foot: { yaw, pitch, roll: 2 * Math.atan2(q2[2], q2[3]) / D * sg }, toes: l.toes == null ? 0 : l.toes }; }
    else o.leg[S].pole = uv(l.pole); }
  return o; }
// 手臂改成記每節的局部旋轉：手在空中移動時照關節角度內插，手肘不會翻來翻去；ref：前一個姿勢，用來對齊四元數的正負號
function armQ(p, ref) { const G = solve(p), o = JSON.parse(JSON.stringify(p)); for (const S of ['L', 'R']) { const q = {}; for (const nm of ['cla', 'uarm', 'farm', 'farm2', 'hand']) { const i = IDX[nm + S], pi = B[i].pi; let x = Q.mul(Q.conj(G.q[pi]), G.q[i]); const r = ref ? ref.arm[S].q[nm] : [0, 0, 0, 1]; if (x.reduce((s, v, j) => s + v * r[j], 0) < 0) x = x.map(v => -v); q[nm] = x; } o.arm[S] = { q }; } return o; }
// 手腕走直線、手的方向用四元數內插：握拍揮動用，拍頭不會繞到下面去
function handQ(p, ref) { const o = ik(p); for (const S of ['L', 'R']) { const a = o.arm[S]; let h = Q.frames([0, -1, 0], [0, 0, 1], a.hand.fwd, a.hand.palm); if (ref && h.reduce((s, v, j) => s + v * ref.arm[S].hq[j], 0) < 0) h = h.map(v => -v); a.hq = h; delete a.hand; } return o; }
// 伸展：慢慢進去、停住、慢慢回來
const hold = (s, p, t0, t1, o) => Object.assign({ keys: { s, p }, seq: [['s', 1, t0], ['p', 1.9, t1], ['p', 0.9, '慢慢回來'], ['s', 0.4, '']], posterFrame: 1.8 }, o);
const st0 = () => base();
// 手放在大腿上（f：從髖到膝的比例）
function onThigh(p, S, f, TS, dx) { const G = solve(p), h = G.h[IDX['thigh' + (TS || S)]], k = G.h[IDX['shin' + (TS || S)]], sg = S === 'L' ? 1 : -1, d = V.norm(V.sub(k, h)), up = V.norm(V.sub([0, 0.6, 1], V.mul(d, V.dot([0, 0.6, 1], d))));
  const w = V.add(V.add(V.lerp(h, k, f), V.mul(up, 0.095)), [dx == null ? sg * 0.02 : dx, 0, 0]); return toRel(p, w, [sg * 0.8, 0.1, -0.6], { fwd: V.norm(V.add(d, V.mul(up, -0.25))), palm: V.mul(V.norm(V.add(up, V.mul(d, 0.25))), -1) }); }
// ---------- 小腿（膝蓋伸直／微彎）：右腳在後 ----------
{ const cs = (y, z, pit, zR, hp, zL, kn) => { const p = base({ root: { pos: [0, y, z], pitch: pit }, neck: { flex: -pit * 0.4 }, leg: { L: foot('L', 0.1, zL, { yaw: 2, kneeOut: 0.1 }), R: footToe('R', -0.14, zR, { yaw: 0, pitch: hp, kneeOut: kn || 0.05 }) }, arm: HIPS }); return ik(p); };
  A.mv_calf = hold(cs(0.822, -0.045, 2, -0.3, -30, 0.33), cs(0.77, 0.035, 9, -0.3, 0, 0.33), '後腳膝蓋伸直', '腳跟踩地，停 30 秒', { cam: { yaw: -66, pitch: 7 }, hi: { gastro: 1, soleus: 0.5, achilles: 1 } });
  A.mv_soleus = hold(cs(0.835, -0.04, 2, -0.16, -28, 0.24), cs(0.765, 0.0, 7, -0.16, 0, 0.24), '後腳膝蓋微彎', '腳跟踩地，停 30 秒', { cam: { yaw: -66, pitch: 7 }, hi: { soleus: 1, achilles: 1, gastro: 0.5 } }); }
// ---------- 大腿後側：左腳往前伸直，身體前傾 ----------
{ const hs = (y, z, pit, fx, f) => { const p = base({ root: { pos: [0, y, z], pitch: pit }, spine: { flex: fx }, neck: { flex: -fx }, leg: { L: foot('L', 0.1, 0.36, { yaw: 2, pitch: 32, lift: 0.02, poleY: 0.3 }), R: foot('R', -0.1, -0.06, { yaw: 8, kneeOut: 0.15 }) } }); p.arm = { L: onThigh(p, 'L', f), R: onThigh(p, 'R', f) }; return ik(p); };
  A.mv_ham = hold(hs(0.81, -0.01, 12, 1, 0.5), hs(0.745, -0.1, 58, 2, 0.86), '一腳往前伸直，腳尖翹起', '背打直往前傾，停 30 秒', { cam: { yaw: 72, pitch: 7 }, hi: { ham: 1, gastro: 0.5 } }); }
// ---------- 大腿前側：左腳站，右手拉右腳跟往臀部 ----------
{ const qs = (hip, knee, ankle) => { const p = base({ root: { pos: [0.07, HIP - 0.015, -0.02], pitch: 2 }, spine: { side: -3 }, leg: { L: foot('L', 0.085, 0, { yaw: 6 }), R: { hip: [hip, 1, 0], knee, ank: [ankle, 0], keepAnk: 1 } }, arm: { L: hipHand('L'), R: arm([0, 6, 0], 8, 70) }, grip: { L: 0.2, R: 0.7 } });
    const G = solve(p), a = G.h[IDX.footR], fq = G.q[IDX.footR], pt = V.add(a, V.add(Q.rot(fq, [0, 0, 0.05]), Q.rot(fq, [0, 0.045, 0]))), w = V.add(pt, [-0.025, 0.075, -0.035]);
    p.arm.R = { ik: w, pole: [-0.5, 0.1, -1], hand: { fwd: [0.15, -1, 0.25], palm: [0.15, 0.25, 1] } }; return ik(p); };
  const s0 = base({ root: { pos: [0.0, HIP - 0.004, -0.02], pitch: 0 }, leg: { L: foot('L', 0.085, 0, { yaw: 6 }), R: { hip: [4, 2, 0], knee: 8, ank: [4, 0], keepAnk: 1 } }, arm: { L: hipHand('L'), R: arm([0, 6, 0], 8, 70) } });
  A.mv_quad = { keys: { s: ik(s0), g: qs(26, 148, -30), p: qs(-6, 153, -30) }, seq: [['s', 0.8, '站穩，彎膝抓住腳背'], ['g', 0.6, '把腳跟拉向臀部'], ['p', 1.9, '膝蓋朝下，停 30 秒'], ['p', 0.5, '慢慢放下', 'in'], ['g', 0.7, '', 'out'], ['s', 0.3, '']], posterFrame: 2.2, cam: { yaw: -72, pitch: 7 }, hi: { quad: 1, iliopsoas: 0.5 } }; }
// ---------- 髖屈肌：右膝跪地，骨盆往前推 ----------
{ const hf = (be, pit, ky) => { const K = [-0.1, ky, -0.02], p = base({ root: { pos: [0, 0.5, 0], pitch: pit }, neck: { flex: 0 }, leg: { L: foot('L', 0.1, 0.42, { yaw: 4, kneeOut: 0.1 }), R: footToe('R', K[0] - 0.05, K[2] - SHIN - 0.055, { yaw: 0, pitch: -72 }) } });
    pin(p, 'thighR', V.add(K, [0, THIGH * cos(be * D), THIGH * sin(be * D)]), [0, 1, 1]); const h = at(p, 'thighR'); p.leg.R.pole = V.sub(K, V.lerp(h, p.leg.R.ik, 0.5)); p.arm = { L: onThigh(p, 'L', 0.72), R: onThigh(p, 'R', 0.72, 'L', -0.06) }; return ik(p); };
  A.mv_hip_flexor = hold(hf(2, 6, 0.045), hf(33, 2, 0.022), '單膝跪地，上身挺直', '骨盆往前推，停 30 秒', { cam: { yaw: -68, pitch: 9 }, hi: { iliopsoas: 1, quad: 1 } }); }
// ---------- 臀部：仰躺，右腳踝放在左大腿上，雙手抱左大腿往胸口 ----------
{ const gl = (hip, pull) => { const p = base({ root: { pos: [0, 0.105, 0], pitch: -90 }, spine: { flex: pull * 4 }, neck: { flex: 6 }, leg: { L: { hip: [hip, 4, 0], knee: 96, ank: [0, 0] }, R: { hip: [0, 0, 0], knee: 0 } }, grip: { L: 0.45, R: 0.45 } });
    const G = solve(p), h = G.h[IDX.thighL], k = G.h[IDX.shinL], d = V.norm(V.sub(k, h)), sn = V.norm(V.sub(G.h[IDX.footL], k)), fr = V.norm(V.sub(V.mul(d, V.dot(sn, d)), sn)); // fr：大腿前面（朝頭）
    const hr = G.h[IDX.thighR], an = V.add(V.lerp(h, k, 0.86), V.add(V.mul(fr, 0.085), [-0.01, 0, 0]));
    p.leg.R = { ik: an, pole: V.norm(V.add([-1, 0, 0], V.mul(d, 0.15))), ank: [5, 0], toes: 0 };
    const c = V.add(V.lerp(h, k, 0.62), V.mul(fr, -0.08)), hd = S => { const sg = S === 'L' ? 1 : -1; return { ik: V.add(c, V.add([sg * 0.1, 0, 0], V.mul(d, sg * 0.02))), pole: [sg, -0.4, 0.2], hand: { fwd: V.norm(V.add([-sg, 0, 0], V.mul(fr, -0.15))), palm: V.norm(V.add(fr, [-sg * 0.2, 0, 0])) } }; };
    p.arm = { L: hd('L'), R: hd('R') }; const o = ik(p); return o; };
  A.mv_glute = hold(gl(84, 0), gl(116, 1), '仰躺，腳踝放另一腳大腿上', '抱向胸口，停 30 秒', { cam: { yaw: 56, pitch: 20 }, hi: { gmax: 1, gmed: 1 } }); }
// ---------- 胸：右前臂靠牆，身體往左轉開 ----------
{ const wx = -0.56, E = [wx + 0.045, 1.4, 0.0], W = [wx + 0.04, 1.4 + FARM, 0.02];
  const ch = (yaw, z) => { const p = base({ root: { pos: [0, HIP - 0.03, 0], yaw, pitch: 2 }, neck: { twist: yaw * 0.25 }, leg: legs(0.1, 0, {}), arm: { L: arm([0, 7, 0], 10, 70), R: { ik: W, pole: V.sub(E, V.lerp([-0.2, 1.39, z], W, 0.5)), hand: { fwd: [0, 1, 0.05], palm: [-1, 0, 0] } } }, grip: { L: 0.2, R: 0.05 } });
    for (let k = 0; k < 6; k++) { const sh = at(p, 'uarmR'), a = Math.asin(clamp((sh[2] - E[2]) / UARM, -1, 1)); const tz = z, tx = E[0] + Math.sqrt(Math.max(0, UARM * UARM - (tz - E[2]) ** 2 - (sh[1] - E[1]) ** 2)); p.root.pos[0] += tx - sh[0]; p.root.pos[2] += tz - sh[2]; p.arm.R.pole = V.norm(V.sub(E, V.lerp(at(p, 'uarmR'), W, 0.5))); }
    return p; };
  const a = ch(0, 0.02), b = ch(42, 0.15), X = (a.root.pos[0] + b.root.pos[0]) / 2;
  for (const p of [a, b]) p.leg = { L: foot('L', X + 0.13, 0.26, { yaw: 14, kneeOut: 0.1 }), R: foot('R', X - 0.07, -0.16, { yaw: -12, kneeOut: 0.05 }) };
  a.root.pos[1] = b.root.pos[1] = HIP - 0.055;
  A.mv_chest = hold(ik(a, { R: 1 }), ik(b, { R: 1 }), '前臂靠牆，手肘和肩膀同高', '身體往前轉開，停 30 秒', { cam: { yaw: 28, pitch: 8 }, hi: { pec: 1, delt: 0.5, biceps: 0.5 }, props: () => [wall([wx - 0.03, 0, 0.0], [0.03, 0, 0], [0, 0, 0.55], 2.1)] }); }
// ---------- 肩膀後側、上臂後側、前臂 ----------
{ const S0 = armQ(ik(st0()));
  // 手臂橫過胸前：右手臂伸直往左，左手壓在右手肘外側
  const cross = () => { const p = base({ spine: { twist: 6 }, neck: { twist: -10 }, grip: { L: 0.3, R: 0.2 }, thumb: { L: 0.1, R: 0.2 } }), d = V.norm([0.85, -0.06, 0.55]), n = V.norm([-0.55, 0, 0.85]); p.arm = { L: hipHand('L'), R: { ik: [0.3, 1.36, 0.3], pole: [-0.4, -1, 0.2], hand: { fwd: d, palm: [0.3, -0.9, -0.4] } } };
    for (let k = 0; k < 4; k++) p.arm.R.ik = V.add(at(p, 'uarmR'), V.mul(d, UARM + FARM - 0.004));
    const e = V.lerp(at(p, 'farmR'), at(p, 'handR'), 0.12); p.arm.L = { ik: V.add(e, V.add(V.mul(n, 0.07), [0.035, -0.075, 0.0])), pole: [0.8, -1, 0.1], hand: { fwd: V.norm([-0.35, 0.92, -0.1]), palm: V.mul(n, -1) } }; return ik(p); };
  // 右手肘舉過頭，左手把手肘往下、往左帶
  const over = () => { const p = base({ neck: { flex: 12 }, spine: { side: -4 }, grip: { L: 0.35, R: 0.15 } }), d = V.norm([0.12, 1, 0.02]), f = V.norm([0.3, -0.85, -0.42]); p.arm = { L: hipHand('L'), R: { ik: [-0.05, 1.5, -0.15], pole: [0, 1, 0], hand: { fwd: [0.12, -1, 0.02], palm: [0, 0, 1] } } };
    let E; for (let k = 0; k < 6; k++) { const sh = at(p, 'uarmR'); E = V.add(sh, V.mul(d, UARM)); p.arm.R.ik = V.add(E, V.mul(f, FARM)); p.arm.R.pole = V.norm(V.sub(E, V.lerp(sh, p.arm.R.ik, 0.5))); }
    p.arm.L = { ik: V.add(E, [0.085, 0.052, -0.012]), pole: [1, 0.35, -0.25], hand: { fwd: [-1, -0.12, 0], palm: [-0.12, -1, 0] } }; return ik(p); };
  // 右手臂往前伸直，手指朝下；up：掌心朝前（掌心朝上的姿勢往後扳），否則手背朝前
  const wrist = (up) => { const p = base({ spine: { twist: -24 }, neck: { twist: 16, flex: 8 }, grip: { L: 0.18, R: up ? 0 : 0.1 }, thumb: { L: 0.1, R: 0 } }), d = V.norm([0.16, -0.2, 1]); p.arm = { L: hipHand('L'), R: { ik: [-0.1, 1.3, 0.45], pole: [-0.3, -1, 0], hand: { fwd: [0, -1, up ? -0.05 : -0.2], palm: [0, up ? -0.05 : 0.2, up ? 1 : -1] } } };
    for (let k = 0; k < 4; k++) p.arm.R.ik = V.add(at(p, 'uarmR'), V.mul(d, UARM + FARM - 0.004));
    const G = solve(p), q = G.q[IDX.handR], c = V.add(G.h[IDX.handR], Q.rot(q, V.sub(V.lerp(J.mcp_middleR, J.pip_middleR, up ? 0.9 : 0.3), J.wristR)));
    p.arm.L = { ik: V.add(c, [0.09, -0.0, up ? 0.035 : 0.045]), pole: [0.9, -1, 0], hand: { fwd: [-1, 0, 0.0], palm: [0, 0, -1] } }; return ik(p); };
  A.mv_shoulder = hold(S0, armQ(cross(), S0), '手臂橫過胸前', '另一手往身體壓，停 30 秒', { cam: { yaw: 12, pitch: 6 }, hi: { delt: 1, infraspinatus: 1, teres_minor: 1, rhomboid: 0.5 } });
  const wide = armQ(ik(base({ neck: { flex: 5 }, arm: { R: arm([25, 138, 0], 55, 60), L: arm([25, 128, 0], 60, 60) } })), S0);   // 手從旁邊舉起來，不會穿過頭
  A.mv_triceps = Object.assign(hold(S0, armQ(over(), S0), '', '', {}), { keys: { s: S0, m: wide, p: armQ(over(), wide) }, seq: [['s', 0.55, '手肘舉過頭', 'in'], ['m', 0.55, '', 'out'], ['p', 1.9, '另一手輕輕往下壓，停 30 秒'], ['p', 0.5, '慢慢回來', 'in'], ['m', 0.55, '', 'out'], ['s', 0.35, '']] }, { cam: { yaw: 155, pitch: 6 }, hi: { triceps: 1, lat: 0.5 } });
  A.mv_wrist_up = hold(S0, armQ(wrist(1), S0), '手臂伸直，掌心朝上', '把手指往身體帶，停 30 秒', { cam: { yaw: -58, pitch: 8 }, hi: { forearm_flex: 1 } });
  A.mv_wrist_dn = hold(S0, armQ(wrist(0), S0), '手臂伸直，掌心朝下', '把手背往身體帶，停 30 秒', { cam: { yaw: -58, pitch: 8 }, hi: { forearm_ext: 1 } }); }
// ---------- 貓牛式、嬰兒式 ----------
const FLAT = { fwd: [0, 0.2, 1], palm: [0, -1, 0.2] }, WY = 0.042, KY = 0.045;   // 手掌平放地面
const palmL = (S, x, z, yaw) => { const sg = S === 'L' ? 1 : -1, q = Q.axis([0, 1, 0], sg * (yaw || 0)); return { ik: [sg * x, WY, z], hand: { fwd: Q.rot(q, FLAT.fwd), palm: Q.rot(q, FLAT.palm) } }; };
const kneelLeg = (w, hip, kz) => { const o = {}; for (const S of ['L', 'R']) { const sg = S === 'L' ? 1 : -1, k = [sg * w, KY, kz], an = [sg * (w - 0.01), 0.052, kz - SHIN + 0.0005]; o[S] = { ik: an, pole: V.norm(V.sub(k, V.lerp([sg * 0.087, hip[1], hip[2]], an, 0.5))), ank: [-62, 0], toes: 0 }; } return o; };
// 四足跪姿：髖在膝蓋正上方，手臂打直，骨盆角度由脊椎彎曲算出來
function quadr(fl, nk) { const w = 0.1, hy = KY + Math.sqrt(THIGH * THIGH - 0.013 * 0.013) - 0.001, p = base({ root: { pos: [0, hy, 0], pitch: 80 }, spine: { flex: fl }, neck: { flex: nk }, leg: kneelLeg(w, [0, hy, 0], 0), grip: { L: -0.15, R: -0.15 } });
  p.arm = {}; for (const S of ['L', 'R']) p.arm[S] = Object.assign(palmL(S, 0.18, 0.46, 0), { pole: [S === 'L' ? 0.3 : -0.3, 0.2, -1] });
  const f = pt => { p.root.pitch = pt; const G = solve(p); return Math.hypot(G.h[IDX.uarmL][1] - WY, G.h[IDX.uarmL][2] - 0.46); }; let lo = 30, hi = 130; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (f(m) > UARM + FARM - 0.006) lo = m; else hi = m; } f((lo + hi) / 2);
  pin(p, 'thighL', [0, hy, 0], [0, 1, 1]); f(p.root.pitch); return p; }
// 內插時膝蓋釘在地上：髖關節沿著以膝蓋為圓心的弧線走
function onKnees(p) { const h = at(p, 'thighL'), K = [p.leg.L.ik[0] + 0.01, KY, 0], d = [0, h[1] - K[1], h[2] - K[2]], r = Math.sqrt(THIGH * THIGH - (h[0] - K[0]) ** 2) - 0.0005, k = r / Math.hypot(d[1], d[2]); p.root.pos = V.add(p.root.pos, V.mul(d, k - 1));
  const h2 = V.add(h, V.mul(d, k - 1)); for (const S of ['L', 'R']) { const sg = S === 'L' ? 1 : -1; p.leg[S].pole = V.norm(V.sub([sg * K[0], K[1], K[2]], V.lerp([sg * h2[0], h2[1], h2[2]], p.leg[S].ik, 0.5))); } return p; }
{ const W2 = { L: 1, R: 1 }, n = ik(quadr(0, -8), W2), cat = ik(quadr(58, 30), W2), cow = ik(quadr(-42, -26), W2);
  A.mv_catcow = { keys: { n, c: cat, w: cow }, seq: [['n', 1.1, '吐氣，背往上拱'], ['c', 0.7, ''], ['c', 1.8, '吸氣，背往下凹'], ['w', 0.7, ''], ['w', 1.1, '配合呼吸，慢慢來']], posterFrame: 1.4, cam: { yaw: 74, pitch: 10 }, hi: { erector: 1, abs: 0.5, lat: 0.5 } };
  const ch = () => { const hy = 0.262, hz = -Math.sqrt(THIGH * THIGH - (hy - KY) ** 2 - 0.06 ** 2) + 0.001, p = base({ root: { pos: [0, hy, hz], pitch: 88 }, spine: { flex: 28 }, neck: { flex: -34 }, leg: kneelLeg(0.147, [0, hy, hz], 0), grip: { L: -0.15, R: -0.15 } });
    p.arm = {}; for (const S of ['L', 'R']) p.arm[S] = Object.assign(palmL(S, 0.2, 0.55, 0), { pole: [S === 'L' ? 1 : -1, -0.1, 0] }); pin(p, 'thighL', [0, hy, hz], [0, 1, 1]);
    for (let k = 0; k < 4; k++) { const sh = at(p, 'uarmL'); for (const S of ['L', 'R']) p.arm[S].ik[2] = sh[2] + Math.sqrt(0.518 ** 2 - (sh[1] - WY) ** 2 - 0.03 ** 2); } return p; };
  A.mv_child = hold(n, ik(ch(), W2), '臀部坐向腳跟', '手往前伸，放鬆，停 30 秒', { mod: onKnees, cam: { yaw: 68, pitch: 14 }, hi: { erector: 1, lat: 1, gmax: 0.5 } }); }
// ---------- 仰躺扭轉：膝蓋倒向左側，肩膀貼地 ----------
{ const tw = (k) => { const th = 64 * k, y = 0.105 + 0.066 * k, p = base({ root: { pos: [0, y, 0], rots: [[[0, 1, 0], th], [[1, 0, 0], -90 - 7 * k]] }, spine: { flex: 0, twist: -th }, neck: { flex: 4 + 6 * k, twist: 0 }, arm: both(arm([0, 82, 0], 3, 0)), grip: { L: 0.1, R: 0.1 }, leg: { L: { hip: [0, 0, 0], knee: 0 }, R: { hip: [0, 0, 0], knee: 0 } } });
    const G = solve(p), lg = (S, dT, dS, an) => { const h = G.h[IDX['thigh' + S]], kn = V.add(h, V.mul(V.norm(dT), THIGH)), a = V.add(kn, V.mul(V.norm(dS), SHIN)); return { ik: a, pole: V.norm(V.sub(kn, V.lerp(h, a, 0.5))), ank: [an, 0], toes: 0 }; };
    for (const S of ['L', 'R']) { const sg = S === 'L' ? 1 : -1, sh = G.h[IDX['uarm' + S]]; p.arm[S] = { ik: [sg * 0.68, 0.045, -0.5], pole: [0, -0.4, -1], hand: { fwd: [sg, 0.05, 0], palm: [0, 1, 0] } }; }
    const L0 = lg('L', [0, 0.74, 0.66], [0, -0.84, 0.52], 0);
    p.leg = k ? { L: lg('L', [1, 0.045, 0.1], [-0.05, 0.0, 1], -15), R: lg('R', [1, -0.12, 0.16], [0.0, -0.02, 1], -15) } : { L: L0, R: lg('R', [0, 0.74, 0.66], [0, -0.84, 0.52], 0) }; return ik(p, { L: 1, R: 1 }); };
  A.mv_twist = hold(tw(0), tw(1), '膝蓋慢慢倒向一側', '肩膀貼地，停 30 秒', { cam: { yaw: 38, pitch: 30 }, hi: { oblique: 1, erector: 1, gmax: 0.5 } }); }
// ========== 滾筒 ==========
// 滾筒：軸心 c、軸向 ax、半長 h、轉角 a（弧度）；兩端畫一圈深色，表面有幾條紋路看得出在滾
const RR = 0.075, ROLL = { c: [0.15, 0.36, 0.55], s: 0.3, sp: 20 }, RIB = { c: [0.1, 0.27, 0.43], s: 0.3, sp: 20 };
function roller(c, ax, h, a) { const o = P.mk(), rb = P.mk(); ax = V.norm(ax); P.cyl(V.sub(c, V.mul(ax, h)), V.add(c, V.mul(ax, h)), RR, null, 32, o); const u = V.norm(V.cross(ax, [0, 1, 0])), v = V.cross(u, ax);
  for (let i = 0; i < 6; i++) { const t = a + i * TAU / 6, d = V.add(V.mul(u, cos(t)), V.mul(v, sin(t))), m = V.add(c, V.mul(d, RR - 0.0025)); P.box(m, V.mul(ax, h - 0.012), V.mul(d, 0.0035), V.mul(V.cross(ax, d), 0.006), rb); }
  return [P.fin(o, ROLL), P.fin(rb, RIB)]; }
// 前後滾：z 是身體位置，滾筒走一半的距離
const rolling = (t, T, amp) => amp * -cos(t / T * TAU);
const solveArm = (p, S, E, set, lo, hi) => { const f = x => { set(x); return V.len(V.sub(at(p, 'uarm' + S), E)); }; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (f(m) > UARM) hi = m; else lo = m; } set((lo + hi) / 2); };
const elbow = (S, E, W, G) => ({ ik: W, pole: V.norm(V.sub(E, V.lerp(G.h[IDX['uarm' + S]], W, 0.5))) });
const T4 = 3.6;
// ---------- 大腿前側：趴著，右大腿在滾筒上，左腳在旁邊撐地 ----------
A.mv_roll_quad = proc(t => { const z = rolling(t, T4, 0.085), hy = 0.232, p = base({ root: { pos: [0, hy, z], pitch: 80 }, neck: { flex: -22 }, grip: { L: -0.1, R: -0.1 } }), E = S => [S === 'L' ? 0.19 : -0.19, 0.068, 0.52];
    p.leg = { L: footToe('L', 0.45, -0.44, { yaw: 32, pitch: -66, pole: [1, -0.25, 0.3] }), R: { hip: [0, 1, 0], knee: 3, ank: [-55, 0] } };
    solveArm(p, 'L', E('L'), x => { p.root.pitch = x; p.leg.R.hip[0] = x - 86; }, 95, 60); const G = solve(p); for (const S of ['L', 'R']) { const sg = S === 'L' ? 1 : -1, e = E(S), w = V.add(e, V.mul(V.norm([-sg * 0.25, -0.08, 1]), FARM)); p.arm[S] = Object.assign(elbow(S, e, w, G), { hand: { fwd: [-sg * 0.1, 0.1, 1], palm: [0, -1, 0.1] } }); } p.leg = Object.assign({}, p.leg); return p; },
  [[T4 / 2, '趴著，滾筒放大腿前側'], [T4 / 2, '手肘撐地，前後慢慢滾']], { cam: { yaw: -128, pitch: 20 }, hi: { quad: 1 }, props: (G, p, t) => { const z = rolling(((t % T4) + T4) % T4, T4, 0.085); return roller([-0.17, RR, -0.24 + z / 2], [1, 0, 0], 0.2, z / 2 / RR); } });
// ---------- 大腿外側：左側躺，左大腿外側在滾筒上，右腳在前面撐地 ----------
A.mv_roll_side = proc(t => { const z = rolling(t, T4, 0.08), hy = 0.334, p = base({ root: { pos: [0, hy, z], rots: [[[1, 0, 0], 90], [[0, 0, 1], -90], [[1, 0, 0], -8]] }, spine: { side: 0 }, neck: { side: 12, flex: -4 }, grip: { L: -0.1, R: 0.2 },
      leg: { L: { hip: [0, 0, 0], knee: 3, ank: [-15, 0] }, R: { ik: [-0.27, AY, -0.38], pole: [-0.7, 1, 0.1], foot: { yaw: -80, pitch: 0, roll: 0 } } } });
    const e = [0, 0.068, 0.5]; for (let k = 0; k < 3; k++) { const G0 = solve(p); e[0] = G0.h[IDX.uarmL][0]; solveArm(p, 'L', e, x => { p.root.rots[2][1] = -x; }, -10, 40); }
    const G = solve(p), w = V.add(e, V.mul(V.norm([-1, -0.08, 0.02]), FARM)), hl = G.h[IDX.thighL]; p.arm = { L: Object.assign(elbow('L', e, w, G), { hand: { fwd: [-1, 0.1, 0.1], palm: [-0.1, -1, 0] } }), R: hipHand('R') };
    p.leg.L = { ik: V.add(hl, V.mul(V.norm([0.0, -0.085, -0.82]), THIGH + SHIN - 0.001)), pole: [-1, 0, 0], ank: [-15, 0], toes: 0 }; return p; },
  [[T4 / 2, '側躺，滾筒放大腿外側'], [T4 / 2, '手肘撐地，前後慢慢滾']], { cam: { yaw: -52, pitch: 18 }, hi: { quad: 1, gmed: 0.5, gmax: 0.5 }, props: (G, p, t) => { const z = rolling(((t % T4) + T4) % T4, T4, 0.08); return roller([-0.02, RR, -0.24 + z / 2], [1, 0, 0], 0.2, z / 2 / RR); } });
// ---------- 臀部：坐在滾筒上，右腳踝放左膝上，重心偏右 ----------
A.mv_roll_glute = proc(t => { const z = rolling(t, T4, 0.055), p = base({ root: { pos: [0, 0.245, z], pitch: -52, roll: 0 }, spine: { flex: 10, side: 4 }, neck: { flex: 26, side: -6 }, grip: { L: 0.3, R: -0.15 } });
    p.root.rots = [[[1, 0, 0], -52], [[0, 0, 1], 11]]; p.leg.L = foot('L', 0.12, 0.52, { yaw: 6, poleY: 1 }); let G = solve(p); const kn = G.h[IDX.shinL], th = V.norm(V.sub(kn, G.h[IDX.thighL])), up = V.norm(V.sub([0, 1, 0], V.mul(th, th[1])));
    p.leg.R = { ik: V.add(V.lerp(G.h[IDX.thighL], kn, 0.88), V.add(V.mul(up, 0.09), [-0.02, 0, 0])), pole: V.norm([-1, 0.25, 0.1]), ank: [5, 0], toes: 0 }; G = solve(p);
    const rk = G.h[IDX.shinR], ra = G.h[IDX.footR]; p.arm = { R: { ik: [-0.27, WY, -0.48], pole: [-0.4, 0, -1], hand: { fwd: [-0.45, 0.2, -1], palm: [0, -1, -0.2] } }, L: { ik: V.add(V.lerp(rk, ra, 0.42), V.add(V.mul(up, 0.06), [0.05, 0, -0.07])), pole: [1, -0.6, -0.3], hand: { fwd: [-0.8, -0.15, 0.5], palm: [-0.1, -1, -0.2] } } }; return p; },
  [[T4 / 2, '坐在滾筒上，重心偏向一側'], [T4 / 2, '前後慢慢滾']], { cam: { yaw: -98, pitch: 12 }, hi: { gmax: 1, gmed: 1 }, props: (G, p, t) => { const z = rolling(((t % T4) + T4) % T4, T4, 0.055); return roller([-0.03, RR, 0.0 + z / 2], [1, 0, 0], 0.23, z / 2 / RR); } });
// ---------- 上背：仰躺，滾筒在上背，臀部抬起 ----------
A.mv_roll_back = proc(t => { const z = rolling(t, T4, 0.075), p = base({ root: { pos: [0, 0.245, z], pitch: -88 }, spine: { flex: -4 }, neck: { flex: 22 }, leg: legs(0.13, 0.44, { yaw: 6, poleY: 1 }), grip: { L: 0.2, R: 0.2 } });
    const ar = S => { const sg = S === 'L' ? 1 : -1; return { rel: 'spC', ik: [sg * 0.1, 1.565, -0.135], pole: [sg, 0.35, 0.25], hand: { fwd: [-sg * 0.75, 0.65, 0], palm: [0, 0, 1] } }; }; p.arm = { L: ar('L'), R: ar('R') }; return p; },
  [[T4 / 2, '滾筒放上背，抬起臀部'], [T4 / 2, '用腳推，前後慢慢滾']], { cam: { yaw: 66, pitch: 14 }, hi: { trap_trans: 1, trap_asc: 1, rhomboid: 1, erector: 0.5, gmax: 0.5 }, props: (G, p, t) => { const z = rolling(((t % T4) + T4) % T4, T4, 0.075); return roller([0, RR, -0.37 + z / 2], [1, 0, 0], 0.28, z / 2 / RR); } });
// 封面用看得出動作的那一格（關掉動態效果的人只看得到封面）
for (const [id, t] of Object.entries({ mv_ankle: 0.8, mv_hip: 1.4, mv_leg_fb: 0.425, mv_leg_lr: 0.425, mv_knee_hug: 0.8, mv_butt_kick: 0.1, mv_inchworm: 2.9, mv_shuffle: 0.35, mv_cross: 0.3, mv_sprint: 1.2, mv_drive: 0.6, mv_lift: 1.3, mv_net: 1.1 })) A[id].posterFrame = t;
module.exports = A;
