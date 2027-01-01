/* 把選好的候選聲音填進試聽頁：node build/pick/page.mjs f3 f6 f7 …（不寫就全放），輸出 listen/index.html，沒用到的 mp3 刪掉 */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), dir = path.join(here, '..', '..', 'listen');
const names = ['長句子', '數到十', '休息提醒', '鼓勵', '短口令', '結尾'], nums = [5, 3, 4, 6, 1, 7];
const text = JSON.parse(fs.readFileSync(path.join(here, 'lines.json'), 'utf8')), ids = process.argv.slice(2);
const has = id => nums.every(n => fs.existsSync(path.join(dir, id + '-' + n + '.mp3')));
const bad = ids.filter(id => !has(id)); if (!ids.length || bad.length) { console.error('缺檔：' + bad); process.exit(1); }
const voices = ids.map((id, i) => ({ id, name: '聲音 ' + (i + 1) }));
if (has('old')) voices.push({ id: 'old', name: '原來的聲音', note: '對照用：你說不行的那個，這次一口氣錄', old: 1 });
const html = fs.readFileSync(path.join(here, 'page.html'), 'utf8').replace('/*LINES*/[]', () => JSON.stringify(nums.map((n, i) => ({ n, name: names[i], text: text[n - 1] })))).replace('/*VOICES*/[]', () => JSON.stringify(voices));
fs.writeFileSync(path.join(dir, 'index.html'), html);
for (const f of fs.readdirSync(dir)) { const m = /^(\w+)-(\d)\.mp3$/.exec(f); if (m && !(voices.some(v => v.id === m[1]) && nums.includes(+m[2]))) fs.unlinkSync(path.join(dir, f)); }
console.log(voices.map(v => v.name + '＝' + v.id).join('、'));
