const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict'); const html = fs.readFileSync(process.argv[2], 'utf8'); const errors = [];
function boot(now, state) { const vc = new VirtualConsole(); vc.on('error', e => errors.push(String(e))); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push(e.message); });
  return new JSDOM(html, { url: 'http://localhost:8765/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.__BMT_NOW__ = now; if (state) w.localStorage.setItem('badminton-handbook-v1', JSON.stringify(state)); w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); }; w.matchMedia = () => ({ matches: true }); w.scrollTo = () => {}; } }).window; }

const base = d => ({ v: 2, setup: true, set: { level: 1, days: d, start: '2026-12-14', sys: 21, sound: false, voice: false, kg: null, eq: 'db' }, logs: [] });
// 週六休息、週日上場：今天改練增肌要提醒明天要上場
let w = boot('2026-12-19', base(['lift', 'rest', 'rest', 'lift', 'rest', 'rest', 'court'])); let d = w.document;
let warn = d.querySelector('.note-box.hy .hy-warn'); assert.ok(warn && /明天是上場日/.test(warn.textContent), 'tomorrow court');
// 週五是重訓日：今天週六改練要提醒連在一起
w = boot('2026-12-19', base(['rest', 'court', 'rest', 'rest', 'lift', 'rest', 'rest'])); d = w.document;
warn = d.querySelector('.note-box.hy .hy-warn'); assert.ok(warn && /前後一天/.test(warn.textContent), 'adjacent lift');
// 都沒問題就不提醒
w = boot('2026-12-17', base(['lift', 'rest', 'rest', 'rest', 'rest', 'court', 'rest'])); d = w.document;
assert.ok(!d.querySelector('.note-box.hy .hy-warn'), 'no warn on thursday');
// 重訓日：首頁標示重訓，不是場外；新增紀錄有重訓類型
w = boot('2026-12-14', base(['lift', 'rest', 'rest', 'lift', 'rest', 'court', 'rest'])); d = w.document;
assert.ok(/重訓/.test(d.querySelector('.hero').textContent) && !/場外/.test(d.querySelector('.hero ul, .hero .pills') ? d.querySelector('.hero ul, .hero .pills').textContent : ''), 'hero lift label');
assert.ok(/約 40 分鐘/.test(d.querySelector('.note-box.hy').textContent), 'intro minutes');
console.log('warn ok', errors); process.exit(errors.length ? 1 : 0);
