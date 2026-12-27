/* ============================================================
   闖關的畫面：今日的段位卡、練前檢查、負荷提醒、健康自評、闖關面板
   ============================================================ */

/* ---------- 經驗值變化的提示 ---------- */
var GS = null;                                        // 上一次算出來的闖關狀態（用 var：app-core 第一次存檔時這裡還沒執行到）
/* silent：還原備份、清除資料之後重新對齊，不跳提示 */
function gameTick(silent) {
  let g;
  try { g = gameState(S, todayStr()); } catch (e) { return; }
  const prev = GS; GS = g;
  if (silent || !prev) return;
  const df = gameDiff(prev, g);
  if (df.xp <= 0) return;
  const parts = ['+' + df.xp + ' 經驗值'];
  if (df.up) parts.push('升到第 ' + df.up.lv + ' 段：' + df.up.n);
  df.badges.forEach(b => parts.push('新徽章：' + b.n));
  df.quests.forEach(q => parts.push('任務完成：' + q.n));
  setTimeout(() => {                                    // 讓呼叫端自己的提示先出來，再接在後面
    const t = $('#toast'), cur = t && !t.hidden ? t.textContent : '';
    toast((cur ? cur + '。' : '') + parts.join('。'));
    if (df.up || df.badges.length) { beep(988, 120, 0.35); setTimeout(() => beep(1319, 180, 0.35), 130); }
  }, 0);
}

/* ---------- 今日：段位卡 ---------- */
function gameCardHTML() {
  const g = GS || gameState(S, todayStr()), r = g.rank;
  const nextLine = r.next ? '再 ' + (r.next - r.xp) + ' 分升到「' + r.nextN + '」' : '已經是最高段位';
  const q = g.quests.find(x => !x.done);
  return '<button class="gcard" type="button" data-act="game" aria-label="闖關：第 ' + r.lv + ' 段 ' + r.n + '，' + r.xp + ' 經驗值，' + nextLine + '">' +
    '<span class="g-lv"><b>' + r.lv + '</b><small>段</small></span>' +
    '<span class="g-m"><b>' + esc(r.n) + '</b>' +
      '<span class="xpbar" aria-hidden="true"><i style="width:' + r.pct + '%"></i></span>' +
      '<span class="small">' + r.xp + ' 分，' + nextLine + '</span>' +
      (q ? '<span class="small g-q">新手任務 ' + (g.quests.length - g.questLeft) + '/' + g.quests.length + '：' + esc(q.n) + '</span>'
         : '<span class="small g-q">徽章 ' + g.badgeN + '/' + g.badges.length + '</span>') +
    '</span><span class="row-chev">' + icon('chev') + '</span></button>';
}

/* ---------- 今日：負荷提醒、健康自評提醒 ---------- */
function alertsHTML(ti) {
  let html = '';
  const al = loadAlert(S.logs, todayStr());
  const plan = ti && ti.sess && !sessLog(ti.ds, ti.sid) ? (ti.sid === HY_SID ? hyMinutes(Object.values(hyRows(ti))) : sessionMinutes(ti.sess, S.set.level, ti.f)) : 0;
  const lg = al && (al.k === 'spike' || al.k === 'back') ? null : longAlert(S.logs, todayStr(), plan);
  if (lg) html += '<div class="note-box warn" role="status"><div><b>' + esc(lg.n) + '</b><span>' + esc(lg.d) + '</span></div></div>';
  if (al) html += '<div class="note-box warn" role="status"><div><b>' + esc(al.n) + '</b><span>' + esc(al.d) + '</span></div></div>';
  if (S.screen && S.screen.red) {
    html += '<div class="note-box warn" role="status"><div><b>先看醫師，再開始訓練</b><span>' + esc(SCREEN_RED_TXT) + '</span>' +
      '<div class="btn-row"><button class="btn sm" type="button" data-act="screenOk">醫師同意我運動了</button><button class="btn sm ghost" type="button" data-act="screen">重新作答</button></div></div></div>';
  } else if (S.screen && S.screen.yes > 0) {
    html += '<div class="note-box warn"><div><b>健康自評有 ' + S.screen.yes + ' 題答「是」</b><span>開始高強度訓練前，先請醫師評估，告訴他你要做的訓練。評估之前用入門程度，自覺強度保持在 5 分以下。</span>' +
      '<div><button class="btn sm ghost" type="button" data-act="screen">重新作答</button></div></div></div>';
  }
  return html;
}

/* ---------- 今日：練前檢查 ---------- */
const RES_CLS = { go: '', easy: '', recover: ' warn', rest: ' warn' };
function readyHTML(ti) {
  if (!ti.sess || sessLog(ti.ds, ti.sid) || (S.screen && S.screen.red)) return '';      // 還沒看醫師：不問今天練多少
  if (!ti.chk) {
    return '<div class="note-box ready"><div><b>練之前，30 秒自我檢查</b><span>回答 4 個問題：有沒有生病、哪裡痛、睡得好不好、累不累。App 會告訴你今天照練、練輕量版，還是休息。</span>' +
      '<div class="btn-row"><button class="btn sm" type="button" data-act="check">開始檢查</button>' + (Object.keys(S.vit).length ? '' : '<button class="btn sm quiet" type="button" data-act="vit">加上睡眠和心率</button>') + '</div></div></div>';
  }
  const r = READY[ti.chk.res];
  return '<div class="note-box' + RES_CLS[ti.chk.res] + '"><div><b>今日檢查：' + esc(r.n) + '</b><span>' + esc(r.d) + '</span>' +
    '<div class="btn-row">' + (ti.chk.res === 'recover' && ti.sid !== 'm_recover' ? '<button class="btn sm" type="button" data-act="do" data-sid="m_recover">改做恢復伸展</button>' : '') +
    '<button class="btn sm ghost" type="button" data-act="check">重新檢查</button></div></div></div>';
}

/* ---------- 晨間數據：從 Apple 健康複製過來或自己填，只跟自己的平常值比 ---------- */
const VIT_LBL = { hrv: ['心率變異', '毫秒'], rhr: ['靜止心率', '下／分'], sleep: ['睡眠', '小時'] };
function vitHTML(ti) {
  if (!Object.keys(S.vit).length) return '';
  const v = own(S.vit, ti.ds) ? S.vit[ti.ds] : null;
  if (!v) return '<div class="note-box ready"><div><b>今早的身體數據</b><span>執行捷徑之後按「貼上」，或自己填。</span><div class="btn-row"><button class="btn sm" type="button" data-act="vitPaste">貼上今早數據</button><button class="btn sm ghost" type="button" data-act="vit">自己填</button></div></div></div>';
  const c = vitCheck(S.vit, ti.ds), line = Object.keys(VIT_LBL).filter(k => v[k] != null).map(k => VIT_LBL[k][0] + ' ' + v[k] + ' ' + VIT_LBL[k][1]).join('、');
  const easyOk = c.easy && ti.sess && !sessLog(ti.ds, ti.sid) && (!ti.chk || ti.chk.res === 'go');
  const txt = c.flags.length ? c.flags.join('；') + '。' + (c.easy ? '兩項以上比平常差，今天建議練輕量版。' : '只有一項，照課表練，覺得累就提早收。')
    : c.need ? '再記 ' + c.need + ' 天，就能和你自己的平常值比。' : '和你的平常值差不多，照課表練。';
  return '<div class="note-box' + (c.easy ? ' warn' : ' ready') + '"><div><b>今早：' + esc(line) + '</b><span>' + esc(txt) + '</span><div class="btn-row">' +
    (easyOk ? '<button class="btn sm" type="button" data-act="vitEasy">今天練輕量版</button>' : '') + '<button class="btn sm ghost" type="button" data-act="vit">修改</button></div></div></div>';
}
function openVit(pre) {
  const ds = todayStr(), v = Object.assign({}, own(S.vit, ds) ? S.vit[ds] : {}, pre || {});
  const d = openSheet({ title: '今早的身體數據', body: '<div class="form"><div class="field"><button class="btn sm ghost" type="button" data-act="vitPaste">從剪貼板貼上</button></div>' +
    Object.keys(VIT_LBL).map(k => '<div class="field"><label for="vit-' + k + '">' + VIT_LBL[k][0] + '（' + VIT_LBL[k][1] + '）</label><input class="inp" id="vit-' + k + '" type="number" inputmode="decimal" step="0.1" value="' + esc(v[k] == null ? '' : v[k]) + '" placeholder="' + { hrv: '例如 45', rhr: '例如 55', sleep: '例如 7' }[k] + '"></div>').join('') +
    '<p class="small muted">有哪個填哪個。心率變異和靜止心率要記滿 7 天，才會和你自己的平常值比。數據只存在這台手機，只用來建議練多練少，不能判斷有沒有生病。</p>' +
    '<details class="field credits"><summary class="lbl">用 iPhone「捷徑」自動複製（設定一次）</summary><ol class="small vit-steps"><li>打開「捷徑」，按右上角的＋新增一個捷徑。</li><li>加入「尋找健康樣本」：類型選「心率變異性」，照開始日期排序、最新的在前，只取 1 個。</li><li>再加一次「尋找健康樣本」：類型改成「靜止心率」，其他一樣。</li><li>加入「文字」：打「心率變異」後面放第一個結果，換行打「靜止心率」後面放第二個結果。</li><li>最後加入「拷貝到剪貼板」。</li><li>每天起床執行一次，回到這裡按「從剪貼板貼上」。睡眠自己填。</li></ol><p class="small muted">按鈕的名稱可能因為 iOS 版本略有不同。</p></details></div>',
    foot: '<button class="btn" type="button" data-act="vitSave">儲存</button>' });
  d.setAttribute('data-ds', ds);
}
function vitSave(d) {
  const o = {}; let bad = false;
  Object.keys(VIT_LBL).forEach(k => { const raw = $('#vit-' + k, d).value.trim(); if (!raw) return; const n = vitNum(k, raw); if (n === null) bad = true; else o[k] = n; });
  if (bad) { toast('有數字超出合理範圍，請再看一次'); return; }
  const ds = d.getAttribute('data-ds'); if (Object.keys(o).length) S.vit[ds] = o; else delete S.vit[ds];
  save(); closeSheet(d); render(true); toast(Object.keys(o).length ? '已記下今早的數據' : '已清掉今天的數據');
}
/* 貼上：成功就把數字放進表單讓使用者看過再存；讀不到剪貼板就改成自己填 */
function vitPaste(el) {
  const open = o => { const d = el.closest('dialog'); if (d) closeSheet(d); openVit(o); };
  const fail = () => { open(null); toast('讀不到剪貼板，請自己填'); };
  try {
    navigator.clipboard.readText().then(t => { const o = parseVit(t); if (o) { open(o); toast('已貼上，看過沒錯就按儲存'); } else { open(null); toast('剪貼板裡沒有看得懂的數據，請自己填'); } }).catch(fail);
  } catch (e) { fail(); }
}
/* 2027/1/4 起國際賽改 15 分制：問一次要不要跟著改 */
function sys15HTML() {
  if (todayStr() < '2027-01-04' || S.set.sys === 15 || S.read.sys15 || !(S.setup || S.logs.length)) return '';
  return '<div class="note-box"><div><b>國際賽改成 15 分制了</b><span>2027 年 1 月 4 日起，世界羽聯的比賽每局打 15 分。國內的球隊和聯賽還是可以打 21 分。你的計分板要用哪一種？</span><div class="btn-row">' +
    '<button class="btn sm" type="button" data-act="sys15" data-v="15">改成 15 分</button><button class="btn sm ghost" type="button" data-act="sys15" data-v="21">維持 21 分</button></div></div></div>';
}

/* ---------- 練前檢查的面板 ---------- */
const CHK_LBL = { sleep: ['睡得好', '普通', '很差'], tired: ['精神好', '有點累', '很累'] };
function chkBody(a) {
  const seg = (name, label, opts) => '<div class="field"><span class="lbl" id="l-' + name + '">' + label + '</span><div class="seg wide" role="group" aria-labelledby="l-' + name + '">' +
    opts.map((o, i) => '<button type="button" data-act="chkPick" data-name="' + name + '" data-v="' + i + '" aria-pressed="' + (a[name] === i) + '">' + o + '</button>').join('') + '</div></div>';
  return '<div class="form">' +
    seg('ill', '今天有發燒、喉嚨以下的感冒症狀（咳嗽、胸悶、全身痠痛），或最近運動時胸痛、頭暈嗎？', ['沒有', '有']) +
    '<div class="field"><span class="lbl" id="l-pain">身上最痛的地方，現在幾分？（0 不痛，10 痛到受不了）</span><div class="rpe pain" role="group" aria-labelledby="l-pain">' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => '<button type="button" data-act="chkPick" data-name="pain" data-v="' + n + '" aria-pressed="' + (a.pain === n) + '">' + n + '</button>').join('') + '</div></div>' +
    seg('sleep', '昨晚睡得', CHK_LBL.sleep) +
    seg('tired', '現在的精神', CHK_LBL.tired) +
    '<p class="small muted">痠不算痛。痛指的是關節、肌腱或肌肉某一點的刺痛、壓痛或卡住的感覺。</p></div>';
}
function openCheck() {
  const ti = todayInfo(), old = ti.chk;
  const a = old ? { ill: old.ill ? 1 : 0, pain: old.pain, sleep: old.sleep, tired: old.tired } : { ill: null, pain: null, sleep: null, tired: null };
  const d = openSheet({ title: '練前自我檢查', body: chkBody(a), foot: '<button class="btn" type="button" data-act="chkSave">看今天的建議</button>' });
  d._chk = a; d.setAttribute('data-ds', ti.ds);
}
function chkSave(d) {
  const a = d._chk, miss = ['ill', 'pain', 'sleep', 'tired'].filter(k => a[k] === null);
  if (miss.length) { toast('還有 ' + miss.length + ' 題沒有回答'); return; }
  const ds = d.getAttribute('data-ds'), o = { ill: a.ill === 1, pain: a.pain, sleep: a.sleep, tired: a.tired };
  o.res = readiness(o);
  S.chk[ds] = o; save();
  const r = READY[o.res];
  const acts = {
    go: '<button class="btn" type="button" data-act="close">開始練</button>',
    easy: '<button class="btn" type="button" data-act="close">好，練輕量版</button>',
    recover: '<button class="btn" type="button" data-act="do" data-sid="m_recover">改做恢復伸展</button>',
    rest: '<button class="btn" type="button" data-act="close">今天休息</button>'
  };
  setSheetBody(d, '<div class="ready-res' + RES_CLS[o.res] + '"><b>' + esc(r.n) + '</b><p>' + esc(r.d) + '</p></div>' +
    (o.res !== 'go' ? '<p class="small muted">照這個建議做，闖關會多 ' + XP.smart + ' 分。休息也是訓練的一部分。</p>' : ''));
  const f = $('.sheet-f', d); if (f) f.innerHTML = acts[o.res];
  focusIn(d, '.sheet-f .btn');
  render(true);
}

/* ---------- 健康自評 ---------- */
function openScreen() {
  const ans = SCREEN_Q.map(() => null);
  const body = '<div class="form"><p class="small muted">開始訓練前的一般健康問題，由本 App 撰寫，不是醫療診斷。答案只存在這台裝置，只記錄答「是」的題數，以及需不需要先看醫師。</p>' +
    SCREEN_Q.map((q, i) => '<div class="field"><span class="lbl" id="l-sq' + i + '">' + (i + 1) + '. ' + esc(q) + '</span><div class="seg wide" role="group" aria-labelledby="l-sq' + i + '">' +
      ['否', '是'].map((o, v) => '<button type="button" data-act="sqPick" data-i="' + i + '" data-v="' + v + '" aria-pressed="false">' + o + '</button>').join('') + '</div></div>').join('') + '</div>';
  const d = openSheet({ title: '健康自評', body, foot: '<button class="btn" type="button" data-act="sqSave">完成</button>' });
  d._sq = ans;
}
function sqSave(d) {
  const a = d._sq, miss = a.filter(v => v === null).length;
  if (miss) { toast('還有 ' + miss + ' 題沒有回答'); return; }
  const yes = a.filter(v => v === 1).length;
  const red = SCREEN_RED.some(i => a[i] === 1);
  S.screen = { at: todayStr(), yes, red };
  if (yes > 0 && S.set.level > 0 && !S.setup) S.set.level = 0;            // 還沒自己設定過程度：先用入門
  save();
  setSheetBody(d, red
    ? '<div class="ready-res warn"><b>先看醫師，再開始訓練</b><p>' + esc(SCREEN_RED_TXT) + '</p></div>'
    : yes
    ? '<div class="ready-res warn"><b>有 ' + yes + ' 題答「是」</b><p>開始高強度訓練前，先請醫師（或醫師轉介的物理治療師）評估，告訴他你要做的訓練。評估之前用入門程度，自覺強度保持在 5 分以下，暖身做足。</p></div>'
    : '<div class="ready-res"><b>' + SCREEN_Q.length + ' 題都是「否」</b><p>可以放心從計畫開始。一樣從暖身做起、運動量慢慢加；身體狀況有變化，再回來重做一次。</p></div>');
  const f = $('.sheet-f', d); if (f) f.innerHTML = '<button class="btn" type="button" data-act="close">好</button>';
  focusIn(d, '.sheet-f .btn');
  render(true);
}

/* ---------- 闖關面板 ---------- */
const QUEST_BTN = {
  screen: '<button class="btn sm" type="button" data-act="screen">去做</button>',
  settings: '<button class="btn sm" type="button" data-act="settings">去設定</button>',
  readSafety: '<button class="btn sm" type="button" data-act="readSafety">去讀</button>',
  testW0: '<button class="btn sm" type="button" data-act="tests" data-k="w0">去檢測</button>',
  goToday: '<button class="btn sm" type="button" data-act="goToday">到今日</button>'
};
function gameBody() {
  const g = gameState(S, todayStr()), r = g.rank;
  let html = '<section class="g-head"><span class="g-lv big"><b>' + r.lv + '</b><small>段</small></span><div class="g-m"><b>' + esc(r.n) + '</b>' +
    '<span class="xpbar" aria-hidden="true"><i style="width:' + r.pct + '%"></i></span>' +
    '<span class="small">' + r.xp + ' 分' + (r.next ? '，再 ' + (r.next - r.xp) + ' 分升到「' + esc(r.nextN) + '」' : '，已經是最高段位') + '</span></div></section>';

  html += '<section class="stack"><h3 class="h-sub">新手任務　' + (g.quests.length - g.questLeft) + '/' + g.quests.length + '</h3><ul class="quests">' +
    g.quests.map(q => '<li class="' + (q.done ? 'is-done' : '') + '"><span class="q-ck" aria-hidden="true">' + (q.done ? icon('check') : '') + '</span>' +
      '<span class="q-m"><b>' + esc(q.n) + '</b><span>' + esc(q.d) + (q.done ? '（完成）' : '') + '</span></span>' + (q.done ? '' : QUEST_BTN[q.act]) + '</li>').join('') + '</ul></section>';

  html += '<section class="stack"><h3 class="h-sub">徽章　' + g.badgeN + '/' + g.badges.length + '</h3><ul class="badges">' +
    g.badges.map(b => '<li class="' + (b.got ? 'is-got' : '') + '"><span class="bd-ic" aria-hidden="true">' + icon('shuttle') + '</span>' +
      '<b>' + esc(b.n) + '</b><span>' + esc(b.d) + '</span><span class="sr">' + (b.got ? '已取得' : '尚未取得') + '</span></li>').join('') + '</ul></section>';

  html += '<section class="stack"><h3 class="h-sub">怎麼得分</h3>' + TBL_WRAP + '<table class="tbl num-r"><tbody>' +
    XP_RULES.map(x => '<tr><th scope="row">' + esc(x[0]) + '</th><td>' + x[1] + '</td></tr>').join('') + '</tbody></table></div>' +
    '<p class="small muted">一天最多算一堂，多練、練更累都不會多拿分；練前檢查建議休息而你照做，一樣有分。每一條規則的根據在知識的「安全訓練的依據」。</p>' +
    '<div><button class="btn sm ghost" type="button" data-act="readSafety">看安全訓練的依據</button></div></section>';

  html += '<section class="stack"><h3 class="h-sub">段位</h3><ol class="ranks">' +
    RANKS.map((x, i) => '<li class="' + (i + 1 === r.lv ? 'is-cur' : i + 1 < r.lv ? 'is-past' : '') + '"><span>' + (i + 1) + ' 段</span><b>' + esc(x.n) + '</b><span>' + x.xp + ' 分</span></li>').join('') +
    '</ol><p class="small muted">照計畫練完一輪 12 週，大約到第 7、8 段。</p></section>';
  return html;
}
function openGame() { openSheet({ title: '闖關', body: gameBody() }); }
function markSafetyRead() { if (!S.read.safety) { S.read.safety = true; save(); } }

const GAME_ACT = {
  game: () => openGame(),
  check: () => openCheck(),
  chkPick: el => {
    const d = el.closest('dialog'), name = el.getAttribute('data-name'), v = +el.getAttribute('data-v');
    d._chk[name] = v;
    $$('button', el.parentNode).forEach(b => b.setAttribute('aria-pressed', String(b === el)));
  },
  chkSave: el => chkSave(el.closest('dialog')),
  vit: () => openVit(null),
  vitPaste: el => vitPaste(el),
  vitSave: el => vitSave(el.closest('dialog')),
  vitEasy: () => {
    const ds = todayStr(), o = { ill: false, pain: 0, sleep: 0, tired: 2 }; o.res = readiness(o);
    S.chk[ds] = o; save(); render(true); toast('今天改成輕量版');
  },
  screen: () => { closeAllSheets(); openScreen(); },
  screenOk: el => { if (!S.screen || !armed(el, '再按一次，確定醫師同意了')) return; S.screen.red = false; save(); render(true); },
  sqPick: el => {
    const d = el.closest('dialog');
    d._sq[+el.getAttribute('data-i')] = +el.getAttribute('data-v');
    $$('button', el.parentNode).forEach(b => b.setAttribute('aria-pressed', String(b === el)));
  },
  sqSave: el => sqSave(el.closest('dialog')),
  readSafety: () => { closeAllSheets(); go('learn'); openLearn('safety'); }
};
