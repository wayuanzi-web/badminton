const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict');
const html = fs.readFileSync(process.argv[2], 'utf8');
const KEY = 'badminton-handbook-v1';
const errors = [];
function boot(now, state, extra) {
  const vc = new VirtualConsole();
  vc.on('error', e => errors.push(String(e && e.message || e))); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push('jsdom: ' + e.message); });
  const dom = new JSDOM(html, { url: 'http://localhost:8765/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__BMT_NOW__ = now; if (extra) extra(w); if (state) w.localStorage.setItem(KEY, JSON.stringify(state)); w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
      w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
      w.matchMedia = () => ({ matches: true, addListener() {}, removeListener() {} }); w.scrollTo = () => {}; } });
  return dom.window;
}
const st = w => JSON.parse(w.localStorage.getItem(KEY));
const click = (w, sel) => { const el = w.document.querySelector(sel); assert.ok(el, 'missing ' + sel); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const txt = (w, sel) => { const el = w.document.querySelector(sel); return el ? el.textContent : null; };
const base = { v: 2, setup: true, set: { level: 1, days: ['lift', 'court', 'rest', 'lift', 'rest', 'court', 'rest'], start: '2026-12-14', sys: 21, sound: false, voice: false, kg: null, eq: 'db' }, logs: [] };
const q = (w, s) => w.document.querySelector(s), S2 = (kg, r) => [{ w: kg, r, rir: 2, ok: true }, { w: kg, r, rir: 2, ok: true }], view = w => q(w, '#view').textContent;
const mk = o => Object.assign({}, base, o, { set: Object.assign({}, base.set, o.set || {}) });
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
/* 預錄語音：模擬 iPhone 開靜音。手機的語音和音訊環境都沒有聲音，只有 <audio> 聽得到 */
const X = 10, until = async (f, ms, m) => { const e = Date.now() + ms; while (!f()) { if (Date.now() > e) throw new Error('等不到：' + m); await wait(10); } };
const vid = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const LINES = ['試聽帶練，大約三分鐘。先暖身。', '換邊。', '休息三十秒。全腳掌踩地，腳跟不離地。', '準備第二組。', '深蹲，第二組。準備，開始。', '一', '二', '三', '四'];
const names = {}; LINES.forEach(t => { names[vid(t)] = t; });
const page = html.replace(/const VOICE = \{ ver: '[^']*', ids: '[^']*' \};/, "const VOICE = { ver: 't1', ids: '" + Object.keys(names).join(',') + "' };"); assert.notEqual(page.indexOf("ver: 't1'"), -1, '找不到語音清單');
const run = async o => {
  const played = [], tones = [], tts = [], osc = [], paused = [], got = [];
  const vc = new VirtualConsole(); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push('jsdom: ' + e.message); }); vc.on('error', e => errors.push(String(e && e.message || e)));
  const w = new JSDOM(page, { url: 'http://localhost:8765/' + (o.link || ''), runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.__BMT_NOW__ = '2026-12-30'; w.localStorage.setItem(KEY, JSON.stringify(mk({ set: { voice: true, sound: true, loud: true } })));
    w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
    w.matchMedia = () => ({ matches: true, addListener() {}, removeListener() {} }); w.scrollTo = () => {};
    Object.defineProperty(w.navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)', configurable: true });
    const t0 = Date.now(), si = w.setInterval.bind(w), to = w.setTimeout.bind(w);
    Object.defineProperty(w.performance, 'now', { value: () => (Date.now() - t0) * X, configurable: true });
    w.setInterval = (f, ms) => si(f, Math.max(4, ms / X)); w.setTimeout = (f, ms) => to(f, (ms || 0) / X);
    w.fetch = u => { got.push(u); return Promise.resolve({ ok: true, blob: () => Promise.resolve(u) }); }; w.URL.createObjectURL = u => 'blob:' + u;
    const M = w.HTMLMediaElement.prototype, state = new WeakMap(), S = a => { if (!state.has(a)) state.set(a, { p: true, n: 0 }); return state.get(a); };
    Object.defineProperty(M, 'paused', { get() { return S(this).p; }, configurable: true });
    M.pause = function () { const s = S(this); if (!s.p && /voice/.test(this.src)) paused.push(this.src); s.p = true; s.n++; };
    M.play = function () {
      const s = S(this), n = ++s.n, src = this.src; s.p = false; const m = /voice\/t1\/(\w+)\.mp3/.exec(src);
      if (m) { if (o.lose && names[m[1]] === o.lose) { to(() => { if (this.onerror) this.onerror(); }, 1); return Promise.reject(Object.assign(new Error('x'), { name: 'NotSupportedError' })); } played.push(names[m[1]]); }
      else if (/^data:audio/.test(src) && !this.loop) tones.push(src.length);
      to(() => { if (n !== s.n) return; if (this.onplaying) this.onplaying(); to(() => { if (n !== s.n || this.loop) return; s.p = true; if (this.onended) this.onended(); }, m ? 60 : 5); }, 1);
      return Promise.resolve();
    };
    w.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(w, 'speechSynthesis', { value: { speaking: false, pending: false, getVoices: () => [{ lang: 'zh-TW', name: '美佳', localService: true }], cancel() {}, speak(u) { tts.push(u.text); if (u.onstart) u.onstart(); to(() => { if (u.onend) u.onend(); }, 40); } }, configurable: true });
    w.AudioContext = function () { return { state: 'suspended', currentTime: 0, destination: {}, resume() {}, close() {}, createOscillator: () => ({ frequency: {}, connect() {}, start() { osc.push(1); }, stop() {} }), createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }) }; };
  } }).window;
  if (!o.link) { click(w, '#setBtn'); click(w, '[data-act="gdTrial"]'); }
  assert.ok(q(w, '[data-act="gdStart"]'), '試聽帶練要打開'); click(w, '[data-act="gdStart"]');
  const tick = setInterval(() => { const b = q(w, '#gdPauseBtn'); if (b && b.textContent === '繼續') click(w, '[data-act="gdPause"]'); }, 50);
  await until(() => txt(w, '#gdN') === '深蹲' && +txt(w, '#gdT') >= 3, 15000, '第一組數到 3'); clearInterval(tick);
  click(w, '[data-act="gdPause"]'); assert.equal(txt(w, '#gdT'), '暫停'); click(w, '[data-act="gdPause"]');
  click(w, '[data-act="gdNext"]'); await until(() => played.includes('準備第二組。') || txt(w, '#gdN') !== '休息', 15000, '準備第二組'); click(w, 'dialog:last-of-type [data-act="close"]');
  return { played, tones: tones.length, tts, osc: osc.length, got };
};
let r = await run({ link: '?check=voice' });
assert.ok(r.got.length >= LINES.length && r.got.every(u => /^voice\/t1\/\w+\.mp3$/.test(u)), '開始前先下載：' + r.got.join('|'));
['試聽帶練，大約三分鐘。先暖身。', '換邊。', '一', '二', '三', '準備第二組。'].forEach(t => assert.ok(r.played.includes(t), t + ' 要用錄好的：' + r.played.join('|')));
assert.ok(!r.tts.includes('換邊。') && r.tts.some(t => /第一個動作，深蹲/.test(t)), '沒錄的句子才用手機的語音：' + r.tts.join('|'));
assert.ok(r.tones >= 5, '提示音也走 <audio>'); assert.equal(r.osc, 0, '靜音時不用音訊環境的提示音');
r = await run({ lose: '換邊。' }); assert.ok(!r.played.includes('換邊。') && r.tts.includes('換邊。') && r.played.includes('二'), '有一個檔案壞掉：那一句換手機的語音，其他照播');
console.log('fix18 ok, errors:', errors.length ? errors : 'none'); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
