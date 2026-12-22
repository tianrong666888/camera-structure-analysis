/** 从 file:// 打开单文件 HTML，检查标题、默认相机、操作按钮并截图。 */
import { browser, sleep } from './edge.mjs';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { writeFileSync } from 'node:fs';

const file = process.argv[2] ? resolve(process.argv[2]) : resolve('..', '\u76f8\u673a\u7ed3\u6784\u89e3\u6790.html');
const shots = resolve('shots');
const b = await browser(pathToFileURL(file).href, { width: 1280, height: 800 });
await sleep(2500);

const info = await b.eval(`JSON.stringify({
  title: document.title,
  h1: document.querySelector('.mast-title')?.textContent,
  en: document.querySelector('.mast-en')?.textContent,
  machine: document.querySelector('.subject h2')?.textContent,
  steps: document.querySelectorAll('.steps li').length,
  parts: document.querySelectorAll('.parts tbody tr').length,
  catalogueOpen: !!document.querySelector('.catalogue'),
  canvas: !!document.querySelector('canvas'),
  buttons: [...document.querySelectorAll('button')].map(x => x.textContent.trim()).filter(Boolean).slice(0, 40)
})`);
console.log('INIT', info);

const shot = async (name) => {
  const r = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(join(shots, name), Buffer.from(r.result?.data ?? r.data, 'base64'));
  console.log('SHOT', name);
};
const click = (label) => b.eval(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes(${JSON.stringify(label)}));if(b){b.click();return true}return false})()`);

await shot('single-01-assembly.png');
console.log('CLICK 剖视', await click('剖视'));
await sleep(1400);
await shot('single-02-section.png');
console.log('CLICK 三视图', await click('三视图'));
await sleep(1600);
await shot('single-03-threeview.png');
console.log('CLICK 透视', await click('透视'));
await sleep(900);
console.log('CLICK 拆卸顺序', await click('04拆卸顺序Disassembly'));
await sleep(1600);
await shot('single-04-exploded.png');

console.log('ERRORS', JSON.stringify(b.errors));
b.close();
