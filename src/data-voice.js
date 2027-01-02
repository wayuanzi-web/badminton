/* 預錄語音的清單。由 build/voice/make.mjs 產生，不要手改。
   ver 是資料夾名字（換聲音時改），ids 是已經錄好的句子編號，用逗號隔開；檔案在 voice/<ver>/<編號>.mp3 */
const VOICE = { ver: 'bz2', ids: '' };
/* 句子的編號：由文字算出來，改了字就是新的一句 */
function voiceId(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
