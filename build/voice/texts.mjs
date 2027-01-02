/* 列出要錄、但還沒有錄音檔的句子：node build/voice/texts.mjs <聲音資料夾名>。數字另外列，錄的時候連著唸再切開 */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), ver = process.argv[2];
const ctx = vm.createContext({ console });
['data-ex', 'data-plan', 'logic', 'data-parts', 'data-voice', 'guide', 'guide-plan'].map(f => 'src/' + f + '.js').forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f }));
const all = JSON.parse(vm.runInContext('JSON.stringify(voiceTexts().map(t => ({ id: voiceId(t), text: t })))', ctx));
if (new Set(all.map(x => x.id)).size !== all.length) { console.error('句子編號重複'); process.exit(1); }
const num = JSON.parse(vm.runInContext('JSON.stringify(Array.from({ length: 99 }, (_, i) => gdNum(i + 1)))', ctx));
const todo = all.filter(x => !fs.existsSync(path.join(root, 'voice', ver, x.id + '.mp3')));
/* 步法點位只有兩個字，分開錄唸不清楚，跟數字一樣連著唸再切開 */
const pts = JSON.parse(vm.runInContext('JSON.stringify(Object.keys(CALL_PTS).map(k => CALL_PTS[k]))', ctx)), isPt = x => pts.indexOf(x.text) >= 0;
console.log(JSON.stringify({ lines: todo.filter(x => num.indexOf(x.text) < 0 && !isPt(x)), pts: todo.filter(isPt), nums: todo.filter(x => num.indexOf(x.text) >= 0).map(x => ({ id: x.id, text: x.text, n: num.indexOf(x.text) + 1 })) }));
