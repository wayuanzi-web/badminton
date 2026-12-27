/* ============================================================
   新手引導：3 個問題排好計畫（想增肌的人多問一題器材），答完直接給今天就能做的第一堂
   ============================================================ */
const OB_GOALS = [
  ['foot', '步法和體能', '跑得到球、打完一局不會太喘'],
  ['skill', '擊球和球感', '高遠球打到底、網前更細'],
  ['muscle', '肌力、增肌', '練出力量，殺球更有力'],
  ['safe', '少受傷', '膝蓋、腳踝、肩膀顧好']
];
const OB_LV = [
  ['剛開始，或還不太會', '高遠球還打不到底線、步法還不熟'],
  ['規律打 1 年以上', '基本球路都會，想更穩、更快'],
  ['有比賽或球隊訓練經驗', '能承受高強度間歇和多球']
];
let OB = null;
/* 依每週場上幾天、在家幾天、目標排出 7 天（週一起） */
function obDays(court, home, goal) {
  const days = ['rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'rest'];
  ({ 1: [5], 2: [1, 5], 3: [1, 3, 5] }[court] || []).forEach(i => { days[i] = 'court'; });
  const kind = goal === 'muscle' ? 'lift' : 'off';
  /* 在家的日子：先挑不在上場前一天的空檔（腿不會帶著痠上場），不夠再用其他空檔 */
  const free = [6, 2, 4, 0, 3].filter(i => days[i] === 'rest');
  const good = free.filter(i => days[(i + 1) % 7] !== 'court'), rest = free.filter(i => good.indexOf(i) < 0);
  good.concat(rest).slice(0, home).forEach(i => { days[i] = kind; });
  return days;
}
function obFirst(lv, goal) {
  if (goal === 'muscle') return HY_SID;                       // 想增肌：第一堂就是有語音的增肌訓練，前 4 次本來就比較輕
  if (lv === 0) return 'm_first';
  return { foot: 'm_foot', skill: 'm_home_skill', safe: 'm_leg' }[goal] || 'm_first';
}
function obWhen() {
  const w = weekIndex(todayStr(), S.set.start);
  return w >= 0 && w < PLAN_WEEKS ? '這週是 12 週計畫的第 ' + (w + 1) + ' 週。' : '12 週計畫從 ' + fmtMD(parseYmd(S.set.start)) + ' 那一週開始。';
}
/* 題目：0 程度、1 目標、2 天數，想增肌的人再問 3 器材；答完是最後的結果頁 */
const obSteps = () => (OB && OB.goal === 'muscle' ? 4 : 3);
function obBody() {
  const o = OB, head = n => '<p class="small muted ob-step">第 ' + n + ' 題，共 ' + obSteps() + ' 題</p>';
  if (o.step === 0) {
    return '<div class="form">' + head(1) + '<div class="field"><span class="lbl" id="ob-q1">你打羽球多久了？</span><div class="opt" role="group" aria-labelledby="ob-q1">' +
      OB_LV.map((l, i) => '<button type="button" data-act="obPick" data-k="lv" data-v="' + i + '" aria-pressed="' + (o.lv === i) + '"><b>' + l[0] + '</b><span>' + l[1] + '</span></button>').join('') + '</div></div></div>';
  }
  if (o.step === 2) {
    const low = o.goal === 'muscle' && o.home < 2;
    const seg = (k, lbl, opts) => '<div class="field"><span class="lbl" id="ob-' + k + '">' + lbl + '</span><div class="seg wide" role="group" aria-labelledby="ob-' + k + '">' +
      opts.map(v => '<button type="button" data-act="obPick" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + (o[k] === v) + '">' + v + ' 天</button>').join('') + '</div></div>';
    return '<div class="form">' + head(3) + '<p class="lbl">一週大概可以練幾天？</p>' +
      seg('court', '去球場打球', [1, 2, 3]) + seg('home', '在家或健身房（不用球場）', [0, 1, 2]) +
      (o.goal === 'muscle' ? '<p class="small' + (low ? '' : ' muted') + '">增肌建議一週重訓 2 天，在家的日子會排成重訓。' + (low ? (o.home ? '只排 1 天，每個肌群的組數大約只有建議的一半。' : '選 0 天就不會排重訓。') : '') + '</p>' : '') +
      '<p class="small muted">之後在設定裡可以改成實際的星期幾。</p></div>';
  }
  if (o.step === 1) {
    return '<div class="form">' + head(2) + '<div class="field"><span class="lbl" id="ob-q3">最想先進步什麼？</span><div class="opt" role="group" aria-labelledby="ob-q3">' +
      OB_GOALS.map(g => '<button type="button" data-act="obPick" data-k="goal" data-v="' + g[0] + '" aria-pressed="' + (o.goal === g[0]) + '"><b>' + g[1] + '</b><span>' + g[2] + '</span></button>').join('') + '</div></div></div>';
  }
  if (o.step === 3 && obSteps() === 4) {
    return '<div class="form">' + head(4) + '<div class="field"><span class="lbl" id="ob-q4">重訓用什麼器材？</span><div class="opt" role="group" aria-labelledby="ob-q4">' +
      HY_EQ.map(e => '<button type="button" data-act="obPick" data-k="eq" data-v="' + e.k + '" aria-pressed="' + (o.eq === e.k) + '"><b>' + e.n + '</b><span>' + e.d + '</span></button>').join('') + '</div></div></div>';
  }
  const sid = obFirst(o.lv, o.goal), sess = getSession(sid), days = S.set.days;
  const c = days.filter(k => k === 'court').length, h = days.filter(k => k === 'off' || k === 'lift').length;
  const list = days.map((k, i) => k === 'rest' ? '' : '週' + WD[i] + (k === 'court' ? '上場' : k === 'lift' ? '重訓' : '在家練')).filter(Boolean).join('、');
  return '<div class="ready-res"><b>計畫排好了</b><p>' + LEVELS[o.lv].n + '程度，每週上場 ' + c + ' 天、在家 ' + h + ' 天：' + esc(list) + '。' + obWhen() + '</p></div>' +
    '<div class="note-box"><div><b>今天先做：' + esc(sess.n) + '</b><span>' + esc(sess.goal) + '</span></div></div>';
}
function obFoot() {
  const o = OB;
  if (o.step >= obSteps()) return '<button class="btn" type="button" data-act="do" data-sid="' + obFirst(o.lv, o.goal) + '">開始第一堂</button><button class="btn ghost" type="button" data-act="close">先看看</button>';
  const ok = o.step === 0 ? o.lv !== null : o.step === 1 ? o.goal !== null : o.step === 2 ? true : o.eq !== null;
  return (o.step > 0 ? '<button class="btn ghost" type="button" data-act="obBack">上一題</button>' : '') +
    '<button class="btn" type="button" data-act="obNext"' + (ok ? '' : ' disabled') + '>' + (o.step === obSteps() - 1 ? '排好計畫' : '下一題') + '</button>';
}
/* moved：換到上一題或下一題，焦點移到新的題目，讀螢幕和鍵盤的人才知道換頁了 */
function obRefresh(d, moved) {
  setSheetBody(d, obBody());
  const f = $('.sheet-f', d); if (f) f.innerHTML = obFoot();
  if (moved) { const t = $('.sheet-b', d); if (t) { t.tabIndex = -1; t.scrollTop = 0; t.focus(); } }
}
function openOnboard() {
  OB = { step: 0, lv: null, court: 2, home: 1, goal: null, eq: null };
  openSheet({ title: '排你的計畫', body: obBody(), foot: obFoot(), onClose: () => { OB = null; render(true); } });
}
const OB_ACT = {
  obStart: () => openOnboard(),
  obPick: el => {
    if (!OB) return;
    const k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
    if (k === 'goal') {
      OB.goal = OB_GOALS.some(g => g[0] === v) ? v : null;
      if (!OB.homeSet) OB.home = OB.goal === 'muscle' ? 2 : 1;                     // 還沒自己選過天數，增肌先帶 2 天
    } else if (k === 'eq') OB.eq = HY_EQ_K.indexOf(v) >= 0 ? v : null;
    else { OB[k] = parseInt(v, 10) || 0; if (k === 'home') OB.homeSet = true; }
    obRefresh(el.closest('dialog'));
  },
  obBack: el => { if (OB && OB.step > 0) { OB.step--; obRefresh(el.closest('dialog'), true); } },
  obNext: el => {
    if (!OB) return;
    if (OB.step === obSteps() - 1) {
      S.set.level = clamp(OB.lv, 0, 2); S.set.days = obDays(OB.court, OB.home, OB.goal); S.set.goal = OB.goal; if (OB.goal === 'muscle') S.set.eq = OB.eq;
      /* 計畫還在進行中就不動開始日；沒開始過、或 12 週已經走完，就從這週（或下週）重新開始 */
      const wNow = weekIndex(todayStr(), S.set.start);
      if (wNow >= PLAN_WEEKS) newRound();                      // 上一輪的檢測先收起來，不要被新的蓋掉
      else if (!S.logs.length) S.set.start = defaultStart();
      S.setup = true; UI.planWeek = null; save();
      const sx = document.querySelector('dialog[open] #s-start'), sd = sx && sx.closest('dialog');   // 設定面板開著的話跟著更新
      if (sd) refreshSheetBody(sd, settingsBody());
    }
    OB.step++; obRefresh(el.closest('dialog'), true);
  }
};
