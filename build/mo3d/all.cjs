// 每個動作代碼 → 用哪一段動畫；肌肉上色依 App 的 ANAT 資料
const fs = require('fs'), vm = require('vm');
const SRC = (process.env.BMT_SRC || require('path').join(__dirname, '..', '..', 'src')) + '/';
const ctx = {}; vm.createContext(ctx);
for (const f of ['data-ex.js', 'data-anat.js']) vm.runInContext(fs.readFileSync(SRC + f, 'utf8').replace(/^const /gm, 'var '), ctx);
const m3 = fs.readFileSync(SRC + 'data-anat3d.js', 'utf8'); const mapSrc = m3.slice(m3.indexOf('const ANAT3D_MAP'));
vm.runInContext(mapSrc.replace('const ', 'var '), ctx);
const ALIAS = { wu_rally: 'tc_clear', fw_interval: 'fw_random', tc_drop_lift: 'tc_lift', tc_four: 'tc_dropshot', tc_smash_block: 'tc_smash', tc_third: 'tc_serve', tc_2v1: 'tc_attack_defend',
  tc_half: 'fw_random', tc_rotation: 'tc_smash', tc_drive_game: 'tc_drive', mb_net: 'tc_net', mb_rear: 'tc_clear', mb_four: 'fw_six', mb_smash_net: 'tc_smash', mb_defense: 'tc_attack_defend',
  so_wall: 'tc_drive', so_wall_def: 'tc_attack_defend', so_swing: 'wu_shadow', so_serve: 'tc_serve', so_net_self: 'tc_net' };
const acts = Object.assign({}, require('./acts1.cjs'), require('./acts2.cjs'), require('./acts3.cjs'), require('./acts4.cjs'));
const MV = Object.keys(require('./acts4.cjs'));   // 暖身、收操拆出來的小動作（src/data-parts.js 的 mv_ 代碼，不在 EX 裡）
const RMAP = { iliopsoas_d: 'iliopsoas', erector_d: 'erector' };
function hiFor(id) { if (MV.includes(id)) return acts[id].hi || {};   // 小動作的上色寫在動作自己的 hi
  const an = ctx.ANAT[id] || ctx.ANAT[{ hy_press_floor: 'hy_press', hy_row_table: 'hy_row' }[id]] || {}; const h = {};
  for (const [codes, lv] of [[an.s || [], 0.5], [an.p || [], 1]]) for (const c of codes) for (const r of (ctx.ANAT3D_MAP[c] || [])) h[RMAP[r] || r] = Math.max(h[RMAP[r] || r] || 0, lv);
  return h; }
const jobs = [];
for (const id of Object.keys(ctx.EX).concat(['hy_press_floor', 'hy_row_table'])) { const a = ALIAS[id] || id; if (acts[a]) jobs.push({ id, anim: a }); }
for (const id of MV) jobs.push({ id, anim: id });
module.exports = { jobs, acts, hiFor, ALIAS, EX: ctx.EX };
if (require.main === module) { const miss = Object.keys(ctx.EX).filter(id => !jobs.find(j => j.id === id)); console.log(jobs.length, 'jobs; no animation:', miss.join(' ')); }
