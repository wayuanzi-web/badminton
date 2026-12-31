const acts = Object.assign({}, require('./acts1.cjs'), require('./acts2.cjs'), require('./acts3.cjs'), require('./acts4.cjs'));
const { sheet } = require('./anim.cjs');
const id = process.argv[2]; sheet(acts[id], +(process.argv[3] || 8), process.argv[4] || 'sheet.png', 320, 240);
