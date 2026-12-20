/* ============================================================
   動作示範動畫：本專案自繪，不引用外部圖片
   側面看的人形，臉朝右。每個動作是幾個關鍵姿勢，中間平滑內插，連續播放。
   腳和撐地的手用「目標位置」指定，膝蓋、手肘由兩段式反向運動學算出，所以接觸點不會滑動。
   座標是畫布座標（寬 260、高 200，y 往下），地面在 y = MO_FLOOR。
   角度：0 = 朝下，90 = 朝前（右），180 = 朝上，-90 = 朝後（左）。
   ============================================================ */
const MO_W = 260, MO_H = 200, MO_FLOOR = 188;
const MO_L = { t: 50, nk: 7, hr: 12, ua: 29, fa: 26, th: 43, sh: 41, ft: 17, hl: 5 };
const moDir = a => { const r = a * Math.PI / 180; return [Math.sin(r), Math.cos(r)]; };
const moAdd = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k];
const moAng = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI;   // 從 a 指向 b 的角度
const moDist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/* 兩段式反向運動學：根部 r、目標 t、兩段長 a、b；side = -1 膝蓋往前（臉的方向），+1 往後 */
function moIK(r, t, a, b, side) {
  let d = moDist(r, t);
  const u = d > 1e-6 ? [(t[0] - r[0]) / d, (t[1] - r[1]) / d] : [0, 1];
  d = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, d));
  const al = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  const pick = s => { const c = Math.cos(s * al), n = Math.sin(s * al); return [r[0] + a * (u[0] * c - u[1] * n), r[1] + a * (u[0] * n + u[1] * c)]; };
  const k1 = pick(1), cr = u[0] * (k1[1] - r[1]) - u[1] * (k1[0] - r[0]);
  return (cr < 0) === (side < 0) ? k1 : pick(-1);
}

/* 姿勢 → 各關節位置 */
function moSolve(k) {
  const hip = k.hip, sho = moAdd(hip, moDir(k.t), MO_L.t), hd = k.hd == null ? k.t : k.hd;
  const neck = moAdd(sho, moDir(hd), MO_L.nk), head = moAdd(sho, moDir(hd), MO_L.nk + MO_L.hr);
  const arms = k.arms.map(a => {
    let el, wr;
    if (a.h) { el = moIK(sho, a.h, MO_L.ua, MO_L.fa, a.eb || 1); wr = a.h; }
    else { el = moAdd(sho, moDir(a.ua), MO_L.ua); wr = moAdd(el, moDir(a.fa), MO_L.fa); }
    const fa = moAng(el, wr);
    return { s: sho, e: el, w: wr, h: moAdd(wr, moDir(fa), 4) };
  });
  const legs = k.legs.map(l => {
    const an = [l[0], l[1]], kn = moIK(hip, an, MO_L.th, MO_L.sh, l[3] || -1), fd = moDir(l[2]);
    return { hip, k: kn, a: an, toe: moAdd(an, fd, MO_L.ft), heel: moAdd(an, fd, -MO_L.hl) };
  });
  return { hip, sho, neck, head, arms, legs };
}

/* 內插：兩個姿勢的數字逐一線性內插（兩個姿勢的結構要一樣） */
function moLerp(a, b, u) {
  if (typeof a === 'number') return a + (b - a) * u;
  if (Array.isArray(a)) return a.map((x, i) => moLerp(x, b[i], u));
  if (a && typeof a === 'object') { const o = {}; for (const k in a) o[k] = moLerp(a[k], b[k], u); return o; }
  return a;
}
const moEase = u => 0.5 - Math.cos(Math.PI * u) / 2;
function moAt(m, ms) {
  const seq = m.seq, tot = seq.reduce((s, x) => s + x[1], 0);
  let t = ((ms / 1000) % tot + tot) % tot, i = 0;
  while (t > seq[i][1] && i < seq.length - 1) { t -= seq[i][1]; i++; }
  const a = m.fr[seq[i][0]], b = m.fr[seq[(i + 1) % seq.length][0]];
  return { pose: moLerp(a, b, moEase(seq[i][1] ? Math.min(1, t / seq[i][1]) : 0)), cue: seq[i][2] || '' };
}
const moTotal = m => m.seq.reduce((s, x) => s + x[1], 0);

/* ---------- 姿勢小幫手 ---------- */
const MO_AY = MO_FLOOR - 5;                                 // 腳掌平放時踝關節的高度
const moTip = (tx, a) => { const d = moDir(a); return [tx - d[0] * MO_L.ft, MO_FLOOR - 3 - d[1] * MO_L.ft, a]; };   // 用腳尖站：腳尖在 tx
/* 從腳踝到肩膀一直線（棒式、伏地挺身）：回傳髖的位置與軀幹角度 */
function moLine(an, sh) {
  const tot = MO_L.th + MO_L.sh + MO_L.t, d = moDist(an, sh), k = (MO_L.th + MO_L.sh) / tot;
  const v = [(sh[0] - an[0]) / d, (sh[1] - an[1]) / d], hip = [an[0] + v[0] * tot * k, an[1] + v[1] * tot * k];
  return { hip, t: moAng(hip, sh) };
}
const moStand = (x, arms, dy) => ({ hip: [x - 2, MO_AY - MO_L.th - MO_L.sh + 0.5 + (dy || 0)], t: 180, legs: [[x, MO_AY, 90], [x - 7, MO_AY, 90]], arms });
const MO_HANG = [{ ua: 3, fa: 5 }, { ua: -3, fa: 2 }];

/* ---------- 各動作 ---------- */
/* seq：[姿勢名, 到下一個姿勢的秒數, 這段的提示]；eq：db 兩手各一顆啞鈴、db1 一顆捧著、band 彈力帶；hi：要上色的部位 */
const MOTION = (() => {
  const M = {};
  const sqUp = (arms) => moStand(118, arms), goblet = [{ ua: 18, fa: 168 }, { ua: 14, fa: 164 }];
  M.st_squat = { hi: ['th', 'pel'], cue: '下 2 秒、上 1 秒',
    fr: { up: sqUp([{ ua: 75, fa: 80 }, { ua: 70, fa: 76 }]), dn: { hip: [92, 148], t: 146, legs: [[118, MO_AY, 90], [111, MO_AY, 90]], arms: [{ ua: 88, fa: 90 }, { ua: 84, fa: 86 }] } },
    seq: [['up', 2, '往下坐，膝蓋跟著腳尖'], ['dn', 0.3, '大腿至少到水平'], ['dn', 1, '踩地站起來'], ['up', 0.7, '']] };
  M.hy_squat = { hi: ['th', 'pel'], eq: 'db1', cue: '下 2 秒、上 1 秒',
    fr: { up: sqUp(goblet), dn: { hip: [104, 151], t: 164, legs: [[118, MO_AY, 90], [111, MO_AY, 90]], arms: [{ ua: 22, fa: 166 }, { ua: 18, fa: 162 }] } },
    seq: [['up', 2, '啞鈴貼胸，往下坐'], ['dn', 0.3, '上身挺直，手肘在膝蓋內側'], ['dn', 1, '踩地站起來'], ['up', 0.7, '']] };
  M.hy_rdl = { hi: ['th', 'pel'], eq: 'db', cue: '下 3 秒、上 1 秒',
    fr: { up: moStand(118, MO_HANG), dn: { hip: [86, 110], t: 112, hd: 120, legs: [[118, MO_AY, 90], [111, MO_AY, 90]], arms: [{ ua: -6, fa: -6 }, { ua: -10, fa: -10 }] } },
    seq: [['up', 3, '屁股往後推，啞鈴沿大腿滑下'], ['dn', 0.3, '大腿後側拉緊就停'], ['dn', 1.1, '夾臀站直'], ['up', 0.6, '']] };
  M.st_rdl = { hi: ['th', 'pel'], cue: '下 2 秒、上 1 秒',
    fr: { up: { hip: [116, 104.5], t: 180, legs: [[118, MO_AY, 90], [106, 177, 60]], arms: MO_HANG },
      dn: { hip: [100, 108], t: 98, hd: 104, legs: [[118, MO_AY, 90], [20, 120, -10]], arms: [{ ua: 6, fa: 6 }, { ua: 0, fa: 0 }] } },
    seq: [['up', 2, '身體前傾，後腳往後伸直'], ['dn', 0.4, '身體和後腳成一直線'], ['dn', 1.2, '站回來'], ['up', 0.6, '']] };
  M.st_split = { hi: ['th', 'pel'], cue: '下 2 秒、上 1 秒', bench: [22, 150, 58, 38],
    fr: { up: { hip: [114, 108], t: 176, legs: [[152, MO_AY, 90], [62, 142, -96]], arms: MO_HANG },
      dn: { hip: [108, 136], t: 170, legs: [[152, MO_AY, 90], [62, 142, -96]], arms: [{ ua: 6, fa: 4 }, { ua: 0, fa: 2 }] } },
    seq: [['up', 2, '後腳放椅子上，直直往下'], ['dn', 0.3, '後膝靠近地面，前膝對著腳尖'], ['dn', 1, '用前腳踩起來'], ['up', 0.7, '']] };
  M.st_lunge = { hi: ['th', 'pel'], cue: '跨出去、踩回來',
    fr: { a: moStand(118, MO_HANG),
      b: { hip: [128, 116], t: 176, legs: [[158, 160, 70], [111, MO_AY, 90]], arms: MO_HANG },
      c: { hip: [124, 136], t: 174, legs: [[162, MO_AY, 90], moTip(80, 55)], arms: [{ ua: 6, fa: 4 }, { ua: -2, fa: 0 }] } },
    seq: [['a', 0.6, '往前跨一大步'], ['b', 0.6, ''], ['c', 0.4, '後膝靠近地面'], ['c', 0.7, '前腳一推'], ['b', 0.6, '踩回原位'], ['a', 0.6, '']] };
  M.st_calf = { hi: ['sh'], cue: '上 1 秒、停 1 秒、下 3 秒',
    fr: { dn: moStand(118, MO_HANG), up: { hip: [119.5, 91], t: 180, legs: [moTip(135, 52), moTip(128, 52)], arms: MO_HANG } },
    seq: [['dn', 1, '腳跟往上'], ['up', 1, '停在最高點'], ['up', 3, '慢慢放下'], ['dn', 0.5, '']] };
  M.st_bridge = { hi: ['pel', 'th'], cue: '上 1 秒、停 2 秒、下 2 秒',
    fr: { dn: { hip: [112, 175], t: -90, hd: -90, legs: [[160, MO_AY, 90], [154, MO_AY, 90]], arms: [{ ua: 88, fa: 92 }, { ua: 86, fa: 90 }] },
      up: { hip: [106, 152], t: -63, hd: -90, legs: [[160, MO_AY, 90], [154, MO_AY, 90]], arms: [{ ua: 88, fa: 92 }, { ua: 86, fa: 90 }] } },
    seq: [['dn', 1, '腳跟踩地，屁股抬起'], ['up', 2, '肩膀到膝蓋一直線，夾臀'], ['up', 2, '慢慢放下'], ['dn', 0.6, '']] };
  const plank = (dip) => { const an = [38, MO_FLOOR - 19], sh = [172, MO_FLOOR - 5 - MO_L.ua + dip], L = moLine(an, sh);
    return { hip: [L.hip[0], L.hip[1] + dip * 0.6], t: L.t, hd: L.t + 6, legs: [[an[0], an[1], 12], [an[0] - 5, an[1], 12]], arms: [{ ua: 0, fa: 90 }, { ua: -2, fa: 90 }] }; };
  M.st_plank = { hi: ['tor'], cue: '撐住，自然呼吸',
    fr: { a: plank(0), b: plank(1.5) }, seq: [['a', 2, '頭、背、臀一直線'], ['b', 2, '肚子收緊，不要塌腰']] };
  const side = (lift) => { const an = [44, MO_AY], sh = [176, MO_FLOOR - 5 - MO_L.ua], L = moLine(an, sh);
    return { hip: [L.hip[0], L.hip[1] + lift], t: L.t, hd: L.t, legs: [[an[0], an[1], 90], [an[0] - 2, an[1] - 9, 90]], arms: [{ ua: 0, fa: 90 }, { ua: 178, fa: 180 }] }; };
  M.st_side_plank = { hi: ['tor'], cue: '撐住，自然呼吸',
    fr: { a: side(0), b: side(-1.5) }, seq: [['a', 2, '用手肘和腳側撐住'], ['b', 2, '屁股別往下掉']] };
  const dbBase = { hip: [124, 174], t: -90, hd: -90 };
  const dbug = (nA, fA, nL, fL) => Object.assign({}, dbBase, { arms: [nA, fA], legs: [nL, fL] });
  const armUp = { ua: 180, fa: 180 }, armBack = { ua: 262, fa: 264 }, legTT = [158, 132, 150], legOut = [204, 164, 120];
  M.st_deadbug = { hi: ['tor'], cue: '慢慢伸、慢慢收',
    fr: { a: dbug(armUp, armUp, legTT, [152, 132, 150]), b: dbug(armBack, armUp, legTT, legOut), c: dbug(armUp, armBack, legOut, [152, 132, 150]) },
    seq: [['a', 1.5, '下背貼地'], ['b', 0.6, '對側手腳伸出去'], ['b', 1.5, '收回'], ['a', 1.5, '換另一側'], ['c', 0.6, ''], ['c', 1.5, '']] };
  const bd = (nA, fL) => ({ hip: [111, 135], t: 103.5, hd: 110, legs: [[68, 176, -95], fL], arms: [nA, { ua: 0, fa: 0 }] });
  M.st_birddog = { hi: ['tor', 'pel'], cue: '伸出去停 2 秒',
    fr: { a: bd({ ua: 0, fa: 0 }, [62, 176, -95]), b: bd({ ua: 96, fa: 96 }, [28, 136, -84]) },
    seq: [['a', 1.5, '雙手在肩膀下、膝蓋在髖下'], ['b', 2, '對側手腳伸直，背不要扭'], ['b', 1.5, '慢慢收回'], ['a', 0.6, '']] };
  M.st_antirot = { hi: ['tor'], cue: '推出去停 2 秒', eq: 'band', band: [104, 90],
    fr: { a: Object.assign(moStand(118, [{ ua: 20, fa: 162 }, { ua: 16, fa: 158 }], 3), { hip: [114, 105] }),
      b: Object.assign(moStand(118, [{ ua: 88, fa: 90 }, { ua: 86, fa: 88 }], 3), { hip: [114, 105] }) },
    seq: [['a', 1.2, '拉著彈力帶站穩'], ['b', 2, '手推直，身體不被拉轉'], ['b', 1.2, '收回胸口'], ['a', 0.6, '']] };
  const push = (y) => { const an = [44, MO_FLOOR - 19], sh = [176, y], L = moLine(an, sh);
    return { hip: L.hip, t: L.t, hd: L.t + 8, legs: [[an[0], an[1], 12], [an[0] - 5, an[1], 12]], arms: [{ h: [174, MO_FLOOR - 6], eb: 1 }, { h: [169, MO_FLOOR - 6], eb: 1 }] }; };
  M.st_pushup = { hi: ['ua', 'tor'], cue: '下 2 秒、上 1 秒',
    fr: { up: push(MO_FLOOR - 60), dn: push(MO_FLOOR - 22) },
    seq: [['up', 2, '身體一直線往下'], ['dn', 0.3, '胸口接近地面'], ['dn', 1, '推起來'], ['up', 0.7, '']] };
  M.st_row = { hi: ['ua', 'tor'], eq: 'band', band: [252, 100], cue: '拉 1 秒、放 2 秒',
    fr: { a: moStand(118, [{ ua: 80, fa: 84 }, { ua: 76, fa: 80 }], 4), b: moStand(118, [{ ua: -40, fa: 88 }, { ua: -44, fa: 84 }], 4) },
    seq: [['a', 1, '先夾肩胛，手肘往後拉'], ['b', 0.5, '停一下'], ['b', 2, '慢慢放回去'], ['a', 0.5, '']] };
  const rowB = { hip: [88, 108], t: 94, hd: 100 }, rowL = [[128, MO_AY, 90], [46, 144, -92]];
  M.hy_row = { hi: ['ua', 'tor'], eq: 'db1', bench: [24, 150, 88, 38], cue: '拉 1 秒、放 2 秒',
    fr: { dn: Object.assign({}, rowB, { legs: rowL, arms: [{ ua: 0, fa: 0 }, { h: [106, 147], eb: 1 }] }),
      up: Object.assign({}, rowB, { legs: rowL, arms: [{ ua: -100, fa: -4 }, { h: [106, 147], eb: 1 }] }) },
    seq: [['dn', 1, '手肘往屁股方向拉'], ['up', 0.4, '夾背'], ['up', 2, '慢慢放下'], ['dn', 0.5, '']] };
  const rt = (sy) => { const an = [44, MO_AY - 3], sh = [148, sy], L = moLine(an, sh);
    return { hip: L.hip, t: L.t, hd: L.t, legs: [[an[0], an[1], 160], [an[0] - 4, an[1], 160]], arms: [{ h: [150, 112], eb: -1 }, { h: [145, 112], eb: -1 }] }; };
  M.hy_row_table = { hi: ['ua', 'tor'], table: [118, 106, 92], cue: '拉 1 秒、放 2 秒',
    fr: { dn: rt(164), up: rt(130) },
    seq: [['dn', 1, '身體一直線，胸口拉向桌緣'], ['up', 0.4, '夾背'], ['up', 2, '慢慢放下'], ['dn', 0.5, '']] };
  const prB = { hip: [122, 137], t: -90, hd: -90, legs: [[164, MO_AY, 90], [158, MO_AY, 90]] };
  M.hy_press = { hi: ['ua', 'tor'], eq: 'db', bench: [34, 150, 112, 38], cue: '下 2 秒、上 1 秒',
    fr: { up: Object.assign({}, prB, { arms: [{ ua: 178, fa: 178 }, { ua: 176, fa: 176 }] }),
      dn: Object.assign({}, prB, { arms: [{ ua: 16, fa: 180 }, { ua: 12, fa: 176 }] }) },
    seq: [['up', 2, '啞鈴慢慢放到胸口旁'], ['dn', 0.3, '手肘略低於胸'], ['dn', 1, '往上推'], ['up', 0.7, '']] };
  const fpB = { hip: [120, 175], t: -90, hd: -90, legs: [[154, MO_AY, 90], [148, MO_AY, 90]] };
  M.hy_press_floor = { hi: ['ua', 'tor'], eq: 'db', cue: '下 2 秒、上 1 秒',
    fr: { up: Object.assign({}, fpB, { arms: [{ ua: 178, fa: 178 }, { ua: 176, fa: 176 }] }),
      dn: Object.assign({}, fpB, { arms: [{ ua: 72, fa: 180 }, { ua: 68, fa: 176 }] }) },
    seq: [['up', 2, '躺在地上，啞鈴慢慢放下'], ['dn', 0.3, '上臂輕碰地面'], ['dn', 1, '往上推'], ['up', 0.7, '']] };
  M.hy_curl = { hi: ['ua'], eq: 'db', cue: '上 1 秒、下 2 秒',
    fr: { dn: moStand(118, [{ ua: 2, fa: 4 }, { ua: -2, fa: 2 }]), up: moStand(118, [{ ua: -6, fa: 150 }, { ua: -10, fa: 146 }]) },
    seq: [['dn', 1, '手肘貼身體，彎起來'], ['up', 0.4, ''], ['up', 2, '慢慢放下'], ['dn', 0.5, '']] };
  M.hy_tri = { hi: ['ua'], eq: 'db1', bench: [60, 150, 72, 38], cue: '下 2 秒、上 1 秒',
    fr: { up: { hip: [100, 137], t: 178, legs: [[150, MO_AY, 90], [144, MO_AY, 90]], arms: [{ ua: 178, fa: 180 }, { ua: 176, fa: 178 }] },
      dn: { hip: [100, 137], t: 178, legs: [[150, MO_AY, 90], [144, MO_AY, 90]], arms: [{ ua: 166, fa: 334 }, { ua: 164, fa: 332 }] } },
    seq: [['up', 2, '坐穩，手肘朝前，啞鈴放到頭後'], ['dn', 0.3, ''], ['dn', 1, '推直'], ['up', 0.7, '']] };
  const ytw = (lift) => ({ hip: [102, 177], t: 90, hd: 98, legs: [[19, 182, -95], [14, 182, -95]], arms: [{ ua: 100 + lift, fa: 100 + lift }, { ua: 98 + lift, fa: 98 + lift }] });
  M.st_ytw = { hi: ['ua'], cue: '抬起停 2 秒',
    fr: { dn: ytw(0), up: ytw(14) },
    seq: [['dn', 1, '趴著，大拇指朝上'], ['up', 2, '手臂離地，夾肩胛'], ['up', 1.2, '放下'], ['dn', 0.6, '']] };
  M.st_ankle = { hi: ['sh'], cue: '單腳站 30 秒',
    fr: { a: { hip: [116, 98.5], t: 180, legs: [[118, MO_AY, 90], [136, 140, 20]], arms: [{ ua: 30, fa: 30 }, { ua: -30, fa: -30 }] },
      b: { hip: [117, 98.5], t: 178, legs: [[118, MO_AY, 90], [137, 140, 20]], arms: [{ ua: 34, fa: 34 }, { ua: -26, fa: -26 }] } },
    seq: [['a', 1.6, '單腳站穩，膝蓋微彎'], ['b', 1.6, '眼睛看前面']] };
  const air = (dy, legs) => ({ hip: [116, 98.5 - dy], t: 180, legs, arms: [{ ua: 160, fa: 170 }, { ua: 156, fa: 166 }] });
  M.pw_squat_jump = { hi: ['th', 'sh'], cue: '蹲、跳、軟著地',
    fr: { st: moStand(118, MO_HANG), dn: { hip: [96, 140], t: 148, legs: [[118, MO_AY, 90], [111, MO_AY, 90]], arms: [{ ua: -40, fa: -30 }, { ua: -44, fa: -34 }] },
      to: { hip: [116, 92], t: 180, legs: [moTip(135, 40), moTip(128, 40)], arms: [{ ua: 160, fa: 170 }, { ua: 156, fa: 166 }] },
      up: air(22, [[118, MO_AY - 26, 50], [111, MO_AY - 26, 50]]),
      ld: { hip: [98, 136], t: 150, legs: [[118, MO_AY, 90], [111, MO_AY, 90]], arms: [{ ua: 60, fa: 70 }, { ua: 56, fa: 66 }] } },
    seq: [['st', 0.7, '蹲下，手往後擺'], ['dn', 0.25, '用力往上跳'], ['to', 0.25, ''], ['up', 0.35, '腳尖先著地'], ['ld', 0.6, '膝蓋彎曲吸收'], ['st', 0.8, '站好再下一下']] };
  M.pw_pogo = { hi: ['sh'], cue: '短、快、輕',
    fr: { g: { hip: [116, 95], t: 180, legs: [moTip(135, 60), moTip(128, 60)], arms: [{ ua: 20, fa: 60 }, { ua: 16, fa: 56 }] },
      a: { hip: [116, 85], t: 180, legs: [[122, MO_AY - 16, 40], [115, MO_AY - 16, 40]], arms: [{ ua: 24, fa: 64 }, { ua: 20, fa: 60 }] } },
    seq: [['g', 0.18, '用腳踝彈，膝蓋幾乎不彎'], ['a', 0.18, '']] };
  const spl = (fx, bx, y, fwd) => ({ hip: [120, y], t: 176, legs: fwd ? [[fx, MO_AY, 90], moTip(bx, 55)] : [moTip(bx, 55), [fx, MO_AY, 90]], arms: fwd ? [{ ua: -30, fa: -20 }, { ua: 30, fa: 50 }] : [{ ua: 30, fa: 50 }, { ua: -30, fa: -20 }] });
  /* 單腳跳停：同一隻腳向前跳、落地停住，再跳回原位停住；另一腳彎著懸空 */
  const hop1 = (x, dy, arms, t) => ({ hip: [x - 2 - (dy ? dy * 0.6 : 0), 99.5 + (dy || 0)], t: t || 180, legs: [[x, MO_AY, 90], [x - 14 - (dy ? dy * 0.4 : 0), 150 + (dy ? dy * 0.4 : 0), 20]], arms });
  const hopAir = (x, back) => ({ hip: [x, 90], t: back ? 186 : 174, legs: [[x + (back ? -4 : 8), MO_AY - 28, back ? 80 : 60], [x - 16, 140, 20]], arms: back ? [{ ua: 30, fa: 50 }, { ua: 26, fa: 46 }] : [{ ua: 80, fa: 90 }, { ua: 76, fa: 86 }] });
  M.pw_hop_stick = { hi: ['th', 'sh'], cue: '跳出去、停 2 秒',
    fr: { s0: hop1(96, 0, MO_HANG), d0: hop1(96, 16, [{ ua: -40, fa: -30 }, { ua: -44, fa: -34 }], 154), a1: hopAir(117),
      l1: hop1(138, 16, [{ ua: 60, fa: 72 }, { ua: 56, fa: 68 }], 152),
      a0: hopAir(117, 1), l0: hop1(96, 16, [{ ua: 60, fa: 72 }, { ua: 56, fa: 68 }], 152) },
    seq: [['s0', 0.6, '單腳站，膝蓋微彎'], ['d0', 0.3, '往前跳'], ['a1', 0.3, ''], ['l1', 0.5, '屁股往後坐，膝蓋對腳尖'], ['l1', 1.6, '停住 2 秒不晃'], ['l1', 0.3, '再跳回原位'],
      ['a0', 0.3, ''], ['l0', 0.5, '一樣停穩'], ['l0', 1.4, ''], ['s0', 0.5, '']] };
  M.pw_split_jump = { hi: ['th'], cue: '跳起來換腳',
    fr: { a: spl(152, 88, 138, 1), b: { hip: [120, 92], t: 180, legs: [[134, 162, 60], [108, 158, 30]], arms: [{ ua: 10, fa: 30 }, { ua: 0, fa: 20 }] },
      c: spl(152, 88, 138, 0), d: { hip: [120, 92], t: 180, legs: [[108, 158, 30], [134, 162, 60]], arms: [{ ua: 0, fa: 20 }, { ua: 10, fa: 30 }] } },
    seq: [['a', 0.5, '弓箭步蹲低'], ['b', 0.4, '跳起來空中換腳'], ['c', 0.5, '軟著地'], ['d', 0.4, ''], ['a', 0.1, '']] };
  Object.keys(M).forEach(id => Object.keys(M[id].fr).forEach(k => { const f = M[id].fr[k]; if (f.hd == null) f.hd = f.t; }));
  return M;
})();
/* 增肌動作依器材換示範：沒有器材、背包時改成徒手做法；固定或可調式啞鈴的臥推躺在地上做 */
const MOTION_EQ = {
  hy_squat: { none: 'st_split' },
  hy_rdl: { none: 'st_rdl' },
  hy_press: { none: 'st_pushup', pack: 'st_pushup', db: 'hy_press_floor', adj: 'hy_press_floor' },
  hy_row: { none: 'hy_row_table' },
  hy_curl: { none: 'hy_row_table' },
  hy_tri: { none: 'st_pushup' }
};
const MO_VARIANT = ['hy_press_floor', 'hy_row_table'];          // 只在換器材時用到、不在動作庫裡的示範

function validateMotion() {
  const errs = [];
  Object.keys(MOTION).forEach(id => {
    const m = MOTION[id];
    if (typeof EX !== 'undefined' && !EX[id] && MO_VARIANT.indexOf(id) < 0) errs.push('MOTION ' + id + ' 不是動作庫裡的動作');
    if (m.table && m.table.length !== 3) errs.push('MOTION ' + id + ' 桌子格式不對');
    m.seq.forEach(s => { if (!m.fr[s[0]]) errs.push('MOTION ' + id + ' 缺姿勢 ' + s[0]); if (!(s[1] >= 0)) errs.push('MOTION ' + id + ' 秒數不對'); });
    const keys = Object.keys(m.fr), shape = v => typeof v === 'number' ? 0 : Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.keys(v).sort().map(x => x + ':' + JSON.stringify(shape(v[x]))).join(',') : v, sig = k => JSON.stringify(shape(m.fr[k]));
    keys.forEach(k => { if (sig(k) !== sig(keys[0])) errs.push('MOTION ' + id + ' 姿勢 ' + k + ' 的結構和 ' + keys[0] + ' 不同'); });
  });
  return errs;
}
function validateMotionEq() {
  const errs = [];
  Object.keys(MOTION_EQ).forEach(x => Object.keys(MOTION_EQ[x]).forEach(k => { if (!MOTION[MOTION_EQ[x][k]]) errs.push('MOTION_EQ ' + x + '.' + k + ' 指到不存在的示範'); }));
  return errs;
}
