/* ============================================================
   語音帶練的流程引擎（純邏輯，不碰畫面）
   把一堂課排成一連串步驟，照順序走。步驟有三種：
     say    只說一句話
     time   倒數 dur 秒；over 為真時，語音和倒數同時進行（休息用）
     count  數 reps 下、每下 per 秒；beep 為真時用嗶聲數（太快、語音跟不上的動作）；words 是要喊的字（步法點位），lead 為真時一開始就喊第一個
     wait   等使用者自己按「做完了」；est 是估計要幾秒，只用來算總時間
   時鐘、語音、提示音都由外面給，測試時可以用加速的時鐘從頭跑到尾
   ============================================================ */
const GD_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const gdNum = n => n <= 10 ? GD_NUM[n] : n < 20 ? '十' + GD_NUM[n - 10] : n < 100 ? GD_NUM[Math.floor(n / 10)] + '十' + (n % 10 ? GD_NUM[n % 10] : '') : n === 100 ? '一百' : String(n);
/* 語音沒有回報「說完了」的時候（有些手機不會回報），最多等多久；沒有語音時，留多久給人看字 */
const gdSents = t => String(t).match(/[^。]+。?/g) || [];
const gdSayMax = t => 1.5 + String(t).length * 0.32 + gdSents(t).length * 0.25;
const gdRead = t => Math.min(5, 1.2 + String(t).length * 0.1);
const gdDur = s => s.k === 'time' ? s.dur : s.k === 'wait' ? s.est || 0 : s.k === 'count' ? s.reps * s.per + (s.beep ? 0 : 0.7) : 0;
/* 預估總秒數：錄好的語音一個字大約 0.25 秒 */
function gdTotal(steps) { return steps.reduce((n, s) => n + gdDur(s) + (s.say && !s.over ? 0.6 + s.say.length * 0.25 : 0), 0); }

const GD_TAIL = 0.7;     // 用語音數完最後一下，等這麼久再往下走，不然「十」會被下一句蓋掉
const GD_GAP = 2.5;      // 兩次檢查隔超過這麼久，表示手機睡著或切走了，那段時間不能算
function GuideRun(steps, io) {
  const r = { steps, i: 0, ph: 'say', paused: false, done: false, why: '', dur: 0, per: 0, idx: 0, t0: 0, el: 0, last: 0, tok: 0, stops: 0, end: 0, flags: {} };
  const cur = () => r.steps[r.i];
  const total = s => s.k === 'count' ? s.reps * r.per : s.k === 'wait' ? Infinity : r.dur;
  const go = () => {
    const s = cur(); r.ph = 'go'; r.t0 = io.now(); r.el = 0; r.idx = 0; r.flags = {};
    if (s.k === 'say') { next(); return; }
    if (!s.over) io.beep('go');
    io.ui(r);
  };
  const talk = () => {
    const s = cur(), tok = ++r.tok;
    r.ph = 'say'; r.t0 = io.now();
    const spoken = io.say(s.say, () => { if (tok === r.tok && !r.paused && !r.done && r.ph === 'say') go(); });
    r.end = r.t0 + (spoken ? gdSayMax(s.say) : gdRead(s.say));
    io.ui(r);
  };
  const enter = () => {
    const s = cur(); r.dur = s.dur || 0; r.per = s.k === 'count' ? s.per : 0; r.idx = 0; r.el = 0;
    if (s.over) { r.tok++; if (s.say) io.say(s.say, () => {}); go(); }
    else if (s.say) talk(); else go();
  };
  const next = () => {
    if (io.leave) io.leave(cur());
    if (r.i >= r.steps.length - 1) { r.done = true; r.ph = 'done'; r.tok++; io.ui(r); io.done(r); return; }
    r.i++; enter();
  };
  r.start = () => { r.last = io.now(); enter(); };
  r.left = () => Math.max(0, total(cur()) - r.el);
  r.tick = () => {
    if (r.paused || r.done) return;
    const t = io.now();
    if (t - r.last > GD_GAP) { r.pause('gap'); return; }
    r.last = t;
    if (r.ph === 'say') { if (t >= r.end) go(); return; }
    const s = cur(); r.el = t - r.t0;
    if (s.k === 'count') {
      const k = Math.min(s.reps, Math.floor(r.el / r.per + 1e-6) + (s.lead ? 1 : 0));
      if (k > r.idx) { r.idx = k; io.count(k, s, r); io.ui(r); }
    } else if (s.k === 'wait') {
      const sec = Math.floor(r.el); if (sec !== r.flags.sec) { r.flags.sec = sec; io.ui(r); }
    } else {
      const left = Math.ceil(r.dur - r.el - 1e-6);
      if (s.at && !r.flags.at && left <= s.at.left && r.dur > s.at.left + 4) { r.flags.at = 1; io.say(s.at.say, () => {}); }
      if (left !== r.flags.sec) { r.flags.sec = left; if (left <= 3 && left >= 1) io.beep('tick'); io.ui(r); }
    }
    if (r.el >= total(s) + (s.k === 'count' && !s.beep && !s.lead ? GD_TAIL : 0) - 1e-6) next();
  };
  r.pause = why => {
    if (r.paused || r.done) return;
    if (r.ph === 'go') r.el = Math.max(0, Math.min(r.last, io.now()) - r.t0);      // 睡著的那段不算
    r.paused = true; r.why = why || ''; r.tok++;
    if (why) r.stops++;
    io.hush(); io.ui(r);
  };
  r.resume = () => {
    if (!r.paused || r.done) return;
    r.paused = false; r.why = ''; r.last = io.now();
    if (r.ph === 'say') { talk(); return; }                      // 話說到一半停下來：整句重說
    if (cur().k === 'count') r.el = Math.max(0, r.idx - (cur().lead ? 1 : 0)) * r.per;      // 數到一半：從這一下重新開始
    if (cur().lead) r.idx = Math.max(0, r.idx - 1);              // 點位要再喊一次
    r.t0 = io.now() - r.el; io.ui(r);
  };
  r.next = () => { if (r.done) return; r.paused = false; r.why = ''; r.last = io.now(); r.tok++; io.hush(); next(); };
  /* 直接跳到第 i 步（跳過一個項目時用），不算做完 */
  r.to = i => { if (r.done || i <= r.i) return; r.paused = false; r.why = ''; r.last = io.now(); r.tok++; io.hush(); r.i = Math.min(i, r.steps.length - 1); enter(); };
  r.more = sec => { const s = cur(); if (r.done || s.k !== 'time') return; r.dur += sec; io.ui(r); };
  r.speed = d => {
    const s = cur(); if (r.done || s.k !== 'count') return;
    r.per = Math.max(0.4, Math.min(12, Math.round((r.per + d) * 10) / 10)); r.el = r.idx * r.per; r.t0 = io.now() - r.el;
    r.steps.forEach(o => { if (o.k === 'count' && o.x === s.x) o.per = r.per; });      // 同一個動作後面幾組也照這個速度
    io.ui(r);
  };
  return r;
}

/* 試聽版：照正式帶練的樣子走一小段，大約 3 分鐘 */
function guideTrial() {
  const sq = EX.st_squat, pg = EX.pw_pogo;
  return [
    { k: 'say', n: '準備', sub: '手機放在看得到的地方', say: '試聽帶練，大約三分鐘，先暖身。' },
    { k: 'time', n: '腳踝繞圈，左邊', sub: '關節活動', cue: '幅度由小到大', dur: 15, say: '腳踝，左邊慢慢繞圈，幅度由小到大。' },
    { k: 'time', n: '腳踝繞圈，右邊', sub: '關節活動', cue: '幅度由小到大', dur: 15, say: '換邊。' },
    { k: 'count', x: 'st_squat', n: sq.n, sub: '第 1 組，共 2 組', cue: sq.cues[0], reps: 10, per: 4, say: '暖身完成，第一個動作是深蹲，每組十下，總共兩組。' + sq.cues[0] + '。第一組，準備，開始。' },
    { k: 'time', rest: 1, over: 1, n: '休息', sub: '下一組：深蹲，第 2 組', cue: sq.cues[1], dur: 30, say: '好，休息三十秒。' + sq.cues[1] + '。', at: { left: 10, say: '準備第二組。' } },
    { k: 'count', x: 'st_squat', n: sq.n, sub: '第 2 組，共 2 組', cue: sq.cues[1], reps: 10, per: 4, say: '第二組，準備，開始。' },
    { k: 'count', x: 'pw_pogo', n: pg.n, sub: '1 組，用嗶聲數', cue: pg.cues[0], reps: 20, per: 0.5, beep: 1, say: '下一個是原地彈跳，做二十下，跟著嗶聲做。' + pg.cues[0] + '。準備，開始。' },
    { k: 'say', n: '完成', sub: '', say: '今天的訓練全部完成，辛苦了，記得喝水。' }
  ];
}
/* 一段話照句號拆開錄：每一句本身要是講得完整的一段（短的用逗號連起來），不然分開錄會一截一截的，聽起來像機器 */
function guideTexts(steps) {
  const o = {}, add = t => gdSents(t).forEach(q => { o[q] = 1; });
  steps.forEach(s => {
    if (s.say) add(s.say); if (s.at) add(s.at.say);
    if (s.words) s.words.forEach(w => { o[w] = 1; }); else if (s.k === 'count' && !s.beep) for (let i = 1; i <= s.reps; i++) o[gdNum(i)] = 1;
  });
  return Object.keys(o);
}
const VOICE_TEST = '試聽，聽得到嗎';
/* 全部要錄的句子：試聽版、在家的課、暖身和收操 */
function voiceTexts() {
  const tr = guideTrial(), whole = []; tr.forEach(s => [s.say, s.at && s.at.say].forEach(t => { if (t) whole.push.apply(whole, gdSents(t)); }));
  return Array.from(new Set([VOICE_TEST].concat(whole, Array.from({ length: 10 }, (_, i) => gdNum(i + 1)), guideAllTexts(s => s.kind !== 'court'))));
}
