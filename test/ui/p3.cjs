const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict'); const html = fs.readFileSync(process.argv[2], 'utf8'); const errors = [];
function boot(now, state) { const vc = new VirtualConsole(); vc.on('error', e => errors.push(String(e))); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push(e.message); });
  return new JSDOM(html, { url: 'http://localhost:8765/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.__BMT_NOW__ = now; if (state) w.localStorage.setItem('badminton-handbook-v1', JSON.stringify(state)); w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); }; w.matchMedia = () => ({ matches: true }); w.scrollTo = () => {}; } }).window; }

const click = (w, sel) => { const e = w.document.querySelector(sel); assert.ok(e, 'missing ' + sel); e.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const S3 = [{ w: 20, r: 10, rir: 2, ok: true }, { w: 20, r: 10, rir: 2, ok: true }];
const dayRec = { eq: 'db', ex: ['hy_squat', 'hy_rdl', 'hy_press', 'hy_row', 'hy_curl', 'hy_tri'].map(x => ({ x, sets: S3 })) };
const lift = {}; for (let i = 0; i < 18; i++) { const d = new Date(Date.UTC(2026, 9, 1) + i * 4 * 864e5); lift[d.toISOString().slice(0, 10)] = dayRec; }
const last = Object.keys(lift).sort().pop();
const base = (extra) => Object.assign({ v: 2, setup: true, set: { level: 1, days: ['lift', 'court', 'rest', 'lift', 'rest', 'court', 'rest'], start: '2026-09-28', sys: 21, sound: false, voice: false, kg: null, eq: 'db' }, logs: [], lift }, extra || {});
// 停練超過 2 週：今日卡片說明減重量；記錄頁可以選加強部位
let w = boot('2026-12-28', base()); let d = w.document;
assert.ok(/天前，今天重量先減 1 成/.test(d.querySelector('.note-box.hy').textContent), d.querySelector('.note-box.hy').textContent);
click(w, '#nav [data-tab="log"]'); d = w.document;
click(w, '[data-act="hyFocus"][data-g="chest"]');
assert.ok(JSON.parse(w.localStorage.getItem('badminton-handbook-v1')).set.focus.includes('chest'));
click(w, '[data-act="hyFocus"][data-g="back"]'); click(w, '[data-act="hyFocus"][data-g="bi"]');
assert.equal(JSON.parse(w.localStorage.getItem('badminton-handbook-v1')).set.focus.length, 2, '最多 2 個');
const rowsT = [...d.querySelectorAll('table.tbl th[scope=row]')].map(x => x.textContent).join(); assert.ok(/肩膀後側/.test(rowsT) && !/肩膀前側/.test(rowsT), rowsT);
// 加強部位 + 加做小腿：訓練模式裡臥推 5 組、最後有提踵
const st = base({ set: Object.assign(base().set, { focus: ['chest'], calf: true }) });
const recent = {}; Object.keys(lift).forEach((k, i) => { const d0 = new Date(Date.UTC(2026, 10, 10) + i * 1 * 864e5); recent[d0.toISOString().slice(0, 10)] = dayRec; });
st.lift = recent;
w = boot('2026-11-30', st); d = w.document;
const card = d.querySelector('.note-box.hy').textContent;
assert.ok(/加強部位：胸/.test(card), card);
const pressRow = [...d.querySelectorAll('.row-main')].find(b => b.getAttribute('data-x') === 'hy_press'); assert.ok(/5 組/.test(pressRow.textContent), pressRow.textContent); assert.ok(/8 個動作/.test(card), card);

// 校準日（第 9 次，適應期後第 5 次）：划船最後一組要填「覺得還剩 2 下時做到第幾下」
const c8 = {}; for (let i = 0; i < 8; i++) { const d0 = new Date(Date.UTC(2026, 10, 3) + i * 3 * 864e5); c8[d0.toISOString().slice(0, 10)] = dayRec; }
w = boot('2026-11-30', base({ lift: c8 })); d = w.document;
assert.ok(/校準餘力/.test(d.querySelector('.note-box.hy').textContent));
click(w, '[data-act="woStart"]'); if (d.querySelector('[data-act="woWarmSkip"]')) click(w, '[data-act="woWarmSkip"]');
for (let k = 0; k < 3; k++) click(w, '[data-act="woSkip"]');
assert.ok(/划船/.test(d.querySelector('.wo-ex h3').textContent));
const doSet = (r, rir) => { d.querySelector('#wo-w').value = '20'; click(w, '[data-act="woRep"][data-v="' + r + '"]'); click(w, '[data-act="woRir"][data-v="' + rir + '"]'); click(w, '[data-act="woSet"]'); if (d.querySelector('[data-act="woGo"]')) click(w, '[data-act="woGo"]'); };
for (let k = 0; k < 2; k++) doSet(10, 2);
assert.ok(d.querySelector('#wo-cs'), '最後一組有校準欄');
d.querySelector('#wo-cs').value = '9';
d.querySelector('#wo-w').value = '20'; click(w, '[data-act="woRep"][data-v="13"]'); click(w, '[data-act="woRir"][data-v="0"]'); click(w, '[data-act="woSet"]');
assert.ok(/其實還能做 4 下/.test(d.querySelector('#toast').textContent), d.querySelector('#toast').textContent);
const sv = JSON.parse(w.localStorage.getItem('badminton-handbook-v1')).lift['2026-11-30'].ex.find(e => e.x === 'hy_row').sets;
assert.equal(sv[2].cs, 9);
console.log('p3 ok', errors); process.exit(errors.length ? 1 : 0);
