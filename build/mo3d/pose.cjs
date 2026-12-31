// 姿勢 → 每根骨頭的全域變換。角度用度。角色面向 +z，+x 是角色左手邊，+y 往上。
const { B, IDX, J } = require('./skel.cjs');
const D = Math.PI / 180;
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
};
const Q = {
  id: () => [0, 0, 0, 1],
  axis: (ax, deg) => { const a = V.norm(ax), h = deg * D / 2, s = Math.sin(h); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(h)]; },
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  conj: q => [-q[0], -q[1], -q[2], q[3]],
  rot: (q, v) => { const u = [q[0], q[1], q[2]], s = q[3]; const t = V.mul(V.cross(u, v), 2); return V.add(V.add(v, V.mul(t, s)), V.cross(u, t)); },
  norm: q => { const l = Math.hypot(...q) || 1; return q.map(x => x / l); },
  fromMat: m => { // m: 3x3 列優先 [c0,c1,c2] 各是 column
    const [a, b, c] = m; const m00 = a[0], m10 = a[1], m20 = a[2], m01 = b[0], m11 = b[1], m21 = b[2], m02 = c[0], m12 = c[1], m22 = c[2];
    const tr = m00 + m11 + m22; let q;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
    else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
    else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
    else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s]; }
    return Q.norm(q);
  },
  // 把 (d0,p0) 這組方向轉到 (d1,p1)
  frames: (d0, p0, d1, p1) => {
    const f = (d, p) => { d = V.norm(d); p = V.norm(V.sub(p, V.mul(d, V.dot(p, d)))); return [d, p, V.cross(d, p)]; };
    const A = f(d0, p0), Bm = f(d1, p1);
    // R = Bm * A^T
    const col = j => [0, 1, 2].map(i => Bm[0][i] * A[0][j] + Bm[1][i] * A[1][j] + Bm[2][i] * A[2][j]);
    return Q.fromMat([col(0), col(1), col(2)]);
  },
  slerp: (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map(x => -x); d = -d; } if (d > 0.9995) return Q.norm(a.map((x, i) => x + (b[i] - x) * t)); const th = Math.acos(d), s = Math.sin(th); return a.map((x, i) => (x * Math.sin((1 - t) * th) + b[i] * Math.sin(t * th)) / s); },
  // 擺動－扭轉分解：取繞 axis 的扭轉角（度）
  twistAngle: (q, axis) => { const a = V.norm(axis); const p = V.dot([q[0], q[1], q[2]], a); return 2 * Math.atan2(p, q[3]) / D; }
};
const restDir = n => { const b = B[IDX[n]]; return V.norm(V.sub(b.tail, b.head)); };
const restLen = n => { const b = B[IDX[n]]; return V.len(V.sub(b.tail, b.head)); };
const euler = (x, y, z) => Q.mul(Q.axis([0, 1, 0], y || 0), Q.mul(Q.axis([1, 0, 0], x || 0), Q.axis([0, 0, 1], z || 0)));
// 兩段 IK：根 r、目標 t、長 a、b、彎曲方向 pole → 中間關節
function ik2(r, t, a, b, pole) {
  let d = V.sub(t, r), L = V.len(d); const u = V.norm(d);
  L = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, L));
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x));
  let p = V.sub(pole, V.mul(u, V.dot(pole, u))); if (V.len(p) < 1e-6) p = [0, 0, 1]; p = V.norm(p);
  return V.add(V.add(r, V.mul(u, x)), V.mul(p, h));
}
// 彎曲方向去掉沿著 r→t 的分量。姿勢帶 hinge:1 時（acts4 的動作）用它決定四肢骨頭的轉向，
// 大腿或上臂剛好跟 pole 同方向時不會整根翻轉；舊的動作不帶這個旗標，輸出不變
function perp(r, t, pole) { const u = V.norm(V.sub(t, r)), p = V.sub(pole, V.mul(u, V.dot(pole, u))); return V.len(p) < 1e-6 ? pole : V.norm(p); }
/* 姿勢 → G: 每根骨頭的全域旋轉 q 與全域位置 h（骨頭頭部）；回傳 {q:[], h:[], extra} */
function solve(P) {
  const n = B.length, Gq = new Array(n), Gh = new Array(n), Lq = new Array(n).fill(null);
  const setLocal = (name, q) => { Lq[IDX[name]] = q; };
  const root = P.root || {};
  let rq = euler(root.pitch || 0, root.yaw || 0, root.roll || 0);
  if (root.rots) { rq = Q.id(); for (const [ax, dg] of root.rots) rq = Q.mul(Q.axis(ax, dg), rq); }
  // 先把局部旋轉設成單位，之後按順序算
  for (let i = 0; i < n; i++) if (!Lq[i]) Lq[i] = Q.id();
  const fk = i => { const b = B[i]; if (b.pi < 0) { Gq[i] = Lq[i]; Gh[i] = root.pos || b.head; return; }
    const pq = Gq[b.pi], ph = Gh[b.pi], pb = B[b.pi];
    Gq[i] = Q.mul(pq, Lq[i]); Gh[i] = V.add(ph, Q.rot(pq, V.sub(b.head, pb.head))); };
  Lq[IDX.pelvis] = rq; fk(IDX.pelvis);
  const sp = P.spine || {}; const sf = [0.3, 0.36, 0.34];
  ['spA', 'spB', 'spC'].forEach((nm, k) => { Lq[IDX[nm]] = euler((sp.flex || 0) * sf[k], (sp.twist || 0) * sf[k], -(sp.side || 0) * sf[k]); fk(IDX[nm]); });
  const nk = P.neck || {};
  Lq[IDX.neck] = euler((nk.flex || 0) * 0.6, (nk.twist || 0) * 0.5, -(nk.side || 0) * 0.5); fk(IDX.neck);
  Lq[IDX.head] = euler((nk.flex || 0) * 0.4, (nk.twist || 0) * 0.5, -(nk.side || 0) * 0.5); fk(IDX.head);
  for (const S of ['L', 'R']) {
    const sg = S === 'L' ? 1 : -1;
    // 鎖骨：elev 上提、prot 前伸
    const c = (P.cla && P.cla[S]) || {};
    let A = (P.arm && P.arm[S]) || {};
    if (A.hq) { const h = Q.norm(A.hq); A = Object.assign({}, A, { hand: { fwd: Q.rot(h, [0, -1, 0]), palm: Q.rot(h, [0, 0, 1]) } }); }   // 手的方向用四元數給，內插時照最短的轉法
    if (A.rel) {   // 目標寫在某根骨頭的靜止座標裡（例如 spC：跟著胸口動）
      const bi = IDX[A.rel], q = Gq[bi], h0 = Gh[bi], b0 = B[bi].head; A = Object.assign({}, A);
      if (A.ik) A.ik = V.add(h0, Q.rot(q, V.sub(A.ik, b0)));
      A.pole = Q.rot(q, A.pole || [0, 0, -1]);
      if (A.hand) A.hand = { fwd: Q.rot(q, A.hand.fwd), palm: Q.rot(q, A.hand.palm) };
    }
    if (A.q) for (const nm of ['cla', 'uarm', 'farm', 'farm2', 'hand']) { Lq[IDX[nm + S]] = Q.norm(A.q[nm]); fk(IDX[nm + S]); }   // 直接給每節的局部旋轉（兩個姿勢之間照關節角度內插）
    else {
    // 肩胛跟著手臂動（肩肱節律）：先估手臂在軀幹座標裡的方向
    const spq = Gq[IDX.spC];
    let adir;
    if (A.ik) { const shr = V.add(Gh[IDX.spC], Q.rot(spq, V.sub(B[IDX['uarm' + S]].head, B[IDX.spC].head))); adir = Q.rot(Q.conj(spq), V.norm(V.sub(A.ik, shr))); }
    else { const s0 = A.sh || [0, 0, 0]; adir = Q.rot(Q.mul(Q.axis([0, 0, 1], (s0[1] || 0) * sg), Q.axis([1, 0, 0], -(s0[0] || 0))), restDir('uarm' + S)); }
    const elevA = Math.acos(Math.max(-1, Math.min(1, -adir[1]))) / D;
    const autoE = Math.max(0, Math.min(32, 0.3 * (elevA - 25))), autoP = Math.max(-12, Math.min(18, adir[2] * 18 - Math.max(0, -adir[2]) * 6));
    const ce = (c.elev || 0) + (c.auto === 0 ? 0 : autoE), cp = (c.prot || 0) + (c.auto === 0 ? 0 : autoP);
    Lq[IDX['cla' + S]] = Q.mul(Q.axis([0, 0, 1], ce * sg), Q.axis([0, 1, 0], -cp * sg)); fk(IDX['cla' + S]);
    const uI = IDX['uarm' + S], fI = IDX['farm' + S], f2I = IDX['farm2' + S], hI = IDX['hand' + S];
    let Gu, Gf;
    const sh = Gh[uI] || V.add(Gh[IDX['cla' + S]], Q.rot(Gq[IDX['cla' + S]], V.sub(B[uI].head, B[IDX['cla' + S]].head)));
    if (A.ik) {
      const a = restLen('uarm' + S), b = restLen('farm' + S) + restLen('farm2' + S);
      const el = ik2(sh, A.ik, a, b, A.pole || [0, 0, -1]);
      const pl = P.hinge ? perp(sh, A.ik, A.pole || [0, 0, -1]) : A.pole || [0, 0, -1];
      Gu = Q.frames(restDir('uarm' + S), [0, 0, -1], V.sub(el, sh), pl);
      const fd = V.norm(V.sub(B[hI].head, B[fI].head));
      Gf = Q.frames(fd, [0, 0, -1], V.sub(A.ik, el), pl);
    } else {
      const s = A.sh || [0, 0, 0];   // [flex, abd, 內旋]
      const ax = restDir('uarm' + S);
      Gu = Q.mul(Q.axis([0, 0, 1], (s[1] || 0) * sg), Q.mul(Q.axis([1, 0, 0], -(s[0] || 0)), Q.axis(ax, -(s[2] || 0) * sg)));
      Gu = Q.mul(spq, Gu);
      Gf = Q.mul(Gu, Q.axis([1, 0, 0], -(A.el || 0)));
    }
    Lq[uI] = Q.mul(Q.conj(Gq[IDX['cla' + S]]), Gu); fk(uI);
    // 手：給全域方向 hand:{fwd, palm} 或相對前臂的 wrist:[flex, dev]＋pron
    const fax = V.norm(V.sub(B[hI].head, B[fI].head));
    let pron = A.pron || 0, wq = Q.id();
    if (A.hand) {
      // 靜止時手指朝 -y、掌心朝 +z
      const Gh_ = Q.frames([0, -1, 0], [0, 0, 1], A.hand.fwd, A.hand.palm);
      const loc = Q.mul(Q.conj(Gf), Gh_);
      let tw = Q.twistAngle(loc, fax);
      if (P.hinge) { const c = 45 * sg; while (tw > c + 180) tw -= 360; while (tw <= c - 180) tw += 360; }   // 前臂扭轉角取人做得到的那一圈，不會多轉一圈
      pron = tw; const twq = Q.axis(fax, tw); wq = Q.mul(Q.conj(twq), loc);
    } else if (A.wrist) wq = Q.mul(Q.axis([1, 0, 0], -(A.wrist[0] || 0)), Q.axis([0, 0, 1], (A.wrist[1] || 0) * sg));
    else if (!A.hand) { pron = (A.pron || 0); }
    const twFull = A.hand ? pron : -pron * sg;
    Lq[fI] = Q.mul(Q.conj(Gu), Q.mul(Gf, Q.axis(fax, twFull * 0.5))); fk(fI);
    Lq[f2I] = Q.axis(fax, twFull * 0.5); fk(f2I);
    Lq[hI] = wq; fk(hI);
    }
    // 手指：grip 0 張開、1 握拳
    const g = (P.grip && P.grip[S] != null) ? P.grip[S] : 0.15;
    for (const f of ['index', 'middle', 'ring', 'little']) {
      const sp_ = { index: 1.0, middle: 1.0, ring: 1.0, little: 1.0 }[f];
      Lq[IDX[f + '1' + S]] = Q.axis([1, 0, 0], -80 * g * sp_); fk(IDX[f + '1' + S]);
      Lq[IDX[f + '2' + S]] = Q.axis([1, 0, 0], -95 * g); fk(IDX[f + '2' + S]);
      Lq[IDX[f + '3' + S]] = Q.axis([1, 0, 0], -55 * g); fk(IDX[f + '3' + S]);
    }
    const th = (P.thumb && P.thumb[S] != null) ? P.thumb[S] : g;
    Lq[IDX['thumb1' + S]] = Q.mul(Q.axis([0, 1, 0], -35 * th * sg), Q.axis([1, 0, 0], -25 * th)); fk(IDX['thumb1' + S]);
    Lq[IDX['thumb2' + S]] = Q.axis([0, 0, 1], -40 * th * sg); fk(IDX['thumb2' + S]);
    Lq[IDX['thumb3' + S]] = Q.axis([0, 0, 1], -45 * th * sg); fk(IDX['thumb3' + S]);
    // 腳
    const Lg = (P.leg && P.leg[S]) || {};
    const tI = IDX['thigh' + S], sI = IDX['shin' + S], ftI = IDX['foot' + S], toI = IDX['toes' + S];
    const hip = V.add(Gh[IDX.pelvis], Q.rot(Gq[IDX.pelvis], V.sub(B[tI].head, B[IDX.pelvis].head)));
    let Gt, Gs;
    if (Lg.ik) {
      const a = restLen('thigh' + S), b = restLen('shin' + S);
      const pl = Lg.pole || [0, 0, 1];
      const kn = ik2(hip, Lg.ik, a, b, pl), ph = P.hinge ? perp(hip, Lg.ik, pl) : pl;
      Gt = Q.frames(restDir('thigh' + S), [0, 0, 1], V.sub(kn, hip), ph);
      Gs = Q.frames(restDir('shin' + S), [0, 0, 1], V.sub(Lg.ik, kn), ph);
    } else {
      const h = Lg.hip || [0, 0, 0];
      Gt = Q.mul(Gq[IDX.pelvis], Q.mul(Q.axis([0, 0, 1], (h[1] || 0) * sg), Q.mul(Q.axis([1, 0, 0], -(h[0] || 0)), Q.axis(restDir('thigh' + S), -(h[2] || 0) * sg))));
      Gs = Q.mul(Gt, Q.axis([1, 0, 0], Lg.knee || 0));
    }
    Lq[tI] = Q.mul(Q.conj(Gq[IDX.pelvis]), Gt); fk(tI);
    Lq[sI] = Q.mul(Q.conj(Gt), Gs); fk(sI);
    // 腳掌：全域 foot:{yaw, pitch, roll}（pitch 正＝腳尖往上）或相對小腿 ank:[背屈, 內翻]
    let Gf_;
    if (Lg.foot) { const f = Lg.foot; Gf_ = Q.mul(Q.axis([0, 1, 0], f.yaw || 0), Q.mul(Q.axis([1, 0, 0], -(f.pitch || 0)), Q.axis([0, 0, 1], (f.roll || 0) * sg))); }
    else { const a = Lg.ank || [0, 0]; Gf_ = Q.mul(Gs, Q.mul(Q.axis([1, 0, 0], -(a[0] || 0)), Q.axis([0, 0, 1], (a[1] || 0) * sg))); }
    Lq[ftI] = Q.mul(Q.conj(Gs), Gf_); fk(ftI);
    // 腳趾：toes 角度（正＝往上翹）；預設在腳跟抬起時保持貼地
    let tq;
    if (Lg.toes != null) tq = Q.axis([1, 0, 0], -Lg.toes);
    else if (Lg.foot && (Lg.foot.pitch || 0) < 0) tq = Q.axis([1, 0, 0], Math.max(-60, (Lg.foot.pitch || 0)) * -1 * -1);
    else tq = Q.id();
    Lq[toI] = tq; fk(toI);
  }
  return { q: Gq, h: Gh };
}
// 骨頭端點的全域位置（例如手掌中心）
function boneP(G, name, local) { const i = IDX[name]; return V.add(G.h[i], Q.rot(G.q[i], V.sub(local, B[i].head))); }
module.exports = { solve, V, Q, B, IDX, J, restDir, restLen, boneP, euler, D };
