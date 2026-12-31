// 產生 src/data-mo3d.js：每支影片的長度、提示字時間點、節奏說明
const fs = require('fs'), vm = require('vm');
const { jobs, acts } = require('./all.cjs');
const { total } = require('./anim.cjs');
const SRC = (process.env.BMT_SRC || require('path').join(__dirname, '..', '..', 'src')) + '/';
const ctx = {}; vm.createContext(ctx);
for (const f of ['data-ex.js', 'data-motion.js']) vm.runInContext(fs.readFileSync(SRC + f, 'utf8').replace(/^const /gm, 'var '), ctx);
const TEMPO = { tc_clear: '轉身、引拍、最高點擊球、收拍', tc_smash: '最高點前方擊球，往下壓', tc_dropshot: '準備和高遠球一樣，擊球時放慢', tc_net: '跨步到位，輕托', tc_lift: '跨步到位，由下往上挑',
  tc_net_kill: '拍子舉高，手腕一點', tc_drive: '短揮拍、快回位', tc_attack_defend: '低重心，拍子在身前', tc_backhand: '背對球網，手肘領先', tc_serve: '放球同時推拍',
  fw_ready: '對手擊球前小跳', fw_front: '墊步、跨步、推蹬回位', fw_side: '蹬跨一步、蹬回', fw_rear: '轉身、併步後退、起跳', fw_six: '六個點依序跑', fw_two: '對角線來回', fw_random: '跑到指定的點再回中心',
  fw_line: '側併步，不交叉', fw_quick: '腳尖點地，越快越好', wu_pulse: '輕鬆、規律', wu_joint: '每個方向 8–10 圈', wu_dynamic: '每邊 8–10 下', wu_activate: '各 10 秒', wu_shadow: '由慢到快',
  cd_easy: '能講話的速度', cd_run_int: '快跑、慢走交替', cd_shuttle: '衝刺、碰地、折返', cd_rope: '一跳一迴旋', so_grip: '用手指轉握把', so_juggle: '連續 50 下起', so_finger: '放鬆、瞬間握緊',
  cl_walk: '3–5 分鐘', cl_lower: '每個部位停 30 秒', cl_upper: '每個部位停 30 秒', cl_back: '動作配合呼吸', cl_roll: '每個部位 30–60 秒', st_er: '拉 1 秒、放 2 秒', st_forearm: '上 1 秒、下 2 秒', pw_skater: '跳過去停穩 1 秒',
  mv_ankle: '每個方向 8–10 圈', mv_knee: '每個方向 8–10 圈', mv_hip: '每邊慢慢繞 8–10 圈', mv_waist: '每個方向 8–10 圈', mv_elbow: '每個方向 8–10 圈', mv_leg_fb: '放鬆擺，每邊 8–10 下', mv_leg_lr: '放鬆擺，每邊 8–10 下', mv_knee_hug: '8–10 下，每步抱一下', mv_butt_kick: '8–10 下，節奏輕快', mv_inchworm: '慢慢走，膝蓋可以微彎', mv_fast_feet: '10 秒，越快越好', mv_shuffle: '10 秒，不交叉', mv_cross: '10 秒，由慢到快', mv_sprint: '短距離，慢慢煞車', mv_drive: '短揮拍、快回位', mv_lift: '跨步到位，由下往上揮', mv_net: '跨步到位，輕輕托', mv_calf: '停 30 秒，不要彈', mv_soleus: '停 30 秒，不要彈', mv_ham: '停 30 秒，不要彈', mv_quad: '停 30 秒，不要彈', mv_hip_flexor: '停 30 秒，不要彈', mv_glute: '停 30 秒，不要彈', mv_chest: '停 30 秒，不要彈', mv_shoulder: '停 30 秒，不要彈', mv_triceps: '停 30 秒，不要彈', mv_wrist_up: '停 30 秒，不要彈', mv_wrist_dn: '停 30 秒，不要彈', mv_child: '停 30 秒，正常呼吸', mv_twist: '停 30 秒，正常呼吸', mv_catcow: '10 下，動作配合呼吸', mv_roll_quad: '慢慢滾 30–60 秒', mv_roll_side: '慢慢滾 30–60 秒', mv_roll_glute: '慢慢滾 30–60 秒', mv_roll_back: '慢慢滾 30–60 秒' };
const MO3D = {};
const seen = new Set();
for (const j of jobs) {
  const a = acts[j.anim], d = total(a); let t = 0; const q = [];
  for (const s of a.seq) { q.push([+t.toFixed(2), s[2] || '']); t += s[1]; }
  const tempo = (ctx.MOTION[j.id] && ctx.MOTION[j.id].cue) || TEMPO[j.anim] || TEMPO[j.id] || '';
  MO3D[j.id] = { d: +d.toFixed(3), q, t: tempo };
}
const js = `/* ============================================================
   3D 動作示範影片的資料（影片在 mo3d/ 資料夾，每個動作一支 mp4、一支 webm、一張封面 jpg）
   人體：BodyParts3D, © The Database Center for Life Science, CC BY 4.0（https://creativecommons.org/licenses/by/4.0/）
   經 Human Atlas 與 Dagno 整理（@dagno/anatomy-model 0.1.2）。本專案加上骨架、擺出每個姿勢，離線渲染成灰白肌肉圖並把出力的肌群上紅色。
   產生工具在 build/mo3d。d：影片秒數；q：[秒, 提示字]；t：節奏說明
   ============================================================ */
const MO3D = ${JSON.stringify(MO3D).replace(/\],"/g, '],\n  "').replace(/^\{/, '{\n  ').replace(/\}$/, '\n}')};
function validateMo3d() {
  const errs = [];
  Object.keys(MO3D).forEach(id => {
    const v = MO3D[id];
    if (typeof EX !== 'undefined' && !EX[id] && !(typeof PART_IDS !== 'undefined' && PART_IDS.indexOf(id) >= 0) && ['hy_press_floor', 'hy_row_table'].indexOf(id) < 0) errs.push('MO3D ' + id + ' 不是動作庫裡的動作');
    if (!(v.d > 0) || !v.q.length) errs.push('MO3D ' + id + ' 長度或提示字不對');
    v.q.forEach((q, i) => { if (!(q[0] >= 0 && q[0] <= v.d) || (i && q[0] < v.q[i - 1][0])) errs.push('MO3D ' + id + ' 提示字時間不對'); });
  });
  if (typeof MOTION !== 'undefined') Object.keys(MOTION).forEach(id => { if (!MO3D[id]) errs.push('MOTION ' + id + ' 沒有 3D 影片'); });
  return errs;
}
`;
fs.writeFileSync(SRC + 'data-mo3d.js', js);
console.log(Object.keys(MO3D).length, 'entries', js.length, 'bytes');
