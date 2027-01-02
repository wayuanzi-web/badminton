/* ============================================================
   App 核心：狀態、儲存、小工具、圖示、球場圖、對話面板、聲音
   ============================================================ */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const now = () => (typeof window !== 'undefined' && window.__BMT_NOW__ && isYmd(window.__BMT_NOW__)) ? parseYmd(window.__BMT_NOW__) : new Date();
const todayStr = () => ymd(now());
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- 狀態與儲存 ---------- */
const KEY = 'badminton-handbook-v1';
const APP_VER = '2027-01-02 語音帶練版';           // 設定面板最下面顯示，用來確認手機上已經換成新版
const store = {
  ok: true,          // 這個環境能不能讀寫儲存空間
  empty: false,      // 讀得到，但裡面還沒有資料
  damaged: false,    // 讀得到，但內容壞掉、解析不了
  read() {
    let raw = null;
    try { raw = window.localStorage.getItem(KEY); this.ok = true; }
    catch (e) { this.ok = false; return null; }
    this.empty = raw === null || raw === '';
    if (this.empty) return null;
    try { return JSON.parse(raw); }
    catch (e) {
      this.damaged = true;
      try { window.localStorage.setItem(KEY + '-damaged', raw); } catch (e2) { /* 留不住就算了 */ }   // 內容壞掉：先留一份原文再重來
      return null;
    }
  },
  write(o) {
    try { window.localStorage.setItem(KEY, JSON.stringify(o)); this.ok = true; }
    catch (e) { this.ok = false; }
  }
};
function defaultStart() {
  const t = now(), d = dow(t);
  return ymd(d <= 2 ? mondayOf(t) : addDays(mondayOf(t), 7));     // 週一到週三從本週算起，其餘從下週一開始
}
function defaultState() {
  return {
    v: 2, setup: false,
    set: { level: 0, days: ['rest', 'court', 'rest', 'off', 'rest', 'court', 'rest'], start: defaultStart(), sys: 21, sound: true, voice: true, loud: false, kg: null, eq: 'none', kgs: [], gd: cleanGd(null) },
    day: {},        // day[日期][課表代碼] = { ck: { '段落-項目': 1 } }
    over: {},       // over[日期] = 當天改做的課表代碼
    logs: [],       // { id, date, kind, title, min, rpe, note, result, score, sid }
    tests: {},      // tests[檢測點][項目] = 數值
    arch: [],       // 前幾輪計畫的檢測數字
    sb: { names: cleanNames(null), mode: 'D', first: 0 },
    chk: {},        // chk[日期] = 練前自我檢查 { ill, pain, sleep, tired, res }
    screen: null,   // 健康自評 { at: 日期, yes: 答「是」的題數 }
    kgLog: {},      // kgLog[日期] = 體重
    vit: {},        // vit[日期] = 晨間數據 { hrv, rhr, sleep }
    lift: {},       // lift[日期] = 增肌訓練每組的紀錄 { eq, ex: [{ x, sets: [{ w, r, rir, ok }], pain }] }
    read: { safety: false, hyOff: false, hy1: false, sys15: false }
  };
}
/* 不管來源是儲存空間還是貼上的備份，一律逐欄清洗，型別不對就用預設值 */
function normalize(s) {
  const d = defaultState();
  if (!isObj(s)) return d;
  const st = isObj(s.set) ? s.set : {}, sb = isObj(s.sb) ? s.sb : {};
  const lvl = Number(st.level), kg = Number(st.kg);
  return {
    v: 2, setup: !!s.setup,
    set: {
      level: Number.isInteger(lvl) ? clamp(lvl, 0, 2) : d.set.level,
      days: (Array.isArray(st.days) && st.days.length === 7) ? st.days.map(k => (k === 'court' || k === 'off' || k === 'lift') ? k : 'rest') : d.set.days,
      start: isYmd(st.start) ? ymd(mondayOf(parseYmd(st.start))) : d.set.start,
      sys: Number(st.sys) === 15 ? 15 : 21,
      sound: st.sound !== false, voice: st.voice !== false, loud: st.loud === true, kgs: cleanKgs(st.kgs),
      kg: (isFinite(kg) && kg >= 30 && kg <= 200) ? kg : null,
      eq: HY_EQ_K.indexOf(st.eq) >= 0 ? st.eq : 'none',
      focus: Array.isArray(st.focus) ? st.focus.filter((g, i, a) => HY_FOCUS_OK.indexOf(g) >= 0 && a.indexOf(g) === i).slice(0, 2) : [],
      calf: st.calf === true,
      theme: st.theme === 'light' || st.theme === 'dark' ? st.theme : 'auto',
      goal: ['foot', 'skill', 'muscle', 'safe'].indexOf(st.goal) >= 0 ? st.goal : null,
      fs: [1, 1.15, 1.3].indexOf(Number(st.fs)) >= 0 ? Number(st.fs) : 1,
      gd: cleanGd(st.gd)
    },
    day: cleanDays(s.day), over: cleanOver(s.over), logs: cleanLogs(s.logs), tests: cleanTests(s.tests), arch: cleanArch(s.arch),
    sb: { names: cleanNames(sb.names), mode: sb.mode === 'S' ? 'S' : 'D', first: Number(sb.first) === 1 ? 1 : 0 },
    chk: cleanChk(s.chk), screen: cleanScreen(s.screen), read: cleanRead(s.read), lift: cleanLift(s.lift), kgLog: cleanKgLog(s.kgLog), vit: cleanVit(s.vit), bak: isYmd(s.bak) ? s.bak : null, nag: isYmd(s.nag) ? s.nag : null
  };
}
const firstRead = store.read();
const UNCHK = KEY + '-unchecked';
const unchecked = () => { try { return window.localStorage.getItem(UNCHK) === '1'; } catch (e) { return false; } };
const startedEmpty = store.ok && (store.empty || store.damaged || unchecked());   // 開啟時 localStorage 裡沒有可用的資料（空的或壞掉）
let S = normalize(firstRead);

/* ---------- 第二份備份（IndexedDB） ----------
   放在 GitHub Pages 這類主機上時，同一個帳號的其他網站和這個 App 共用同一個網域的 localStorage，
   別的網站一清，這裡的紀錄也跟著不見。所以每次存檔都在 IndexedDB 另放一份；
   開啟時如果 localStorage 是空的、而那裡有資料，就自動還原。只有獨立網頁版使用。 */
const mirror = {
  on: STANDALONE && typeof indexedDB !== 'undefined' && !!indexedDB,
  ready: false,                  // 開啟時的比對做完之前不寫入，免得把還沒讀到的那一份蓋掉
  db: null, timer: null,
  open() {
    return new Promise((ok, no) => {
      let rq;
      try { rq = indexedDB.open('badminton-handbook', 1); } catch (e) { no(e); return; }
      rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) { /* 已經有了 */ } };
      rq.onsuccess = () => ok(rq.result);
      rq.onerror = () => no(rq.error);
      rq.onblocked = () => no(new Error('blocked'));
    });
  },
  get(key) {
    return new Promise((ok, no) => {
      let rq;
      try { rq = this.db.transaction('kv').objectStore('kv').get(key || 'state'); } catch (e) { no(e); return; }
      rq.onsuccess = () => ok(rq.result);
      rq.onerror = () => no(rq.error);
    });
  },
  write(text, key) {
    try { this.db.transaction('kv', 'readwrite').objectStore('kv').put(text, key); } catch (e) { /* 寫不進去就算了，localStorage 那一份還在 */ }
  },
  put() { if (this.on && this.ready && this.db) { this.write(JSON.stringify(S), 'state'); this.write(store.ok ? '' : '1', 'ls-stale'); } },
  queue() { if (!this.on || !this.ready) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.put(), 300); },
  flush() { if (this.timer) { clearTimeout(this.timer); this.timer = null; this.put(); } }
};
const hasData = s => !!(s.setup || s.logs.length || s.arch.length || Object.keys(s.day).length || Object.keys(s.tests).length || Object.keys(s.over).length || Object.keys(s.chk).length || s.screen || Object.keys(s.lift).length || Object.keys(s.kgLog || {}).length || Object.keys(s.vit || {}).length);
let gameT = 0, gameTimer = null, fullWarned = false;
function save() {
  const was = store.ok;
  store.write(S); mirror.queue();
  if (!store.ok && was && !fullWarned) { fullWarned = true; setTimeout(() => toast('這台裝置的儲存空間滿了或不能寫入，請先到「紀錄」備份', null, 8000), 0); }
  const t = Date.now();                                             // 連續打字時，經驗值每 0.4 秒最多算一次
  if (t - gameT > 400) { gameT = t; gameTick(); }
  else { clearTimeout(gameTimer); gameTimer = setTimeout(() => { gameT = Date.now(); gameTick(); }, 400); }
}
/* 打字時不用每個字都存：停 0.6 秒再存；離開頁面前一定存 */
let saveSoonT = null;
function saveSoon() { clearTimeout(saveSoonT); saveSoonT = setTimeout(() => { saveSoonT = null; save(); }, 600); }
function saveFlush() { if (saveSoonT) { clearTimeout(saveSoonT); saveSoonT = null; save(); } }
try {
  window.addEventListener('pagehide', saveFlush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveFlush(); });
  document.addEventListener('focusout', saveFlush);
} catch (e) { /* 忽略 */ }
/* 第一次開啟就把預設值存下來，計畫開始日才不會隨著日子往後漂。有第二份備份可查時，先查過再存（mirrorStart） */
if (startedEmpty && !mirror.on) save();
/* 啟動時呼叫一次。onRestore：從第二份備份還原之後，讓畫面重畫 */
function mirrorStart(onRestore) {
  if (!mirror.on) return;
  let saved = false, stale = false;
  if (startedEmpty) try { window.localStorage.setItem(UNCHK, '1'); } catch (e) { /* 忽略 */ }
  const checked = () => { try { window.localStorage.removeItem(UNCHK); } catch (e) { /* 忽略 */ } mirror.ready = true; };
  const firstRun = () => { if (startedEmpty && !saved) { saved = true; store.write(S); } };
  const slow = setTimeout(firstRun, 1500);                           // 第二份遲遲讀不到：先照第一次使用處理
  mirror.open().then(db => { mirror.db = db; return mirror.get('ls-stale'); }).then(f => { stale = f === '1'; return mirror.get(); }).then(text => {
    clearTimeout(slow);
    let back = null;
    try { back = typeof text === 'string' && text ? normalize(JSON.parse(text)) : null; } catch (e) { back = null; }
    /* stale：上次存檔時 localStorage 已經寫不進去，第二份才是最新的。記號萬一沒清掉，也不拿比較少的那一份來蓋 */
    const newer = stale && back && back.logs.length >= S.logs.length;
    if ((startedEmpty || newer) && back && hasData(back)) {
      if (newer || !hasData(S)) { S = back; saved = true; store.write(S); checked(); mirror.put(); onRestore(); return; }
      mirror.write(text, 'state-prev');                              // 使用者已經動手了：舊的那一份另外留著，不直接蓋掉
    }
    firstRun();
    checked();
    if (!startedEmpty || hasData(S)) mirror.put();                    // 沒有可用的資料時不蓋掉第二份，等使用者真的存了東西再寫
  }).catch(() => { clearTimeout(slow); mirror.on = false; firstRun(); });
}

const UI = { tab: 'today', menuSeg: 'menus', menuWhere: 'all', exCat: 'all', exQ: '', learn: null, planWeek: null, chartTable: false, hintOff: false, instOff: false };

/* ---------- 圖示 ---------- */
const IC = {
  shuttle: '<path d="M9.3 16 6 5.6M14.7 16 18 5.6M12 16V4.4M6 5.6c2-1.1 4-1.7 6-1.7s4 .6 6 1.7M7.5 10.4c1.5-.7 3-1 4.5-1s3 .3 4.5 1"/><path d="M8.6 16h6.8v1.7a3.4 3.4 0 0 1-6.8 0z" fill="currentColor"/>',
  today: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/><rect x="8" y="13" width="3.6" height="3.6" rx=".6" fill="currentColor" stroke="none"/>',
  plan: '<path d="M6 21V4M6 4.5h11l-2.2 3.75L17 12H6"/>',
  menu: '<path d="M9 6h11M9 12h11M9 18h11M4 6h1.5M4 12h1.5M4 18h1.5"/>',
  learn: '<path d="M12 6.5C10.5 5 8 4.5 4.5 4.5v13c3.5 0 6 .5 7.5 2 1.5-1.5 4-2 7.5-2v-13c-3.5 0-6 .5-7.5 2zM12 6.5v13"/>',
  log: '<path d="M5 20v-8M12 20V5M19 20v-5" stroke-width="2.6"/>',
  set: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  timer: '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V9.5M9.5 3h5M12 3v3.5"/>',
  steps: '<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M5 11h14M12 11v9.5"/><circle cx="8.5" cy="7.200" r="1.700" fill="currentColor" stroke="none"/>',
  score: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14M7.5 9.5v5M15 9.5h2.5V12H15v2.5h2.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  ext: '<path d="M14 5h5v5M19 5l-8 8M11 7H6.5A1.5 1.5 0 0 0 5 8.5v9A1.5 1.5 0 0 0 6.5 19h9a1.5 1.5 0 0 0 1.5-1.5V13"/>',
  undo: '<path d="M4 8h10a5.5 5.5 0 0 1 0 11H8M4 8l4-4M4 8l4 4"/>',
  swap: '<path d="M7 4 3.5 7.5 7 11M3.5 7.5h13M17 13l3.5 3.5L17 20M20.5 16.5h-13"/>',
  lift: '<path d="M7 12h10M4.5 8.5v7M19.5 8.5v7"/><rect x="5.5" y="7" width="2.5" height="10" rx="1"/><rect x="16" y="7" width="2.5" height="10" rx="1"/>'
};
function icon(name, cls) {
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + IC[name] + '</svg>';
}

/* ---------- 球場圖 ---------- */
/* 主視覺背景：整面球場的界線，單位為公分 */
function heroLines() {
  return '<svg class="hero-lines" viewBox="0 0 1340 610" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4">' +
    '<rect x="2.5" y="2.5" width="1335" height="605"/><path d="M0 46h1340M0 564h1340M472 0v610M868 0v610M76 0v610M1264 0v610M0 305h472M868 305h472"/>' +
    '<path d="M670 -10v630" stroke-width="8"/></svg>';
}
/* 知識：球場尺寸圖（直式，1 單位 = 2 公分） */
function courtDiagram() {
  const ox = 44, oy = 40, W = 305, H = 670, s = 23, ss = 99, ls = 38, cx = ox + W / 2, ny = oy + H / 2;
  const dimV = (x, y1, y2, txt) => '<path class="dg-dim" d="M' + (x - 4) + ' ' + y1 + 'h8M' + (x - 4) + ' ' + y2 + 'h8M' + x + ' ' + y1 + 'V' + y2 + '"/>' +
    '<text class="dg-num" text-anchor="middle" transform="translate(' + (x + 15) + ' ' + ((y1 + y2) / 2) + ') rotate(90)">' + txt + '</text>';
  const dimH = (y, x1, x2, txt, below) => '<path class="dg-dim" d="M' + x1 + ' ' + (y - 4) + 'v8M' + x2 + ' ' + (y - 4) + 'v8M' + x1 + ' ' + y + 'H' + x2 + '"/>' +
    '<text class="dg-num" text-anchor="middle" x="' + ((x1 + x2) / 2) + '" y="' + (below ? y + 18 : y - 8) + '">' + txt + '</text>';
  return '<figure class="fig"><svg class="dg" viewBox="0 0 430 760" role="img" aria-label="羽球場尺寸圖：全長 13.40 公尺，雙打寬 6.10 公尺，單打寬 5.18 公尺，前發球線距網 1.98 公尺，雙打後發球線距底線 0.76 公尺" data-w="430">' +
    '<rect class="dg-bg" x="' + ox + '" y="' + oy + '" width="' + W + '" height="' + H + '"/>' +
    '<rect class="dg-line" x="' + ox + '" y="' + oy + '" width="' + W + '" height="' + H + '"/>' +
    '<path class="dg-line" d="M' + (ox + s) + ' ' + oy + 'v' + H + 'M' + (ox + W - s) + ' ' + oy + 'v' + H +
      'M' + ox + ' ' + (oy + ls) + 'h' + W + 'M' + ox + ' ' + (oy + H - ls) + 'h' + W +
      'M' + ox + ' ' + (ny - ss) + 'h' + W + 'M' + ox + ' ' + (ny + ss) + 'h' + W +
      'M' + cx + ' ' + oy + 'v' + (H / 2 - ss) + 'M' + cx + ' ' + (ny + ss) + 'v' + (H / 2 - ss) + '"/>' +
    '<path class="dg-net" d="M' + (ox - 8) + ' ' + ny + 'h' + (W + 16) + '"/>' +
    '<text class="dg-txt" x="' + (ox + 30) + '" y="' + (oy + 16) + '">底線</text>' +
    '<text class="dg-txt" x="' + (ox + 30) + '" y="' + (oy + ls + 16) + '">雙打後發球線</text>' +
    '<text class="dg-txt" x="' + (ox + 30) + '" y="' + (ny - ss - 7) + '">前發球線</text>' +
    '<text class="dg-txt" x="' + (ox + W - 30) + '" y="' + (ny - 8) + '" text-anchor="end">球網</text>' +
    '<text class="dg-txt" x="' + (cx + 7) + '" y="' + (oy + 150) + '">中線</text>' +
    '<text class="dg-txt" x="' + (ox + 30) + '" y="' + (ny + ss + 18) + '">前發球線</text>' +
    '<text class="dg-txt" text-anchor="middle" transform="translate(' + (ox + s + 15) + ' ' + (ny + ss + 130) + ') rotate(-90)">單打邊線</text>' +
    '<text class="dg-txt" text-anchor="middle" transform="translate(' + (ox - 8) + ' ' + (ny + ss + 130) + ') rotate(-90)">雙打邊線</text>' +
    dimH(oy - 18, ox, ox + W, '6.10 m') +
    dimH(oy + H + 14, ox + s, ox + W - s, '5.18 m', true) +
    dimV(ox + W + 16, oy, oy + ls, '0.76') +
    dimV(ox + W + 16, oy + ls, ny - ss, '3.96') +
    dimV(ox + W + 16, ny - ss, ny, '1.98') +
    dimV(ox + W + 52, oy, oy + H, '13.40 m') +
    '</svg><figcaption>羽球場尺寸，單位為公尺。球網在網柱處高 1.55、中央高 1.524。</figcaption></figure>';
}
/* 知識：單打與雙打的發球區（半場，球網在上，1 單位 = 2.5 公分） */
function serviceDiagram() {
  const one = (dbl) => {
    const ox = 12, oy = 30, W = 244, H = 268, s = 18.4, ss = 79.2, ls = 30.4, cx = ox + W / 2;
    const zx = cx, zy = oy + ss, zw = dbl ? W / 2 : W / 2 - s, zh = dbl ? H - ss - ls : H - ss;
    return '<figure class="fig"><svg class="dg" viewBox="0 0 268 312" role="img" aria-label="' + (dbl ? '雙打發球區：短而寬，從前發球線到雙打後發球線、中線到雙打邊線' : '單打發球區：長而窄，從前發球線到底線、中線到單打邊線') + '">' +
      '<rect class="dg-bg" x="' + ox + '" y="' + oy + '" width="' + W + '" height="' + H + '"/>' +
      '<rect class="dg-zone-on" x="' + zx + '" y="' + zy + '" width="' + zw + '" height="' + zh + '"/>' +
      '<path class="dg-line" d="M' + ox + ' ' + oy + 'v' + H + 'h' + W + 'v-' + H +
        'M' + (ox + s) + ' ' + oy + 'v' + H + 'M' + (ox + W - s) + ' ' + oy + 'v' + H +
        'M' + ox + ' ' + (oy + ss) + 'h' + W + 'M' + ox + ' ' + (oy + H - ls) + 'h' + W + 'M' + cx + ' ' + (oy + ss) + 'v' + (H - ss) + '"/>' +
      '<path class="dg-net" d="M' + (ox - 6) + ' ' + oy + 'h' + (W + 12) + '"/>' +
      '<text class="dg-txt" x="' + cx + '" y="' + (oy - 10) + '" text-anchor="middle">球網</text>' +
      '<text class="dg-txt dg-strong" x="' + (zx + zw / 2) + '" y="' + (zy + zh / 2 + 5) + '" text-anchor="middle">右發球區</text>' +
      '<text class="dg-txt" x="' + (ox + (dbl ? W / 4 : s + (W / 2 - s) / 2)) + '" y="' + (zy + zh / 2 + 5) + '" text-anchor="middle">左發球區</text>' +
      '</svg><figcaption>' + (dbl ? '雙打：短而寬' : '單打：長而窄') + '</figcaption></figure>';
  };
  return '<div class="fig-pair">' + one(false) + one(true) + '</div>';
}
const TBL_WRAP = '<div class="tbl-wrap" tabindex="0" role="group" aria-label="表格">';      // 窄螢幕時可以左右捲，要能用鍵盤聚焦
function learnHTML(html) {
  return html
    .replace('{{court}}', courtDiagram())
    .replace('{{svc}}', serviceDiagram())
    .replace(/\{\{yt:([^|}]+)\|([^}]+)\}\}/g, (m, q, label) => ytLink(q, label))
    .replace(/<(\/?)h3>/g, '<$1h2>')                                   // 文章放在頁面標題（h1）底下，段落標題用 h2
    .replace(/<div class="tbl-wrap">/g, TBL_WRAP);
}
function ytLink(q, label) {
  return '<a class="link" href="https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '" target="_blank" rel="noopener">' + esc(label) + '</a>';
}

/* ---------- 對話面板 ---------- */
function lockScroll() { document.documentElement.classList.toggle('lock', !!document.querySelector('dialog[open]')); }
/* 整塊重繪之後，把鍵盤焦點放回同一顆按鈕或輸入框 */
const FOCUS_ATTRS = ['data-act', 'data-tab', 'data-v', 'data-i', 'data-f', 'data-d', 'data-side', 'data-w', 'data-k', 'data-id', 'data-sid', 'data-x', 'data-ck', 'data-n', 'data-up'];
const attrEsc = v => String(v).replace(/["\\]/g, '\\$&');
function focusKey(root) {
  const el = document.activeElement;
  if (!el || el === document.body || !el.getAttribute || (root && !root.contains(el))) return null;
  if (el.id) return '[id="' + attrEsc(el.id) + '"]';
  let sel = '';
  FOCUS_ATTRS.forEach(a => { if (el.hasAttribute(a)) sel += '[' + a + '="' + attrEsc(el.getAttribute(a)) + '"]'; });
  return sel || null;
}
function refocus(root, key) {
  if (!key) return;
  let el = null;
  try { el = (root || document).querySelector(key); } catch (e) { el = null; }
  if (el && el.focus && !el.disabled) { try { el.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ } }
}
function openSheet(o) {
  const d = document.createElement('dialog');
  d.className = 'sheet' + (o.cls ? ' ' + o.cls : '');
  d.setAttribute('aria-label', o.label || o.title);
  d.innerHTML = '<div class="sheet-in"><header class="sheet-h"><h2>' + esc(o.title) + '</h2>' +
    '<button class="icon-btn" type="button" data-act="close" aria-label="關閉">' + icon('x') + '</button></header>' +
    '<div class="sheet-b">' + (o.body || '') + '</div>' + (o.foot ? '<footer class="sheet-f">' + o.foot + '</footer>' : '') + '</div>';
  document.body.appendChild(d);
  d.addEventListener('close', () => {
    if (o.onClose) o.onClose(); d.remove(); lockScroll();
    if (d._hist && !d._popped) { HIST_SKIP++; try { window.history.back(); } catch (e) { HIST_SKIP--; } }   // 用按鈕關掉：把多出來的那一步歷史退掉
  });
  let downOutside = false;                         // 在面板外按下、也在面板外放開，才算點背景關閉
  d.addEventListener('pointerdown', e => { downOutside = e.target === d; });
  d.addEventListener('click', e => { if (e.target === d && downOutside) d.close(); downOutside = false; });
  try { d.showModal(); } catch (e) { d.setAttribute('open', ''); }
  try { d._hid = ++SHEET_ID; window.history.pushState({ bmtSheet: d._hid }, ''); d._hist = 1; d._hash = window.location.hash; } catch (e) { /* 預覽環境可能不允許 */ }
  lockScroll();
  if (o.onOpen) o.onOpen(d);
  return d;
}
/* 手機的返回手勢：先關掉最上面的面板，不要直接離開 App */
let HIST_SKIP = 0, SHEET_ID = 0;
try {
  window.addEventListener('popstate', () => {
    if (HIST_SKIP > 0) {
      HIST_SKIP--;
      /* 關面板會退回打開它之前的網址；這時如果已經換到別的分頁（例如按了「今天做這份」），把網址改成現在的分頁，不要被拉回去 */
      const h = window.location.hash;
      if (h && h !== '#' + UI.tab) { try { window.history.replaceState(window.history.state, '', '#' + UI.tab); } catch (e) { /* 忽略 */ } }
      return;
    }
    const ds = $$('dialog.sheet[open]'), top = ds[ds.length - 1];
    const st = window.history.state;
    if (st && st.bmtSheet === (top && top._hid)) return;                 // 還停在最上面這個面板的那一步：不是返回
    if (top && top._hist && window.location.hash === top._hash) { top._popped = 1; top.close(); }   // 網址的 # 變了是換分頁，不是返回
    else if (!top && UI.learn && !(st && st.bmtLearn)) { UI.learn = null; if (UI.tab === 'learn') render(); }   // 在文章裡按返回：回到主題列表
  });
} catch (e) { /* 忽略 */ }
const FS_OK = [1, 1.15, 1.3];
function applyTheme() {
  const t = S.set.theme;
  try { document.documentElement.style.setProperty('--fs', String(S.set.fs || 1)); } catch (e) { /* 忽略 */ }
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
}
function closeSheet(el) { const d = el && el.closest ? el.closest('dialog') : el; if (d && d.open) d.close(); else if (d) d.remove(); }
function closeAllSheets() { $$('dialog.sheet').forEach(d => { if (d.open) d.close(); else d.remove(); }); }
function setSheetBody(d, html) {
  const b = $('.sheet-b', d); if (!b) return;
  const key = focusKey(b);
  b.innerHTML = html;
  refocus(b, key);
}

let toastTimer = null;
function toast(msg, act, ms) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); }
  const open = $$('dialog[open]');
  (open.length ? open[open.length - 1] : document.body).appendChild(t);     // 面板開著時要放進面板，才不會被蓋住
  t.textContent = msg; t.hidden = false;
  if (act) {                                                                  // 可以反悔的動作：附一個按鈕，多留幾秒
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'toast-btn'; b.setAttribute('data-act', act.act); b.textContent = act.label;
    t.appendChild(b);
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms || (act ? 6000 : 2600));
}

/* ---------- 聲音、語音、螢幕恆亮 ---------- */
let AC = null, acLoud = false, audT = null, loudForce = false;
/* iPhone 開靜音時，網頁的提示音和語音預設都不會響。使用者選了「靜音也要響」，訓練時就：
   1. 把這個頁面的聲音類型改成播放（跟聽音樂一樣，正在放的音樂可能會停）
   2. 用 <audio> 循環放一段無聲的聲音，讓系統真的切到播放
   3. 改類型之前就開好的音訊環境不一定會跟著變，所以重開一個
   用完還原 */
const wantLoud = () => !!(S.set.loud || loudForce);
let silEl = null;
/* 做一段 8 位元單聲道的 WAV：f(秒) 回傳 -1 到 1 */
function wavUri(sec, f) {
  const r = 8000, n = Math.round(sec * r), le = (v, k) => { let o = ''; for (let i = 0; i < k; i++) o += String.fromCharCode((v >> (8 * i)) & 255); return o; };
  let d = ''; for (let i = 0; i < n; i++) d += String.fromCharCode(Math.max(0, Math.min(255, Math.round(128 + 110 * f(i / r)))));
  return 'data:audio/wav;base64,' + window.btoa('RIFF' + le(36 + n, 4) + 'WAVEfmt ' + le(16, 4) + le(1, 2) + le(1, 2) + le(r, 4) + le(r, 4) + le(1, 2) + le(8, 2) + 'data' + le(n, 4) + d);
}
function silPlay() {
  try {
    if (!silEl) { silEl = document.createElement('audio'); silEl.loop = true; silEl.setAttribute('playsinline', ''); silEl.src = wavUri(0.5, () => 0); }
    silEl.muted = false;
    if (silEl.paused !== false) { const p = silEl.play(); if (p && p.catch) p.catch(() => {}); }
  } catch (e) { /* 播不出來就照原本的方式 */ }
}
function silStop() { try { if (silEl && !silEl.paused) silEl.pause(); } catch (e) { /* 忽略 */ } }
function audioLoud(on, noSil) {
  clearTimeout(audT);
  const loud = on && wantLoud();
  try { const a = navigator.audioSession; if (a) { const t = loud ? 'playback' : 'auto'; if (a.type !== t) a.type = t; } } catch (e) { /* 不支援就照原本的方式 */ }
  if (loud && isIOS() && !noSil) silPlay(); else silStop();
}
const audioRest = () => { clearTimeout(audT); audT = setTimeout(() => audioLoud(false), 3000); };
function audioUse() { audioLoud(true); if (!wakeWant) audioRest(); }
function audioCtx() {
  audioUse();
  if (AC && wantLoud() && !acLoud) { try { AC.close(); } catch (e) { /* 忽略 */ } AC = null; }
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); acLoud = wantLoud(); } catch (e) { AC = null; } }
  clipArm();
  if (AC && AC.state !== 'running' && AC.state !== 'closed') { try { AC.resume(); } catch (e) { /* 忽略 */ } }
  return AC;
}
/* ---------- 用 <audio> 播錄好的聲音 ----------
   iPhone 開靜音時，只有這種播法聽得到（2026-12-30 在 iOS 18.7 實測；手機的語音和音訊環境的提示音都不行）。
   播放器要在使用者按下去的當下先播過一次，之後才能由程式開始播，所以重複用同一組播放器 */
const CLIP = { v: null, tones: [], n: 0, armed: false, arming: false, url: {}, bad: {}, wav: {}, id: 0, ok: 0, last: '', ids: null };
const clipOK = () => typeof window.Audio === 'function' && typeof window.btoa === 'function';
const clipSil = () => CLIP.wav.sil || (CLIP.wav.sil = wavUri(0.05, () => 0));
function clipArm() {
  if (CLIP.armed || CLIP.arming || !clipOK()) return;
  try {
    if (!CLIP.v) { const mk = () => { const a = document.createElement('audio'); a.setAttribute('playsinline', ''); a.preload = 'auto'; return a; }; CLIP.v = mk(); CLIP.tones = [mk(), mk(), mk()]; }
    CLIP.arming = true;
    /* 正在播的不要動它。馬上被真的聲音蓋過去（AbortError）也算成功，手機已經允許了 */
    const ps = [CLIP.v].concat(CLIP.tones).filter(a => a.paused !== false).map(a => { a.src = clipSil(); const p = a.play(); return p && p.then ? p.then(() => true, e => !!e && e.name === 'AbortError') : true; });
    Promise.all(ps).then(r => { CLIP.armed = r.every(Boolean); CLIP.arming = false; });
  } catch (e) { CLIP.arming = false; }
}
/* 提示音：把同樣的音做成一小段聲音檔，三個播放器輪流播，前一聲還沒完也不會被切掉 */
function clipTone(freq, ms, vol) {
  try {
    if (!CLIP.v) return false;
    const k = freq + '_' + ms + '_' + vol, d = ms / 1000;
    if (!CLIP.wav[k]) CLIP.wav[k] = wavUri(d + 0.03, t => vol * (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * freq * t)) * Math.min(1, t / 0.012) * (t < d ? Math.pow(0.002, t / d) : 0));
    const a = CLIP.tones[CLIP.n++ % CLIP.tones.length];
    a.src = CLIP.wav[k]; const p = a.play(); if (p && p.catch) p.catch(() => {});
    return true;
  } catch (e) { return false; }
}
const clipId = text => {
  if (!VOICE.ids || !clipOK() || !onWeb()) return '';
  if (!CLIP.ids) { CLIP.ids = {}; VOICE.ids.split(',').forEach(i => { CLIP.ids[i] = 1; }); }
  const id = voiceId(text); return CLIP.ids[id] && !CLIP.bad[id] ? id : '';
};
const clipPath = id => 'voice/' + VOICE.ver + '/' + id + '.mp3';
/* 開始前先把這一堂的句子抓下來：說的時候不會慢半拍，之後沒有網路也能用（離線程式會存起來） */
function clipLoad(texts) {
  if (typeof fetch !== 'function' || !window.URL || !window.URL.createObjectURL) return;
  Array.from(new Set(texts.reduce((a, t) => a.concat(clipId(t) ? clipId(t) : gdSents(t).map(clipId)), []))).filter(id => id && !CLIP.url[id]).forEach(id => {
    fetch(clipPath(id)).then(r => (r.ok ? r.blob() : null)).then(b => { if (b) CLIP.url[id] = window.URL.createObjectURL(b); }).catch(() => {});
  });
}
function clipStop() { CLIP.id++; try { if (CLIP.v && !CLIP.v.paused) CLIP.v.pause(); } catch (e) { /* 忽略 */ } }
/* 播一句。播不出來就把這個檔案記成壞的，交給 onLost（改用手機的語音，再不行用提示音） */
function clipSay(id, onLost, onEnd) {
  clipArm(); const a = CLIP.v; if (!a) return false;
  const n = ++CLIP.id; let on = false, over = false;
  const lost = why => { if (over || n !== CLIP.id) return; over = true; CLIP.last = why; CLIP.bad[id] = 1; clipStop(); onLost(); };
  a.onplaying = () => { if (n === CLIP.id && !on) { on = true; CLIP.ok++; } };
  a.onended = () => { if (over || n !== CLIP.id) return; over = true; if (onEnd) onEnd(); };
  a.onerror = () => lost('load');
  try {
    a.src = CLIP.url[id] || clipPath(id);
    const p = a.play(); if (p && p.catch) p.catch(e => { if (!e || e.name !== 'AbortError') lost((e && e.name) || 'play'); });
  } catch (e) { return false; }
  setTimeout(() => { if (!on) lost('no-start'); }, 2500);
  return true;
}
function beep(freq, ms, vol) {
  if (!S.set.sound) return;
  if (isIOS() && wantLoud()) { audioUse(); clipArm(); if (clipTone(freq || 880, ms || 140, vol || 0.5)) return; }
  const ac = audioCtx(); if (!ac) return;
  try {
    const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime, dur = (ms || 140) / 1000;
    o.type = 'triangle'; o.frequency.value = freq || 880;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.5, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.03);
  } catch (e) { /* 忽略 */ }
}
function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* 忽略 */ } }
const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
/* 有語音功能不代表有語音可用（有些瀏覽器沒有安裝任何語音） */
/* 只用中文語音：只有英文語音的裝置會把中文唸成怪聲，這時改用提示音。台灣腔優先，其次香港、其他中文 */
function zhVoice() {
  try {
    if (!canSpeak()) return null;
    const lg = v => String(v.lang || '').replace('_', '-').toLowerCase();
    const pick = vs => vs.find(v => lg(v) === 'zh-tw') || vs.find(v => /^zh-(hant|hk|mo)/.test(lg(v))) || vs.find(v => /^(zh|cmn)\b/.test(lg(v)));
    const all = window.speechSynthesis.getVoices();
    return pick(all.filter(v => v.localService !== false)) || pick(all) || null;      // 先用裝置上的語音（離線也能說），沒有才用瀏覽器的線上語音
  } catch (e) { return null; }
}
function hasVoice() { return !!zhVoice(); }
/* 回傳 false 表示沒有說出口，呼叫端要自己用提示音補上。
   iPhone 上「剛取消就馬上說」可能整句不見，所以沒有在說話時不取消，有在說話時取消後隔一下再說；
   1.8 秒還沒開始說，就換手機預設的中文語音再試一次；連續兩句都說不出來，這次就不再試，改用提示音 */
const SPK = { id: 0, u: null, bad: 0, ok: 0, last: '', cx: 0 };
function speakCancel() { try { if (canSpeak()) { window.speechSynthesis.cancel(); SPK.cx = Date.now(); } } catch (e) { /* 忽略 */ } }
function speakStop() { seqN++; SPK.id++; clipStop(); speakCancel(); }
function speakReset() { SPK.bad = 0; SPK.ok = 0; SPK.last = ''; CLIP.bad = {}; CLIP.ok = 0; CLIP.last = ''; }
/* 一段話裡有幾句是分開錄的：一句接一句播，沒錄到的那一句用手機的語音補 */
let seqN = 0;
function speakSeq(list, onFail, onEnd) {
  const n = seqN; let i = 0, ok = 0;
  const go = () => {
    if (n !== seqN) return;
    if (i >= list.length) { if (ok) { if (onEnd) onEnd(); } else if (onFail) onFail(); return; }
    if (!speakOne(list[i++], go, () => { ok++; go(); })) go();
  };
  go(); return true;
}
function speak(text, onFail, onEnd) {
  seqN++;
  if (S.set.voice && !clipId(text)) { const q = gdSents(text); if (q.length > 1 && q.some(clipId)) return speakSeq(q, onFail, onEnd); }
  return speakOne(text, onFail, onEnd);
}
/* 有錄好的這一句就播錄好的，沒有才用手機的語音 */
function speakOne(text, onFail, onEnd) {
  const rec = S.set.voice ? clipId(text) : '';
  if (rec) {
    audioUse(); SPK.id++; if (canSpeak() && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) speakCancel();
    if (clipSay(rec, () => { if (!speakTTS(text, onFail, onEnd) && onFail) onFail(); }, onEnd)) return true;
  }
  clipStop();
  return speakTTS(text, onFail, onEnd);
}
function speakTTS(text, onFail, onEnd) {
  if (!S.set.voice || !hasVoice() || SPK.bad >= 2) return false;
  try {
    const ss = window.speechSynthesis, id = ++SPK.id;
    const lost = why => { if (id !== SPK.id) return; SPK.bad++; SPK.last = why; SPK.id++; speakCancel(); if (onFail) onFail(); };
    const say = plain => {
      if (id !== SPK.id) return;
      const u = new window.SpeechSynthesisUtterance(text), v = zhVoice();
      let on = false, over = false;
      const again = why => { if (over || id !== SPK.id) return; over = true; if (plain) lost(why); else { speakCancel(); setTimeout(() => say(true), 120); } };
      u.lang = !plain && v && v.lang ? v.lang : 'zh-TW'; if (v && !plain) u.voice = v; u.rate = 1.15;
      u.onstart = () => { on = true; SPK.bad = 0; SPK.ok++; };
      u.onend = () => { if (over) return; over = true; if (id === SPK.id) { SPK.bad = 0; if (onEnd) onEnd(); } };
      u.onerror = ev => { if (ev && (ev.error === 'interrupted' || ev.error === 'canceled')) return; again((ev && ev.error) || 'error'); };
      SPK.u = u;                                  // 留著參照，不然有些瀏覽器說到一半就把它清掉，不會回報說完了
      if (ss.paused && ss.resume) ss.resume();
      ss.speak(u);
      setTimeout(() => { if (!on && !over) again('no-start'); }, 1800);
    };
    audioUse();
    if (ss.speaking || ss.pending) speakCancel();
    const gap = 100 - (Date.now() - SPK.cx);
    if (gap > 0) setTimeout(() => say(false), gap); else say(false);
    return true;
  } catch (e) { return false; }
}
try { if (canSpeak()) window.speechSynthesis.getVoices(); } catch (e) { /* 先叫一次，讓瀏覽器開始載入語音清單 */ }

/* ---------- 裝到手機主畫面：只有獨立網頁版放上網址之後才有意義 ---------- */
const onWeb = () => { try { return STANDALONE && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'); } catch (e) { return false; } };
const inApp = () => { try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch (e) { return false; } };   // 已經是從主畫面開啟
const isIOS = () => { try { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); } catch (e) { return false; } };
const IOS_STEPS = '用 Safari 開這個網址，按分享鈕，選「加入主畫面」。';
/* LINE、Facebook、Instagram、微信的內建瀏覽器：不能加到主畫面，要先換到手機的瀏覽器 */
const inWebView = () => { try { return /\bLine\/|FBAN|FBAV|FB_IAB|Instagram|MicroMessenger/i.test(navigator.userAgent); } catch (e) { return false; } };
const WEBVIEW_STEPS = '這是 LINE 這類 App 的內建瀏覽器，不能加到主畫面。點右上角的選單，選「以預設瀏覽器開啟」，再從那裡安裝。';
/* 分享用的網址。openExternalBrowser=1 會讓 LINE 直接用手機的瀏覽器開啟連結 */
const shareUrl = () => { try { return window.location.origin + window.location.pathname + '?openExternalBrowser=1'; } catch (e) { return ''; } };

/* 沙盒環境可能不允許某些功能；先問過再用，避免在主控台留下錯誤 */
function allowed(feature) {
  try {
    const pp = document.permissionsPolicy || document.featurePolicy;
    return !(pp && pp.allowsFeature && !pp.allowsFeature(feature));
  } catch (e) { return true; }
}
let wake = null, wakeWant = false, wakeSeq = 0, wakeGot = null;      // wakeGot：null 不支援、false 沒拿到、true 拿到
function wakeReq() {
  const seq = ++wakeSeq;
  try {
    if (!navigator.wakeLock || !navigator.wakeLock.request || !allowed('screen-wake-lock')) return;
    wakeGot = false;
    navigator.wakeLock.request('screen').then(w => {
      wakeGot = true;
      if (seq !== wakeSeq || !wakeWant) { try { w.release(); } catch (e) { /* 忽略 */ } } else wake = w;   // 回來時已經不需要了，就立刻放掉
    }).catch(() => {});
  } catch (e) { /* 忽略 */ }
}
function wakeOn() { wakeWant = true; clearTimeout(audT); wakeReq(); }
function wakeOff() { wakeWant = false; audioRest(); wakeSeq++; try { if (wake) wake.release(); } catch (e) { /* 忽略 */ } wake = null; }

/* ---------- 好按的數字與日期輸入：用 − ＋ 和常用值，不必叫出鍵盤 ---------- */
/* id：輸入框的 id；o.step 每按一下加減多少；o.quick 常用值；o.max 上限 */
function numPickHTML(id, val, o) {
  const q = o.quick || [], st = o.step || 1;
  return (q.length ? '<div class="pick-q" role="group" aria-label="常用值">' + q.map(n => '<button type="button" data-act="numSet" data-for="' + id + '" data-v="' + n + '" aria-pressed="' + (+val === n) + '">' + n + '</button>').join('') + '</div>' : '') +
    '<div class="stepper big"><button type="button" data-act="numStep" data-for="' + id + '" data-d="-' + st + '" aria-label="減 ' + st + '">−</button>' +
    '<input class="num-in" id="' + id + '" type="number" inputmode="' + (o.dec ? 'decimal' : 'numeric') + '" min="0" max="' + (o.max || 600) + '" value="' + esc(val) + '">' +
    '<button type="button" data-act="numStep" data-for="' + id + '" data-d="' + st + '" aria-label="加 ' + st + '">＋</button></div>';
}
function numPickSync(inp) {
  const box = inp.closest('.field'); if (!box) return;
  $$('[data-act="numSet"]', box).forEach(b => b.setAttribute('aria-pressed', String(inp.value !== '' && +b.getAttribute('data-v') === +inp.value)));
}
function datePickHTML(id, val) {
  const t = todayStr(), y = ymd(addDays(now(), -1));
  return '<div class="pick-q date" role="group" aria-label="快速選日期"><button type="button" data-act="dateSet" data-for="' + id + '" data-v="' + t + '" aria-pressed="' + (val === t) + '">今天</button>' +
    '<button type="button" data-act="dateSet" data-for="' + id + '" data-v="' + y + '" aria-pressed="' + (val === y) + '">昨天</button></div>' +
    '<input class="inp" id="' + id + '" type="date" value="' + esc(val) + '">';
}
const pickIn = el => { const box = el.closest('.field') || el.closest('dialog') || document; return box.querySelector('#' + el.getAttribute('data-for')); };
if (typeof document !== 'undefined') document.addEventListener('input', e => { const t = e.target; if (t && t.classList && t.classList.contains('num-in')) numPickSync(t); });
const PICK_ACT = {
  numStep: el => {
    const i = pickIn(el); if (!i) return;
    const cur = parseFloat(i.value), max = +i.max || 600, d = +el.getAttribute('data-d') || 0;
    i.value = String(Math.max(0, Math.min(max, Math.round(((isFinite(cur) ? cur : 0) + d) * 2) / 2)));
    numPickSync(i);
  },
  numSet: el => {
    const i = pickIn(el); if (!i) return;
    i.value = el.getAttribute('data-v'); numPickSync(i);
  },
  dateSet: el => {
    const i = pickIn(el); if (!i) return;
    i.value = el.getAttribute('data-v');
    $$('[data-act="dateSet"]', el.parentNode).forEach(b => b.setAttribute('aria-pressed', String(b === el)));
  }
};
