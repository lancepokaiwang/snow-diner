// 把 src/ 組成 dist/index.html，並放入 Three.js 與 public/ 的圖。用法：node build.mjs
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

// 正式網址，結尾要有 /，例如 https://帳號.github.io/snow-diner/。填了才會輸出社群分享圖
const SITE = 'https://lancepokaiwang.github.io/snow-diner/';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFileSync(at(p), 'utf8').replace(/\r\n/g, '\n');

// 檔名前的數字就是載入順序，全部共用同一個 <script> 作用域
const files = readdirSync(at('src/js'))
  .filter((f) => f.endsWith('.js'))
  .sort();
const js = files.map((f) => `/* ==== ${f} ==== */\n${read('src/js/' + f)}`).join('\n');
const body = js.replace(/^\/\* ==== .*? ==== \*\/\n/, ''); // 'use strict' 必須是第一個敘述
new vm.Script(body, { filename: 'game.js' }); // 語法檢查，有錯會直接中止
if (/<\/script/i.test(body)) throw new Error('程式碼裡不能出現 </script');

const three = 'node_modules/three/';
if (!existsSync(at(three))) throw new Error('找不到 Three.js，請先執行 npm install');
if (SITE && !/^https:\/\/.+\/$/.test(SITE)) throw new Error('SITE 要以 https:// 開頭、以 / 結尾');
const share = SITE
  ? `<meta property="og:url" content="${SITE}">\n<meta property="og:image" content="${SITE}share.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n`
  : '';
const html = read('src/index.html')
  .replace('<!--{{SITE}}-->\n', () => share)
  .replace('/*{{CSS}}*/', () => read('src/style.css').trimEnd())
  .replace('/*{{JS}}*/', () => body.trimEnd());
mkdirSync(at('dist'), { recursive: true });
writeFileSync(at('dist/index.html'), html);
copyFileSync(at(three + 'build/three.min.js'), at('dist/three.min.js'));
copyFileSync(at(three + 'LICENSE'), at('dist/three.LICENSE.txt'));
for (const f of readdirSync(at('public'))) copyFileSync(at('public/' + f), at('dist/' + f));
console.log(`dist/index.html  ${(html.length / 1024).toFixed(0)} KB（${files.length} 個 JS 檔）`);
