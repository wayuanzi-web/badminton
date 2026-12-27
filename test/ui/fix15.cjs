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
// 設定：選手上有的啞鈴，加自訂重量；訓練模式的建議和 − ＋ 都落在那些重量
const lift = { '2026-12-07': { eq: 'db', ex: [{ x: 'hy_squat', sets: S2(14, 10) }] }, '2026-12-10': { eq: 'db', ex: [{ x: 'hy_squat', sets: S2(16, 12) }, { x: 'hy_curl', sets: S2(6, 12) }] } };
const logs = ['2026-12-07', '2026-12-10'].map((d, i) => ({ id: 'a' + i, date: d, kind: 'lift', title: '增肌全身', min: 45, sid: 'm_hyper' }));
let w = boot('2026-12-14', mk({ lift, logs }));
click(w, '#setBtn'); ['6', '16', '20'].forEach(k => click(w, '[data-act="setKgs"][data-v="' + k + '"]'));
q(w, '#s-kg').value = '7.5'; click(w, '[data-act="addKg"]'); assert.deepEqual(st(w).set.kgs, [6, 7.5, 16, 20]);
assert.ok(q(w, '[data-act="setKgs"][data-v="7.5"][aria-pressed="true"]')); assert.ok(q(w, '[data-act="tryAudio"]')); click(w, '[data-act="tryAudio"]'); click(w, 'dialog [data-act="close"]');
click(w, '[data-act="woStart"]'); click(w, '[data-act="woWarmSkip"]');
assert.equal(q(w, '#wo-w').value, '20', '16 做到頂，下一個有的是 20'); click(w, '[data-act="woKg"][data-d="-2"]'); assert.equal(q(w, '#wo-w').value, '16'); click(w, '[data-act="woKg"][data-d="-2"]'); assert.equal(q(w, '#wo-w').value, '7.5');
click(w, 'dialog [data-act="close"]');
// 紀錄：進步圖、換動作、體重
click(w, '[data-tab="log"]'); assert.ok(/動作進步圖/.test(view(w)) && /個人最佳/.test(view(w)) && q(w, '.tr-line'), '進步圖');
assert.ok(/16 公斤 × 12 下（12\/10）/.test(view(w)), view(w).slice(0, 10));
click(w, '[data-act="hyTr"][data-x="hy_curl"]'); assert.ok(/6 公斤 × 12 下/.test(q(w, '.tr-list').textContent));
q(w, '#kg-new').value = '5'; click(w, '[data-act="kgAdd"]'); assert.deepEqual(st(w).kgLog, {}); q(w, '#kg-new').value = '70.4'; click(w, '[data-act="kgAdd"]');
assert.equal(st(w).kgLog['2026-12-14'], 70.4); assert.equal(st(w).set.kg, 70.5);
// 舊版資料（沒有新欄位）照常開；紀錄一筆不少
const old = st(w); ['kgLog', 'vit'].forEach(k => delete old[k]); ['kgs', 'loud'].forEach(k => delete old.set[k]);
w = boot('2026-12-14', old); assert.equal(st(w) ? st(w).logs.length : 0, 2); click(w, '[data-tab="log"]'); assert.ok(/動作進步圖/.test(view(w)));
// 步法路線
w = boot('2026-12-15', base); click(w, '[data-act="caller"]'); click(w, '[data-act="clPat"][data-v="datt"]');
assert.ok(q(w, '[data-act="clPat"][data-v="datt"][aria-pressed="true"]') && q(w, '#clVary').checked && !q(w, '[data-act="clToggle"]')); click(w, '[data-act="clStart"]'); assert.ok(q(w, '#clNow')); click(w, 'dialog [data-act="close"]');
// 晨間數據：貼上 → 看過再存；兩項以上不好建議輕量版
const vit = {}; for (let i = 1; i <= 9; i++) vit['2026-12-0' + i] = { hrv: 50, rhr: 52 };
w = boot('2026-12-14', mk({ vit }), x => Object.defineProperty(x.navigator, 'clipboard', { value: { readText: () => Promise.resolve('心率變異 30 ms\n靜止心率 63') }, configurable: true }));
assert.ok(/今早的身體數據/.test(view(w))); click(w, '[data-act="vitPaste"]'); await wait(20);
assert.equal(q(w, '#vit-hrv').value, '30'); assert.equal(q(w, '#vit-rhr').value, '63'); q(w, '#vit-sleep').value = '7'; click(w, '[data-act="vitSave"]');
assert.deepEqual(st(w).vit['2026-12-14'], { hrv: 30, rhr: 63, sleep: 7 }); assert.ok(/建議練輕量版/.test(view(w))); click(w, '[data-act="vitEasy"]'); assert.equal(st(w).chk['2026-12-14'].res, 'easy');
w = boot('2026-12-14', mk({ vit })); click(w, '[data-act="vitPaste"]'); await wait(20); assert.ok(q(w, '#vit-hrv'), '讀不到剪貼板就自己填');
w = boot('2026-12-14', base); assert.ok(!/今早的身體數據/.test(view(w)), '沒用過的人不會看到'); assert.ok(q(w, '[data-act="vit"]'));
// 15 分制：1/4 起問一次
w = boot('2027-01-03', base); assert.ok(!q(w, '[data-act="sys15"]')); w = boot('2027-01-04', base); assert.ok(q(w, '[data-act="sys15"]')); click(w, '[data-act="sys15"][data-v="21"]');
assert.equal(st(w).set.sys, 21); assert.ok(!q(w, '[data-act="sys15"]')); w = boot('2027-01-05', st(w)); assert.ok(!q(w, '[data-act="sys15"]'), '問過就不再問');
// 計畫頁和今日頁的增肌時間一致
w = boot('2026-12-14', base); const m = view(w).match(/約 (\d+) 分鐘/)[1]; click(w, '[data-tab="plan"]'); assert.ok([...w.document.querySelectorAll('.day')].filter(e => /增肌全身/.test(e.textContent)).every(e => e.textContent.includes('約 ' + m + ' 分鐘')), '計畫頁時間');
console.log('fix15 ok, errors:', errors.length ? errors : 'none'); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
