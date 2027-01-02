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
/* 語音帶練整堂課：加速 30 倍，從開始走到寫入紀錄；跳過、會痛、中途關掉接著做、增肌課的暖身 */
const X = 30, said = [];
const fast = w => {
  const t0 = Date.now(), si = w.setInterval.bind(w), to = w.setTimeout.bind(w);
  Object.defineProperty(w.performance, 'now', { value: () => (Date.now() - t0) * X, configurable: true });
  w.setInterval = (f, ms) => si(f, Math.max(4, ms / X));
  w.SpeechSynthesisUtterance = function (t) { this.text = t; };
  const sp = { cur: null, getVoices: () => [{ lang: 'zh-TW', name: '測試語音', localService: true }], cancel() { sp.cur = null; }, speak(u) { said.push(u.text); sp.cur = u; if (u.onstart) u.onstart(); to(() => { if (sp.cur === u && u.onend) u.onend(); }, (500 + u.text.length * 220) / X); } };
  Object.defineProperty(w, 'speechSynthesis', { value: sp, configurable: true });
};
const until = async (f, ms, m) => { const e = Date.now() + ms; while (!f()) { if (Date.now() > e) throw new Error('等不到：' + m); await wait(10); } };
const on = o => mk(Object.assign({ over: { '2026-12-31': 'm_arm' }, set: { voice: true, sound: false } }, o));
const DS = '2026-12-31', day = w => (st(w).day[DS] || {}), big = w => txt(w, '#gdN') || '';
const drive = w => setInterval(() => { const b = q(w, '#gdPauseBtn'), n = q(w, '#gdNextBtn'); if (q(w, '[data-act="gdPainOk"]')) return; if (b && b.textContent === '繼續') click(w, '[data-act="gdPause"]'); else if (n && n.textContent === '做完了，下一個') click(w, '[data-act="gdNext"]'); }, 20);
/* 今日頁有按鈕；標示的時間、份量文字是短版的 */
let w = boot(DS, on(), fast); assert.ok(/語音帶練/.test(view(w)) && /每個部位每邊 20 秒/.test(view(w))); const label = +view(w).match(/約 (\d+) 分鐘/)[1]; assert.ok(label >= 15 && label <= 21, label);
click(w, '[data-act="gdOpen"]'); assert.ok(new RegExp('大約 ' + label + ' 分鐘').test(txt(w, 'dialog .gd')), txt(w, 'dialog .gd')); assert.ok(!q(w, '[data-act="gdFresh"]'), '還沒做過，沒有從頭開始');
click(w, '[data-act="gdRun"]'); assert.equal(big(w), '準備'); assert.ok(/第 1 \/ 5 項/.test(txt(w, '.gd-top')), txt(w, '.gd-top')); let t = drive(w);
await until(() => /肩外旋/.test(big(w)) && +txt(w, '#gdT') >= 2, 9000, '肩外旋數到 2'); assert.ok(q(w, '#gdHow .mo3')); assert.ok(q(w, '[data-act="gdSkip"]') && q(w, '[data-act="gdPain"]'));
click(w, '[data-act="gdSpeed"][data-d="0.5"]'); assert.equal(st(w).set.gd.per.st_er, 3.5, '調過的速度記起來');
/* 跳過第一項：不打勾，記成跳過，直接到下一項 */
click(w, '[data-act="gdSkip"]'); assert.ok(/第 2 \/ 5 項/.test(txt(w, '.gd-top')), txt(w, '.gd-top')); assert.deepEqual(day(w).m_arm, { ck: {}, sk: { '0-0': 1 } });
/* 第二項做完會自己打勾 */
await until(() => (day(w).m_arm.ck || {})['0-1'], 20000, '第二項打勾'); assert.ok(said.some(x => /下一個是俯臥/.test(x)));
/* 第三項會痛：先問，確定了才停掉 */
await until(() => /第 3 \/ 5 項/.test(txt(w, '.gd-top') || ''), 5000, '第三項'); click(w, '[data-act="gdPain"]'); assert.equal(txt(w, '#gdT'), '暫停'); assert.ok(/划船/.test(txt(w, '#gdAsk'))); click(w, '[data-act="gdPainOff"]'); assert.equal(txt(w, '#gdAsk'), ''); assert.notEqual(txt(w, '#gdT'), '暫停');
click(w, '[data-act="gdPain"]'); click(w, '[data-act="gdPainOk"]'); assert.ok(/第 4 \/ 5 項/.test(txt(w, '.gd-top'))); assert.deepEqual(day(w).m_arm.pn, { st_row: 1 });
/* 中途關掉：打勾還在，再打開從沒做的那一項接著 */
clearInterval(t); click(w, 'dialog:last-of-type [data-act="close"]'); assert.ok(!q(w, 'dialog[open]')); assert.ok(q(w, '#ck-0-1').checked && !q(w, '#ck-0-0').checked); assert.equal(txt(w, '[data-act="gdOpen"]'), '接著做');
click(w, '[data-act="gdOpen"]'); assert.ok(/從「前臂訓練」接著做/.test(txt(w, 'dialog .gd'))); click(w, '[data-act="gdRun"]'); t = drive(w);
await until(() => q(w, '[data-act="gdLog"]'), 40000, '做到最後'); clearInterval(t); assert.ok(said.includes('今天的訓練全部完成，辛苦了，記得喝水。')); assert.deepEqual(Object.keys(day(w).m_arm.ck).sort(), ['0-1', '0-3', '0-4']);
click(w, '[data-act="gdLog"]'); assert.ok(q(w, '#f-min'), '接到完成訓練'); assert.ok(Math.abs(+q(w, '#f-min').value - label) <= 2, '接著做的用整堂的估計時間（數慢了一點，會多一兩分鐘）：' + q(w, '#f-min').value); click(w, '[data-act="finishSave"]'); assert.equal(st(w).logs.length, 1); assert.equal(st(w).logs[0].title, '肩肘保養'); assert.ok(!q(w, '[data-act="gdOpen"]'), '寫入紀錄後不再顯示');
/* 只剩跳過的：補做；下一次練會提醒上次會痛 */
const kept = st(w); w = boot(DS, Object.assign({}, kept, { logs: [], day: { [DS]: { m_arm: { ck: { '0-0': 1, '0-1': 1, '0-3': 1, '0-4': 1 }, sk: { '0-2': 1 } } } } }), fast); click(w, '[data-act="gdOpen"]'); assert.ok(/補做跳過的項目/.test(txt(w, 'dialog .gd')));
w = boot('2027-01-02', Object.assign({}, kept, { over: { '2027-01-02': 'm_arm' } }), fast); click(w, '[data-act="gdOpen"]'); assert.ok(/上次會痛：划船/.test(txt(w, 'dialog .gd')), txt(w, 'dialog .gd'));
/* 設定：自己按、完整版 */
click(w, 'dialog [data-act="gdOpt"][data-k="tap"][data-v="1"]'); click(w, 'dialog [data-act="gdOpt"][data-k="full"][data-v="1"]'); assert.ok(st(w).set.gd.tap && st(w).set.gd.full); click(w, '[data-act="gdRun"]'); click(w, '[data-act="gdNext"]');
assert.equal(txt(w, '#gdNextBtn'), '做完了，下一個'); click(w, 'dialog:last-of-type [data-act="close"]'); assert.ok(/每個部位 30 秒/.test(view(w)), '完整版的份量文字');
/* 練前檢查建議休息：不開 */
w = boot(DS, on({ chk: { [DS]: { ill: true, pain: 0, sleep: 0, tired: 0, res: 'rest' } } }), fast); assert.ok(!q(w, '[data-act="gdOpen"]'));
/* 菜單預覽可以直接開始 */
w = boot(DS, on(), fast); click(w, '[data-tab="menu"]'); click(w, '[data-act="preview"][data-sid="m_recover"]'); click(w, '[data-act="gdDo"]'); assert.ok(q(w, '[data-act="gdRun"]')); assert.equal(st(w).over[DS], 'm_recover'); click(w, 'dialog:last-of-type [data-act="close"]');
click(w, '[data-tab="menu"]'); click(w, '[data-act="preview"][data-sid="m_warm"]'); assert.ok(q(w, '[data-act="gdDo"]')); click(w, 'dialog:last-of-type [data-act="close"]');
/* 場上的課：自己按才開始，暖身一定是完整版；走到比賽可以開計分板，關掉還在原來那一步 */
w = boot(DS, on({ over: { [DS]: 'p1cA' } }), fast); assert.ok(/要語音帶你做/.test(view(w))); assert.ok(!q(w, 'dialog[open]')); click(w, '[data-act="gdOpen"]');
assert.ok(/練習約 \d+ 分鐘，加上比賽/.test(txt(w, 'dialog .gd')), txt(w, 'dialog .gd')); assert.ok(!q(w, 'dialog [data-k="full"]')); click(w, '[data-act="gdRun"]');
for (let k = 0; k < 30 && txt(w, '#gdN') !== '比賽'; k++) { click(w, '[data-act="gdSkip"]'); await wait(5); }
assert.equal(txt(w, '#gdN'), '比賽'); click(w, '#gdMoreRow [data-act="score"]'); assert.ok(/計分制/.test(txt(w, 'dialog:last-of-type'))); click(w, 'dialog:last-of-type [data-act="close"]');
assert.equal(txt(w, '#gdN'), '比賽'); click(w, '[data-act="gdNext"]'); await until(() => txt(w, '#gdN') !== '比賽', 5000, '打完到下一項'); click(w, 'dialog:last-of-type [data-act="close"]');
/* 增肌課的暖身：帶完接到第一個動作，暖身打勾 */
w = boot(DS, on({ over: { [DS]: 'm_hyper' } }), fast); click(w, '[data-act="woStart"]'); click(w, '[data-act="gdWarm"]'); assert.ok(!/增肌\s/.test(txt(w, 'dialog:last-of-type .wo-list'))); click(w, '[data-act="gdRun"]'); t = drive(w);
await until(() => q(w, '[data-act="woSet"]') && !q(w, '#gdStage'), 30000, '暖身帶完'); clearInterval(t); assert.deepEqual(Object.keys(day(w).m_hyper.ck).sort(), ['0-0', '0-1', '0-2', '0-3']);
console.log('fix20 ok, errors:', errors.length ? errors : 'none'); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
