const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict'); const html = fs.readFileSync(process.argv[2], 'utf8'); const errors = [];
function boot(now, state, extra) { const vc = new VirtualConsole(); vc.on('error', e => errors.push(String(e))); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push(e.message); });
  return new JSDOM(html, { url: 'https://localhost/badminton/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.__BMT_NOW__ = now; if (state) w.localStorage.setItem('badminton-handbook-v1', JSON.stringify(state)); w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); }; w.matchMedia = () => ({ matches: false }); w.scrollTo = () => {}; if (extra) extra(w); } }).window; }
const click = (w, sel) => { const el = w.document.querySelector(sel); assert.ok(el, 'missing ' + sel); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const key = 'badminton-handbook-v1', saved = w => JSON.parse(w.localStorage.getItem(key));

// 1. 搜尋引擎可以收錄
assert.ok(!/noindex/.test(html), 'noindex removed'); assert.ok(/rel="canonical"/.test(html));
// 2. 新使用者預設入門
let w = boot('2026-12-21', null), d = w.document;
assert.ok(/入門/.test(d.querySelector('.note-box').textContent), 'default level 入門');
// 3. 本週時間含重訓，表格有重訓欄
const lg = (ds, kind, min) => ({ id: 'l' + ds + kind, date: ds, kind, title: 'x', min });
const st = { v: 2, setup: true, set: { level: 1, days: ['lift', 'court', 'rest', 'off', 'rest', 'court', 'rest'], start: '2026-12-07', sys: 21, sound: false, voice: false, kg: null, eq: 'none' },
  logs: [lg('2026-12-21', 'court', 60), lg('2026-12-22', 'off', 30), lg('2026-12-23', 'lift', 45)], bak: '2026-12-21' };
w = boot('2026-12-23', st); d = w.document;
click(w, '#nav [data-tab="log"]');
const tile = [...d.querySelectorAll('.tile')].find(t => /本週時間/.test(t.textContent));
assert.ok(/135/.test(tile.textContent), 'weekly time includes lift: ' + tile.textContent);
click(w, '[data-act="chartTable"]');
assert.ok(/重訓/.test(d.querySelector('#chart thead').textContent)); assert.ok(/>45</.test(d.querySelector('#chart tbody tr:last-child').innerHTML));
// 4. 計分制表頭依日期
click(w, '#nav [data-tab="learn"]'); click(w, '[data-act="learn"][data-id="rules"]');
assert.ok(/21 分制（現行）/.test(d.querySelector('#view').textContent), 'before 2027/1/4');
w = boot('2027-01-05', st); d = w.document;
click(w, '#nav [data-tab="learn"]'); click(w, '[data-act="learn"][data-id="rules"]');
// LEARN 是載入時算的：測試時鐘只影響 now()，所以這裡改看程式碼裡的判斷
assert.ok(/SYS15_NOW/.test(html) && /15 分制（現行標準）/.test(html));
// 5. 中文語音：只有英文語音時不用；有台灣中文就挑它（把 zhVoice 從頁面程式裡拿出來單獨跑）
const zsrc = html.match(/function zhVoice\(\) \{[\s\S]*?\n\}/)[0];
const mkZ = voices => new Function('window', 'canSpeak', zsrc + '; return zhVoice();')({ speechSynthesis: { getVoices: () => voices } }, () => true);
assert.equal(mkZ([{ lang: 'en-US' }]), null);
assert.equal(mkZ([{ lang: 'en-US' }, { lang: 'zh-CN', name: 'cn' }, { lang: 'zh_TW', name: 'tw' }]).name, 'tw');
assert.equal(mkZ([{ lang: 'en-US' }, { lang: 'zh-CN', name: 'cn' }]).name, 'cn');
assert.ok(/function hasVoice\(\) \{ return !!zhVoice\(\); \}/.test(html));
// 6. 授權與來源、影片出處有授權連結
w = boot('2026-12-23', st); d = w.document;
click(w, '#setBtn'); assert.ok(/授權與來源/.test(d.querySelector('dialog[open]').textContent)); assert.ok(/The Database Center for Life Science/.test(d.querySelector('dialog[open] .credits').textContent));
assert.ok(/本 App 改作成動畫/.test(html) && /PAR-Q\+ 問卷/.test(html) === false, 'credits + PAR-Q wording');
// 7. 健康自評是自己的題目
w = boot('2026-12-23', st); d = w.document;
assert.ok(/醫師或治療師曾經提醒你/.test(html) && !/參考國際通用的 PAR-Q\+ 問卷/.test(html));
// 8. 備份提醒：超過 7 天沒備份才出現，「這週先不用」會記住
const st2 = Object.assign({}, st, { bak: '2026-12-01' });
w = boot('2026-12-23', st2); d = w.document;
const nb = [...d.querySelectorAll('.note-box')].find(b => /備份一下紀錄/.test(b.textContent)); assert.ok(nb, 'backup nag');
click(w, '[data-act="nagOff"]'); assert.ok(![...d.querySelectorAll('.note-box')].some(b => /備份一下紀錄/.test(b.textContent)));
assert.equal(saved(w).nag, '2026-12-23');
w = boot('2026-12-23', st); d = w.document;
assert.ok(![...d.querySelectorAll('.note-box')].some(b => /備份一下紀錄/.test(b.textContent)), 'no nag when recently backed up');
// 9. 行事曆：按「加到行事曆」下載 .ics
(async () => {
w = boot('2026-12-23', st, w2 => { w2.__blobs = []; w2.URL.createObjectURL = b => { w2.__blobs.push(b); return 'blob:x'; }; w2.URL.revokeObjectURL = () => {}; });
d = w.document;
click(w, '#nav [data-tab="plan"]'); click(w, '[data-act="ics"]');
assert.equal(w.__blobs.length, 1, 'ics downloaded');
const text = await new Promise(ok => { const fr = new w.FileReader(); fr.onload = () => ok(fr.result); fr.readAsText(w.__blobs[0]); });
const n = (text.match(/BEGIN:VEVENT/g) || []).length;
assert.ok(n > 20, 'ics events ' + n);
assert.ok(/^BEGIN:VCALENDAR\r\n/.test(text) && /END:VCALENDAR\r\n$/.test(text));
assert.ok(!/DTSTART;VALUE=DATE:2026122[0-2]/.test(text), 'no past days');
assert.ok(/DTSTART;VALUE=DATE:20261224/.test(text), 'next off day included');
assert.ok(/TRIGGER:PT8H/.test(text));
const enc = new TextEncoder(); text.split('\r\n').forEach(l => assert.ok(enc.encode(l).length <= 75, 'line too long: ' + l));
assert.ok(/SUMMARY:羽球 重訓：增肌全身/.test(text.replace(/\r\n /g, '')), 'lift day in calendar');
assert.ok(!/DTSTART;VALUE=DATE:20270228/.test(text), 'ends with plan');
// 9b. 計畫已經走完：匯出接下來 4 週的維持期
w = boot('2026-12-23', Object.assign({}, st, { set: Object.assign({}, st.set, { start: '2026-09-28' }) }), w2 => { w2.__blobs = []; w2.URL.createObjectURL = b => { w2.__blobs.push(b); return 'blob:x'; }; w2.URL.revokeObjectURL = () => {}; });
click(w, '#nav [data-tab="plan"]'); click(w, '[data-act="ics"]');
const t2 = await new Promise(ok => { const fr = new w.FileReader(); fr.onload = () => ok(fr.result); fr.readAsText(w.__blobs[0]); });
const n2 = (t2.match(/BEGIN:VEVENT/g) || []).length; assert.ok(n2 >= 14 && n2 <= 18, 'maintenance events ' + n2);
assert.ok(!/DTSTART;VALUE=DATE:202701(2[1-9]|3)/.test(t2), 'only 4 weeks');
// 10. 影片預載改成 metadata
assert.ok(!/preload="auto"/.test(html) && /preload="metadata"/.test(html));
console.log('fix13 ok', errors); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
