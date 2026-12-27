const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict'); const html = fs.readFileSync(process.argv[2], 'utf8'); const errors = [];
function boot(now, state, extra) { const vc = new VirtualConsole(); vc.on('error', e => errors.push(String(e))); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push(e.message); });
  return new JSDOM(html, { url: 'https://localhost/badminton/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.__BMT_NOW__ = now; if (state) w.localStorage.setItem('badminton-handbook-v1', JSON.stringify(state)); w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); }; w.matchMedia = () => ({ matches: false }); w.scrollTo = () => {}; if (extra) extra(w); } }).window; }
const click = (w, sel) => { const el = w.document.querySelector(sel); assert.ok(el, 'missing ' + sel); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const saved = w => JSON.parse(w.localStorage.getItem('badminton-handbook-v1'));
(async () => {
// 1. 新手引導：3 題 → 排好計畫 → 開始第一堂
let w = boot('2026-12-21', null), d = w.document;
assert.ok(d.querySelector('.ob-card [data-act="obStart"]'), 'onboarding card');
click(w, '[data-act="obStart"]');
assert.ok(/你打羽球多久了/.test(d.querySelector('dialog[open]').textContent));
assert.ok(d.querySelector('dialog[open] [data-act="obNext"]').disabled, 'next disabled before answer');
click(w, 'dialog[open] [data-act="obPick"][data-k="lv"][data-v="0"]'); click(w, 'dialog[open] [data-act="obNext"]');
assert.ok(/最想先進步什麼/.test(d.querySelector('dialog[open]').textContent));
click(w, 'dialog[open] [data-act="obPick"][data-k="goal"][data-v="muscle"]'); click(w, 'dialog[open] [data-act="obNext"]');
assert.ok(/一週大概可以練幾天/.test(d.querySelector('dialog[open]').textContent) && /第 3 題，共 4 題/.test(d.querySelector('dialog[open]').textContent));
assert.equal(d.querySelector('dialog[open] [data-k="home"][data-v="2"]').getAttribute('aria-pressed'), 'true', '想增肌：預設帶 2 天重訓');
click(w, 'dialog[open] [data-k="home"][data-v="1"]'); assert.ok(/大約只有建議的一半/.test(d.querySelector('dialog[open]').textContent), '只排 1 天要說明');
click(w, 'dialog[open] [data-k="home"][data-v="2"]'); click(w, 'dialog[open] [data-act="obNext"]');
assert.ok(d.querySelector('dialog[open] [data-act="obNext"]').disabled, '器材要選');
click(w, 'dialog[open] [data-act="obPick"][data-k="eq"][data-v="pack"]'); click(w, 'dialog[open] [data-act="obNext"]');
let st = saved(w);
assert.equal(st.setup, true); assert.equal(st.set.level, 0); assert.equal(st.set.goal, 'muscle'); assert.equal(st.set.eq, 'pack');
assert.deepEqual(st.set.days, ['rest', 'court', 'lift', 'rest', 'rest', 'court', 'lift'], 'days ' + st.set.days);
assert.ok(/計畫排好了/.test(d.querySelector('dialog[open]').textContent) && /增肌全身/.test(d.querySelector('dialog[open]').textContent));
click(w, 'dialog[open] [data-act="do"][data-sid="m_hyper"]');
assert.equal(d.querySelector('.hero-title').textContent, '增肌全身'); assert.ok(d.querySelector('[data-act="woStart"]'), '第一堂就有訓練模式');
assert.ok(!d.querySelector('.ob-card'));
// 中階、步法 → 一個人練步法；在家 1 天、不排在上場前一天
w = boot('2026-12-21', null); d = w.document;
click(w, '[data-act="obStart"]'); click(w, 'dialog[open] [data-k="lv"][data-v="1"]'); click(w, 'dialog[open] [data-act="obNext"]');
click(w, 'dialog[open] [data-k="goal"][data-v="foot"]'); click(w, 'dialog[open] [data-act="obNext"]');
click(w, 'dialog[open] [data-k="court"][data-v="3"]'); click(w, 'dialog[open] [data-k="home"][data-v="1"]'); click(w, 'dialog[open] [data-act="obNext"]');
st = saved(w); assert.deepEqual(st.set.days, ['rest', 'court', 'rest', 'court', 'rest', 'court', 'off']);
assert.ok(d.querySelector('dialog[open] [data-act="do"][data-sid="m_foot"]'));
// 2. 打球日：上場日有「換成打球日」，休息日有「臨時去打球」
const base = { v: 2, setup: true, set: { level: 1, days: ['rest', 'court', 'rest', 'off', 'rest', 'court', 'rest'], start: '2026-12-14', sys: 21, sound: false, voice: false, kg: null, eq: 'none' }, logs: [], bak: '2026-12-21' };
w = boot('2026-12-22', base); d = w.document;
click(w, '[data-act="do"][data-sid="m_play"]');
assert.equal(d.querySelector('.hero-title').textContent, '今天只是去打球');
assert.ok(/計分板/.test(d.querySelector('#view').textContent));
w = boot('2026-12-23', base); d = w.document;
assert.ok(d.querySelector('.hero [data-act="do"][data-sid="m_play"]'), 'rest day play button');
// 3. 計分板：打完一局就能存
w = boot('2026-12-23', base); d = w.document;
click(w, '[data-act="score"]');
const start = d.querySelector('dialog[open] [data-act="sbStart"]'); if (start) click(w, 'dialog[open] [data-act="sbStart"]');
for (let i = 0; i < 21; i++) click(w, 'dialog[open] [data-act="sbPt"][data-side="0"]');
click(w, 'dialog[open] [data-act="sbSaveGame"]');
st = saved(w); const m = st.logs.find(l => l.kind === 'match');
assert.ok(m, 'match saved'); assert.equal(m.result, 'W'); assert.equal(m.score, '21-0');
assert.ok(/已存到紀錄/.test(d.querySelector('dialog[open]').textContent));
// 4. 分享成績卡：紀錄頁有按鈕，沒有任何紀錄時不顯示
w = boot('2026-12-23', Object.assign({}, base, { logs: [{ id: 'a', date: '2026-12-22', kind: 'court', title: 'x', min: 60 }] })); d = w.document;
click(w, '#nav [data-tab="log"]'); assert.ok(d.querySelector('[data-act="shareCard"]'));
w = boot('2026-12-23', base); d = w.document; click(w, '#nav [data-tab="log"]'); assert.ok(!d.querySelector('[data-act="shareCard"]'));
// 5. 文字大小
w = boot('2026-12-23', base); d = w.document;
click(w, '#setBtn'); click(w, 'dialog[open] [data-act="setFs"][data-v="1.3"]');
assert.equal(d.documentElement.style.getPropertyValue('--fs'), '1.3'); assert.equal(saved(w).set.fs, 1.3);
assert.ok(/font-size: calc\(15px \* var\(--fs\)\)|font: 400 calc\(15px \* var\(--fs\)\)/.test(html));
w = boot('2026-12-23', saved(w)); assert.equal(w.document.documentElement.style.getPropertyValue('--fs'), '1.3', 'fs restored');
console.log('fix2 ok', errors); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
