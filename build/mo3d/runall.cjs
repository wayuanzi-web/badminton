// node runall.cjs <worker> <nworkers> [ids]：把工作平均分給幾個程序
const { jobs, acts, hiFor } = require('./all.cjs');
const { video, total } = require('./anim.cjs');
const fs = require('fs');
const w = +process.argv[2], n = +process.argv[3];
const only = process.argv[4] ? process.argv[4].split(',') : null;
const list = jobs.filter(j => !only || only.includes(j.id)).map(j => Object.assign(j, { frames: total(acts[j.anim]) * 30 })).sort((a, b) => b.frames - a.frames);
const mine = []; const load = new Array(n).fill(0);
list.forEach(j => { let k = load.indexOf(Math.min(...load)); load[k] += j.frames; if (k === w) mine.push(j); });
(async () => {
  for (const j of mine) {
    if (fs.existsSync('vid2/' + j.id + '.webm') && !only) { console.log('skip', j.id); continue; }
    const act = Object.assign({}, acts[j.anim], { hi: hiFor(j.id) });
    const t = Date.now(); await video(act, 'vid2/' + j.id, 720, 540, 30);
    console.log(j.id, j.anim, Math.round(j.frames), 'frames', ((Date.now() - t) / 1000).toFixed(0) + 's'); }
  console.log('worker done', w);
})();
