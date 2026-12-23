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

/* 動作：x 動作庫代碼；big 大肌群動作（組間休息較長）；m 每做 1 組算到哪些肌群；v 各器材的做法（uni 單邊動作） */
const HY_EX = [
  {
    x: 'hy_squat', big: 1, m: { quad: 1 },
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
    v: {
      none: { n: '窄距伏地挺身', m: { tri: 1, chest: 0.5 }, tip: '雙手比肩窄，手肘貼著身體往後。太難就跪姿。' },
      pack: { n: '背包過頭三頭肌屈伸', tip: '雙手抓背包，從頭後放下再推直。' },
      db: { n: '啞鈴過頭三頭肌屈伸', tip: '雙手捧一顆啞鈴，從頭後放下再推直，手肘朝前。' },
      adj: { n: '啞鈴過頭三頭肌屈伸', tip: '雙手捧一顆啞鈴，從頭後放下再推直，手肘朝前。' },
      gym: { n: '啞鈴過頭三頭肌屈伸', tip: '坐著做，背靠穩。' }
    }
  },
  {
    x: 'st_ytw', big: 0, m: { rdelt: 1 }, lo: 10, hi: 15,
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
    if (o.cal && !intro && !o.deload && (e.x === 'hy_curl' || e.x === 'hy_row')) p.cal = 1;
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
  const cal = n >= HY_INTRO && (n - HY_INTRO) % 5 === 4;                          // 一週兩次，大約每 2–3 週校準一次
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
    .map(ds => { const e = (lift[ds].ex || []).find(y => y.x === x); return e && e.sets && e.sets.length ? { ds, sets: e.sets } : null; })
    .filter(Boolean);
}
const hyTopW = sets => sets.reduce((m, s) => Math.max(m, +s.w || 0), 0);
const hyReps = sets => sets.reduce((n, s) => n + (+s.r || 0), 0);
const fmtKg = w => (Math.round(w * 10) / 10) + ' 公斤';
/* 一行字描述一次紀錄：20 公斤：10、9、8 */
function hySetsText(sets, eq) {
  const w = hyTopW(sets);
  return (eq !== 'none' && w > 0 ? fmtKg(w) + '：' : '') + sets.map(s => s.r).join('、') + ' 下';
}
/* 這次的建議：重量、每組目標次數、一句說明 */
function hySuggest(hist, p, eq) {
  const step = hyEq(eq).step;
  if (!hist.length) {
    return { w: null, reps: [], first: true,
      msg: eq === 'none' ? '第一次做：做到還剩 ' + p.rir + ' 下就停，記下次數。' : '第一次做：挑一個能做 ' + p.lo + '–' + p.hi + ' 下、最後還剩 ' + p.rir + ' 下的重量。' };
  }
  const last = hist[0].sets, w = hyTopW(last);
  const bad = last.some(s => s.ok === false), allTop = last.length >= 1 && last.every(s => s.r >= p.hi);
  let out;
  if (p.back) {
    const nw = step > 0 ? Math.max(Math.min(w, step), Math.floor(w * 0.9 / step) * step) : w;
    return step > 0 && w > 0
      ? { w: nw, reps: last.map(() => p.lo), back: true, msg: '停了兩週以上，今天重量先減 1 成，用 ' + fmtKg(nw) + '，每組做到 ' + p.lo + ' 下以上就好。做順了再照原本的方式加。' }
      : { w, reps: last.map(() => p.lo), back: true, msg: '停了兩週以上，今天每組少做 2 下、多留 1 下餘力，做順了再照原本的方式加。' };
  }
  if (p.deload) return { w, reps: last.map(s => Math.max(p.lo, Math.min(p.hi, s.r))), msg: '減量週：重量不加、每個動作少一組，讓身體恢復，下週再照原本的方式加。' };
  if (bad) {
    out = { w, reps: last.map(s => Math.max(p.lo, Math.min(p.hi, s.r))), msg: '上次有一組動作沒守住，今天維持' + (eq === 'none' ? '同樣的做法' : '重量') + '，先把每一下做完整。' };
  } else if (allTop) {
    const nw = Math.min(500, w + step);
    out = step > 0 && nw > w
      ? { w: nw, reps: last.map(() => p.lo), up: true, msg: '上次每組都做到 ' + p.hi + ' 下，今天加 ' + (nw - w) + ' 公斤，每組做到 ' + p.lo + ' 下以上就好。' }
      : { w, reps: last.map(() => p.hi), up: true, msg: '上次每組都做到 ' + p.hi + ' 下：換難一點的做法，或下放放慢到 3 秒。' };
  } else if (last.some(s => s.r < p.lo)) {
    out = { w, reps: last.map(s => Math.max(p.lo, s.r)), msg: '上次有一組不到 ' + p.lo + ' 下，今天維持' + (eq === 'none' ? '同樣的做法' : '重量') + '。' };
  } else {
    out = { w, reps: last.map(s => Math.min(p.hi, s.r + 1)), msg: '今天同' + (eq === 'none' ? '樣的做法' : '重量') + '，還沒到 ' + p.hi + ' 下的組，目標比上次多 1 下。' };
  }
  /* 連續 3 次沒有進步：同重量、總次數沒有變多 */
  if (hist.length >= 3) {
    const a = hist[0].sets, c = hist[2].sets;
    if (a.length >= c.length && hyTopW(a) <= hyTopW(c) && hyReps(a) <= hyReps(c)) out.stall = '連續 3 次沒有進步。先看睡眠和上場量，這週可以少做一組，或換同部位的另一個做法。';
  }
  return out;
}
/* 最近幾次每組餘力的傾向：一直 4 以上表示太輕，一直 0 表示太硬 */
function hyRirHint(hist) {
  const sets = hist.slice(0, 2).reduce((a, h) => a.concat(h.sets), []);
  if (sets.length < 4) return '';
  if (sets.every(s => s.rir >= 4)) return '最近每組都還剩 4 下以上，重量太輕，那些組不算有效組。';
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
      if (o.pain && HY_PAIN_PART.indexOf(e.pp) >= 0) o.pp = e.pp;
      if (o.pain && (e.pl === 1 || e.pl === 2)) o.pl = e.pl;
      return o;
    });
    const sec = Number(r.sec);
    out[ds] = { eq, ex };
    if (isFinite(sec) && sec > 0) out[ds].sec = Math.min(36000, Math.round(sec));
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
  if (!MENUS[HY_SID]) errs.push('增肌：菜單缺少 ' + HY_SID);
  else {
    const xs = MENUS[HY_SID].blocks.reduce((a, b) => a.concat(b.items.map(i => i.x)), []);
    HY_EX.forEach(e => { if (!e.opt && xs.indexOf(e.x) < 0) errs.push('增肌：菜單 ' + HY_SID + ' 少了 ' + e.x); });
  }
  return errs;
}
