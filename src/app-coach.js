/* ============================================================
   語音帶練：把今天這一堂從暖身帶到收操
   做完一項就幫今日清單打勾；中途關掉，今天再打開會從沒做完的那一項接著做
   ============================================================ */
const gdBusy = () => !!(GD && GD.run && !GD.run.done);
/* 使用者的帶練設定放進排步驟的程式裡。每次畫面重畫前都同步一次 */
function gdSync() { const g = S.set.gd || cleanGd(null); GP_SET.short = !g.full; GP_SET.tap = !!g.tap; GP_SET.per = g.per; }

/* 今日頁的卡片。場上的課要配合球友，寫清楚是自己按才開始 */
function gdCardHTML(ti) {
  const res = ti.chk ? ti.chk.res : null; if (res === 'recover' || res === 'rest') return '';
  const pg = progOf(ti.sess, S.set.level, dayRec(ti.ds, ti.sid)), court = ti.sess.kind === 'court';
  const go = pg.done && pg.done < pg.total ? '接著做' : '開始帶練';
  /* 場上的課：一行就好，課表要儘快看得到 */
  if (court) return '<p class="small muted">要語音帶你做？<button class="link" type="button" data-act="gdOpen">' + go + '</button>，對練和比賽打完自己按下一個。</p>';
  return '<div class="note-box hy"><div><b>語音帶練</b><span>從暖身帶到收操：說下一個動作、數次數、算休息。做完的項目自動打勾。</span>' +
    '<div class="btn-row"><button class="btn sm" type="button" data-act="gdOpen">' + go + '</button></div></div></div>';
}
function gdSetHTML() {
  const g = S.set.gd, n = Object.keys(g.per).length;
  return '<div class="field"><span class="lbl">語音帶練</span>' + gdOptHTML(true) +
    (n ? '<div><button class="btn sm quiet" type="button" data-act="gdPer0">數數速度調回預設（調過 ' + n + ' 個動作）</button></div>' : '') + '</div>';
}
function gdOptHTML(wu) {
  const g = S.set.gd, seg = (k, name, os) => '<div class="seg wide" role="group" aria-label="' + name + '">' + os.map(o => '<button type="button" data-act="gdOpt" data-k="' + k + '" data-v="' + o[0] + '" aria-pressed="' + (!!g[k] === !!o[0]) + '">' + o[1] + '</button>').join('') + '</div>';
  return seg('tap', '次數怎麼算', [[0, '語音數次數'], [1, '做完自己按']]) + (wu ? seg('full', '暖身和收操', [[0, '暖身收操短版'], [1, '完整版']]) + '<span class="small muted">短版只用在在家的課，上場前一律用完整版。</span>' : '');
}

/* o.only：只帶這幾段（增肌課的暖身、收操）；o.back：做完之後要做的事 */
function openCoach(sid, ds, f, o) {
  o = o || {}; gdSync();
  const sess = getSession(sid), chk = own(S.chk, ds) ? S.chk[ds] : null; if (!sess) return;
  if (chk && (chk.res === 'recover' || chk.res === 'rest')) { toast('練前檢查建議今天' + RES_N[chk.res]); return; }
  const st = { sess, sid, ds, f, only: o.only || null, back: o.back || null, run: null, h: null, fresh: false, done: 0, skipN: [] };
  GD = st;
  st.leave = s => { if (s.last && s.key) gdTick(st, s); };
  st.end = () => gdFinish(st);
  st.ui = r => gdCoachUI(st, r);
  st.row = s => (s.key ? (/^gm_(match|cond)$|^tc_(half|drive_game)$/.test(s.x) && s.k === 'wait' ? '<button class="btn sm ghost" type="button" data-act="score">開計分板</button>' : '') + '<button class="btn sm quiet" type="button" data-act="gdSkip">跳過這一項</button><button class="btn sm quiet" type="button" data-act="gdPain">會痛</button>' : '');
  st.speed = r => { const s = r.steps[r.i], x = s.pk || (s.g ? '' : s.x); if (x) { S.set.gd.per[x] = r.per; save(); } };
  st.warn = s => (s.ready && lastPain(S.day, s.x, ds) ? '上次這個動作會痛，今天放輕，不行就跳過。' : '');
  st.d = openSheet({
    title: sess.n, cls: 'full', body: '',
    onClose: () => {
      clearInterval(st.h); if (st.run) { st.run.done = true; st.run.tok++; } speakStop(); wakeOff(); if (GD === st) GD = null;
      if (WO) wakeOn(); else render(true);
      if (UPD.ready) updBar();
      if (st.go) st.go();
    }
  });
  gdIntro(st);
}
/* 還沒做的步驟。已經打勾和今天跳過的不排；全部做完了就整份重來；只剩跳過的，就補做跳過的 */
function gdPlan(st) {
  const rec = dayRec(st.ds, st.sid), mk = skip => guideSteps(st.sess, S.set.level, st.f, { only: st.only, skip }), ck = rec.ck, sk = rec.sk || {};
  if (st.fresh) return { steps: mk({}), n: 0 };
  let steps = mk(Object.assign({}, ck, sk)), n = Object.keys(ck).length + Object.keys(sk).length, redo = false;
  if (!steps.length && Object.keys(sk).length) { steps = mk(ck); redo = steps.length > 0; }
  if (!steps.length) { steps = mk({}); n = 0; redo = false; }
  return { steps, n: st.only ? 0 : n, redo };
}
function gdIntro(st) {
  gdSync();
  const p = gdPlan(st), steps = p.steps, part = {}; let at = '';
  clipLoad(stepSays(steps));
  steps.forEach(s => { if (!s.key) return; if (!part[s.b]) part[s.b] = { sec: 0, items: [] }; const q = part[s.b]; q.sec += gdTotal([s]); if (s.open) q.open = 1; if (q.items.indexOf(s.item) < 0) q.items.push(s.item); });
  if (p.n && steps.length) at = steps[0].item;
  const pains = Array.from(new Set(steps.filter(s => s.x && lastPain(S.day, s.x, st.ds)).map(s => s.item)));
  const hasPart = steps.some(s => s.g), hasCount = steps.some(s => s.k === 'count' && !s.beep && !s.words && !s.g) || S.set.gd.tap;
  setSheetBody(st.d, '<div class="stack gd">' +
    (at ? '<div class="note-box"><div><b>' + (p.redo ? '補做跳過的項目' : '從「' + esc(at) + '」接著做') + '</b><span>前面做完的已經打勾。</span><div class="btn-row"><button class="btn sm ghost" type="button" data-act="gdFresh">從頭開始</button></div></div></div>' : '') +
    (pains.length ? '<div class="note-box warn"><div><b>上次會痛：' + esc(pains.join('、')) + '</b><span>今天放輕、次數減半，還是會痛就按「會痛」跳過。</span></div></div>' : '') +
    '<h3 class="h-sub">' + (steps.some(s => s.open) ? '練習約 ' : '大約 ') + Math.max(1, Math.round(gdTotal(steps) / 60)) + ' 分鐘' + (steps.some(s => s.open) ? '，加上比賽' : '') + '</h3><ul class="wo-list">' + Object.keys(part).map(k => '<li><b>' + esc(k) + '　' + (part[k].open && part[k].sec < 60 ? '打完為止' : Math.max(1, Math.round(part[k].sec / 60)) + ' 分' + (part[k].open ? '，加上比賽' : '')) + '</b><span>' + esc(part[k].items.join('、')) + '</span></li>').join('') + '</ul>' +
    (hasCount || hasPart ? '<div class="field">' + (hasCount ? gdOptHTML(hasPart && st.sess.kind !== 'court') : st.sess.kind === 'court' ? gdOptHTML(false) : gdOptHTML(true)) + '</div>' : '') +
    (isIOS() || navigator.audioSession ? '<label class="toggle" for="gd-loud"><span>手機開靜音時也要響（正在放的音樂可能會停）</span><input type="checkbox" id="gd-loud" data-chg="loud"' + (S.set.loud ? ' checked' : '') + '></label>' : '') +
    '<button class="btn block" type="button" data-act="gdRun">開始</button>' +
    '<p class="small muted">把手機放在看得到的地方。語音照固定的節奏數，不會知道你做了幾下，跟不上就按暫停或「數慢一點」。切到別的 App 或鎖上螢幕會自動暫停。</p></div>');
}
function gdRunStart(st) {
  const p = gdPlan(st); if (!p.steps.length) return;
  st.resumed = p.n > 0; st.act = 0; st.actAt = Date.now(); st.skipN = []; st.done = 0;
  if (p.redo) { const rec = dayRec(st.ds, st.sid); delete rec.sk; setDayRec(st.ds, st.sid, rec); save(); }
  gdPlay(st, p.steps); focusIn(st.d, '#gdPauseBtn');
}
/* 真的在練的時間：暫停的不算；畫面至少十幾秒會更新一次，隔更久就是手機睡著了 */
function gdClock(st, r) { const t = Date.now(); if (st.actAt) st.act += Math.min(20000, t - st.actAt); st.actAt = r && r.paused ? 0 : t; }
function gdTick(st, s) {
  const rec = dayRec(st.ds, st.sid);
  rec.ck[s.key] = 1; if (rec.sk) { delete rec.sk[s.key]; if (!Object.keys(rec.sk).length) delete rec.sk; }
  if (rec.pn) { delete rec.pn[s.x]; if (!Object.keys(rec.pn).length) delete rec.pn; }
  setDayRec(st.ds, st.sid, rec); st.done++; save();
}
function gdCoachUI(st, r) {
  const s = r.steps[r.i]; gdClock(st, r);
  const top = $('.gd-top', st.d), txt = s.key ? s.b + '　第 ' + s.no + ' / ' + s.of + ' 項' : '';
  if (top) top.textContent = txt; else { const g = $('#gdStage', st.d); if (g) g.insertAdjacentHTML('beforebegin', '<p class="gd-top">' + esc(txt) + '</p>'); }
}
/* 跳過整個項目：不打勾，直接到下一項 */
function gdSkipItem(st, pain) {
  const r = st.run, s = r && r.steps[r.i]; if (!r || r.done || !s.key) return;
  const rec = dayRec(st.ds, st.sid);
  rec.sk = Object.assign({}, rec.sk, { [s.key]: 1 }); delete rec.ck[s.key];
  if (pain) rec.pn = Object.assign({}, rec.pn, { [s.x]: 1 });
  setDayRec(st.ds, st.sid, rec); save(); st.skipN.push(s.item);
  let i = r.i; while (i < r.steps.length && r.steps[i].key === s.key) i++;
  $('#gdAsk', st.d).innerHTML = ''; r.to(i);
}
function gdPainAsk(st) {
  const r = st.run, s = r && r.steps[r.i]; if (!r || r.done || !s.key) return;
  r.pause('');
  $('#gdAsk', st.d).innerHTML = '<div class="note-box warn"><div><b>先停掉「' + esc(s.item) + '」</b><span>這個動作今天不做，其他照常，下次練到會提醒你。同一個地方痛超過一週，或越來越痛，請找醫師或物理治療師。</span>' +
    '<div class="btn-row"><button class="btn sm" type="button" data-act="gdPainOk">停掉，做下一項</button><button class="btn sm ghost" type="button" data-act="gdPainOff">取消，繼續練</button></div></div></div>';
  focusIn(st.d, '[data-act="gdPainOk"]');
}
function gdFinish(st) {
  clearInterval(st.h); gdClock(st, { paused: true });
  beep(1175, 180, 0.6); setTimeout(() => beep(1568, 500, 0.6), 220); buzz([200, 100, 200]); wakeOff();
  if (st.back) { const f = st.back; st.go = f; closeSheet(st.d); return; }
  const min = clamp(Math.round(st.act / 60000), 1, 600), logged = !!sessLog(st.ds, st.sid);
  /* 中途接著做的，這次只練了後半段，用整堂的估計時間 */
  st.min = st.resumed || min < 3 ? 0 : min;
  setSheetBody(st.d, '<div class="stack gd"><h3 class="h-sub">' + (st.skipN.length ? '走到最後了' : '今天全部完成') + '</h3><p>做完 ' + st.done + ' 項' + (st.skipN.length ? '，跳過 ' + st.skipN.length + ' 項：' + esc(st.skipN.join('、')) + '。想補做，再按一次「開始帶練」' : '') + '。</p>' +
    (logged ? '<button class="btn block" type="button" data-act="close">關閉</button>' : '<button class="btn block" type="button" data-act="gdLog">填強度，寫入紀錄</button>') + '</div>');
  focusIn(st.d, '.btn.block');
}
Object.assign(GD_ACT, {
  gdOpen: () => { const sh = SHOWN; if (sh) openCoach(sh.sid, sh.ds, sh.f); },
  gdDo: el => { ACT.do(el); const sh = SHOWN; if (sh && sh.sid === el.getAttribute('data-sid')) openCoach(sh.sid, sh.ds, sh.f); },
  gdRun: () => { if (GD && GD.sess) gdRunStart(GD); },
  gdFresh: () => { if (GD && GD.sess) { GD.fresh = true; gdIntro(GD); } },
  gdOpt: el => {
    S.set.gd[el.getAttribute('data-k')] = el.getAttribute('data-v') === '1'; save(); gdSync();
    if (GD && GD.sess && !GD.run) gdIntro(GD); else settingsChanged(el);
  },
  gdPer0: el => { S.set.gd.per = {}; save(); gdSync(); settingsChanged(el); toast('數數速度已調回預設'); },
  gdSkip: () => { if (GD && GD.sess) gdSkipItem(GD, false); },
  gdPain: () => { if (GD && GD.sess) gdPainAsk(GD); },
  gdPainOk: () => { if (GD && GD.sess) { audioCtx(); gdSkipItem(GD, true); } },
  gdPainOff: () => { const st = GD; if (!st || !st.run) return; $('#gdAsk', st.d).innerHTML = ''; audioCtx(); st.run.resume(); },
  gdLog: () => { const st = GD; if (!st) return; st.go = () => openFinish(st.min); closeSheet(st.d); },
  /* 增肌課：暖身和收操用同一套帶 */
  gdWarm: () => { const w = WO; if (w) openCoach(HY_SID, w.ds, 1, { only: [0], back: () => { if (WO === w && w.phase === 'warm') WO_ACT.woWarmSkip(); } }); },
  gdCool: () => { const w = WO; if (w) { const n = MENUS[HY_SID].blocks.length - 1; openCoach(HY_SID, w.ds, 1, { only: [n], back: () => toast('收操完成') }); } }
});
