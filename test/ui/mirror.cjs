const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const html = fs.readFileSync(process.argv[2], 'utf8');
const KEY = 'badminton-handbook-v1';
const good = { v: 2, setup: true, set: { level: 2, days: ['court','court','rest','off','rest','court','rest'], start: '2026-11-02', sys: 21, sound: false, voice: false, eq: 'db' }, logs: [{ id: 'x1', date: '2026-12-10', kind: 'court', title: 'keep me', min: 60 }] };
const idbStore = { state: JSON.stringify(good) };
function mockIDB(w) {
  const req = (fn) => { const r = {}; setTimeout(() => { r.result = fn(); r.onsuccess && r.onsuccess(); }, 5); return r; };
  const db = { transaction: () => ({ objectStore: () => ({ get: k => req(() => idbStore[k]), put: (v, k) => { idbStore[k] = v; } }) }) };
  w.indexedDB = { open: () => req(() => db) };
}
const vc = new VirtualConsole();
const dom = new JSDOM(html, { url: 'http://localhost:8765/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) { w.__BMT_NOW__ = '2026-12-15'; mockIDB(w); w.localStorage.setItem(KEY, '{"v":2,"set":{'); /* truncated/corrupt */
    w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
    w.matchMedia = () => ({ matches: true, addListener() {}, removeListener() {} }); w.scrollTo = () => {}; } });
setTimeout(() => {
  const w = dom.window;
  console.log('mirror state now has logs:', JSON.parse(idbStore.state).logs.length, '(was 1)');
  console.log('state-prev kept?', 'state-prev' in idbStore, '| damaged copy in LS?', !!w.localStorage.getItem(KEY + '-damaged'));
  console.log('restored into localStorage:', /keep me/.test(w.localStorage.getItem(KEY)));
  process.exit(0);
}, 2000);
