/* ============================================================
   成績分享卡：把這週和累計的成績畫成一張圖，傳到 LINE 群組或社群
   只畫數字，不放體重、健康自評、疼痛這類個人資料
   ============================================================ */
function shareStats() {
  const ts = todayStr(), ser = weeklySeries(S.logs, ts, 8), cur = ser[ser.length - 1];
  const totalMin = S.logs.reduce((n, l) => n + (+l.min || 0), 0);
  const g = GS || gameState(S, ts);
  /* 檢測進步最多的一項 */
  let best = null;
  TESTS.forEach(t => {
    const vals = TEST_POINTS.map(p => (S.tests[p.k] && S.tests[p.k][t.id] != null ? +S.tests[p.k][t.id] : null)).filter(v => v != null);
    if (vals.length < 2) return;
    const a = vals[0], b = vals[vals.length - 1], gain = t.better === 'low' ? a - b : b - a;
    if (gain <= 0 || !a) return;
    const pct = gain / Math.abs(a);
    if (!best || pct > best.pct) best = { n: t.n, u: t.u, a, b, pct };
  });
  const m = S.logs.filter(l => l.kind === 'match' && (l.result === 'W' || l.result === 'L'));
  const wins = m.filter(l => l.result === 'W').length;
  return {
    weekN: cur.count, weekMin: cur.court + cur.off + cur.lift, ser,
    streak: streakWeeks(S.logs, ts), hours: Math.round(totalMin / 6) / 10,
    rank: g.rank, best, matches: m.length, wins, date: ts
  };
}
function shareCardCanvas() {
  const st = shareStats(), W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); if (!x) return null;
  const F = (w, px) => w + ' ' + px + 'px "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';
  const txt = (t, X, Y, font, col, al) => { x.font = font; x.fillStyle = col; x.textAlign = al || 'left'; x.fillText(t, X, Y); };
  const rr = (X, Y, w, h, r, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); x.fill(); };
  /* 背景：球場綠，白色邊線 */
  x.fillStyle = '#0e7257'; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 6; x.strokeRect(48, 48, W - 96, H - 96);
  x.beginPath(); x.moveTo(W / 2, 48); x.lineTo(W / 2, 300); x.stroke();
  txt('羽球訓練手冊', 96, 150, F(700, 44), '#ffffff');
  const d = parseYmd(st.date);
  txt(d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日', W - 96, 150, F(500, 34), 'rgba(255,255,255,.8)', 'right');
  /* 這週還沒練：改用最近 4 週，免得分享出去是 0 */
  const four = st.ser.slice(-4), fN = four.reduce((n, s) => n + s.count, 0), fM = four.reduce((n, s) => n + s.court + s.off + s.lift, 0);
  const useWeek = st.weekN > 0 || !fN;
  txt((useWeek ? '這週練了 ' + st.weekN : '最近 4 週練了 ' + fN) + ' 次', 96, 280, F(800, 88), '#ffffff');
  txt('共 ' + (useWeek ? st.weekMin : fM) + ' 分鐘', 96, 370, F(700, 60), '#f5c518');
  /* 近 8 週長條 */
  const bx = 96, by = 420, bw = W - 192, bh = 260, mx = Math.max(60, ...st.ser.map(s => s.court + s.off + s.lift));
  rr(bx, by, bw, bh + 70, 28, 'rgba(255,255,255,.1)');
  const band = (bw - 60) / 8;
  st.ser.forEach((s, i) => {
    const tot = s.court + s.off + s.lift, h = Math.round((tot / mx) * (bh - 50)), X = bx + 30 + band * i + band * 0.2, w = band * 0.6;
    if (h >= 12) rr(X, by + bh - h, w, h, 10, i === 7 ? '#f5c518' : 'rgba(255,255,255,.75)');
    else { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(X, by + bh - 4, w, 4); }        // 沒練的週只畫一條底線
    txt(i === 7 ? '本週' : fmtMD(parseYmd(s.mon)), X + w / 2, by + bh + 46, F(500, 26), 'rgba(255,255,255,.8)', 'center');
  });
  /* 三格數字 */
  const tiles = [['連續有練', st.streak + ' 週'], ['累計', st.hours + ' 小時'], ['段位', '第 ' + st.rank.lv + ' 段']];
  tiles.forEach((t, i) => {
    const X = 96 + i * ((W - 192 - 48) / 3 + 24), w = (W - 192 - 48) / 3;
    rr(X, 790, w, 170, 24, '#ffffff');
    txt(t[0], X + 32, 850, F(600, 30), '#47574f');
    txt(t[1], X + 32, 925, F(800, 54), '#14211b');
  });
  /* 亮點：檢測進步最多的一項，或比賽戰績 */
  let y = 1040;
  if (st.best) {
    txt('進步最多：' + st.best.n, 96, y, F(700, 40), '#ffffff');
    txt(st.best.a + ' → ' + st.best.b + ' ' + st.best.u, 96, y + 60, F(800, 52), '#f5c518'); y += 140;
  } else if (st.matches) {
    txt('比賽紀錄', 96, y, F(700, 40), '#ffffff');
    txt(st.wins + ' 勝 ' + (st.matches - st.wins) + ' 負', 96, y + 60, F(800, 52), '#f5c518'); y += 140;
  } else {
    txt(st.rank.n, 96, y + 30, F(800, 52), '#f5c518'); y += 110;
  }
  txt('12 週計畫・訓練菜單・計分板，不用註冊', 96, H - 150, F(500, 32), 'rgba(255,255,255,.85)');
  let url = ''; try { url = window.location.host + window.location.pathname.replace(/index\.html$/, ''); } catch (e) { url = ''; }
  txt(url, 96, H - 100, F(700, 36), '#ffffff');
  return c;
}
/* 先給使用者看一眼圖，再決定要不要分享 */
let SHARE_C = null;
function shareCard() {
  let c = null, url = '';
  try { c = shareCardCanvas(); url = c ? c.toDataURL('image/png') : ''; } catch (e) { c = null; }
  if (!c || !/^data:image\/png/.test(url)) { toast('這個瀏覽器不能產生圖片'); return; }
  SHARE_C = c;
  openSheet({ title: '成績卡', body: '<div class="share-prev"><img src="' + url + '" alt="成績卡預覽：這週練習次數與分鐘、近 8 週長條、連續週數、累計時數、段位"></div><p class="small muted">只有訓練次數、時間和成績，沒有體重或健康資料。</p>',
    foot: '<button class="btn" type="button" data-act="shareGo">分享或下載</button>', onClose: () => { SHARE_C = null; } });
}
function shareGo() {
  const c = SHARE_C;
  if (!c || !c.toBlob) { toast('這個瀏覽器不能產生圖片'); return; }
  c.toBlob(b => {
    if (!b) { toast('這個瀏覽器不能產生圖片'); return; }
    const name = 'badminton-' + todayStr() + '.png';
    let f = null; try { f = new File([b], name, { type: 'image/png' }); } catch (e) { f = null; }
    try {
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
        navigator.share({ files: [f], title: '我的羽球訓練', text: '我在用羽球訓練手冊，不用註冊，點開就能用：' + shareUrl() }).catch(e => { if (!e || e.name !== 'AbortError') shareCardDl(b, name); });
        return;
      }
    } catch (e) { /* 改用下載 */ }
    shareCardDl(b, name);
  }, 'image/png');
}
function shareCardDl(b, name) {
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('成績卡已下載');
  } catch (e) { toast('無法下載圖片'); }
}
const SHARE_ACT = { shareCard: () => shareCard(), shareGo: () => shareGo() };
