/* ============================================================
   增肌：今日的入口、訓練模式（一組一組帶著做）、紀錄分頁的週帳
   每完成一組就存檔，中途關掉或沒電，下次打開從同一組接著做
   ============================================================ */
let WO = null;
const hyVar = hyVarOf;
const hyGroupsText = (def, eq) => { const m = hyM(def, eq); return Object.keys(m).map(g => HY_GROUPS[g] + (m[g] < 1 ? '（半組）' : '')).join('、'); };
const fmtRest = sec => (sec >= 60 ? Math.floor(sec / 60) + ' 分' + (sec % 60 ? ' ' + (sec % 60) + ' 秒' : '') : sec + ' 秒');
const RES_N = { recover: '改做恢復伸展', rest: '休息' };

/* ---------- 今日：增肌那一天的入口 ---------- */
function hyTodayHTML(ti) {
  if (ti.sid !== HY_SID) return '';
  const res = ti.chk ? ti.chk.res : null;
  if (res === 'recover' || res === 'rest') {
    return '<div class="note-box warn"><div><b>今天先不做重訓</b><span>練前檢查建議今天' + RES_N[res] + '。帶著痛或生病重訓，容易讓小問題變大。</span>' +
      '<div class="btn-row"><button class="btn sm" type="button" data-act="do" data-sid="m_recover">改做恢復伸展</button></div></div></div>';
  }
  const rec = own(S.lift, ti.ds) ? S.lift[ti.ds] : null, started = !!(rec && rec.ex.some(e => e.sets.length));
  const cx = hyCtx(S.lift, ti.ds, S.set, ti.w), n = cx.n, plan = hyPlan(n, res, cx), lg = sessLog(ti.ds, HY_SID);
  const sets = plan.reduce((a, p) => a + p.sets, 0), rir = plan[0].rir;
  let txt = '器材：' + hyEq(started ? rec.eq : S.set.eq).n + '。今天 ' + plan.length + ' 個動作共 ' + sets + ' 組，含暖身收操約 ' + hyMinutes(plan) + ' 分鐘。每組做到還剩 ' + rir + ' 下就停。語音會提示組數、休息和換動作，每組記下重量、次數和餘力。';
  if (n < HY_INTRO) txt += '前 ' + HY_INTRO + ' 次每個動作少一組、多留一下，讓身體適應，避免痠到影響上場。';
  if (res === 'easy') txt += '練前檢查建議輕量版，每個動作少做一組。';
  if (cx.back === 2) txt = '上次重訓是 ' + cx.gap + ' 天前，停超過 4 週，從適應期重新開始：每個動作 2 組、還剩 3 下就停。' + txt;
  else if (cx.back === 1) txt = '上次重訓是 ' + cx.gap + ' 天前，今天重量先減 1 成，做順了再加。' + txt;
  if (cx.deload) txt = '這週是減量週：每個動作少一組、重量不加。' + txt;
  if (cx.focus.length) txt += '加強部位：' + cx.focus.map(g => HY_GROUPS[g]).join('、') + '，主力動作每次多 2 組。';
  if (plan.some(p => p.cal)) txt += '今天要校準餘力：彎舉和划船的最後一組做到做不動。';
  const one = S.set.days.filter(k => k === 'lift').length === 1 && !S.read.hy1;          // 一週只排 1 天，組數大約只有建議的一半
  if (one) txt += '目前一週只排 1 天重訓，每個肌群的組數大約是建議的一半，可以的話再排一天。';
  return '<div class="note-box hy"><div><b>' + (lg ? '今天的增肌訓練已完成' : '增肌訓練模式') + '</b><span>' + esc(txt) + '</span>' +
    '<div class="btn-row"><button class="btn sm" type="button" data-act="woStart">' + (lg ? '查看今天的每一組' : started ? '繼續訓練模式' : '開始訓練模式') + '</button>' +
    '<button class="btn sm ghost" type="button" data-act="settings">' + (one ? '排第二天、換器材' : '換器材') + '</button>' +
    (one ? '<button class="btn sm quiet" type="button" data-act="hy1Off">一天就好</button>' : '') + '</div></div></div>';
}
/* 上次練到一半就離開、沒寫進訓練紀錄：問一次要不要補記 */
function hyMissHTML(ti) {
  const m = hyMissed(S.lift, S.logs, ti.ds); if (!m) return '';
  const d = parseYmd(m.ds);
  return '<div class="note-box"><div><b>' + fmtMD(d) + ' 週' + WD[dow(d)] + '的重訓還沒寫進紀錄</b><span>那天做了 ' + m.sets + ' 組，但沒有按「完成訓練」，所以本週次數和時間都沒算到。</span>' +
    '<div class="btn-row"><button class="btn sm" type="button" data-act="hyMiss" data-v="' + m.ds + '">補記這一次</button><button class="btn sm quiet" type="button" data-act="hyMissOff" data-v="' + m.ds + '">不用補</button></div></div></div>';
}

/* 增肌課表：設定加做提踵（或那天已經做了）時，清單最後多一項，和訓練模式同一份動作 */
function hySess(ds) {
  const base = getSession(HY_SID), rec = ds && own(S.lift, ds) ? S.lift[ds] : null;
  const did = !!(rec && rec.ex.some(e => e.x === 'st_calf' && e.sets.length));
  if (!S.set.calf && !did) return base;
  return Object.assign({}, base, { blocks: base.blocks.map((b, i) => (i === 1 ? Object.assign({}, b, { items: b.items.concat([{ x: 'st_calf', rx: { k: 'sets', s: [2, 2, 2], r: ['10–15 下', '10–15 下', '10–15 下'] } }]) }) : b)) });
}
/* 今日清單的增肌組數和動作名稱跟訓練模式一致：器材、適應期、減量週、加強部位、輕量版都算進去 */
function hyRowsAt(ds, res, w) {
  const cx = hyCtx(S.lift, ds, S.set, w), rec = own(S.lift, ds) ? S.lift[ds] : null, out = {};
  const eq = rec && rec.ex.some(e => e.sets.length) ? rec.eq : S.set.eq;
  hyPlan(cx.n, res, cx).forEach(p => {
    const e = rec ? rec.ex.find(y => y.x === p.x) : null, h = e && e.sets.length ? null : hyHistory(S.lift, p.x, eq, ds);
    out[p.x] = Object.assign({ n: hyVar(p.x, eq, h ? hySuggest(h, p, eq, S.set.kgs).vr : e.vr).n }, p);
  });
  return out;
}
const hyRows = ti => hyRowsAt(ti.ds, ti.chk ? ti.chk.res : null, ti.w);
/* 訓練模式做完的動作，今日清單自動打勾 */
function hySyncCk(w) {
  const b = hySess(w.ds).blocks[1], rec = dayRec(w.ds, HY_SID), ck = Object.assign({}, rec.ck);
  let hit = false;
  w.plan.forEach((p, i) => {
    const k = b.items.findIndex(t => t.x === p.x), e = w.rec.ex[i];
    if (k >= 0 && !e.skip && !e.pain && e.sets.length >= p.sets && !ck['1-' + k]) { ck['1-' + k] = 1; hit = true; }
  });
  if (hit) setDayRec(w.ds, HY_SID, Object.assign({}, rec, { ck }));
}
/* 臨時改練增肌前的提醒：明天要上場、或和另一次重訓連在一起 */
function hyWarn(ti) {
  const out = [], days = S.set.days, tmr = (ti.d + 1) % 7, ytd = (ti.d + 6) % 7;
  const ydStr = ymd(addDays(parseYmd(ti.ds), -1));
  if (days[tmr] === 'court') out.push('明天是上場日。今天練腿，明天步法可能會慢、比較容易受傷；可以的話改到明天打完球之後，或隔天再練。');
  if (days[tmr] === 'lift' || days[ytd] === 'lift' || own(S.lift, ydStr)) out.push('前後一天已經排了重訓。兩次重訓中間最好隔一天以上，肌肉才來得及恢復。');
  return out;
}

/* 不是增肌那一天：首頁也要一眼看得到增肌的入口 */
function hyPromoHTML(ti) {
  if (ti.sid === HY_SID) return '';
  const lift = [];
  S.set.days.forEach((k, i) => { if (k === 'lift') lift.push(i); });
  /* 沒排重訓日的人：剛開始用（練不到 3 次）或按過「不用了」就不推，先把基本課練起來 */
  if (!lift.length && !Object.keys(S.lift).length && (S.read.hyOff || S.logs.length < 3)) return '';
  const res = ti.chk ? ti.chk.res : null, blocked = res === 'recover' || res === 'rest';
  let txt;
  if (!lift.length) txt = '一週兩次全身增肌。訓練模式用語音帶你一組一組做，記重量、次數和餘力，下次自動建議加重或多做 1 下。到設定把兩天設成「重訓」，或今天先試一次。';
  else {
    const nx = lift.find(i => i > ti.d), when = nx !== undefined ? '週' + WD[nx] : '下週' + WD[lift[0]];
    txt = '下一次重訓是' + when + '。' + (Object.keys(S.lift).length ? '' : '今天想先熟悉訓練模式，也可以先試一次。');
  }
  if (lift.length && ti.sess && ti.sess.kind === 'court') return '';          // 上場日、而且已經排了重訓日：不慫恿今天改練
  const warn = blocked ? [] : hyWarn(ti);
  return '<div class="note-box hy"><div><b>增肌訓練</b><span>' + esc(txt) + '</span>' + (warn.length ? '<span class="hy-warn">' + warn.map(esc).join('<br>') + '</span>' : '') + '<div class="btn-row">' +
    (blocked ? '' : '<button class="btn sm' + (ti.sess ? ' ghost' : '') + '" type="button" data-act="do" data-sid="' + HY_SID + '">今天改練增肌</button>') +
    (lift.length ? '<button class="btn sm ghost" type="button" data-act="preview" data-sid="' + HY_SID + '">看增肌課表</button>' : '<button class="btn sm ghost" type="button" data-act="settings">排重訓日與器材</button>') +
    (lift.length || Object.keys(S.lift).length ? '' : '<button class="btn sm quiet" type="button" data-act="hyOff">不用了</button>') +
    '</div></div></div>';
}

/* ---------- 訓練模式 ---------- */
function woFind(w) {
  for (let i = 0; i < w.plan.length; i++) {
    const e = w.rec.ex[i];
    if (!e.pain && !e.skip && e.sets.length < w.plan[i].sets) return i;
  }
  return -1;
}
function woStart() {
  const sh = SHOWN; if (!sh || sh.sid !== HY_SID) return;
  const ds = sh.ds, chk = own(S.chk, ds) ? S.chk[ds] : null, res = chk ? chk.res : null;
  if (res === 'recover' || res === 'rest') { toast('練前檢查建議今天' + RES_N[res]); return; }
  const old = own(S.lift, ds) ? S.lift[ds] : null;
  const eq = old && old.ex.some(e => e.sets.length) ? old.eq : S.set.eq;           // 已經開始練了，就不中途換器材
  const cx = hyCtx(S.lift, ds, S.set, weekIndex(ds, S.set.start)), plan = hyPlan(cx.n, res, cx);
  /* 今天已經做過、但設定改掉後不在清單裡的動作：留著，不然做過的組會不見 */
  if (old) old.ex.filter(e => e.sets.length && HY_BY_X[e.x] && !plan.some(p => p.x === e.x)).forEach(e => plan.push({ x: e.x, sets: e.sets.length, lo: HY_LO, hi: HY_HI, rir: plan[0].rir, rest: 90 }));
  const sug = {}, hint = {}, last = {};
  plan.forEach(p => { const h = hyHistory(S.lift, p.x, eq, ds); sug[p.x] = hySuggest(h, p, eq, S.set.kgs); hint[p.x] = sug[p.x].light ? '' : hyRirHint(h); last[p.x] = h[0] || null; });
  const rec = { eq, ex: plan.map(p => {
    const o = old ? old.ex.find(e => e.x === p.x) : null, vr = o && o.sets.length ? o.vr || 0 : sug[p.x].vr;
    const e = { x: p.x, sets: o ? o.sets.slice() : [], pain: !!(o && o.pain), skip: !!(o && o.skip) };
    if (o && o.pp) e.pp = o.pp;
    if (o && o.pl) e.pl = o.pl;
    if (vr > 0) e.vr = vr;
    return e;
  }) };
  WO = { ds, eq, plan, rec, sug, hint, last, i: 0, phase: 'set', t0: Date.now(), sec0: old && old.sec ? old.sec : 0, tick: null, restEnd: 0, said: false, r: HY_LO, rir: null, w: '', edit: -1, painAsk: false };
  const i = woFind(WO);
  if (sessLog(ds, HY_SID) || i < 0) WO.phase = 'end';
  else {
    WO.i = i;
    if (!rec.ex.some(e => e.sets.length) && !warmDone(S, ds, HY_SID)) WO.phase = 'warm';
    woPrep();
  }
  audioCtx();
  WO.d = openSheet({ title: '訓練模式', cls: 'wo-sheet', body: woBody(), onClose: woStop });
  woAfter();
  if (WO.phase === 'set') woAnnounce();
  speakReset(); if (WO.phase !== 'end') wakeOn();
}
function woStop() {
  if (!WO) return;
  if (WO.phase !== 'end' && WO.rec.ex.some(e => e.sets.length)) woSaveRec();   // 記下練到現在的時間
  clearInterval(WO.tick); wakeOff();
  speakStop();
  WO = null; render(true);
}
/* 第 i 個動作的名稱與說明（依器材和現在做到第幾個難度） */
const woVar = i => hyVar(WO.plan[i].x, WO.eq, WO.rec.ex[i].vr);
/* 第 i 個動作的下一組要用的重量和次數：第一組照建議，之後照上一組；建議每組重量不同時，照著做就跟著換 */
function woTarget(i) {
  const w = WO, p = w.plan[i], e = w.rec.ex[i], sg = w.sug[p.x], s = e.sets.length, prev = s ? e.sets[s - 1] : null;
  const own1 = (e.vr || 0) === (sg.vr || 0), reps = own1 ? sg.reps : [];
  const r = prev ? (reps[s] && prev.r === reps[s - 1] ? reps[s] : prev.r) : (reps[0] || p.lo);
  const kg = prev ? (sg.ws && sg.ws[s] != null && prev.w === sg.ws[s - 1] ? sg.ws[s] : prev.w) : sg.w != null ? sg.w : (w.last[p.x] ? hyTopW(w.last[p.x].sets) || '' : '');
  return { r, w: HY_BY_X[p.x].lite && !kg ? '' : kg, first: !prev && !!sg.first };
}
/* 一行目標：18 公斤 × 10 下；第一次做還不知道重量時寫範圍 */
function woTargetText(i) {
  const p = WO.plan[i], t = woTarget(i), kg = WO.eq !== 'none' && +t.w > 0 ? fmtKg(+t.w) : '';
  if (t.first) return (WO.eq === 'none' || HY_BY_X[p.x].lite ? '' : '挑能做 ') + p.lo + '–' + p.hi + ' 下' + (WO.eq === 'none' || HY_BY_X[p.x].lite ? '' : '的重量');
  return (kg ? kg + ' × ' : '') + t.r + ' 下';
}
/* 進到一組之前，先把預填的重量、次數準備好。餘力不預填，要自己選，才不會每組都被記成有效組 */
function woPrep() {
  const w = WO, e = w.rec.ex[w.i], t = woTarget(w.i);
  w.r = t.r; w.rir = null; w.edit = -1; w.painAsk = false;
  w.w = e.wDraft != null ? e.wDraft : t.w;
  delete e.wDraft;
}
function woSaveRec() {
  const w = WO;
  const r = { eq: w.eq, ex: w.rec.ex.map(e => {
    const o = { x: e.x, sets: e.sets.slice(), pain: !!e.pain, skip: !!e.skip && !e.pain };
    if (e.pain && e.pp) o.pp = e.pp;
    if (e.pain && e.pl) o.pl = e.pl;
    if (e.vr > 0) o.vr = e.vr;
    return o;
  }) };
  const sec = w.sec0 + Math.round((Date.now() - w.t0) / 1000);
  if (sec > 0) r.sec = Math.min(36000, sec);
  S.lift[w.ds] = r; hySyncCk(w); save();
}
function woSay(text) {
  const el = WO && $('#woSayEl', WO.d); if (el) el.textContent = text;       // 讀螢幕的人也聽得到
  const b = () => beep(880, 160, 0.4);
  if (!speak(text, b)) b();
}
function woAnnounce() {
  const w = WO, p = w.plan[w.i], v = woVar(w.i), s = w.rec.ex[w.i].sets.length, t = woTarget(w.i), kg = w.eq !== 'none' && +t.w > 0 ? fmtKg(+t.w) + '，' : '';
  if (s === 0) woSay(v.n + '，' + p.sets + ' 組，' + kg + (t.first ? '每組 ' + p.lo + ' 到 ' + p.hi + ' 下' : '目標 ' + t.r + ' 下') + '，還剩 ' + p.rir + ' 下就停');
  else woSay('第 ' + (s + 1) + ' 組，' + kg + '目標 ' + t.r + ' 下');
}
/* 進度：跳過或會痛的動作，只算已經做的組 */
function woTop() {
  const w = WO, n = w.plan.length;
  const doneSets = w.rec.ex.reduce((a, e) => a + e.sets.length, 0);
  const tot = w.plan.reduce((a, p, i) => { const e = w.rec.ex[i]; return a + (e.skip || e.pain ? e.sets.length : Math.max(p.sets, e.sets.length)); }, 0) || 1;
  return '<div class="wo-top"><span>' + (w.phase === 'end' ? '全部完成' : '動作 ' + (w.i + 1) + ' / ' + n) + '</span><span>' + doneSets + ' / ' + tot + ' 組</span>' +
    '<div class="bar"><i style="width:' + Math.min(100, Math.round(doneSets / tot * 100)) + '%"></i></div></div>';
}
function woBody() {
  const w = WO; if (!w) return '';
  if (w.phase === 'warm') return woTop() + woWarmHTML();
  if (w.phase === 'rest') return woTop() + woRestHTML();
  if (w.phase === 'end') return woTop() + woEndHTML();
  return woTop() + (w.painAsk ? woPainHTML() : woSetHTML());
}
/* 畫面換好之後：次數那一排捲到選中的數字 */
function woAfter() {
  const w = WO; if (!w || !w.d) return;
  const row = $('.wo-reps', w.d), on = row && $('[aria-pressed="true"]', row);
  if (row && on) row.scrollLeft = Math.max(0, on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2);
}
function woRender() {
  setSheetBody(WO.d, woBody());
  const k = WO.phase + ':' + WO.i + ':' + WO.painAsk;               // 換動作、換畫面時回到最上面，才看得到動作名稱
  if (k !== WO.view) { WO.view = k; const b = $('.sheet-b', WO.d); if (b) b.scrollTop = 0; }
  woAfter();
}
function woWarmHTML() {
  const b = MENUS[HY_SID].blocks[0];
  return '<div class="stack"><h3 class="h-sub">先暖身 5 分鐘</h3><ul class="wo-list">' + itemsOf(b, S.set.level).map(i => '<li><b>' + esc(EX[i.x].n) + '</b><span>' + esc(rxText(MENUS[HY_SID], i, S.set.level, 1)) + '</span></li>').join('') + '</ul>' +
    '<p class="small muted">每個動作開始前，再用輕一點的重量做一組熱身，熱身組不用記。</p>' +
    '<button class="btn block" type="button" data-act="gdWarm">語音帶暖身</button>' +
    '<div class="btn-row"><button class="btn ghost" type="button" data-act="woWarm">自己暖身好了，開始</button><button class="btn quiet" type="button" data-act="woWarmSkip">已經暖過身了</button></div></div>';
}
/* 訓練模式的肌肉圖：目標肌群紅色，旁邊大字標組數和次數；只畫看得到主要肌群的那一面 */
function woMapHTML(p) {
  const a = ANAT[p.x]; if (!a || !a.p.length) return '';
  const has = v => a.p.some(m => MUSCLES[m] && MUSCLES[m].v.indexOf(v) >= 0);
  const views = has('f') && has('b') ? 'fb' : has('b') ? 'b' : 'f';
  const crop = anatCrop(a.p);                                          // 放大到要練的那一段身體
  const label = '主要練到：' + a.p.map(m => MUSCLES[m].n).join('、');
  return '<div class="wo-map' + (views.length > 1 ? ' two' : '') + '"><figure class="anat-fig">' + anatSVG(a.p, a.s, label, views, crop) + '</figure>' +
    '<div class="wo-big"><b>' + p.sets + '×' + p.lo + (p.hi !== p.lo ? '–' + p.hi : '') + '</b><span>' + p.sets + ' 組，每組 ' + p.lo + (p.hi !== p.lo ? '–' + p.hi : '') + ' 下</span>' +
    '<span class="small">' + esc(a.p.map(m => MUSCLES[m].n.replace(/（.*$/, '')).join('、')) + '</span></div></div>';
}
const RIR_TXT = ['做不動', '還 1 下', '還 2 下', '還 3 下', '太輕'];
function woSetHTML() {
  const w = WO, p = w.plan[w.i], e = w.rec.ex[w.i], def = HY_BY_X[p.x], v = woVar(w.i), sg = w.sug[p.x], s = e.sets.length, lad = hyLad(p.x, w.eq);
  const editing = w.edit >= 0, no = editing ? w.edit + 1 : s + 1;
  let h = '<div class="wo-ex"><h3>' + esc(v.n) + '</h3>' + (s === 0 || editing ? '<p class="small muted">練到：' + esc(hyGroupsText(def, w.eq)) + '</p>' : '') +
    '<p class="wo-goal">' + (editing ? '修改第 ' + no + ' 組' : '第 ' + no + ' / ' + p.sets + ' 組') + '　目標 ' + p.lo + '–' + p.hi + ' 下，覺得還能再做 ' + p.rir + ' 下時就停</p>' +
    (editing ? '' : '<p class="wo-tgt"><span>這組</span><b>' + esc(woTargetText(w.i)) + '</b></p>') +
    (v.uni ? '<p class="small"><b>左右兩邊都做完，才按完成。</b></p>' : '') + '</div>';
  if (s === 0 && !editing) {
    /* 示範和肌肉圖收在一起：第一次做這個動作先打開，之後收起來，重量和次數一進來就看得到 */
    h += '<details class="wo-how"' + (sg.first ? ' open' : '') + '><summary>動作示範和練到的肌肉</summary>' + (v.tip ? '<p class="small">' + esc(v.tip) + '</p>' : '') + motionHTML(p.x, { eq: w.eq, small: 1 }) + woMapHTML(p) + '</details>';
    if (lad) h += '<div class="field wo-lad"><span class="lbl" id="l-wo-lad">今天的做法（由簡單到難，太輕鬆或太難就換）</span><div class="opt" role="group" aria-labelledby="l-wo-lad">' +
      [hyVar(p.x, w.eq, 0)].concat(lad).map((l, n) => '<button type="button" data-act="woVr" data-v="' + n + '" aria-pressed="' + ((e.vr || 0) === n) + '"><b>' + esc(l.n) + '</b></button>').join('') + '</div></div>';
  }
  if (s === 0) {
    const lines = [sg.msg];
    if (w.last[p.x]) lines.push('上次（' + fmtMD(parseYmd(w.last[p.x].ds)) + '）' + hySetsText(w.last[p.x].sets, w.eq) + '。');
    if (sg.stall) lines.push(sg.stall);
    if (w.hint[p.x]) lines.push(w.hint[p.x]);
    h += '<div class="note-box"><div><span>' + lines.map(esc).join('<br>') + '</span><span class="small muted">' + (w.eq === 'none' ? '先做 5 下輕鬆的當熱身，不用記。' : '先用輕一點的重量做一組熱身，不用記。') + '</span></div></div>';
  }
  if (s) h += '<ol class="wo-done">' + e.sets.map((x, n) => '<li><button type="button" class="wo-row" data-act="woEdit" data-n="' + n + '" aria-pressed="' + (w.edit === n) + '" aria-label="修改第 ' + (n + 1) + ' 組"><span>第 ' + (n + 1) + ' 組</span><b>' + (w.eq !== 'none' && x.w ? fmtKg(x.w) + ' × ' : '') + x.r + ' 下</b><span>餘力 ' + (x.rir >= 4 ? '4+' : x.rir) + (hyEffective(x) ? '' : '，不算有效組') + '</span><span class="wo-pen" aria-hidden="true">修改</span></button></li>').join('') + '</ol>';
  h += '<div class="form">';
  if (w.eq !== 'none') {
    const st = hyStep(p.x, w.eq) || 1;
    h += '<div class="field"><label for="wo-w">' + (def.lite ? '拿的重量（徒手就留空）' : w.eq === 'pack' ? '背包重量' : '重量（兩手各一顆時填一顆的重量）') + '</label>' +
      '<div class="stepper big"><button type="button" data-act="woKg" data-d="-' + st + '" aria-label="重量減 ' + st + ' 公斤">−</button>' +
      '<div class="kg-in"><input class="wo-kg" id="wo-w" type="number" inputmode="decimal" min="0" max="500" step="0.5" value="' + esc(w.w) + '" placeholder="輸入" aria-describedby="wo-w-u"><span id="wo-w-u">公斤</span></div>' +
      '<button type="button" data-act="woKg" data-d="' + st + '" aria-label="重量加 ' + st + ' 公斤">＋</button></div>' +
      '<span class="small muted">' + (hyOwnOk(w.eq) && S.set.kgs.length && !def.lite ? '按 − ＋ 換成你有的下一個重量' : '按 − ＋ 每次 ' + st + ' 公斤') + '，點數字可以直接打。</span></div>';
  }
  const reps = []; for (let n = 1; n <= 30; n++) reps.push(n);
  h += '<div class="field"><span class="lbl" id="l-wo-r">這組做了幾下' + (v.uni ? '（左右不同時填少的那邊）' : '') + '</span>' +
    '<div class="wo-reps" role="group" aria-labelledby="l-wo-r">' + reps.map(n => '<button type="button" data-act="woRep" data-v="' + n + '" aria-pressed="' + (w.r === n) + '"' + (n >= p.lo && n <= p.hi ? ' data-in="1"' : '') + '>' + n + '</button>').join('') + '</div>' +
    '<span class="small muted">綠框是目標 ' + p.lo + '–' + p.hi + ' 下，左右滑可以選更多或更少。</span></div>';
  if (p.cal && !editing && no === p.sets) {
    h += '<div class="note-box"><div><b>校準餘力（這組做到做不動）</b><span>照平常的方式做，做到你覺得「還剩 ' + p.rir + ' 下」時，記住是第幾下，然後繼續做到做不動。次數填最後做到的總下數，餘力選 0。</span></div></div>' +
      '<div class="field"><label for="wo-cs">覺得還剩 ' + p.rir + ' 下時，做到第幾下</label><input class="inp num-in" id="wo-cs" type="number" inputmode="numeric" min="1" max="100" step="1" placeholder="例如 9"></div>';
  }
  h += '<div class="field" id="wo-rir-f"><span class="lbl" id="l-wo-rir">停下來時還能再做幾下（餘力）</span><div class="seg wide wo-rir" role="group" aria-labelledby="l-wo-rir">' +
    [0, 1, 2, 3, 4].map(n => '<button type="button" data-act="woRir" data-v="' + n + '" aria-pressed="' + (w.rir === n) + '"' + (n === p.rir ? ' data-target="1"' : '') + '>' + (n === 4 ? '4+' : n) + '<small>' + (n === p.rir ? '目標' : RIR_TXT[n]) + '</small></button>').join('') + '</div>' +
    '<span class="small muted">0–3 都算有效組，4 以上表示太輕。</span></div>';
  const okOn = editing ? e.sets[w.edit].ok !== false : true;
  h += '<label class="toggle" for="wo-ok"><span>動作有守住：行程完整、沒有甩、沒有只做半程</span><input type="checkbox" id="wo-ok"' + (okOn ? ' checked' : '') + '></label></div>';
  h += '<div class="btn-row wo-more">' + (editing ? '<button class="btn sm ghost" type="button" data-act="woEditOff">取消修改</button>' :
    '<button class="btn sm ghost" type="button" data-act="ex" data-x="' + p.x + '">動作說明與影片</button>' +
    '<button class="btn sm quiet" type="button" data-act="woPainAsk">這個動作會痛</button><button class="btn sm quiet" type="button" data-act="woSkip">跳過這個動作</button>') + '</div>';
  h += '<div class="wo-act"><button class="btn block" type="button" data-act="woSet">' + (editing ? '更新第 ' + no + ' 組' : '完成第 ' + no + ' 組') + '</button></div>';
  return h + '<p class="sr" id="woSayEl" role="status" aria-live="polite"></p>';
}
/* 會痛：先問哪裡、多痛，確定了才停掉這個動作 */
function woPainHTML() {
  const w = WO, v = woVar(w.i), pp = w.painPart || '', pl = w.painLv || 0;
  return '<div class="stack"><h3 class="h-sub">' + esc(v.n) + '：哪裡痛？</h3>' +
    '<div class="pick-q pain-q" role="group" aria-label="哪裡痛">' + HY_PAIN_PART.map(t => '<button type="button" data-act="woPainPart" data-v="' + t + '" aria-pressed="' + (pp === t) + '">' + t + '</button>').join('') + '</div>' +
    '<h3 class="h-sub">痛的程度</h3><div class="seg wide" role="group" aria-label="痛的程度">' +
    [[1, '有點不舒服'], [2, '明顯會痛']].map(o => '<button type="button" data-act="woPainLv" data-v="' + o[0] + '" aria-pressed="' + (pl === o[0]) + '">' + o[1] + '</button>').join('') + '</div>' +
    '<p class="small muted">這個動作今天先停，其他動作照常。同一個地方痛超過一週，或越來越痛，請找醫師或物理治療師。</p>' +
    '<div class="btn-row"><button class="btn" type="button" data-act="woPainOk">停掉這個動作</button><button class="btn quiet" type="button" data-act="woPainOff">取消，繼續練</button></div></div>';
}
function woNextLabel() {
  const w = WO, nx = w.next;
  if (nx < 0) return '最後一組做完了';
  return nx === w.i ? '第 ' + (w.rec.ex[nx].sets.length + 1) + ' / ' + w.plan[nx].sets + ' 組' : '下一個動作：' + woVar(nx).n;
}
function woRestHTML() {
  const w = WO, e = w.rec.ex[w.i], last = e.sets[e.sets.length - 1];
  const got = last ? '剛記下：' + (w.eq !== 'none' && last.w ? fmtKg(last.w) + ' × ' : '') + last.r + ' 下，餘力 ' + (last.rir >= 4 ? '4+' : last.rir) + (hyEffective(last) ? '' : '（不算有效組）') : '';
  return '<div class="tm run"><div class="stage" data-ph="rest"><div class="stage-ph">休息</div><div class="stage-t" id="woT">' + fmtClock(Math.max(0, Math.ceil((w.restEnd - Date.now()) / 1000))) + '</div>' +
    '<div class="stage-s">' + esc(woNextLabel()) + '</div>' + (w.next >= 0 ? '<div class="stage-n">' + esc(woTargetText(w.next)) + '</div>' : '') + '<div class="stage-bar"><i id="woBar"></i></div></div><p class="sr" id="woSayEl" role="status" aria-live="polite"></p>' +
    (got ? '<p class="wo-got">' + esc(got) + ' <button class="btn sm quiet" type="button" data-act="woFix">改這組</button></p>' : '') +
    '<div class="ctl"><button class="btn quiet" type="button" data-act="woLess">少休 30 秒</button><button class="btn quiet" type="button" data-act="woMore">多休 30 秒</button><button class="btn" type="button" data-act="woGo">休息結束</button></div>' +
    '<p class="small muted">休息時可以喝水、擦汗。剩 10 秒會提醒，時間到會叫你開始。</p></div>';
}
function woRest(sec) {
  const tt = $('#toast'); if (tt) tt.hidden = true;              // 上一個畫面的提示不要蓋在休息畫面上
  const w = WO;
  w.phase = 'rest'; w.restEnd = Date.now() + sec * 1000; w.restTotal = sec; w.said = false; w.lastSec = null;
  woRender();
  focusIn(w.d, '[data-act="woGo"]');
  woSay('休息 ' + fmtRest(sec));
  clearInterval(w.tick);
  w.tick = setInterval(woTick, 250);
}
function woTick() {
  const w = WO; if (!w || w.phase !== 'rest') return;
  const left = (w.restEnd - Date.now()) / 1000, sec = Math.max(0, Math.ceil(left));
  const t = $('#woT', w.d), bar = $('#woBar', w.d);
  if (t && sec !== w.lastSec) { t.textContent = fmtClock(sec); w.lastSec = sec; if (sec <= 3 && sec >= 1) beep(880, 110, 0.4); }
  if (bar) bar.style.width = Math.min(100, (1 - left / w.restTotal) * 100).toFixed(1) + '%';
  if (sec <= 10 && !w.said && w.restTotal > 15) {
    w.said = true;
    const nx = w.next, kg = w.eq !== 'none' && +woTarget(nx).w > 0 ? '，' + fmtKg(+woTarget(nx).w) : '';
    woSay((nx === w.i ? '準備第 ' + (w.rec.ex[nx].sets.length + 1) + ' 組' : '準備下一個動作，' + woVar(nx).n) + kg);
  }
  if (left <= 0) woGo(true);
}
function woGo(auto) {
  const w = WO; if (!w) return;
  clearInterval(w.tick);
  if (auto) beep(1175, 320, 0.6);
  if (w.next < 0) { w.phase = 'end'; wakeOff(); woSaveRec(); woRender(); woSay('今天的組數都做完了，記得收操'); return; }
  w.i = w.next; w.phase = 'set'; woPrep();
  woRender();
  focusIn(w.d, '[data-act="woSet"]');
  woAnnounce();
}
/* 這組做完（或改好）：存檔，決定下一步，進入休息 */
function woSetDone() {
  const w = WO, p = w.plan[w.i], e = w.rec.ex[w.i];
  let wt = 0;
  if (w.eq !== 'none') {
    const el = $('#wo-w', w.d), raw = el ? String(el.value).trim() : '', v = raw === '' && HY_BY_X[p.x].lite ? 0 : parseFloat(raw);      // 保養動作徒手做也可以
    if (!isFinite(v) || v < 0) { toast('先填這組的重量'); if (el) { if (el.scrollIntoView) el.scrollIntoView({ block: "center" }); el.focus(); } return; }
    if (v > 500) toast('重量上限 500 公斤，已改成 500');
    wt = Math.min(500, Math.round(v * 2) / 2);
  }
  if (w.rir == null) {
    toast('選一下：停下來時還能做幾下');
    const f = $('#wo-rir-f', w.d); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'center' });
    const b = $('[data-act="woRir"][data-target]', w.d); if (b) b.focus();
    return;
  }
  const ok = $('#wo-ok', w.d) ? $('#wo-ok', w.d).checked : true;
  const set = { w: wt, r: clamp(w.r, 1, 100), rir: clamp(w.rir, 0, 4), ok };
  if (w.edit >= 0) {                                              // 改舊的一組：存好就回到原本這一組，不休息
    e.sets[w.edit] = set; woSaveRec(); toast('第 ' + (w.edit + 1) + ' 組已更新');
    const back = w.r0;
    w.edit = -1; w.r = back.r; w.rir = back.rir; w.w = back.w;
    if (e.sets.length >= p.sets) { w.next = woFind(w); if (w.next < 0) { woGo(false); return; } w.i = w.next; woPrep(); }
    woRender(); return;
  }
  let calMsg = '';
  if (p.cal && e.sets.length === p.sets - 1) {
    const cs = parseInt(($('#wo-cs', w.d) || {}).value, 10);
    if (isFinite(cs) && cs >= 1 && cs <= set.r) {
      set.cs = cs;
      const real = set.r - cs;
      calMsg = real === p.rir ? '校準結果：你估得很準。' : real > p.rir ? '校準結果：你以為還剩 ' + p.rir + ' 下，其實還能做 ' + real + ' 下。平常可以再撐久一點或加重。' : '校準結果：你以為還剩 ' + p.rir + ' 下，其實只剩 ' + real + ' 下。平常停早一點。';
    }
  }
  e.sets.push(set); w.w = wt;
  woSaveRec();
  if (calMsg) toast(calMsg);
  else if (!hyEffective(set)) toast(set.rir >= 4 ? '還剩 4 下以上，這組不算有效組，下一組可以加重' : '動作沒守住，這組先不算有效組，下一組做完整就好');
  const same = e.sets.length < p.sets;
  w.next = same ? w.i : woFind(w);
  if (w.next < 0) { woGo(false); return; }
  woRest(same ? p.rest : Math.min(p.rest, 120));
}
/* 跳過：直接換下一個，toast 上可以復原；跳過前打的重量先留著 */
function woSkip() {
  const w = WO, e = w.rec.ex[w.i], el = $('#wo-w', w.d);
  if (el && el.value !== '') e.wDraft = el.value;
  e.skip = true; woSaveRec();
  w.undo = w.i;
  const name = woVar(w.i).n;
  w.next = woFind(w);
  woGo(false);
  toast('已跳過「' + name + '」', { label: '復原', act: 'woUndo' });
}
function woBackTo(i) {
  const w = WO, e = w.rec.ex[i]; if (!e) return;
  clearInterval(w.tick);
  e.skip = false; woSaveRec();
  w.i = i; w.phase = 'set'; woPrep(); wakeOn();
  woRender(); focusIn(w.d, '[data-act="woSet"]'); woAnnounce();
}
function woEndHTML() {
  const w = WO, lg = sessLog(w.ds, HY_SID), cnt = hyCount([w.rec]);
  const rows = HY_GROUP_ORDER.filter(g => cnt[g] > 0).map(g => '<tr><th scope="row">' + HY_GROUPS[g] + '</th><td>' + cnt[g] + '</td></tr>').join('');
  const skipped = w.rec.ex.map((e, i) => ({ e, i })).filter(o => o.e.skip && !o.e.pain && o.e.sets.length < w.plan[o.i].sets);
  let h = '<div class="stack"><h3 class="h-sub">今天的有效組</h3>' +
    (rows ? TBL_WRAP + '<table class="tbl num-r"><thead><tr><th scope="col">肌群</th><th scope="col">有效組</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="muted">今天沒有記到有效組。</p>') +
    '<ul class="wo-list">' + w.rec.ex.filter(e => e.sets.length || e.pain).map(e => '<li><b>' + esc(hyVar(e.x, w.eq, e.vr).n) + '</b><span>' + (e.sets.length ? esc(hySetsText(e.sets, w.eq)) : '') + (e.pain ? '　' + esc((e.pp || '') + (e.pl === 2 ? '明顯會痛' : '會痛')) + '，先停' : '') + '</span></li>').join('') + '</ul>';
  if (skipped.length && !lg) h += '<div class="note-box warn"><div><b>跳過了 ' + skipped.length + ' 個動作</b><span>想補就回去做，不補也沒關係，按下面的「完成訓練」就好。</span><ul class="wo-list">' +
    skipped.map(o => '<li class="wo-skip"><b>' + esc(woVar(o.i).n) + '</b><button class="btn sm" type="button" data-act="woBack" data-i="' + o.i + '">回去補做</button></li>').join('') + '</ul></div></div>';
  h += '<button class="btn block ghost" type="button" data-act="gdCool">語音帶收操</button>';
  h += '<p class="small muted">下次打開訓練模式，每個動作會照今天的次數告訴你要加重還是多做 1 下。</p></div>';
  if (lg) return h + '<div class="note-box"><div><b>已寫入紀錄</b><span>' + esc(lg.min) + ' 分鐘' + (lg.rpe ? '，自覺強度 ' + esc(lg.rpe) : '') + '</span></div></div><button class="btn block" type="button" data-act="close">關閉</button>';
  const sec = w.sec0 + (Date.now() - w.t0) / 1000, min = clamp(Math.round(sec / 60), 0, 600);
  return h + '<div class="form"><div class="field"><label for="f-min">實際練了幾分鐘</label>' + numPickHTML('f-min', min >= 5 ? min : hyMinutes(w.plan), { step: 5, quick: [30, 45, 60, 75, 90] }) +
    (min >= 5 ? '<span class="small muted">已經照訓練模式開著的時間填好，可以再調。</span>' : '') + '</div>' +
    rpeHTML(null) + '<div class="field"><label for="f-note">備註</label><textarea class="inp" id="f-note" placeholder="例：深蹲最後一組膝蓋有點緊"></textarea></div></div>' +
    '<button class="btn block" type="button" data-act="woSave">完成訓練，寫入紀錄</button>';
}
function woSave(d) {
  const w = WO; if (!w) return;
  if (!sessLog(w.ds, HY_SID)) {
    const min = clamp(parseInt($('#f-min', d).value, 10) || 0, 0, 600), rpe = clamp(parseInt($('#f-rpe', d).value, 10) || 0, 0, 10) || null;
    S.logs.push({ id: uid(), date: w.ds, kind: 'lift', title: MENUS[HY_SID].n, min, rpe, note: $('#f-note', d).value.trim().slice(0, 500), sid: HY_SID });
    save();
  }
  closeSheet(d); toast('已寫入紀錄');
}
function woSetR(n) {
  WO.r = clamp(n, 1, 100);
  $$('[data-act="woRep"]', WO.d).forEach(b => b.setAttribute('aria-pressed', String(+b.getAttribute('data-v') === WO.r)));
}
const WO_ACT = {
  hyOff: () => { S.read.hyOff = true; save(); render(true); toast('增肌介紹收起來了，之後在「工具」的「增肌訓練」或設定排重訓日都還找得到。'); },
  hyTr: el => { UI.trX = el.getAttribute('data-x'); render(true); },
  kgAdd: () => {
    const i = $('#kg-new'), v = i ? parseFloat(i.value) : NaN; if (!(v >= 30 && v <= 200)) { toast('填 30 到 200 公斤'); return; }
    S.kgLog[todayStr()] = Math.round(v * 10) / 10; S.set.kg = Math.round(v * 2) / 2; save(); render(true); toast('已記下今天的體重');
  },
  hy1Off: () => { S.read.hy1 = true; save(); render(true); toast('好，一週一天也可以。想加的時候到設定排第二天'); },
  hyMiss: el => {
    const ds = el.getAttribute('data-v'), m = hyMissed(S.lift, S.logs, todayStr()); if (!m || m.ds !== ds) { render(true); return; }
    const id = uid();
    S.logs.push({ id, date: ds, kind: 'lift', title: MENUS[HY_SID].n, min: m.min, rpe: null, note: '', sid: HY_SID });
    save(); render(true); openLog(id); toast('已補記，時間和強度可以再改');
  },
  hyMissOff: el => { const ds = el.getAttribute('data-v'); if (own(S.lift, ds)) { S.lift[ds].nl = 1; save(); } render(true); },
  woVr: el => {
    const w = WO; if (!w || w.phase !== 'set') return;
    const e = w.rec.ex[w.i], lad = hyLad(e.x, w.eq); if (!lad || e.sets.length) return;
    const n = clamp(+el.getAttribute('data-v') || 0, 0, lad.length);
    if (n) e.vr = n; else delete e.vr;
    woPrep(); woRender();
  },
  woStart: () => woStart(),
  woWarm: () => {
    if (!WO) return;
    const b = MENUS[HY_SID].blocks[0], rec = dayRec(WO.ds, HY_SID);
    itemsOf(b, S.set.level).forEach(i => { rec.ck['0-' + b.items.indexOf(i)] = 1; });
    setDayRec(WO.ds, HY_SID, rec); save();
    WO.phase = 'set'; wakeOn(); woRender(); focusIn(WO.d, '[data-act="woSet"]'); woAnnounce();
  },
  woWarmSkip: () => { if (!WO) return; WO.phase = 'set'; woRender(); focusIn(WO.d, '[data-act="woSet"]'); woAnnounce(); },
  woRep: el => { if (!WO) return; woSetR(+el.getAttribute('data-v') || 1); },
  woKg: el => {
    if (!WO) return; const i = $('#wo-w', WO.d); if (!i) return;
    const cur = parseFloat(i.value), d = +el.getAttribute('data-d') || 0, own = hyOwnOk(WO.eq) && S.set.kgs.length && !HY_BY_X[WO.plan[WO.i].x].lite ? S.set.kgs : null;
    if (own) { i.value = String(isFinite(cur) ? (d > 0 ? hyNextKg(cur, 0, own) : hyPrevKg(cur, 0, own)) : own[0]); return; }      // 只在手上有的重量之間換
    i.value = String(Math.max(0, Math.min(500, Math.round(((isFinite(cur) ? cur : 0) + d) * 2) / 2)));
  },
  woRir: el => { if (!WO) return; WO.rir = clamp(+el.getAttribute('data-v') || 0, 0, 4); $$('[data-act="woRir"]', WO.d).forEach(b => b.setAttribute('aria-pressed', String(b === el))); },
  woSet: () => { if (WO && WO.phase === 'set' && !WO.painAsk) woSetDone(); },
  woEdit: el => {
    const w = WO; if (!w || w.phase !== 'set') return;
    const n = +el.getAttribute('data-n'), e = w.rec.ex[w.i], x = e.sets[n]; if (!x) return;
    if (w.edit < 0) { const k = $('#wo-w', w.d); w.r0 = { r: w.r, rir: w.rir, w: k ? k.value : w.w }; }
    w.edit = n; w.r = x.r; w.rir = x.rir; w.w = x.w;
    woRender(); focusIn(w.d, '[data-act="woSet"]');
  },
  woEditOff: () => { const w = WO; if (!w || w.edit < 0) return; w.edit = -1; w.r = w.r0.r; w.rir = w.r0.rir; w.w = w.r0.w; woRender(); },
  woFix: () => {                                                  // 休息時發現剛剛那組記錯：回去改
    const w = WO; if (!w || w.phase !== 'rest') return;
    clearInterval(w.tick);
    const e = w.rec.ex[w.i], n = e.sets.length - 1; if (n < 0) return;
    w.phase = 'set'; woPrep(); w.r0 = { r: w.r, rir: null, w: w.w };
    const x = e.sets[n]; w.edit = n; w.r = x.r; w.rir = x.rir; w.w = x.w;
    woRender(); focusIn(w.d, '[data-act="woSet"]');
  },
  woMore: () => { if (WO && WO.phase === 'rest') { WO.restEnd += 30000; WO.restTotal += 30; WO.said = false; } },
  woLess: () => { if (WO && WO.phase === 'rest') { WO.restEnd -= 30000; if (WO.restEnd - Date.now() > 10500) WO.said = false; woTick(); } },
  woGo: () => { if (WO && WO.phase === 'rest') woGo(false); },
  woPainAsk: () => { const w = WO; if (!w || w.phase !== 'set') return; w.painAsk = true; w.painPart = ''; w.painLv = 0; woRender(); },
  woPainPart: el => { if (!WO) return; WO.painPart = el.getAttribute('data-v'); $$('[data-act="woPainPart"]', WO.d).forEach(b => b.setAttribute('aria-pressed', String(b === el))); },
  woPainLv: el => { if (!WO) return; WO.painLv = +el.getAttribute('data-v'); $$('[data-act="woPainLv"]', WO.d).forEach(b => b.setAttribute('aria-pressed', String(b === el))); },
  woPainOff: () => { if (!WO) return; WO.painAsk = false; woRender(); },
  woPainOk: () => {
    const w = WO; if (!w || !w.painAsk) return;
    const e = w.rec.ex[w.i];
    e.pain = true; e.skip = false; if (w.painPart) e.pp = w.painPart; if (w.painLv) e.pl = w.painLv;
    w.painAsk = false; woSaveRec();
    w.next = woFind(w); woGo(false);
    toast('已記下，這個動作今天先停');
  },
  woSkip: () => { if (WO && WO.phase === 'set' && WO.edit < 0) woSkip(); },
  woUndo: () => { const w = WO; if (!w || w.undo == null) return; const i = w.undo; w.undo = null; woBackTo(i); const t = $('#toast'); if (t) t.hidden = true; },
  woBack: el => { if (WO) woBackTo(+el.getAttribute('data-i')); },
  woSave: el => woSave(el.closest('dialog')),
  hyFocus: el => {
    const g = el.getAttribute('data-g'); if (HY_FOCUS_OK.indexOf(g) < 0) return;
    const f = (S.set.focus || []).slice(), i = f.indexOf(g);
    if (i >= 0) f.splice(i, 1); else { if (f.length >= 2) { toast('最多選 2 個部位，先取消一個'); return; } f.push(g); }
    S.set.focus = f; save(); render(); toast(i >= 0 ? '已取消加強' + HY_GROUPS[g] : '下次重訓開始加強' + HY_GROUPS[g]);
  }
};

/* ---------- 紀錄分頁：每個動作的進步圖、體重 ---------- */
/* 折線圖：pts [{ ds, v }]，橫軸照日期；標出最好的一次和最近一次 */
function trendSVG(pts, best, label) {
  const W = 320, H = 150, pL = 38, pR = 26, pT = 20, pB = 22, iw = W - pL - pR, ih = H - pT - pB;
  const vs = pts.map(p => p.v), lo0 = Math.min.apply(null, vs), hi0 = Math.max.apply(null, vs), pad = Math.max(1, (hi0 - lo0) * 0.15);
  const lo = Math.max(0, Math.floor(lo0 - pad)), hi = Math.ceil(hi0 + pad), t0 = parseYmd(pts[0].ds), span = Math.max(1, dayDiff(t0, parseYmd(pts[pts.length - 1].ds)));
  const X = ds => pL + (pts.length > 1 ? dayDiff(t0, parseYmd(ds)) / span * iw : iw / 2), Y = v => pT + ih - (v - lo) / (hi - lo) * ih;
  let g = [lo, (lo + hi) / 2, hi].map((v, i) => '<line class="' + (i ? 'cg' : 'cx') + '" x1="' + pL + '" x2="' + (W - pR) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text class="ct" x="' + (pL - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + Math.round(v * 10) / 10 + '</text>').join('');
  if (pts.length > 1) g += '<polyline class="tr-line" points="' + pts.map(p => X(p.ds).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ') + '"/>';
  const few = pts.length <= 30, last = pts[pts.length - 1];
  pts.forEach(p => { if (few || p === last || p === best) g += '<circle class="tr-dot' + (p === best ? ' best' : '') + '" cx="' + X(p.ds).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="' + (p === best ? 5 : 3.5) + '"/>'; });
  [best, last].filter((p, i, a) => p && a.indexOf(p) === i).forEach(p => { g += '<text class="cl" x="' + clamp(X(p.ds), pL + 8, W - 16).toFixed(1) + '" y="' + (Y(p.v) - 9).toFixed(1) + '" text-anchor="middle">' + p.v + '</text>'; });
  g += '<text class="ct" x="' + pL + '" y="' + (H - 5) + '">' + fmtMD(t0) + '</text>' + (pts.length > 1 ? '<text class="ct" x="' + (W - pR) + '" y="' + (H - 5) + '" text-anchor="end">' + fmtMD(parseYmd(last.ds)) + '</text>' : '');
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '">' + g + '</svg>';
}
/* 這個動作要看哪一種器材的紀錄：現在的器材有就用，沒有就用最近練過的那一種 */
function trendEq(x) {
  const ok = eq => hyHistory(S.lift, x, eq, '9999-12-31').length;
  if (ok(S.set.eq)) return S.set.eq;
  const ds = Object.keys(S.lift).sort().reverse().find(d => S.lift[d].ex.some(e => e.x === x && e.sets.length));
  return ds ? S.lift[ds].eq : null;
}
function hyTrendHTML() {
  const xs = HY_EX.map(e => e.x).filter(x => trendEq(x)); if (!xs.length) return '';
  const x = xs.indexOf(UI.trX) >= 0 ? UI.trX : xs[0], eq = trendEq(x), t = hyTrend(S.lift, x, eq, '9999-12-31');
  let h = '<section class="chart"><div class="chart-h"><b>動作進步圖</b></div><div class="chips" role="group" aria-label="看哪個動作">' +
    xs.map(k => '<button class="chip" type="button" data-act="hyTr" data-x="' + k + '" aria-pressed="' + (k === x) + '">' + esc(hyVar(k, trendEq(k)).n) + '</button>').join('') + '</div>';
  if (!t) return h + '<p class="small muted">這個動作還沒有完整的一組。</p></section>';
  const set = p => (p.w > 0 ? fmtKg(p.w) + ' × ' : '') + p.r + ' 下', first = t.pts[0], last = t.pts[t.pts.length - 1], d = Math.round((last.v - first.v) * 10) / 10;
  const unit = t.loaded ? '公斤' : '下', name = hyVar(x, eq, t.vr).n;
  h += '<p class="small muted">' + (t.loaded ? '把每次最好的一組換算成「最多大約能舉一次的重量」（公斤），重量或次數進步都看得出來。這是估計值，不用真的去試。' : '每次最好的一組做了幾下：' + esc(name) + '。') + '</p>' +
    trendSVG(t.pts, t.best, name + '的進步圖，' + t.pts.length + ' 次，從 ' + first.v + ' 到 ' + last.v + ' ' + unit) +
    '<ul class="tr-list"><li><b>個人最佳</b><span>' + set(t.best) + '（' + fmtMD(parseYmd(t.best.ds)) + '）</span></li><li><b>最近一次</b><span>' + set(last) + '（' + fmtMD(parseYmd(last.ds)) + '）</span></li>' +
    (t.pts.length > 1 ? '<li><b>和第一次比</b><span>' + (d > 0 ? '多 ' + d + ' ' + unit : d < 0 ? '少 ' + -d + ' ' + unit : '一樣') + '</span></li>' : '') + '</ul>';
  return h + '</section>';
}
function kgHTML() {
  const ds = Object.keys(S.kgLog).sort(); if (!ds.length && !Object.keys(S.lift).length) return '';
  const pts = ds.slice(-60).map(d => ({ ds: d, v: S.kgLog[d] })), last = pts[pts.length - 1], old = pts.length > 1 ? pts[0] : null, today = own(S.kgLog, todayStr());
  const per = old && dayDiff(parseYmd(old.ds), parseYmd(last.ds)) >= 14 ? Math.round((last.v - old.v) / (dayDiff(parseYmd(old.ds), parseYmd(last.ds)) / 7) * 100) / 100 : null;
  return '<section class="chart"><div class="chart-h"><b>體重</b><span class="small muted">每週同一天、起床後量一次就夠</span></div>' +
    (pts.length ? trendSVG(pts, null, '體重紀錄，' + pts.length + ' 次，最近 ' + last.v + ' 公斤') : '') +
    (per !== null ? '<p class="small">這段期間平均每週 ' + (per > 0 ? '多 ' + per : per < 0 ? '少 ' + -per : '變化 0') + ' 公斤。想增肌，每週多 0.25 公斤左右是合理的速度。</p>' : '') +
    '<div class="add-row"><input class="inp" id="kg-new" type="number" inputmode="decimal" min="30" max="200" step="0.1" placeholder="例如 70.5" aria-label="今天的體重，公斤"><button class="btn sm" type="button" data-act="kgAdd">' + (today ? '更新今天的體重' : '記下今天的體重') + '</button></div></section>';
}

/* ---------- 紀錄分頁：增肌週帳與最近的重量 ---------- */
/* 加強部位：練滿約 8 週才開放，最多選 2 個 */
const HY_SHORT = { quad: '大腿前側', post: '臀腿後側', chest: '胸', back: '背', bi: '二頭', tri: '三頭' };
function hyFocusHTML(cx) {
  if (!cx.focusOk) return '<p class="small muted">練滿 ' + HY_FOCUS_AFTER + ' 次（約 8 週）之後，可以選 1–2 個想加強的部位。目前 ' + cx.total + ' 次。</p>';
  const f = S.set.focus || [];
  return '<div class="field"><span class="lbl" id="l-hyf">想加強的部位（最多 2 個）</span><div class="pick-q" role="group" aria-labelledby="l-hyf">' +
    HY_FOCUS_OK.map(g => '<button type="button" data-act="hyFocus" data-g="' + g + '" aria-pressed="' + (f.indexOf(g) >= 0) + '" aria-label="' + HY_GROUPS[g] + '">' + HY_SHORT[g] + '</button>').join('') + '</div>' +
    '<span class="small muted">選了之後，那個部位的主力動作每次多做 2 組，一週約 10 組。連續 3 次沒有進步或很累，就先取消。</span></div>';
}
function hyLogHTML() {
  if (!Object.keys(S.lift).length) return '';
  const mon = mondayOf(now()), ms = ymd(mon), cur = hyWeek(S.lift, ms), prev = hyWeek(S.lift, ymd(addDays(mon, -7)));
  const off = hyOffWeek(S.day, ms, S.set.level), hasOff = HY_GROUP_ORDER.some(g => off[g] > 0);
  const tot = {}; HY_GROUP_ORDER.forEach(g => { tot[g] = Math.round((cur[g] + off[g]) * 10) / 10; });
  const rows = HY_GROUP_ORDER.filter(g => g !== 'calf' || S.set.calf || tot.calf > 0 || prev.calf > 0);
  const cx = hyCtx(S.lift, ymd(addDays(now(), 1)), S.set, -1);
  let h = '<section class="stack"><div><h2 class="h-sec">增肌週帳</h2><p class="small muted">每個肌群這週累積的有效組：主力算 1 組、輔助算半組，熱身組和還剩 4 下以上的組不算。新手每週 6–10 組，想加強的部位往 10–16 組加。' + (hasOff ? '場外課打勾完成的肌力動作也算進來。' : '') + '</p></div>' +
    TBL_WRAP + '<table class="tbl num-r"><thead><tr><th scope="col">肌群</th><th scope="col">本週</th>' + (hasOff ? '<th scope="col">含場外課</th>' : '') + '<th scope="col">上週</th><th scope="col">本週狀態</th></tr></thead><tbody>' +
    rows.map(g => { const z = hyZone(tot[g]); return '<tr><th scope="row">' + HY_GROUPS[g] + (cx.focus.indexOf(g) >= 0 ? '（加強）' : '') + '</th><td>' + cur[g] + '</td>' + (hasOff ? '<td>' + tot[g] + '</td>' : '') + '<td>' + prev[g] + '</td><td class="hy-z hy-' + z.k + '">' + z.n + '</td></tr>'; }).join('') +
    '</tbody></table></div>';
  h += hyFocusHTML(cx);
  if (HY_GROUP_ORDER.some(g => tot[g] > 20)) h += '<div class="note-box warn"><div><b>有肌群這週超過 20 組</b><span>組數再多，效果增加得很少，恢復卻變慢，還會拖累上場。下週把那個部位的組數減回來。</span></div></div>';
  const eq = S.set.eq, ds = ymd(addDays(now(), 1));
  const lines = HY_EX.map(e => { const hs = hyHistory(S.lift, e.x, eq, ds).slice(0, 3); return hs.length ? '<li><b>' + esc(hyVar(e.x, eq).n) + '</b><span>' + hs.map(x => fmtMD(parseYmd(x.ds)) + '　' + esc(hySetsText(x.sets, eq))).join('<br>') + '</span></li>' : ''; }).join('');
  if (lines) h += '<h3 class="h-sub">最近三次（' + esc(hyEq(eq).n) + '）</h3><ul class="wo-list">' + lines + '</ul>';
  return h + '</section>';
}
