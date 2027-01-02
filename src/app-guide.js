/* ============================================================
   語音帶練的畫面：試聽版在這裡，整堂課的在 app-coach.js，兩邊共用同一個播放畫面
   ============================================================ */
let GD = null;
const GD_Q = [
  { k: 'voice', q: '開靜音時，聽得到語音嗎', o: ['聽得到', '有幾句沒有', '沒有'] },
  { k: 'tone', q: '開靜音時，聽得到嗶聲嗎', o: ['聽得到', '沒有', '沒注意'] },
  { k: 'clear', q: '語音聽得懂嗎', o: ['清楚', '有幾句怪怪的', '聽不懂'] }
];
/* 一串步驟會說到的話，連數字和點位一起 */
const stepSays = steps => steps.reduce((a, s) => a.concat(s.say || [], s.at ? s.at.say : []), []).concat(guideTexts(steps));
function openGuideTrial() {
  clipLoad(stepSays(guideTrial()));
  const st = { run: null, h: null, ans: {}, squat: 4, step: -1 };
  GD = st;
  st.d = openSheet({
    title: '試聽帶練', cls: 'full', body: gdIntroHTML(),
    onClose: () => { clearInterval(st.h); if (st.run) { st.run.done = true; st.run.tok++; } speakStop(); wakeOff(); if (GD === st) GD = null; }
  });
}
function gdIntroHTML() {
  return '<div class="stack gd"><p>大約 3 分鐘：腳踝繞圈、深蹲 2 組、原地彈跳。只聽也可以，不用跟著做；聽夠了就一直按「做完了」跳到最後。</p>' +
    '<ol class="gd-pre"><li>把手機切到<b>靜音</b>，音量調到一半以上。</li>' +
    (isIOS() || navigator.audioSession ? '<li>確認下面的「手機開靜音時也要響」有打開。</li>' : '') +
    '<li>按開始，聽有沒有人說話。</li></ol>' +
    (isIOS() || navigator.audioSession ? '<label class="toggle" for="gd-loud"><span>手機開靜音時也要響（正在放的音樂可能會停）</span><input type="checkbox" id="gd-loud" data-chg="loud"' + (S.set.loud ? ' checked' : '') + '></label>' : '') +
    '<button class="btn block" type="button" data-act="gdStart">開始</button></div>';
}
function gdStart() {
  const st = GD; if (!st) return;
  st.ans = {}; st.squat = 4; gdPlay(st, guideTrial());
}
/* 開始走一串步驟。一定要在使用者按下去的當下呼叫，手機才會允許出聲 */
function gdPlay(st, steps) {
  clearInterval(st.h); st.step = -1; st.key = ''; st.lit = null; st.skips = 0;
  audioCtx(); wakeOn(); speakReset();
  if (S.set.voice && canSpeak() && !hasVoice() && !stepSays(steps.slice(0, 1)).some(clipId)) toast('這台裝置沒有中文語音，改用提示音和大字');
  setSheetBody(st.d, '<div class="tm run gd"><div class="stage" id="gdStage" data-ph="prep"><div class="stage-ph" id="gdN"></div><div class="stage-t" id="gdT"></div><div class="stage-s" id="gdS"></div><div class="gd-cue" id="gdC"></div>' +
    '<div class="stage-bar"><i id="gdBar"></i></div></div><p class="sr" id="gdSay" role="status" aria-live="polite"></p>' +
    '<div class="ctl"><button class="btn quiet" type="button" data-act="gdPause" id="gdPauseBtn">暫停</button><button class="btn" type="button" data-act="gdNext" id="gdNextBtn">做完了</button></div>' +
    '<div class="ctl" id="gdMoreRow"></div><div id="gdAsk"></div><div id="gdHow"></div></div>');
  const sb = $('.sheet-b', st.d); if (sb) sb.scrollTop = 0;            // 小螢幕：開始前捲到下面按開始，開始後要看得到大字
  st.run = GuideRun(steps, {
    leave: s => { if (st.leave) st.leave(s); },
    now: () => performance.now() / 1000,
    say: (t, cb) => speak(t, cb, cb),
    hush: speakStop,
    beep: k => { if (k === 'go') { beep(1175, 420, 0.6); buzz(180); } else beep(880, 110, 0.4); },
    count: (n, s) => {
      if (s.words) { if (!speak(s.words[n - 1], () => beep(880, 140, 0.5))) beep(880, 140, 0.5); return; }
      if (n === s.reps && s.beep) { beep(1175, 420, 0.6); return; }
      const b = () => beep(n === s.reps ? 1175 : 880, 90, 0.5);
      if (s.beep || !speak(gdNum(n), b)) b();
    },
    ui: gdUI,
    done: () => (st.end ? st.end() : gdEnd(st))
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
  const big = r.paused ? '暫停' : s.k === 'wait' ? (r.ph === 'say' ? '開始' : fmtClock(r.el)) : s.words && r.ph === 'go' ? s.words[Math.max(0, r.idx - 1)] : r.ph === 'say' ? (s.k === 'count' ? s.reps + (s.words ? ' 點' : ' 下') : s.k === 'time' ? fmtClock(s.dur) : '') : s.k === 'count' ? String(r.idx) : fmtClock(r.left());
  set('#gdT', big); $('#gdT', st.d).classList.toggle('long', big.length >= 3); $('#gdT', st.d).classList.toggle('word', /[\u4e00-\u9fff]/.test(big));
  set('#gdS', r.paused && r.why ? '你離開了畫面，先停在這裡。按「繼續」接著做' : s.sub || '');
  set('#gdC', (st.warn ? st.warn(s) : '') + (s.cue || ''));
  const pct = r.ph === 'say' || s.k === 'wait' ? 0 : s.k === 'count' ? r.idx / s.reps : 1 - r.left() / r.dur;
  $('#gdBar', st.d).style.width = Math.min(100, pct * 100).toFixed(1) + '%';
  set('#gdPauseBtn', r.paused ? '繼續' : '暫停');
  set('#gdNextBtn', s.ready ? '準備好了' : s.rest ? '休息結束' : s.k === 'wait' ? '做完了，下一個' : '做完了');
  if (st.ui) st.ui(r, s);
  if (s.x === 'st_squat') st.squat = r.per;
  const key = r.i + (s.k === 'count' ? ':' + r.per : '');
  if (st.key === key && st.step === r.i) return;
  st.key = key;
  $('#gdMoreRow', st.d).innerHTML = s.k === 'time' ? '<button class="btn sm ghost" type="button" data-act="gdMore">多 15 秒</button>' :
    s.k === 'count' && !s.beep && !s.words ? '<button class="btn sm ghost" type="button" data-act="gdSpeed" data-d="0.5">數慢一點</button><span class="gd-per">每下 ' + r.per + ' 秒</span><button class="btn sm ghost" type="button" data-act="gdSpeed" data-d="-0.5">數快一點</button>' : '';
  if (st.row) $('#gdMoreRow', st.d).insertAdjacentHTML('beforeend', st.row(s));
  if (st.step !== r.i) {
    const x = s.g || s.x || '', how = $('#gdHow', st.d);
    if (how.getAttribute('data-x') !== x) { how.setAttribute('data-x', x); how.innerHTML = x ? motionHTML(x, { small: 1, name: s.g ? s.n.split('，第一邊')[0] : '' }) : ''; }
    if (!S.set.voice || !(hasVoice() || clipId(s.say || '') || gdSents(s.say || '').some(clipId))) set('#gdSay', s.n + (s.sub ? '，' + s.sub : ''));         // 沒有語音時才交給螢幕報讀，不然兩個聲音會疊在一起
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
  setSheetBody(st.d, '<div class="stack gd"><h3 class="h-sub">試完了，選 3 個答案</h3>' + GD_Q.map(q => '<div class="field"><span class="lbl" id="l-gd-' + q.k + '">' + q.q + '</span><div class="seg wide" role="group" aria-labelledby="l-gd-' + q.k + '">' +
    q.o.map((o, i) => '<button type="button" data-act="gdAns" data-k="' + q.k + '" data-v="' + i + '" aria-pressed="' + (st.ans[q.k] === i) + '">' + o + '</button>').join('') + '</div></div>').join('') +
    '<button class="btn block" type="button" data-act="gdCopy"' + (n < GD_Q.length ? ' disabled' : '') + '>' + (n < GD_Q.length ? '還有 ' + (GD_Q.length - n) + ' 題' : '複製結果') + '</button>' +
    '<p class="small muted">複製後貼到你和 Claude 的對話。內容只有這 3 個答案和手機的聲音、螢幕設定，沒有訓練紀錄。</p>' +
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
    '\n自動暫停：' + (st.run ? st.run.stops : 0) + ' 次；按「做完了」：' + (st.skips || 0) + ' 次；全程 ' + fmtDur(st.sec || 0) +
    '\n錄好的語音：' + CLIP.ok + ' 句' + (CLIP.last ? '；失敗：' + CLIP.last : '') + '；手機的語音：' + SPK.ok + ' 句' + (SPK.last ? '；失敗：' + SPK.last : '');
}
function gdCopyFrom(ta) {
  if (!ta) return;
  const pick = () => { ta.focus(); ta.select(); toast('已選取文字，長按選「拷貝」'); };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText && allowed('clipboard-write')) navigator.clipboard.writeText(ta.value).then(() => toast('已複製，貼到你和 Claude 的對話'), pick);
    else pick();
  } catch (e) { pick(); }
}
const GD_ACT = {
  gdTrial: () => openGuideTrial(),
  gdStart: () => gdStart(),
  gdPause: () => { const r = GD && GD.run; if (!r) return; if (r.paused) { audioCtx(); r.resume(); } else r.pause(''); },
  gdNext: () => { const r = GD && GD.run; if (r) { GD.skips++; r.next(); } },
  gdMore: () => { const r = GD && GD.run; if (r) r.more(15); },
  gdSpeed: el => { const r = GD && GD.run; if (!r) return; r.speed(+el.getAttribute('data-d')); if (GD.speed) GD.speed(r); },
  gdAns: el => { const st = GD; if (!st) return; st.ans[el.getAttribute('data-k')] = +el.getAttribute('data-v'); gdAskRender(st); },
  gdCopy: () => gdCopyFrom(GD && $('#gd-out', GD.d))
};
/* 切到別的 App、鎖上螢幕：馬上停，回來要自己按繼續（iPhone 要按一下才會恢復聲音） */
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') silStop(); if (document.visibilityState === 'hidden' && GD && GD.run && !GD.run.done) GD.run.pause('away'); });

/* ============================================================
   聲音檢查：一次按鈕，依序用五種方法出聲，問使用者聽到哪幾個。
   iPhone 上的聲音只有真的手機聽得出來，所以讓手機的主人聽一次，就知道該用哪一種
   ============================================================ */
let CK = null;
function openSoundCheck() {
  const st = { rounds: [], n: 0, tm: [], heard: [] };
  CK = st; loudForce = true;
  st.d = openSheet({ title: '聲音檢查', cls: 'full', body: '', onClose: () => { ckStop(st); loudForce = false; audioLoud(false); if (CK === st) CK = null; } });
  ckIntro(st, true);
}
function ckStop(st) { st.tm.forEach(clearTimeout); st.tm = []; if (st.run) speakStop(); st.run = false; try { if (st.mel) st.mel.pause(); } catch (e) { /* 忽略 */ } wakeOff(); }
function ckIntro(st, mute) {
  st.mute = mute;
  setSheetBody(st.d, '<div class="stack gd"><p>按一下，手機會依序發出 5 個聲音，畫面會顯示號碼。聽完選你聽到哪幾個。</p><ol class="gd-pre"><li>' + (mute ? '把手機切到<b>靜音</b>。' : '<b>關掉靜音</b>。') + '</li><li>音量調到一半以上。</li></ol>' +
    '<button class="btn block" type="button" data-act="ckStart">開始，約 20 秒</button></div>');
}
/* 說一句話並記下手機回報的結果。plain：不指定聲音，讓手機自己挑 */
function ckSay(st, k, text, plain) {
  const ev = st.ev[k] = { t: '沒開始' };
  try {
    const u = new window.SpeechSynthesisUtterance(text), v = zhVoice();
    u.lang = 'zh-TW'; if (v && !plain) { u.voice = v; u.lang = v.lang; }
    u.onstart = () => { ev.t = '開始'; }; u.onend = () => { ev.t = ev.t === '開始' ? '說完' : '直接結束'; }; u.onerror = e => { ev.t = '錯誤 ' + ((e && e.error) || ''); };
    SPK.u = u; window.speechSynthesis.speak(u);
  } catch (e) { ev.t = '不支援'; }
}
function ckStart(st) {
  ckStop(st); st.run = true; st.ev = {}; st.heard = [];
  const at = (sec, f) => st.tm.push(setTimeout(() => { if (st.run) f(); }, sec * 1000));
  const show = n => { st.n = n; const e = $('#ckNum', st.d); if (e) e.textContent = n; };
  setSheetBody(st.d, '<div class="tm run gd"><div class="stage" data-ph="work"><div class="stage-ph">現在是第幾個聲音</div><div class="stage-t" id="ckNum">1</div><div class="stage-s">聽就好，不用按</div></div></div>');
  wakeOn(); clearTimeout(audT);
  /* 1：語音，只改聲音類型 */
  audioLoud(true, true); ckSay(st, 1, '這是一號');
  /* 按下去的當下先讓兩個播放器得到允許，之後才能由程式開始播 */
  try {
    st.mel = document.createElement('audio'); st.mel.src = wavUri(1.6, t => { const f = [523, 659, 784, 1047][Math.min(3, Math.floor(t / 0.4))], q = t % 0.4; return 0.8 * Math.sin(2 * Math.PI * f * t) * Math.min(1, q * 40) * Math.max(0, 1 - q / 0.42); });
    silPlay(); silStop();
    [st.mel, silEl].forEach(el => { if (!el) return; el.muted = true; const p = el.play(), off = () => { try { el.pause(); el.currentTime = 0; el.muted = false; } catch (e) { /* 忽略 */ } }; if (p && p.then) p.then(off, off); else off(); });
  } catch (e) { st.mel = null; }
  /* 2：提示音，重開音訊環境 */
  at(3.5, () => { show(2); try { if (AC) AC.close(); } catch (e) { /* 忽略 */ } AC = null; const ac = ckCtx(); st.ev[2] = { t: ac ? ac.state : '不支援' }; [0, 350, 700].forEach(ms => st.tm.push(setTimeout(() => ckBeep(ac), ms))); });
  /* 3：旋律，用播放器放錄好的聲音 */
  at(6.5, () => { show(3); const ev = st.ev[3] = { t: '沒開始' }; try { const p = st.mel.play(); if (p && p.then) p.then(() => { ev.t = '播放'; }, e => { ev.t = '錯誤 ' + ((e && e.name) || ''); }); else ev.t = '播放'; } catch (e) { ev.t = '不支援'; } });
  /* 4：語音，同時循環播無聲的聲音 */
  at(10, () => { show(4); silPlay(); st.tm.push(setTimeout(() => ckSay(st, 4, '這是四號'), 400)); });
  /* 5：語音，關掉音訊環境，讓手機自己挑聲音 */
  at(14, () => { show(5); try { if (AC) AC.close(); } catch (e) { /* 忽略 */ } AC = null; st.tm.push(setTimeout(() => ckSay(st, 5, '這是五號', true), 400)); });
  at(18.5, () => { ckStop(st); audioLoud(false); ckAsk(st); });
}
function ckCtx() { try { AC = new (window.AudioContext || window.webkitAudioContext)(); acLoud = true; if (AC.state !== 'running') AC.resume(); } catch (e) { AC = null; } return AC; }
function ckBeep(ac) {
  if (!ac) return;
  try { const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime; o.type = 'triangle'; o.frequency.value = 1000; g.gain.setValueAtTime(0.5, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25); o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + 0.27); } catch (e) { /* 忽略 */ }
}
function ckAsk(st) {
  const none = st.heard === 0, any = none || st.heard.length;
  setSheetBody(st.d, '<div class="stack gd"><h3 class="h-sub">你聽到哪幾個？可以選好幾個</h3><div class="pick-q" role="group" aria-label="聽到哪幾個">' +
    [1, 2, 3, 4, 5].map(n => '<button type="button" data-act="ckHeard" data-v="' + n + '" aria-pressed="' + (!none && st.heard.indexOf(n) >= 0) + '">' + n + '</button>').join('') + '</div>' +
    '<button class="btn block ' + (none ? '' : 'ghost') + '" type="button" data-act="ckHeard" data-v="0" aria-pressed="' + none + '">都沒聽到</button>' +
    (none && st.mute ? '<div class="note-box"><div><b>關掉靜音，再播一次</b><span>這樣可以分辨是靜音擋住，還是聲音根本沒出來。</span><div class="btn-row"><button class="btn sm" type="button" data-act="ckLoud">再播一次</button></div></div></div>' : '') +
    (any && !(none && st.mute) ? '<button class="btn block" type="button" data-act="ckCopy">複製結果</button><p class="small muted">貼到你和 Claude 的對話。內容只有聽到哪幾個和手機的聲音設定，沒有訓練紀錄。</p><textarea class="inp" id="ck-out" readonly rows="8" aria-label="檢查結果">' + esc(ckReport(st)) + '</textarea>' : '') + '</div>');
}
function ckLine(r) { return (r.mute ? '開靜音' : '關靜音') + '，聽到：' + (r.heard === 0 ? '都沒有' : r.heard.slice().sort().join('、')) + '\n手機回報：' + [1, 2, 3, 4, 5].map(n => n + ' ' + (r.ev[n] ? r.ev[n].t : '沒跑')).join('；'); }
function ckReport(st) {
  const m = navigator.userAgent.match(/OS (\d+[_.]\d+)/), v = zhVoice();
  return '聲音檢查結果\n' + st.rounds.concat({ mute: st.mute, heard: st.heard, ev: st.ev }).map(ckLine).join('\n') + '\n系統：' + (isIOS() ? 'iPhone 或 iPad ' + (m ? m[1].replace('_', '.') : '') : '其他') + '，' + (inApp() ? '從主畫面開' : '用瀏覽器開') +
    '；語音：' + (v ? v.name : '沒有中文語音') + '；切換播放：' + (navigator.audioSession ? '支援' : '不支援');
}
/* 網址帶 ?check=voice 直接打開試聽帶練，?check=sound 打開聲音檢查：手機的主人點連結就能測 */
function ckLink() {
  try {
    const m = /[?&]check=(sound|voice)\b/.exec(window.location.search); if (!m) return;
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.hash);
    if (m[1] === 'voice') openGuideTrial(); else openSoundCheck();
  } catch (e) { /* 忽略 */ }
}
Object.assign(GD_ACT, {
  ckOpen: () => openSoundCheck(),
  ckStart: () => { if (CK) ckStart(CK); },
  ckHeard: el => {
    const st = CK; if (!st) return; const n = +el.getAttribute('data-v');
    if (!n) st.heard = 0; else { if (st.heard === 0) st.heard = []; const i = st.heard.indexOf(n); if (i >= 0) st.heard.splice(i, 1); else st.heard.push(n); }
    ckAsk(st);
  },
  ckLoud: () => { const st = CK; if (!st) return; st.rounds.push({ mute: true, heard: 0, ev: st.ev }); ckIntro(st, false); },
  ckCopy: () => gdCopyFrom(CK && $('#ck-out', CK.d))
});
