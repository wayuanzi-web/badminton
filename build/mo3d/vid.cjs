const acts = Object.assign({}, ...['./acts1.cjs', './acts2.cjs', './acts3.cjs', './acts4.cjs'].map(p => { try { return require(p); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; return {}; } }));
const { video } = require('./anim.cjs');
(async () => { for (const id of process.argv.slice(2)) { const t = Date.now(); const r = await video(acts[id], 'out/' + id, 720, 540, 30); console.log(id, r.n, 'frames', ((Date.now() - t) / 1000).toFixed(0) + 's'); } })();
