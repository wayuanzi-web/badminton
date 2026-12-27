/* ============================================================
   增肌：動作、器材版本、組數帳與漸進規則（純邏輯，不碰 DOM）
   劑量的算法照使用者的速查表：
   - 有效組：停下來時還能再做 0–3 下標準動作（RIR 0–3）、行程完整、目標肌真的出力；熱身組不算
   - 主力肌群算 1 組，輔助肌群算 0.5 組；單邊動作左右各做一輪合起來算 1 組
   - 新手每週每個肌群 6–10 組，練幾個月後想加強的部位再往 10–16 組加
   - 漸進：同重量多做 1 下，或次數到頂之後加重
   ============================================================ */
const HY_EQ = [
  { k: 'none', n: '沒有器材', d: '徒手，用比較難的姿勢、單腳、放慢下放來加難度。', step: 0 },
  { k: 'pack', n: '背包', d: '背包裝書或寶特瓶加重。重量用體重計量：背著量一次、不背量一次，相減。', step: 1 },
  { k: 'db', n: '固定重量啞鈴', d: '家裡有一兩組固定重量的啞鈴。', step: 2 },
  { k: 'adj', n: '可調式啞鈴', d: '可以一次加 1 公斤左右。', step: 1 },
  { k: 'gym', n: '健身房', d: '啞鈴和器材齊全。', step: 2 }
];
const HY_EQ_K = HY_EQ.map(e => e.k);
const hyEq = k => HY_EQ.find(e => e.k === k) || HY_EQ[0];

const HY_GROUPS = {
  quad: '股四頭肌（大腿前側）',
  post: '腿後側與臀部',
  chest: '胸',
  back: '背',
  bi: '二頭肌',
  tri: '三頭肌',
  rdelt: '肩膀後側',
  calf: '小腿'
};
const HY_GROUP_ORDER = ['quad', 'post', 'chest', 'back', 'bi', 'tri', 'rdelt', 'calf'];
/* 可以選來加強的肌群（每個都有一個主力動作） */
const HY_FOCUS_OK = ['quad', 'post', 'chest', 'back', 'bi', 'tri'];
const HY_FOCUS_AFTER = 16;             // 練滿約 8 週（16 次）才開放加強部位

/* 動作：x 動作庫代碼；big 大肌群動作（組間休息較長）；m 每做 1 組算到哪些肌群；v 各器材的做法（uni 單邊動作）；
   lite 保養動作：重量可填可不填，也不叫人加重；lad 沒有器材（或 lite）時一個比一個難的做法，做到次數上限就往下一個換 */
const HY_EX = [
  {
    x: 'hy_squat', big: 1, m: { quad: 1 },
    lad: [
      { n: '後腳抬高分腿蹲，下放 3 秒', tip: '往下數 3 秒，站起來照平常速度。左右各做一輪算 1 組。' },
      { n: '後腳抬高分腿蹲，底部停 2 秒', tip: '往下數 3 秒，最低點停 2 秒再站起來。左右各做一輪算 1 組。' },
      { n: '單腳坐站', tip: '坐在椅子前緣，單腳站起來、慢慢坐回去，另一腳離地。旁邊放椅背可以扶。左右各做一輪算 1 組。' }
    ],
    v: {
      none: { n: '後腳抬高分腿蹲', uni: 1, tip: '後腳放椅子上，左右各做一輪算 1 組。太輕鬆就下蹲數 3 秒。' },
      pack: { n: '背包高腳杯深蹲', tip: '背包抱在胸前，手肘朝下。' },
      db: { n: '啞鈴高腳杯深蹲', tip: '雙手捧住一顆啞鈴的一端，貼在胸前。' },
      adj: { n: '啞鈴高腳杯深蹲', tip: '雙手捧住一顆啞鈴的一端，貼在胸前。' },
      gym: { n: '高腳杯深蹲', tip: '用啞鈴或壺鈴，貼在胸前。' }
    }
  },
  {
    x: 'hy_rdl', big: 1, m: { post: 1 },
    lad: [
      { n: '單腳羅馬尼亞硬舉，底部停 2 秒', tip: '下去數 3 秒，最低點停 2 秒再起來。左右各做一輪算 1 組。' },
      { n: '單腳臀推', tip: '上背靠在沙發或椅子邊緣，單腳踩地把臀部頂高，頂端停 2 秒。左右各做一輪算 1 組。' }
    ],
    v: {
      none: { n: '單腳羅馬尼亞硬舉', uni: 1, tip: '徒手，下去數 3 秒。左右各做一輪算 1 組。' },
      pack: { n: '背包羅馬尼亞硬舉', tip: '雙手提背包，沿著大腿往下滑。' },
      db: { n: '啞鈴羅馬尼亞硬舉', tip: '雙手各一顆啞鈴，沿著大腿往下滑。' },
      adj: { n: '啞鈴羅馬尼亞硬舉', tip: '雙手各一顆啞鈴，沿著大腿往下滑。' },
      gym: { n: '啞鈴羅馬尼亞硬舉', tip: '雙手各一顆啞鈴，沿著大腿往下滑。' }
    }
  },
  {
    x: 'hy_press', big: 1, m: { chest: 1, tri: 0.5 },
    lad: [
      { n: '腳墊高伏地挺身', tip: '腳放在椅子或沙發上，身體維持一直線。' },
      { n: '腳墊高伏地挺身，下放 3 秒', tip: '腳墊高，往下數 3 秒，胸口接近地面再推起。' },
      { n: '腳墊高伏地挺身，底部停 2 秒', tip: '腳墊高，往下數 3 秒，胸口接近地面停 2 秒再推起。' }
    ],
    v: {
      none: { n: '伏地挺身', tip: '太輕鬆就把腳墊高，或下放數 3 秒。' },
      pack: { n: '背包負重伏地挺身', tip: '背包背在背上，背帶拉緊不要晃。' },
      db: { n: '啞鈴地板臥推', tip: '沒有椅凳就躺在地上推，手肘碰地再推起。' },
      adj: { n: '啞鈴地板臥推', tip: '沒有椅凳就躺在地上推，手肘碰地再推起。' },
      gym: { n: '啞鈴臥推', tip: '躺在平板椅上。' }
    }
  },
  {
    x: 'hy_row', big: 1, m: { back: 1, bi: 0.5 },
    lad: [
      { n: '桌下划船，腿伸直', tip: '腳往前移、膝蓋伸直，身體一直線，胸口拉向桌面。' },
      { n: '桌下划船，腳墊高', tip: '腳放在椅子上，身體接近水平。先確認桌子夠穩、不會翻。' },
      { n: '桌下划船，腳墊高、頂端停 2 秒', tip: '腳墊高，胸口靠近桌面時停 2 秒再放下。' }
    ],
    v: {
      none: { n: '桌下反向划船', tip: '躺在堅固的桌子下，抓桌緣把胸口拉向桌面。腳往前移會比較難。' },
      pack: { n: '單手背包划船', uni: 1, tip: '一手一膝撐在椅子上，另一手提背包往後拉。左右各做一輪算 1 組。' },
      db: { n: '單手啞鈴划船', uni: 1, tip: '一手一膝撐在椅子上。左右各做一輪算 1 組。' },
      adj: { n: '單手啞鈴划船', uni: 1, tip: '一手一膝撐在椅子上。左右各做一輪算 1 組。' },
      gym: { n: '單手啞鈴划船', uni: 1, tip: '一手一膝撐在平板椅上。左右各做一輪算 1 組。' }
    }
  },
  {
    x: 'hy_curl', big: 0, m: { bi: 1 },
    lad: [
      { n: '反手桌下划船，下放 3 秒', tip: '掌心朝自己拉起來，往下放數 3 秒。' },
      { n: '反手桌下划船，頂端停 2 秒', tip: '拉到最高停 2 秒，再數 3 秒放下。' }
    ],
    v: {
      none: { n: '反手桌下划船', m: { bi: 1, back: 0.5 }, tip: '跟桌下划船一樣，但掌心朝自己，專心用手臂彎起來。' },
      pack: { n: '背包彎舉', tip: '雙手抓背包提把，手肘貼住身體。' },
      db: { n: '啞鈴彎舉', tip: '手肘貼住身體，不要甩。' },
      adj: { n: '啞鈴彎舉', tip: '手肘貼住身體，不要甩。' },
      gym: { n: '啞鈴彎舉', tip: '手肘貼住身體，不要甩。' }
    }
  },
  {
    x: 'hy_tri', big: 0, m: { tri: 1 },
    lad: [
      { n: '窄距伏地挺身，下放 3 秒', tip: '雙手比肩窄，往下數 3 秒，手肘貼著身體。' },
      { n: '腳墊高窄距伏地挺身', tip: '腳放在椅子上，雙手比肩窄，手肘貼著身體。' }
    ],
    v: {
      none: { n: '窄距伏地挺身', m: { tri: 1, chest: 0.5 }, tip: '雙手比肩窄，手肘貼著身體往後。太難就跪姿。' },
      pack: { n: '背包過頭三頭肌屈伸', tip: '雙手抓背包，從頭後放下再推直。' },
      db: { n: '啞鈴過頭三頭肌屈伸', tip: '雙手捧一顆啞鈴，從頭後放下再推直，手肘朝前。' },
      adj: { n: '啞鈴過頭三頭肌屈伸', tip: '雙手捧一顆啞鈴，從頭後放下再推直，手肘朝前。' },
      gym: { n: '啞鈴過頭三頭肌屈伸', tip: '坐著做，背靠穩。' }
    }
  },
  {
    x: 'st_ytw', big: 0, m: { rdelt: 1 }, lite: 1, lo: 10, hi: 15,
    lad: [
      { n: '趴姿 Y-T-W，每個位置停 4 秒', tip: 'Y、T、W 每個位置停 4 秒，肩胛往後夾，脖子放鬆。Y、T、W 各一次算 1 下。' },
      { n: '趴姿 Y-T-W，每個位置停 6 秒', tip: 'Y、T、W 每個位置停 6 秒，肩胛往後夾，脖子放鬆。Y、T、W 各一次算 1 下。' }
    ],
    v: {
      none: { n: '趴姿 Y-T-W', tip: '趴著，手臂依序擺成 Y、T、W 抬離地面，拇指朝上，停 2 秒。Y、T、W 各一次算 1 下。' },
      pack: { n: '趴姿 Y-T-W', tip: '趴著，手臂依序擺成 Y、T、W 抬離地面，拇指朝上，停 2 秒。Y、T、W 各一次算 1 下。' },
      db: { n: '趴姿 Y-T-W', tip: '可以拿 1 公斤的小啞鈴或水瓶。肩膀保養用輕重量就好，不用拚重。' },
      adj: { n: '趴姿 Y-T-W', tip: '可以拿 1 公斤的小啞鈴或水瓶。肩膀保養用輕重量就好，不用拚重。' },
      gym: { n: '趴姿 Y-T-W', tip: '趴在斜板上做，拿 1–2 公斤的啞鈴。肩膀保養用輕重量就好。' }
    }
  },
  {
    x: 'st_calf', big: 0, m: { calf: 1 }, lo: 10, hi: 15, opt: 'calf',
    lad: [
      { n: '單腳提踵，下放 3 秒', tip: '踮到最高，往下數 3 秒，腳跟低於階梯。左右各做一輪算 1 組。' },
      { n: '單腳提踵，頂端停 2 秒', tip: '踮到最高停 2 秒，再數 3 秒放下。左右各做一輪算 1 組。' }
    ],
    v: {
      none: { n: '單腳提踵', uni: 1, tip: '前腳掌站在階梯邊緣，扶牆。左右各做一輪算 1 組。' },
      pack: { n: '背包提踵', tip: '背著背包，前腳掌站在階梯邊緣，扶牆。' },
      db: { n: '啞鈴提踵', tip: '一手拿啞鈴、一手扶牆，前腳掌站在階梯邊緣。' },
      adj: { n: '啞鈴提踵', tip: '一手拿啞鈴、一手扶牆，前腳掌站在階梯邊緣。' },
      gym: { n: '提踵', tip: '用提踵機，或拿啞鈴站在階梯邊緣。' }
    }
  }
];
const HY_BY_X = {};
HY_EX.forEach(e => { HY_BY_X[e.x] = e; });
/* 這個動作現在有沒有「換難一點的做法」可以走；vr 0 是原本的做法，1 開始是 lad 的第幾個 */
const hyLad = (x, eq) => { const d = HY_BY_X[x]; return d && d.lad && (eq === 'none' || d.lite) ? d.lad : null; };
const hyStep = (x, eq) => (HY_BY_X[x] && HY_BY_X[x].lite ? 0 : hyEq(eq).step);
function hyVarOf(x, eq, vr) {
  const d = HY_BY_X[x], v = d.v[eq] || d.v.none, l = vr > 0 ? hyLad(x, eq) : null, t = l && l[Math.min(vr, l.length) - 1];
  return t ? Object.assign({}, v, { n: t.n, tip: t.tip }) : v;
}
const HY_LO = 8, HY_HI = 12;           // 每組次數範圍
const HY_INTRO = 4;                    // 前 4 次（一週兩次約 2 週）少一組、多留一下餘力，避免痠到影響步法
const HY_SID = 'm_hyper';
const HY_PAIN_PART = ['膝蓋', '腰背', '肩膀', '手肘', '手腕', '髖部', '其他'];

/* 這一次的份量。nDone：適應期算起做過幾次；res：練前檢查結果；
   o.deload 減量週、o.back 停練多久（1 超過 2 週、2 超過 4 週）、o.focus 想加強的肌群、o.calf 加做小腿、o.cal 校準餘力的日子 */
function hyPlan(nDone, res, o) {
  o = o || {};
  const intro = nDone < HY_INTRO, focus = intro ? [] : (o.focus || []);
  return HY_EX.filter(e => !e.opt || (e.opt === 'calf' && o.calf)).map(e => {
    let sets = intro ? 2 : (e.big ? 3 : 2), rir = intro ? 3 : 2;
    const main = Object.keys(e.m).filter(g => e.m[g] >= 1);
    if (main.some(g => focus.indexOf(g) >= 0)) sets += 2;              // 加強部位：主力動作每次多 2 組，一週約 10 組
    if (o.deload) { sets = Math.max(1, sets - 1); rir = 3; }
    if (res === 'easy') { sets = Math.max(1, sets - 1); rir = 3; }
    const p = { x: e.x, sets, lo: e.lo || HY_LO, hi: e.hi || HY_HI, rir, rest: e.big ? 150 : 90 };
    if (o.deload) p.deload = 1;
    if (o.back) p.back = 1;
    if (o.cal && !intro && !o.deload && !o.back && res !== 'easy' && (e.x === 'hy_curl' || e.x === 'hy_row')) p.cal = 1;
    return p;
  });
}
/* 有練到的日子（有效組 ≥ 1），舊到新 */
const hyDays = (lift, beforeDs) => Object.keys(lift).filter(ds => ds < beforeDs && (lift[ds].ex || []).some(e => (e.sets || []).some(hyEffective))).sort();
const hyGap = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
/* 今天的情況：適應期算起第幾次、停練多久、是不是減量週、要不要校準 */
function hyCtx(lift, ds, set, w) {
  const days = hyDays(lift, ds), lastDs = days[days.length - 1];
  let n = 0;
  days.forEach((d, i) => { n = i && hyGap(days[i - 1], d) > 28 ? 1 : n + 1; });   // 停超過 4 週，適應期重算
  const gap = lastDs ? hyGap(lastDs, ds) : 0;
  const back = gap > 28 ? 2 : gap > 14 ? 1 : 0;
  if (back === 2) n = 0;
  const pos = w >= 0 && typeof planPos === 'function' ? planPos(w) : null;
  const deload = !!(pos && pos.wip === 3);
  const total = days.length, focusOk = total >= HY_FOCUS_AFTER;
  const focus = focusOk && set && Array.isArray(set.focus) ? set.focus.filter(g => HY_FOCUS_OK.indexOf(g) >= 0).slice(0, 2) : [];
  /* 一週兩次，大約每 2–3 週校準一次。停練剛回來的那次不做到力竭，延到下一次 */
  const due = k => k >= HY_INTRO && (k - HY_INTRO) % 5 === 4;
  const wasBack = days.length > 1 && hyGap(days[days.length - 2], lastDs) > 14;
  const cal = !back && (due(n) || (wasBack && due(n - 1)));
  return { n, back, gap, deload, focus, focusOk, total, cal, calf: !!(set && set.calf) };
}
/* 有效組：餘力 0–3 下/* 照組數和休息時間估算要多久：每組約 45 秒，加上休息，再加暖身收操 10 分鐘 */
const hyMinutes = plan => Math.round((600 + plan.reduce((a, p) => a + p.sets * (45 + p.rest) - p.rest + 60, 0)) / 300) * 5;
/* 這個動作在這種器材下算到哪些肌群：做法換了，練到的肌群也可能不同 */
const hyM = (def, eq) => (def.v[eq] && def.v[eq].m) || def.m;
const hyEffective = s => !!s && s.r > 0 && s.rir <= 3 && s.ok !== false;
/* 一次訓練（或多次）算到各肌群的有效組數 */
function hyCount(recs) {
  const out = {};
  HY_GROUP_ORDER.forEach(g => { out[g] = 0; });
  recs.forEach(rec => (rec.ex || []).forEach(e => {
    const def = HY_BY_X[e.x]; if (!def) return;
    const n = (e.sets || []).filter(hyEffective).length;
    const m = hyM(def, rec.eq);
    Object.keys(m).forEach(g => { out[g] += n * m[g]; });
  }));
  HY_GROUP_ORDER.forEach(g => { out[g] = Math.round(out[g] * 10) / 10; });
  return out;
}
/* 場外課也有練到的動作：打勾完成的組數算進週帳，避免和重訓日加起來練太多 */
const HY_OFF_M = { st_squat: { quad: 1 }, st_split: { quad: 1 }, st_lunge: { quad: 1 }, st_rdl: { post: 1 }, st_bridge: { post: 1 }, st_calf: { calf: 1 }, st_pushup: { chest: 1, tri: 0.5 }, st_row: { back: 1, bi: 0.5 }, st_ytw: { rdelt: 1 } };
function hyOffWeek(day, monStr, lv) {
  const out = {}, end = ymd(addDays(parseYmd(monStr), 6));
  HY_GROUP_ORDER.forEach(g => { out[g] = 0; });
  Object.keys(day || {}).filter(ds => isYmd(ds) && ds >= monStr && ds <= end).forEach(ds => Object.keys(day[ds]).forEach(sid => {
    if (sid === HY_SID) return;
    const sess = getSession(sid), ck = day[ds][sid] && day[ds][sid].ck; if (!sess || !ck) return;
    sess.blocks.forEach((b, bi) => itemsOf(b, lv).forEach(i => {
      const m = HY_OFF_M[i.x]; if (!m || !ck[bi + '-' + b.items.indexOf(i)] || !i.rx || !i.rx.s) return;
      const n = +i.rx.s[lv] || 0;
      Object.keys(m).forEach(g => { out[g] += n * m[g]; });
    }));
  }));
  HY_GROUP_ORDER.forEach(g => { out[g] = Math.round(out[g] * 10) / 10; });
  return out;
}
/* 做了幾組就離開、沒按「完成訓練」的那一天：最近兩週內最新的一次，訓練紀錄裡沒有任何重訓才算 */
function hyMissed(lift, logs, today) {
  const ds = Object.keys(lift).filter(d => d < today && hyGap(d, today) <= 14 && !lift[d].nl && (lift[d].ex || []).some(e => (e.sets || []).length) &&
    !logs.some(l => l.date === d && (l.sid === HY_SID || l.kind === 'lift'))).sort().pop();
  if (!ds) return null;
  const sets = lift[ds].ex.reduce((a, e) => a + (e.sets || []).length, 0), m = Math.round((lift[ds].sec || 0) / 60);
  return { ds, sets, min: m >= 5 && m <= 180 ? m : Math.max(10, Math.round((600 + sets * 165) / 300) * 5) };      // 沒有可用的時間就照組數估
}
/* 一個動作的進步走勢：每次取最好的一組。有重量的換算成「最多能舉一次的重量」（Epley 公式，次數加上餘力），徒手的看次數 */
function hyTrend(lift, x, eq, upto) {
  const all = hyHistory(lift, x, eq, upto).reverse(); if (!all.length) return null;
  const loaded = eq !== 'none' && all.some(h => hyTopW(h.sets) > 0), vr = all[all.length - 1].vr || 0;
  const use = loaded ? all : all.filter(h => (h.vr || 0) === vr);
  const pts = use.map(h => {
    const v = s => (loaded ? (+s.w || 0) * (1 + (s.r + Math.min(3, s.rir)) / 30) : s.r);
    const b = h.sets.filter(s => s.ok !== false && s.r > 0 && (!loaded || s.w > 0)).sort((a, c) => v(c) - v(a))[0];
    return b ? { ds: h.ds, v: Math.round(v(b) * 10) / 10, w: +b.w || 0, r: b.r } : null;
  }).filter(Boolean);
  if (!pts.length) return null;
  return { loaded, vr, pts, best: pts.reduce((a, p) => (p.v > a.v ? p : a), pts[0]) };
}
/* 某一週（週一的日期）各肌群的有效組數 */
function hyWeek(lift, monStr) {
  const mon = parseYmd(monStr), end = ymd(addDays(mon, 6));
  return hyCount(Object.keys(lift).filter(ds => ds >= monStr && ds <= end).map(ds => lift[ds]));
}
function hyZone(n) {
  if (n <= 0) return { k: 'none', n: '還沒練' };
  if (n < 6) return { k: 'low', n: '偏少' };
  if (n <= 10) return { k: 'ok', n: '新手範圍' };
  if (n <= 16) return { k: 'ok', n: '進階範圍' };
  if (n <= 20) return { k: 'hi', n: '偏多' };
  return { k: 'over', n: '太多，容易恢復不過來' };
}
/* 做過幾次（不含 beforeDs 當天以後） */
function hyDone(lift, beforeDs) {
  return Object.keys(lift).filter(ds => ds < beforeDs && (lift[ds].ex || []).some(e => (e.sets || []).some(hyEffective))).length;
}
/* 同一個動作、同一種器材的歷次紀錄，新的在前 */
function hyHistory(lift, x, eq, beforeDs) {
  return Object.keys(lift).filter(ds => ds < beforeDs && lift[ds].eq === eq).sort().reverse()
    .map(ds => { const e = (lift[ds].ex || []).find(y => y.x === x); return e && e.sets && e.sets.length ? { ds, sets: e.sets, vr: e.vr || 0 } : null; })
    .filter(Boolean);
}
const hyTopW = sets => sets.reduce((m, s) => Math.max(m, +s.w || 0), 0);
const hyReps = sets => sets.reduce((n, s) => n + (+s.r || 0), 0);
const fmtKg = w => (Math.round(w * 10) / 10) + ' 公斤';
/* 一行字描述一次紀錄：20 公斤：10、9、8 */
function hySetsText(sets, eq) {
  const w = hyTopW(sets);
  if (eq !== 'none' && w > 0 && sets.some(s => (+s.w || 0) !== w)) return sets.map(s => fmtKg(+s.w || 0) + ' × ' + s.r).join('、') + ' 下';   // 每組重量不同：一組一組寫
  return (eq !== 'none' && w > 0 ? fmtKg(w) + '：' : '') + sets.map(s => s.r).join('、') + ' 下';
}
/* 使用者手上有的啞鈴重量（選填）：建議只會落在拿得到的重量上 */
const HY_KGS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15, 16, 18, 20, 22, 24, 25, 28, 30];
const hyOwnOk = eq => eq === 'db' || eq === 'adj';
const cleanKgs = v => (Array.isArray(v) ? v : []).map(Number).filter((x, i, a) => isFinite(x) && x >= 0.5 && x <= 100 && a.indexOf(x) === i).map(x => Math.round(x * 2) / 2).sort((a, b) => a - b).slice(0, 40);
/* 下一個比較重、比較輕的重量；沒有更重的就回傳原來的重量 */
function hyNextKg(w, step, kgs) { if (kgs && kgs.length) { const n = kgs.find(x => x > w); return n === undefined ? w : n; } return Math.min(500, w + step); }
function hyPrevKg(w, step, kgs) { if (kgs && kgs.length) { const l = kgs.filter(x => x < w); return l.length ? l[l.length - 1] : w; } return Math.max(0, w - step); }
/* 這次的建議：重量（每組不同時另外給 ws）、每組目標次數、做法 vr、一句說明 */
function hySuggest(hist, p, eq, own) {
  const kgs = hyOwnOk(eq) && own && own.length ? own : null;
  const step = hyStep(p.x, eq), lad = hyLad(p.x, eq), lite = !!(HY_BY_X[p.x] && HY_BY_X[p.x].lite);
  if (!hist.length) {
    return { w: null, reps: [], first: true, vr: 0,
      msg: lite ? '第一次做：徒手就好，做到還剩 ' + p.rir + ' 下就停，記下次數。' : eq === 'none' ? '第一次做：做到還剩 ' + p.rir + ' 下就停，記下次數。' : '第一次做：挑一個能做 ' + p.lo + '–' + p.hi + ' 下、最後還剩 ' + p.rir + ' 下的重量。' };
  }
  const last = hist[0].sets, vr = hist[0].vr || 0, ws = last.map(s => +s.w || 0), w = hyTopW(last), mixed = ws.some(x => x !== ws[0]);
  const same = step > 0 ? '重量' : '同樣的做法', range = s => Math.max(p.lo, Math.min(p.hi, s.r));
  /* 每組重量不同（越做越重或最後減重）：每組照自己的重量調，不要全部跳到最重的那組 */
  const kg = f => (mixed ? { w: f(ws[0]), ws: ws.map(f) } : { w: f(w) });
  const bad = last.some(s => s.ok === false), allTop = last.every(s => s.r >= p.hi), light = last.every(s => s.rir >= 4 && s.r >= p.lo);
  const up = x => hyNextKg(x, step, kgs), jump = step > 0 && w > 0 ? (up(w) - w) / w : 0;
  let out;
  if (p.back) {
    const cut = x => (kgs ? (kgs.filter(k => k <= x * 0.92).pop() || Math.min(x, kgs[0])) : step > 0 ? Math.max(Math.min(x, step), Math.floor(x * 0.9 / step) * step) : x);
    return step > 0 && w > 0
      ? Object.assign(kg(cut), { vr, reps: last.map(() => p.lo), back: true, msg: '停了兩週以上，今天重量先減 1 成，' + (mixed ? '每組都減' : '用 ' + fmtKg(cut(w))) + '，每組做到 ' + p.lo + ' 下以上就好。做順了再照原本的方式加。' })
      : { w, vr, reps: last.map(() => p.lo), back: true, msg: '停了兩週以上，今天每組少做 2 下、多留 1 下餘力，做順了再照原本的方式加。' };
  }
  if (p.deload) return Object.assign(kg(x => x), { vr, reps: last.map(range), msg: '減量週：重量不加、每個動作少一組，讓身體恢復，下週再照原本的方式加。' });
  const tooEasy = light ? '上次每組都還剩 4 下以上，太輕了' : '上次每組都做到 ' + p.hi + ' 下';
  if (bad) {
    out = Object.assign(kg(x => x), { reps: last.map(range), msg: '上次有一組動作沒守住，今天維持' + same + '，先把每一下做完整。' });
  } else if (allTop && !light && jump > (HY_BY_X[p.x] && HY_BY_X[p.x].big ? 0.25 : 0.2) && last.some(s => s.r < p.hi + 3)) {
    /* 下一個重量差太多（小肌群最常見）：先在原重量多做幾下，再換過去 */
    out = Object.assign(kg(x => x), { reps: last.map(s => Math.min(p.hi + 3, s.r + 1)), more: true, msg: '上次每組都做到 ' + p.hi + ' 下。下一個重量 ' + fmtKg(up(w)) + '，一次跳得比較多，先用原來的重量做到 ' + (p.hi + 3) + ' 下再換。' });
  } else if ((allTop || light) && step > 0 && up(w) > w) {
    const reps = last.map(s => (light && s.r < p.hi ? range(s) : p.lo));
    out = Object.assign(kg(up), { reps, up: true, msg: tooEasy + '，今天' + (mixed ? '每組各' : '') + '加 ' + (up(w) - w) + ' 公斤，' + (light ? '做到還剩 ' + p.rir + ' 下就停。' : '每組做到 ' + p.lo + ' 下以上就好。') });
  } else if (allTop || light) {
    out = lad && vr < lad.length
      ? { w, vr: vr + 1, reps: last.map(() => p.lo), up: true, msg: tooEasy + '：今天換難一點的「' + lad[vr].n + '」，每組做到 ' + p.lo + ' 下以上就好。' }
      : { w, reps: last.map(s => Math.max(p.hi, Math.min(20, s.r + 1))), up: true, msg: kgs && !lite ? tooEasy + '，手上沒有更重的啞鈴了：先用這個重量多做幾下（最多 20 下），或往下放數 3 秒。' : lite ? '這個動作已經做得很好，維持就好，不用再加難度。' : tooEasy + '，而且已經是最難的做法：可以多做幾下，或用背包加重。' };
  } else if (last.some(s => s.r < p.lo)) {
    out = Object.assign(kg(x => x), { reps: last.map(s => Math.max(p.lo, s.r)), msg: '上次有一組不到 ' + p.lo + ' 下，今天維持' + same + '。' + (vr > 0 && last.every(s => s.r < p.lo) ? '還是太難的話，換回上一個做法。' : '') });
  } else {
    out = Object.assign(kg(x => x), { reps: last.map(s => Math.min(p.hi, s.r + 1)), msg: '今天同' + (step > 0 ? '重量' : '樣的做法') + '，還沒到 ' + p.hi + ' 下的組，目標比上次多 1 下。' });
  }
  if (out.vr === undefined) out.vr = vr;
  if (light) out.light = true;
  /* 連續 3 次沒有進步：同重量、同做法，總次數沒有變多。中間停練超過兩週的不拿來比，正要加重或換做法的也不算 */
  if (hist.length >= 3 && !out.up) {
    const h = hist.slice(0, 3), a = h[0].sets, c = h[2].sets;
    const near = (x, y) => !isYmd(x.ds) || !isYmd(y.ds) || hyGap(y.ds, x.ds) <= 14;
    if (near(h[0], h[1]) && near(h[1], h[2]) && h.every(x => (x.vr || 0) === vr) && a.length >= c.length && hyTopW(a) <= hyTopW(c) && hyReps(a) <= hyReps(c)) out.stall = '連續 3 次沒有進步。先看睡眠和上場量，這週可以少做一組，或換同部位的另一個做法。';
  }
  return out;
}
/* 最近幾次每組餘力的傾向：一直 4 以上表示太輕，一直 0 表示太硬 */
function hyRirHint(hist) {
  const sets = hist.slice(0, 2).reduce((a, h) => a.concat(h.sets), []);
  if (sets.length < 4) return '';
  if (sets.every(s => s.rir >= 4)) return '最近每組都還剩 4 下以上，太輕了，那些組不算有效組。';
  if (sets.filter(s => s.rir === 0).length >= Math.ceil(sets.length / 2)) return '最近一半以上的組做到力竭，下次留 2 下就好，恢復比較快。';
  return '';
}

/* ---------- 讀進來的增肌紀錄一律清洗 ---------- */
function cleanLift(v) {
  const out = {};
  if (!isObj(v)) return out;
  Object.keys(v).filter(isYmd).sort().slice(-400).forEach(ds => {
    const r = v[ds];
    if (!isObj(r) || !Array.isArray(r.ex)) return;
    const eq = HY_EQ_K.indexOf(r.eq) >= 0 ? r.eq : 'none';
    const seen = {};
    const ex = r.ex.slice(0, 12).filter(e => isObj(e) && own(HY_BY_X, e.x) && !seen[e.x] && (seen[e.x] = 1)).map(e => {
      const sets = (Array.isArray(e.sets) ? e.sets : []).slice(0, 10).filter(isObj).map(s => {
        const w = Number(s.w), rr = Math.round(Number(s.r)), rir = Math.round(Number(s.rir));
        const o = {
          w: isFinite(w) ? Math.min(500, Math.max(0, Math.round(w * 2) / 2)) : 0,
          r: isFinite(rr) ? Math.min(100, Math.max(0, rr)) : 0,
          rir: isFinite(rir) ? Math.min(4, Math.max(0, rir)) : 4,
          ok: s.ok !== false
        };
        const cs = Math.round(Number(s.cs));
        if (isFinite(cs) && cs >= 1 && cs <= 100) o.cs = cs;
        return o;
      });
      const o = { x: e.x, sets, pain: !!e.pain, skip: !!e.skip && !e.pain };
      const vr = Math.round(Number(e.vr)), l = hyLad(e.x, eq);
      if (l && vr >= 1) o.vr = Math.min(vr, l.length);                      // 做的是第幾個難度；舊紀錄沒有這一欄，就是原本的做法
      if (o.pain && HY_PAIN_PART.indexOf(e.pp) >= 0) o.pp = e.pp;
      if (o.pain && (e.pl === 1 || e.pl === 2)) o.pl = e.pl;
      return o;
    });
    const sec = Number(r.sec);
    out[ds] = { eq, ex };
    if (isFinite(sec) && sec > 0) out[ds].sec = Math.min(36000, Math.round(sec));
    if (r.nl) out[ds].nl = 1;                                                // 使用者說不用補記到訓練紀錄
  });
  return out;
}

function validateHyper() {
  const errs = [];
  HY_EX.forEach(e => {
    if (!EX[e.x]) errs.push('增肌：' + e.x + ' 不在動作庫');
    Object.keys(e.m).forEach(g => { if (!HY_GROUPS[g]) errs.push('增肌：' + e.x + ' 的肌群 ' + g + ' 不存在'); });
    HY_EQ_K.forEach(k => { const vm = e.v[k] && e.v[k].m; if (vm) Object.keys(vm).forEach(g => { if (!HY_GROUPS[g]) errs.push('增肌：' + e.x + '（' + k + '）的肌群 ' + g + ' 不存在'); }); });
    HY_EQ_K.forEach(k => { if (!e.v[k] || !e.v[k].n) errs.push('增肌：' + e.x + ' 缺少「' + k + '」的做法'); });
  });
  HY_EX.forEach(e => (e.lad || []).forEach(l => { if (!l.n || !l.tip) errs.push('增肌：' + e.x + ' 的進階做法缺名稱或說明'); }));
  if (!MENUS[HY_SID]) errs.push('增肌：菜單缺少 ' + HY_SID);
  else {
    const xs = MENUS[HY_SID].blocks.reduce((a, b) => a.concat(b.items.map(i => i.x)), []);
    HY_EX.forEach(e => { if (!e.opt && xs.indexOf(e.x) < 0) errs.push('增肌：菜單 ' + HY_SID + ' 少了 ' + e.x); });
  }
  return errs;
}
