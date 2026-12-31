/* 掃 voice/<ver>/，重寫 src/data-voice.js 的清單：node build/voice/make.mjs <聲音資料夾名>。只收現在用得到的句子 */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), ver = process.argv[2], file = path.join(root, 'src/data-voice.js');
const ctx = vm.createContext({ console });
['data-ex', 'data-plan', 'logic', 'data-parts', 'data-voice', 'guide', 'guide-plan'].map(f => 'src/' + f + '.js').forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f }));
const all = JSON.parse(vm.runInContext('JSON.stringify(voiceTexts().map(t => [voiceId(t), t]))', ctx));
const has = all.filter(x => fs.existsSync(path.join(root, 'voice', ver, x[0] + '.mp3'))), no = all.filter(x => !has.includes(x));
fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/const VOICE = \{[^}]*\};/, "const VOICE = { ver: '" + ver + "', ids: '" + has.map(x => x[0]).join(',') + "' };"));
console.log('錄好 ' + has.length + ' 句' + (no.length ? '，還缺：' + no.map(x => x[1]).join(' / ') : ''));
