/* ============================================================
   增肌：今日的入口、訓練模式（一組一組帶著做）、紀錄分頁的週帳
   每完成一組就存檔，中途關掉或沒電，下次打開從同一組接著做
   ============================================================ */
let WO = null;
const hyVar = (x, eq) => HY_BY_X[x].v[eq] || HY_BY_X[x].v.none;
const hyGroupsText = def => Object.keys(def.m).map(g => HY_GROUPS[g] + (def.m[g] < 1 ? '（半組）' : '')).join('、');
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
  const n = hyDone(S.lift, ti.ds), plan = hyPlan(n, res), lg = sessLog(ti.ds, HY_SID);
  const sets = plan.reduce((a, p) => a + p.sets, 0), rir = plan[0].rir;
  let txt = '器材：' + hyEq(started ? rec.eq : S.set.eq).n + '。今天 6 個動作共 ' + sets + ' 組，每組做到還剩 ' + rir + ' 下就停。語音會提示組數、休息和換動作，每組記下重量、次數和餘力。';
  if (n < HY_INTRO) txt += '前 ' + HY_INTRO + ' 次每個動作少一組、多留一下，讓身體適應，避免痠到影響上場。';
  if (res === 'easy') txt += '練前檢查建議輕量版，每個動作少做一組。';
  return '<div class="note-box hy"><div><b>' + (lg ? '今天的增肌訓練已完成' : '增肌訓練模式') + '</b><span>' + esc(txt) + '</span>' +
    '<div class="btn-row"><button class="btn sm" type="button" data-act="woStart">' + (lg ? '查看今天的每一組' : started ? '繼續訓練模式' : '開始訓練模式') + '</button>' +
    '<button class="btn sm ghost" type="button" data-act="settings">換器材</button></div></div></div>';
}

/* 不是增肌那一天：首頁也要一眼看得到增肌的入口 */
function hyPromoHTML(ti) {
  if (ti.sid === HY_SID) return '';
  const lift = [];
  S.set.days.forEach((k, i) => { if (k === 'lift') lift.push(i); });
  const res = ti.chk ? ti.chk.res : null, blocked = res === 'recover' || res === 'rest';
  let txt;
  if (!lift.length) txt = '一週兩次全身增肌。訓練模式用語音帶你一組一組做，記重量、次數和餘力，下次自動建議加重或多做 1 下。到設定把兩天設成「重訓」，或今天先試一次。';
  else {
    const nx = lift.find(i => i > ti.d), when = nx !== undefined ? '週' + WD[nx] : '下週' + WD[lift[0]];
    txt = '下一次重訓是' + when + '。' + (Object.keys(S.lift).length ? '' : '今天想先熟悉訓練模式，也可以先試一次。');
  }
  return '<div class="note-box hy"><div><b>增肌訓練</b><span>' + esc(txt) + '</span><div class="btn-row">' +
    (blocked ? '' : '<button class="btn sm" type="button" data-act="do" data-sid="' + HY_SID + '">今天改練增肌</button>') +
    (lift.length ? '<button class="btn sm ghost" type="button" data-act="preview" data-sid="' + HY_SID + '">看增肌課表</button>' : '<button class="btn sm ghost" type="button" data-act="settings">排重訓日與器材</button>') +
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
  const plan = hyPlan(hyDone(S.lift, ds), res);
  const rec = { eq, ex: plan.map(p => { const o = old ? old.ex.find(e => e.x === p.x) : null; return { x: p.x, sets: o ? o.sets.slice() : [], pain: !!(o && o.pain) }; }) };
  const sug = {}, hint = {}, last = {};
  plan.forEach(p => { const h = hyHistory(S.lift, p.x, eq, ds); sug[p.x] = hySuggest(h, p, eq); hint[p.x] = hyRirHint(h); last[p.x] = h[0] || null; });
  WO = { ds, eq, plan, rec, sug, hint, last, i: 0, phase: 'set', t0: Date.now(), tick: null, restEnd: 0, said: false, r: HY_LO, rir: plan[0].rir, w: '' };
  const i = woFind(WO);
  if (sessLog(ds, HY_SID) || i < 0) WO.phase = 'end';
  else {
    WO.i = i;
    if (!rec.ex.some(e => e.sets.length) && !warmDone(S, ds, HY_SID)) WO.phase = 'warm';
    woPrep();
  }
  audioCtx();
  WO.d = openSheet({ title: '訓練模式', cls: 'wo-sheet', body: woBody(), onClose: woStop });
  if (WO.phase === 'set') woAnnounce();
  if (WO.phase !== 'end') wakeOn();
}
function woStop() {
  if (!WO) return;
  clearInterval(WO.tick); wakeOff();
  try { if (canSpeak()) window.speechSynthesis.cancel(); } catch (e) { /* 忽略 */ }
  WO = null; render(true);
}
/* 進到一組之前，先把預填的重量、次數、餘力準備好 */
function woPrep() {
  const w = WO, p = w.plan[w.i], e = w.rec.ex[w.i], sg = w.sug[p.x], s = e.sets.length;
  const prev = s ? e.sets[s - 1] : null;
  w.r = prev ? prev.r : (sg.reps[s] || (sg.reps.length ? sg.reps[sg.reps.length - 1] : p.lo));
  w.rir = p.rir;
  w.w = prev ? prev.w : (sg.w != null ? sg.w : '');
}
function woSaveRec() { S.lift[WO.ds] = { eq: WO.eq, ex: WO.rec.ex.map(e => ({ x: e.x, sets: e.sets.slice(), pain: !!e.pain })) }; save(); }
function woSay(text) { if (!speak(text)) beep(880, 160, 0.4); }
function woAnnounce() {
  const w = WO, p = w.plan[w.i], v = hyVar(p.x, w.eq), s = w.rec.ex[w.i].sets.length;
  if (s === 0) woSay(v.n + '，' + p.sets + ' 組，每組 ' + p.lo + ' 到 ' + p.hi + ' 下，還剩 ' + p.rir + ' 下就停');
  else woSay('第 ' + (s + 1) + ' 組，目標 ' + w.r + ' 下');
}
function woTop() {
  const w = WO, n = w.plan.length, doneSets = w.rec.ex.reduce((a, e) => a + e.sets.length, 0), tot = w.plan.reduce((a, p) => a + p.sets, 0);
  return '<div class="wo-top"><span>' + (w.phase === 'end' ? '全部完成' : '動作 ' + (w.i + 1) + ' / ' + n) + '</span><span>' + doneSets + ' / ' + tot + ' 組</span>' +
    '<div class="bar"><i style="width:' + Math.min(100, Math.round(doneSets / tot * 100)) + '%"></i></div></div>';
}
function woBody() {
  const w = WO; if (!w) return '';
  if (w.phase === 'warm') return woTop() + woWarmHTML();
  if (w.phase === 'rest') return woTop() + woRestHTML();
  if (w.phase === 'end') return woTop() + woEndHTML();
  return woTop() + woSetHTML();
}
function woWarmHTML() {
  const b = MENUS[HY_SID].blocks[0];
  return '<div class="stack"><h3 class="h-sub">先暖身 5 分鐘</h3><ul class="wo-list">' + itemsOf(b, S.set.level).map(i => '<li><b>' + esc(EX[i.x].n) + '</b><span>' + esc(fmtRx(i.rx, S.set.level, 1)) + '</span></li>').join('') + '</ul>' +
    '<p class="small muted">每個動作開始前，再用輕一點的重量做一組熱身，熱身組不用記。</p>' +
    '<div class="btn-row"><button class="btn" type="button" data-act="woWarm">暖身完成，開始</button><button class="btn quiet" type="button" data-act="woWarmSkip">已經暖過身了</button></div></div>';
}
function woSetHTML() {
  const w = WO, p = w.plan[w.i], e = w.rec.ex[w.i], def = HY_BY_X[p.x], v = hyVar(p.x, w.eq), sg = w.sug[p.x], s = e.sets.length;
  let h = '<div class="wo-ex"><h3>' + esc(v.n) + '</h3><p class="small muted">練到：' + esc(hyGroupsText(def)) + '</p>' +
    '<p class="wo-goal">第 ' + (s + 1) + ' / ' + p.sets + ' 組　目標 ' + p.lo + '–' + p.hi + ' 下，停在還剩 ' + p.rir + ' 下</p>' +
    (v.tip ? '<p class="small">' + esc(v.tip) + '</p>' : '') + '</div>' + motionHTML(p.x, { eq: w.eq, small: 1 });
  if (s === 0) {
    const lines = [sg.msg];
    if (w.last[p.x]) lines.push('上次（' + fmtMD(parseYmd(w.last[p.x].ds)) + '）' + hySetsText(w.last[p.x].sets, w.eq) + '。');
    if (sg.stall) lines.push(sg.stall);
    if (w.hint[p.x]) lines.push(w.hint[p.x]);
    h += '<div class="note-box"><div><span>' + lines.map(esc).join('<br>') + '</span><span class="small muted">' + (w.eq === 'none' ? '先做 5 下輕鬆的當熱身，不用記。' : '先用輕一點的重量做一組熱身，不用記。') + '</span></div></div>';
  }
  if (e.sets.length) h += '<ol class="wo-done">' + e.sets.map((x, n) => '<li><span>第 ' + (n + 1) + ' 組</span><b>' + (w.eq !== 'none' && x.w ? fmtKg(x.w) + ' × ' : '') + x.r + ' 下</b><span>餘力 ' + (x.rir >= 4 ? '4+' : x.rir) + (hyEffective(x) ? '' : '，不算有效組') + '</span></li>').join('') + '</ol>';
  h += '<div class="form">';
  if (w.eq !== 'none') {
    const st = hyEq(w.eq).step || 1;
    h += '<div class="field"><label for="wo-w">' + (w.eq === 'pack' ? '背包重量（公斤）' : '重量（公斤，兩手各一顆時填一顆的重量）') + '</label>' +
      '<div class="stepper big"><button type="button" data-act="woKg" data-d="-' + st + '" aria-label="重量減 ' + st + ' 公斤">−</button>' +
      '<input class="wo-kg" id="wo-w" type="number" inputmode="decimal" min="0" max="500" step="0.5" value="' + esc(w.w) + '" placeholder="點這裡輸入" data-inp="woW">' +
      '<button type="button" data-act="woKg" data-d="' + st + '" aria-label="重量加 ' + st + ' 公斤">＋</button></div>' +
      '<span class="small muted">按 − ＋ 每次調 ' + st + ' 公斤，也可以點數字直接輸入。</span></div>';
  }
  const quick = []; for (let n = Math.max(1, p.lo - 2); n <= p.hi + 2; n++) quick.push(n);
  h += '<div class="field"><span class="lbl" id="l-wo-r">這組做了幾下' + (v.uni ? '（左右不同時填少的那邊）' : '') + '</span>' +
    '<div class="wo-quick" role="group" aria-labelledby="l-wo-r">' + quick.map(n => '<button type="button" data-act="woRep" data-v="' + n + '" aria-pressed="' + (w.r === n) + '"' + (n >= p.lo && n <= p.hi ? ' data-in="1"' : '') + '>' + n + '</button>').join('') + '</div>' +
    '<div class="stepper big" role="group" aria-label="次數微調"><button type="button" data-act="woStep" data-d="-1" aria-label="次數減少">−</button><output id="wo-r">' + w.r + '<small>下</small></output>' +
    '<button type="button" data-act="woStep" data-d="1" aria-label="次數增加">＋</button></div>' +
    '<span class="small muted">綠框是目標範圍，直接點數字；超出範圍再用 − ＋。</span></div>';
  h += '<div class="field"><span class="lbl" id="l-wo-rir">停下來時還能再做幾下（餘力）</span><div class="seg wide wo-rir" role="group" aria-labelledby="l-wo-rir">' +
    [0, 1, 2, 3, 4].map(n => '<button type="button" data-act="woRir" data-v="' + n + '" aria-pressed="' + (w.rir === n) + '">' + (n === 4 ? '4+' : n) + '<small>' + ['做不動', '還 1 下', '還 2 下', '還 3 下', '太輕'][n] + '</small></button>').join('') + '</div></div>';
  h += '<label class="toggle" for="wo-ok"><span>動作有守住：行程完整、沒有甩、沒有只做半程</span><input type="checkbox" id="wo-ok" checked></label></div>';
  h += '<div class="wo-act"><button class="btn block" type="button" data-act="woSet">完成第 ' + (s + 1) + ' 組</button>' +
    '<div class="btn-row"><button class="btn sm ghost" type="button" data-act="ex" data-x="' + p.x + '">看動作說明與影片</button>' +
    '<button class="btn sm quiet" type="button" data-act="woPain">這個動作會痛</button><button class="btn sm quiet" type="button" data-act="woSkip">跳過這個動作</button></div></div>';
  return h;
}
function woNextLabel() {
  const w = WO, nx = w.next;
  if (nx < 0) return '最後一組做完了';
  const p = w.plan[nx], s = w.rec.ex[nx].sets.length;
  return nx === w.i ? '第 ' + (s + 1) + ' 組' : '下一個動作：' + hyVar(p.x, w.eq).n;
}
function woRestHTML() {
  return '<div class="tm run"><div class="stage" data-ph="rest"><div class="stage-ph">休息</div><div class="stage-t" id="woT">' + fmtClock(Math.max(0, Math.ceil((WO.restEnd - Date.now()) / 1000))) + '</div>' +
    '<div class="stage-s">' + esc(woNextLabel()) + '</div><div class="stage-bar"><i id="woBar"></i></div></div><p class="sr" id="woSayEl" role="status" aria-live="polite"></p>' +
    '<div class="ctl"><button class="btn quiet" type="button" data-act="woMore">多休 30 秒</button><button class="btn" type="button" data-act="woGo">休息結束</button></div>' +
    '<p class="small muted">休息時可以喝水、擦汗。剩 10 秒會提醒，時間到會叫你開始。</p></div>';
}
function woRest(sec) {
  const w = WO;
  w.phase = 'rest'; w.restEnd = Date.now() + sec * 1000; w.restTotal = sec; w.said = false; w.lastSec = null;
  setSheetBody(w.d, woBody());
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
    const nx = w.next, p = nx >= 0 ? w.plan[nx] : null;
    woSay(nx === w.i ? '準備第 ' + (w.rec.ex[nx].sets.length + 1) + ' 組' : '準備下一個動作，' + hyVar(p.x, w.eq).n);
  }
  if (left <= 0) woGo(true);
}
function woGo(auto) {
  const w = WO; if (!w) return;
  clearInterval(w.tick);
  if (auto) beep(1175, 320, 0.6);
  if (w.next < 0) { w.phase = 'end'; wakeOff(); setSheetBody(w.d, woBody()); woSay('今天的組數都做完了，記得收操'); return; }
  w.i = w.next; w.phase = 'set'; woPrep();
  setSheetBody(w.d, woBody());
  focusIn(w.d, '[data-act="woSet"]');
  woAnnounce();
}
/* 這組做完：存檔，決定下一步，進入休息 */
function woSetDone() {
  const w = WO, p = w.plan[w.i], e = w.rec.ex[w.i];
  let wt = 0;
  if (w.eq !== 'none') {
    const el = $('#wo-w', w.d), v = parseFloat(el ? el.value : '');
    if (!isFinite(v) || v < 0) { toast('先填這組的重量'); if (el) el.focus(); return; }
    wt = Math.min(500, Math.round(v * 2) / 2);
  }
  const ok = $('#wo-ok', w.d) ? $('#wo-ok', w.d).checked : true;
  const set = { w: wt, r: clamp(w.r, 0, 100), rir: clamp(w.rir, 0, 4), ok };
  e.sets.push(set); w.w = wt;
  woSaveRec();
  if (!hyEffective(set)) toast(set.rir >= 4 ? '還剩 4 下以上，這組不算有效組，下一組可以加重' : '這組先不算有效組，下一組守住動作就好');
  const same = e.sets.length < p.sets;
  w.next = same ? w.i : woFind(w);
  if (w.next < 0) { woGo(false); return; }
  woRest(same ? p.rest : Math.min(p.rest, 120));
}
function woLeave(flag) {
  const w = WO, e = w.rec.ex[w.i];
  e[flag] = true;
  if (flag === 'pain') { woSaveRec(); toast('已記下。這個動作今天先停；同一個地方痛超過一週，請找醫師或物理治療師'); }
  w.next = woFind(w);
  woGo(false);
}
function woEndHTML() {
  const w = WO, lg = sessLog(w.ds, HY_SID), cnt = hyCount([w.rec]);
  const rows = HY_GROUP_ORDER.filter(g => cnt[g] > 0).map(g => '<tr><th scope="row">' + HY_GROUPS[g] + '</th><td>' + cnt[g] + '</td></tr>').join('');
  let h = '<div class="stack"><h3 class="h-sub">今天的有效組</h3>' +
    (rows ? TBL_WRAP + '<table class="tbl num-r"><thead><tr><th scope="col">肌群</th><th scope="col">有效組</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="muted">今天沒有記到有效組。</p>') +
    '<ul class="wo-list">' + w.rec.ex.filter(e => e.sets.length || e.pain).map(e => '<li><b>' + esc(hyVar(e.x, w.eq).n) + '</b><span>' + (e.sets.length ? esc(hySetsText(e.sets, w.eq)) : '') + (e.pain ? '　會痛，先停' : '') + '</span></li>').join('') + '</ul>' +
    '<p class="small muted">下次打開訓練模式，每個動作會照今天的次數告訴你要加重還是多做 1 下。</p></div>';
  if (lg) return h + '<div class="note-box"><div><b>已寫入紀錄</b><span>' + esc(lg.min) + ' 分鐘' + (lg.rpe ? '，自覺強度 ' + esc(lg.rpe) : '') + '</span></div></div><button class="btn block" type="button" data-act="close">關閉</button>';
  const min = clamp(Math.round((Date.now() - w.t0) / 60000), 0, 600);
  return h + '<div class="form"><div class="field"><label for="f-min">實際練了幾分鐘</label>' + numPickHTML('f-min', min >= 10 ? min : MENUS[HY_SID].dur[0], { step: 5, quick: [30, 45, 60, 75, 90] }) + '</div>' +
    rpeHTML(null) + '<div class="field"><label for="f-note">備註</label><textarea class="inp" id="f-note" placeholder="例：深蹲最後一組膝蓋有點緊"></textarea></div></div>' +
    '<button class="btn block" type="button" data-act="woSave">完成訓練，寫入紀錄</button>';
}
function woSave(d) {
  const w = WO; if (!w) return;
  if (!sessLog(w.ds, HY_SID)) {
    const min = clamp(parseInt($('#f-min', d).value, 10) || 0, 0, 600), rpe = clamp(parseInt($('#f-rpe', d).value, 10) || 0, 0, 10) || null;
    S.logs.push({ id: uid(), date: w.ds, kind: 'off', title: MENUS[HY_SID].n, min, rpe, note: $('#f-note', d).value.trim().slice(0, 500), sid: HY_SID });
    save();
  }
  closeSheet(d); toast('已寫入紀錄');
}
function woSetR(n) {
  WO.r = clamp(n, 0, 100);
  const o = $('#wo-r', WO.d); if (o) o.innerHTML = WO.r + '<small>下</small>';
  $$('[data-act="woRep"]', WO.d).forEach(b => b.setAttribute('aria-pressed', String(+b.getAttribute('data-v') === WO.r)));
}
const WO_ACT = {
  woStart: () => woStart(),
  woWarm: () => {
    if (!WO) return;
    const b = MENUS[HY_SID].blocks[0], rec = dayRec(WO.ds, HY_SID);
    itemsOf(b, S.set.level).forEach(i => { rec.ck['0-' + b.items.indexOf(i)] = 1; });
    setDayRec(WO.ds, HY_SID, rec); save();
    WO.phase = 'set'; wakeOn(); setSheetBody(WO.d, woBody()); woAnnounce();
  },
  woWarmSkip: () => { if (!WO) return; WO.phase = 'set'; setSheetBody(WO.d, woBody()); woAnnounce(); },
  woStep: el => { if (!WO) return; woSetR(WO.r + (+el.getAttribute('data-d') || 0)); },
  woRep: el => { if (!WO) return; woSetR(+el.getAttribute('data-v') || 0); },
  woKg: el => {
    if (!WO) return; const i = $('#wo-w', WO.d); if (!i) return;
    const cur = parseFloat(i.value), d = +el.getAttribute('data-d') || 0;
    i.value = String(Math.max(0, Math.min(500, Math.round(((isFinite(cur) ? cur : 0) + d) * 2) / 2)));
  },
  woRir: el => { if (!WO) return; WO.rir = clamp(+el.getAttribute('data-v') || 0, 0, 4); $$('[data-act="woRir"]', WO.d).forEach(b => b.setAttribute('aria-pressed', String(b === el))); },
  woSet: () => { if (WO && WO.phase === 'set') woSetDone(); },
  woMore: () => { if (WO && WO.phase === 'rest') { WO.restEnd += 30000; WO.restTotal += 30; WO.said = false; } },
  woGo: () => { if (WO && WO.phase === 'rest') woGo(false); },
  woPain: () => { if (WO && WO.phase === 'set') woLeave('pain'); },
  woSkip: () => { if (WO && WO.phase === 'set') woLeave('skip'); },
  woSave: el => woSave(el.closest('dialog'))
};

/* ---------- 紀錄分頁：增肌週帳與最近的重量 ---------- */
function hyLogHTML() {
  if (!Object.keys(S.lift).length) return '';
  const mon = mondayOf(now()), cur = hyWeek(S.lift, ymd(mon)), prev = hyWeek(S.lift, ymd(addDays(mon, -7)));
  let h = '<section class="stack"><div><h2 class="h-sec">增肌週帳</h2><p class="small muted">每個肌群這週累積的有效組：主力算 1 組、輔助算半組，熱身組和還剩 4 下以上的組不算。新手每週 6–10 組，練幾個月後想加強的部位再往 10–16 組加。</p></div>' +
    TBL_WRAP + '<table class="tbl num-r"><thead><tr><th scope="col">肌群</th><th scope="col">本週</th><th scope="col">上週</th><th scope="col">本週狀態</th></tr></thead><tbody>' +
    HY_GROUP_ORDER.map(g => { const z = hyZone(cur[g]); return '<tr><th scope="row">' + HY_GROUPS[g] + '</th><td>' + cur[g] + '</td><td>' + prev[g] + '</td><td class="hy-z hy-' + z.k + '">' + z.n + '</td></tr>'; }).join('') +
    '</tbody></table></div>';
  if (HY_GROUP_ORDER.some(g => cur[g] > 20)) h += '<div class="note-box warn"><div><b>有肌群這週超過 20 組</b><span>組數再多，效果增加得很少，恢復卻變慢，還會拖累上場。下週把那個部位的組數減回來。</span></div></div>';
  const eq = S.set.eq, ds = ymd(addDays(now(), 1));
  const lines = HY_EX.map(e => { const hs = hyHistory(S.lift, e.x, eq, ds).slice(0, 3); return hs.length ? '<li><b>' + esc(hyVar(e.x, eq).n) + '</b><span>' + hs.map(x => fmtMD(parseYmd(x.ds)) + '　' + esc(hySetsText(x.sets, eq))).join('<br>') + '</span></li>' : ''; }).join('');
  if (lines) h += '<h3 class="h-sub">最近三次（' + esc(hyEq(eq).n) + '）</h3><ul class="wo-list">' + lines + '</ul>';
  return h + '</section>';
}
