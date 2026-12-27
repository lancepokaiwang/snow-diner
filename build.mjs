// 把 src/ 組成單一檔案 dist/index.html。用法：node build.mjs
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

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

const html = read('src/index.html')
  .replace('/*{{CSS}}*/', () => read('src/style.css').trimEnd())
  .replace('/*{{JS}}*/', () => body.trimEnd());
mkdirSync(at('dist'), { recursive: true });
writeFileSync(at('dist/index.html'), html);
console.log(`dist/index.html  ${(html.length / 1024).toFixed(0)} KB（${files.length} 個 JS 檔）`);
