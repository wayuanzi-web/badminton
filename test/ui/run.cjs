/* 依序跑全部介面測試：node test/ui/run.cjs [index.html 路徑，預設 repo 根目錄的 index.html] */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const html = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'index.html'));
const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.cjs') && f !== 'run.cjs').sort();
let bad = 0;
for (const f of files) {
  try {
    const out = execFileSync(process.execPath, [path.join(__dirname, f), html], { encoding: 'utf8', timeout: 180000 });
    console.log('✓ ' + f + '  ' + out.trim().split('\n').pop());
  } catch (e) {
    bad++;
    console.log('✗ ' + f + '\n' + String(e.stdout || '') + String(e.stderr || ''));
  }
}
console.log(bad ? bad + ' 支失敗' : '全部 ' + files.length + ' 支通過');
process.exit(bad ? 1 : 0);
