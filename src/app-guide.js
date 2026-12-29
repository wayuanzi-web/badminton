/* ============================================================
   語音帶練的畫面。現在只有試聽版：先確認手機上的聲音、螢幕、暫停都正常，再接上全部課表
   ============================================================ */
let GD = null;
const GD_Q = [
  { k: 'voice', q: '聽得到語音嗎', o: ['聽得到', '只有嗶聲', '都沒聲音'] },
  { k: 'mute', q: '手機開靜音時有聲音嗎', o: ['有', '沒有', '沒試'] },
  { k: 'pace', q: '深蹲數得太快還是太慢', o: ['太快', '剛好', '太慢'] },
  { k: 'lit', q: '螢幕有一直亮著嗎', o: ['有', '自己暗掉', '沒注意'] },
  { k: 'stop', q: '切出去再回來，有停住嗎', o: ['有停住', '沒停住', '沒試'] }
];
function openGuideTrial() {
  const st = { run: null, h: null, ans: {}, squat: 4, step: -1 };
  GD = st;
  st.d = openSheet({
    title: '試聽帶練', cls: 'full', body: gdIntroHTML(),
    onClose: () => { clearInterval(st.h); if (st.run) { st.run.done = true; st.run.tok++; } gdHush(); wakeOff(); if (GD === st) GD = null; }
  });
}
function gdHush() { try { if (canSpeak()) window.speechSynthesis.cancel(); } catch (e) { /* 忽略 */ } }
function gdIntroHTML() {
  return '<div class="stack gd"><p>大約 3 分鐘：腳踝繞圈、深蹲 2 組、原地彈跳。膝蓋或腳踝不舒服就只聽，不用跟著做。</p>' +
    '<ol class="gd-pre"><li>把手機切到<b>靜音</b>。</li>' +
    (isIOS() || navigator.audioSession ? '<li>打開下面的「手機開靜音時也要響」。</li>' : '') +
    '<li>按開始，手機放著<b>不要碰</b>，看螢幕會不會自己暗掉。</li>' +
    '<li>第一次休息時，<b>切到別的 App 再回來</b>，看有沒有停住。</li></ol>' +
    (isIOS() || navigator.audioSession ? '<label class="toggle" for="gd-loud"><span>手機開靜音時也要響（正在放的音樂可能會停）</span><input type="checkbox" id="gd-loud" data-chg="loud"' + (S.set.loud ? ' checked' : '') + '></label>' : '') +
    '<button class="btn block" type="button" data-act="gdStart">開始</button></div>';
}
function gdStart() {
  const st = GD; if (!st) return;
  clearInterval(st.h); st.ans = {}; st.step = -1; st.squat = 4; st.lit = null;
  audioCtx(); wakeOn();
  if (S.set.voice && canSpeak() && !hasVoice()) toast('這台裝置沒有中文語音，改用提示音和大字');
  setSheetBody(st.d, '<div class="tm run gd"><div class="stage" id="gdStage" data-ph="prep"><div class="stage-ph" id="gdN"></div><div class="stage-t" id="gdT"></div><div class="stage-s" id="gdS"></div><div class="gd-cue" id="gdC"></div>' +
    '<div class="stage-bar"><i id="gdBar"></i></div></div><p class="sr" id="gdSay" role="status" aria-live="polite"></p>' +
    '<div class="ctl"><button class="btn quiet" type="button" data-act="gdPause" id="gdPauseBtn">暫停</button><button class="btn" type="button" data-act="gdNext" id="gdNextBtn">做完了</button></div>' +
    '<div class="ctl" id="gdMoreRow"></div><div id="gdHow"></div></div>');
  st.run = GuideRun(guideTrial(), {
    now: () => performance.now() / 1000,
    say: (t, cb) => speak(t, cb, cb),
    hush: gdHush,
    beep: k => { if (k === 'go') { beep(1175, 420, 0.6); buzz(180); } else beep(880, 110, 0.4); },
    count: (n, s) => {
      if (n === s.reps && s.beep) { beep(1175, 420, 0.6); return; }
      if (s.beep || !speak(gdNum(n))) beep(n === s.reps ? 1175 : 880, 90, 0.5);
    },
    ui: gdUI,
    done: () => gdEnd(st)
  });
  st.t0 = Date.now();
  st.run.start();
  st.h = setInterval(() => { if (GD === st) st.run.tick(); }, 100);
}
function gdUI(r) {
  const st = GD; if (!st || !st.d || r.done) return;
  const s = r.steps[r.i], set = (id, t) => { const e = $(id, st.d); if (e && e.textContent !== t) e.textContent = t; }, stage = $('#gdStage', st.d);
  if (!stage) return;
  stage.setAttribute('data-ph', r.paused ? 'pause' : r.ph === 'say' ? 'prep' : s.rest ? 'rest' : 'work');
  set('#gdN', s.n);
  const big = r.paused ? '暫停' : r.ph === 'say' ? (s.k === 'count' ? s.reps + ' 下' : s.k === 'time' ? fmtClock(s.dur) : '') : s.k === 'count' ? String(r.idx) : fmtClock(r.left());
  set('#gdT', big); $('#gdT', st.d).classList.toggle('long', big.length >= 3);
  set('#gdS', r.paused && r.why ? '你離開了畫面，先停在這裡。按「繼續」接著做' : s.sub || '');
  set('#gdC', s.cue || '');
  const pct = r.ph === 'say' ? 0 : s.k === 'count' ? r.idx / s.reps : 1 - r.left() / r.dur;
  $('#gdBar', st.d).style.width = Math.min(100, pct * 100).toFixed(1) + '%';
  set('#gdPauseBtn', r.paused ? '繼續' : '暫停');
  set('#gdNextBtn', s.rest ? '休息結束' : '做完了');
  if (s.x === 'st_squat') st.squat = r.per;
  const key = r.i + (s.k === 'count' ? ':' + r.per : '');
  if (st.key === key && st.step === r.i) return;
  st.key = key;
  $('#gdMoreRow', st.d).innerHTML = s.k === 'time' ? '<button class="btn sm ghost" type="button" data-act="gdMore">多 15 秒</button>' :
    s.k === 'count' && !s.beep ? '<button class="btn sm ghost" type="button" data-act="gdSpeed" data-d="0.5">數慢一點</button><span class="gd-per">每下 ' + r.per + ' 秒</span><button class="btn sm ghost" type="button" data-act="gdSpeed" data-d="-0.5">數快一點</button>' : '';
  if (st.step !== r.i) {
    const x = s.x || '', how = $('#gdHow', st.d);
    if (how.getAttribute('data-x') !== x) { how.setAttribute('data-x', x); how.innerHTML = x ? motionHTML(x, { small: 1 }) : ''; }
    if (!hasVoice() || !S.set.voice) set('#gdSay', s.n + (s.sub ? '，' + s.sub : ''));         // 沒有語音時才交給螢幕報讀，不然兩個聲音會疊在一起
    st.step = r.i;
  }
}
function gdEnd(st) {
  clearInterval(st.h); beep(1175, 180, 0.6); setTimeout(() => beep(1568, 500, 0.6), 220); buzz([200, 100, 200]);
  st.lit = wakeGot; st.sec = Math.round((Date.now() - st.t0) / 1000);
  wakeOff(); gdAskRender(st);
}
function gdAskRender(st) {
  const n = GD_Q.filter(q => st.ans[q.k] != null).length;
  setSheetBody(st.d, '<div class="stack gd"><h3 class="h-sub">試完了，選 5 個答案</h3>' + GD_Q.map(q => '<div class="field"><span class="lbl" id="l-gd-' + q.k + '">' + q.q + '</span><div class="seg wide" role="group" aria-labelledby="l-gd-' + q.k + '">' +
    q.o.map((o, i) => '<button type="button" data-act="gdAns" data-k="' + q.k + '" data-v="' + i + '" aria-pressed="' + (st.ans[q.k] === i) + '">' + o + '</button>').join('') + '</div></div>').join('') +
    '<button class="btn block" type="button" data-act="gdCopy"' + (n < GD_Q.length ? ' disabled' : '') + '>' + (n < GD_Q.length ? '還有 ' + (GD_Q.length - n) + ' 題' : '複製結果') + '</button>' +
    '<p class="small muted">複製後貼到你和 Claude 的對話。內容只有這 5 個答案和手機的聲音、螢幕設定，沒有訓練紀錄。</p>' +
    '<textarea class="inp" id="gd-out" readonly rows="8" aria-label="試聽結果"' + (n < GD_Q.length ? ' hidden' : '') + '>' + esc(gdReport(st)) + '</textarea>' +
    '<button class="btn block ghost" type="button" data-act="gdStart">再試一次</button></div>');
}
function gdReport(st) {
  const ua = navigator.userAgent, m = ua.match(/OS (\d+[_.]\d+)/), v = zhVoice();
  return '語音帶練試聽結果\n' + GD_Q.map(q => q.q + '：' + (st.ans[q.k] == null ? '' : q.o[st.ans[q.k]])).join('\n') +
    '\n深蹲每下：' + st.squat + ' 秒' +
    '\n手機：' + (isIOS() ? 'iPhone 或 iPad' + (m ? '，系統 ' + m[1].replace('_', '.') : '') : /Android/.test(ua) ? 'Android' : '電腦') + '，' + (inApp() ? '從主畫面開' : '用瀏覽器開') +
    '\n語音：' + (!S.set.voice ? '已關閉' : v ? v.name : '沒有中文語音') + '；提示音：' + (S.set.sound ? '開' : '關') +
    '\n靜音也響：' + (S.set.loud ? '開' : '關') + (navigator.audioSession ? '' : '（這支手機不支援）') +
    '\n螢幕恆亮：' + (st.lit === true ? '有' : st.lit === false ? '沒拿到' : '不支援') +
    '\n自動暫停：' + (st.run ? st.run.stops : 0) + ' 次；全程 ' + fmtDur(st.sec || 0);
}
const GD_ACT = {
  gdTrial: () => openGuideTrial(),
  gdStart: () => gdStart(),
  gdPause: () => { const r = GD && GD.run; if (!r) return; if (r.paused) { audioCtx(); r.resume(); } else r.pause(''); },
  gdNext: () => { const r = GD && GD.run; if (r) r.next(); },
  gdMore: () => { const r = GD && GD.run; if (r) r.more(15); },
  gdSpeed: el => { const r = GD && GD.run; if (r) r.speed(+el.getAttribute('data-d')); },
  gdAns: el => { const st = GD; if (!st) return; st.ans[el.getAttribute('data-k')] = +el.getAttribute('data-v'); gdAskRender(st); },
  gdCopy: () => {
    const ta = GD && $('#gd-out', GD.d); if (!ta) return;
    const pick = () => { ta.focus(); ta.select(); toast('已選取文字，長按選「拷貝」'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText && allowed('clipboard-write')) navigator.clipboard.writeText(ta.value).then(() => toast('已複製，貼到你和 Claude 的對話'), pick);
      else pick();
    } catch (e) { pick(); }
  }
};
/* 切到別的 App、鎖上螢幕：馬上停，回來要自己按繼續（iPhone 要按一下才會恢復聲音） */
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && GD && GD.run && !GD.run.done) GD.run.pause('away'); });
