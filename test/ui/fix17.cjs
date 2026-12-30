const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict');
/* 這一支測手機自己的語音，所以把預錄清單清空；預錄語音在 fix18 測 */
const html = fs.readFileSync(process.argv[2], 'utf8').replace(/(const VOICE = \{ ver: '[^']*', ids: ')[^']*/, '$1');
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
/* iPhone 語音的幾種壞法，用模擬的語音測：剛取消就說會不見、指定聲音說不出來、完全說不出來 */
const X = 10, until = async (f, ms, m) => { const e = Date.now() + ms; while (!f()) { if (Date.now() > e) throw new Error('等不到：' + m); await wait(10); } };
const phone = (o, said, beeps) => w => {
  const t0 = Date.now(), si = w.setInterval.bind(w), to = w.setTimeout.bind(w), D = w.Date;
  Object.defineProperty(w.performance, 'now', { value: () => (Date.now() - t0) * X, configurable: true });
  w.setInterval = (f, ms) => si(f, Math.max(4, ms / X)); w.setTimeout = (f, ms) => to(f, (ms || 0) / X);
  w.SpeechSynthesisUtterance = function (t) { this.text = t; };
  let cx = 0; const sp = { cur: null, speaking: false, pending: false, paused: false, getVoices: () => [{ lang: 'zh-TW', name: '美佳', localService: true }], cancel() { sp.cur = null; sp.speaking = false; cx = Date.now(); },
    speak(u) { if (o.drop && Date.now() - cx < 5) return; if (o.voice && u.voice) return; if (o.dead) return; sp.cur = u; sp.speaking = true; said.push(u.text); if (u.onstart) u.onstart(); to(() => { if (sp.cur === u) { sp.speaking = false; if (u.onend) u.onend(); } }, (300 + u.text.length * 200) / X); } };
  Object.defineProperty(w, 'speechSynthesis', { value: sp, configurable: true });
  w.AudioContext = function () { return { state: 'running', currentTime: 0, destination: {}, resume() {}, close() {}, createOscillator: () => ({ frequency: {}, connect() {}, start() { beeps.push(1); }, stop() {} }), createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }) }; };
};
const on = mk({ set: { voice: true, sound: true, loud: true } });
const trial = async o => {
  const said = [], beeps = []; const w = boot('2026-12-29', on, phone(o, said, beeps));
  click(w, '#setBtn'); click(w, '[data-act="gdTrial"]'); click(w, '[data-act="gdStart"]');
  const tick = setInterval(() => { const b = q(w, '#gdPauseBtn'); if (b && b.textContent === '繼續') click(w, '[data-act="gdPause"]'); }, 50);
  await until(() => txt(w, '#gdN') === '深蹲', 15000, '深蹲'); click(w, '[data-act="gdNext"]'); await wait(100); click(w, '[data-act="gdNext"]');
  await until(() => +txt(w, '#gdT') >= 3 && txt(w, '#gdN') === '深蹲', 15000, '第二組數到 3'); clearInterval(tick); const r = { said: said.slice(), beeps: beeps.length }; click(w, 'dialog:last-of-type [data-act="close"]'); return r;
};
let r = await trial({ drop: 1 }); assert.ok(r.said.some(t => /休息三十秒/.test(t)) && r.said.includes('深蹲，第二組。準備，開始。') && r.said.includes('二'), '按「做完了」之後那句也要說得出來：' + r.said.join('|'));
r = await trial({ voice: 1 }); assert.ok(r.said.includes('試聽帶練，大約三分鐘。先暖身。') && r.said.includes('二'), '指定的聲音說不出來就換手機預設的：' + r.said.join('|'));
r = await trial({ dead: 1 }); assert.equal(r.said.length, 0); assert.ok(r.beeps >= 5, '完全說不出來：改用提示音，流程照走');
/* 聲音檢查：網址直接打開；沒聽到就再關靜音播一次；結果分兩輪 */
const said = [], beeps = []; const dom = phone({}, said, beeps);
let w = boot('2026-12-29', mk({ set: { voice: true, sound: true, loud: false } }), dom); const before = JSON.stringify(st(w)); click(w, '#setBtn'); click(w, '[data-act="ckOpen"]');
assert.ok(/切到靜音/.test(txt(w, 'dialog:last-of-type'))); click(w, '[data-act="ckStart"]'); assert.equal(said[0], '這是一號', '第一句要在按下去的當下說'); await until(() => q(w, '[data-act="ckHeard"]'), 15000, '問題');
assert.deepEqual(said, ['這是一號', '這是四號', '這是五號']); assert.equal(beeps.length, 3); click(w, '[data-act="ckHeard"][data-v="0"]'); assert.ok(!q(w, '#ck-out')); click(w, '[data-act="ckLoud"]'); assert.ok(/關掉靜音/.test(txt(w, 'dialog:last-of-type')));
click(w, '[data-act="ckStart"]'); await until(() => q(w, '[data-act="ckHeard"]'), 15000, '第二輪'); ['4', '2'].forEach(v => click(w, '[data-act="ckHeard"][data-v="' + v + '"]'));
const out = q(w, '#ck-out').value; assert.ok(/開靜音，聽到：都沒有/.test(out) && /關靜音，聽到：2、4/.test(out) && /1 說完/.test(out), out); click(w, '[data-act="ckCopy"]'); click(w, 'dialog:last-of-type [data-act="close"]'); assert.equal(JSON.stringify(st(w)), before, '不改任何資料');
console.log('fix17 ok, errors:', errors.length ? errors : 'none'); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
