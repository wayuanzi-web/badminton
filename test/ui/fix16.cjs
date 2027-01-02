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
/* 試聽帶練：用加速 20 倍的時鐘，在模擬的語音上從頭跑到尾 */
const X = 20, said = [];
const fast = w => {
  const t0 = Date.now(), si = w.setInterval.bind(w), to = w.setTimeout.bind(w);
  Object.defineProperty(w.performance, 'now', { value: () => (Date.now() - t0) * X, configurable: true });
  w.setInterval = (f, ms) => si(f, Math.max(4, ms / X));
  w.SpeechSynthesisUtterance = function (t) { this.text = t; };
  const sp = { cur: null, getVoices: () => [{ lang: 'zh-TW', name: '測試語音', localService: true }], cancel() { sp.cur = null; }, speak(u) { said.push(u.text); sp.cur = u; if (u.onstart) u.onstart(); to(() => { if (sp.cur === u && u.onend) u.onend(); }, (500 + u.text.length * 220) / X); } };
  Object.defineProperty(w, 'speechSynthesis', { value: sp, configurable: true });
};
const until = async (f, ms, m) => { const e = Date.now() + ms; while (!f()) { if (Date.now() > e) throw new Error('等不到：' + m); await wait(10); } };
const on = mk({ set: { voice: true, sound: false } });
let w = boot('2026-12-29', on, fast); const before = JSON.stringify(st(w));
click(w, '#setBtn'); click(w, '[data-act="gdTrial"]'); assert.ok(/切到靜音/.test(txt(w, '.gd'))); click(w, '[data-act="gdStart"]');
assert.equal(txt(w, '#gdN'), '準備'); await until(() => txt(w, '#gdN') === '腳踝繞圈，左邊', 5000, '腳踝'); assert.ok(q(w, '[data-act="gdMore"]'));
await until(() => txt(w, '#gdN') === '深蹲' && +txt(w, '#gdT') >= 2, 8000, '深蹲數到 2'); assert.ok(q(w, '#gdHow .mo3'), '有動作示範'); assert.ok(/膝蓋對準腳尖/.test(txt(w, '#gdC')));
/* 切到別的 App：停住，回來要自己按繼續 */
const hide = v => { Object.defineProperty(w.document, 'visibilityState', { value: v, configurable: true }); w.document.dispatchEvent(new w.Event('visibilitychange')); };
const k = txt(w, '.ctl #gdPauseBtn'); assert.equal(k, '暫停'); hide('hidden'); assert.equal(txt(w, '#gdT'), '暫停'); assert.equal(txt(w, '#gdPauseBtn'), '繼續'); assert.ok(/離開了畫面/.test(txt(w, '#gdS')));
hide('visible'); await wait(300); assert.equal(txt(w, '#gdT'), '暫停', '回來不會自己開始'); click(w, '[data-act="gdPause"]'); assert.notEqual(txt(w, '#gdT'), '暫停');
click(w, '[data-act="gdSpeed"][data-d="0.5"]'); assert.ok(/每下 4\.5 秒/.test(txt(w, '#gdMoreRow')));
const tick = setInterval(() => { const b = q(w, '#gdPauseBtn'); if (b && b.textContent === '繼續') click(w, '[data-act="gdPause"]'); }, 50);      // 測試機器卡一下也會自動暫停，替它按繼續
await until(() => /休息/.test(txt(w, '#gdN') || ''), 8000, '休息'); assert.equal(q(w, '#gdStage').getAttribute('data-ph'), 'rest'); assert.equal(txt(w, '#gdNextBtn'), '休息結束');
await until(() => txt(w, '#gdN') === '原地彈跳', 15000, '彈跳'); await until(() => q(w, '[data-act="gdCopy"]'), 8000, '問題'); clearInterval(tick);
assert.ok(said.includes('準備第二組。') && said.includes('換邊。') && said.includes('今天的訓練全部完成，辛苦了，記得喝水。') && said.includes('十'), said.join('|'));
/* 答完三題才能複製；結果沒有訓練紀錄，也沒有動到存的資料 */
assert.ok(q(w, '[data-act="gdCopy"]').disabled); ['voice', 'tone', 'clear'].forEach(n => click(w, '[data-act="gdAns"][data-k="' + n + '"][data-v="0"]'));
assert.ok(!q(w, '[data-act="gdCopy"]').disabled); const out = q(w, '#gd-out').value;
assert.ok(/開靜音時，聽得到語音嗎：聽得到/.test(out) && /深蹲每下：4\.5 秒/.test(out) && /自動暫停：[1-9]/.test(out) && /測試語音/.test(out), out); click(w, '[data-act="gdCopy"]');
click(w, 'dialog:last-of-type [data-act="close"]'); assert.equal(JSON.stringify(st(w)), before, '試聽不改任何紀錄'); assert.ok(q(w, 'dialog[open]'), '關掉後回到設定');
/* 沒有語音：一樣走得下去，用大字 */
w = boot('2026-12-29', base, x => { const t0 = Date.now(), si = x.setInterval.bind(x); Object.defineProperty(x.performance, 'now', { value: () => (Date.now() - t0) * X, configurable: true }); x.setInterval = (f, ms) => si(f, Math.max(4, ms / X)); });
click(w, '#setBtn'); click(w, '[data-act="gdTrial"]'); click(w, '[data-act="gdStart"]'); await until(() => /腳踝/.test(txt(w, '#gdN')), 5000, '沒有語音'); click(w, '[data-act="gdNext"]'); assert.ok(/右邊/.test(txt(w, '#gdN')));
console.log('fix16 ok, errors:', errors.length ? errors : 'none'); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
