/** 验收两个新演示动画：从 file:// 打开，点步骤 5/6，等动画推进，截图并查错。 */
import { browser, sleep } from './edge.mjs';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { writeFileSync } from 'node:fs';

const file = resolve('..', '\u76f8\u673a\u7ed3\u6784\u89e3\u6790.html');
const shots = resolve('shots');
const b = await browser(pathToFileURL(file).href, { width: 1440, height: 900 });
await sleep(2200);

const shot = async (name) => {
  const r = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(shots, name), Buffer.from(r.result.data, 'base64'));
  console.log('SHOT', name);
};
const ev = async (expr) => JSON.parse(await b.eval(`JSON.stringify(${expr})`));

const init = await ev(`({
  steps: document.querySelectorAll('.steps li').length,
  demoButtons: [...document.querySelectorAll('.slr-demo button')].map(b=>b.textContent.trim()),
  titles: [...document.querySelectorAll('.step-title')].map(e=>e.textContent.trim())
})`);
console.log('INIT', JSON.stringify(init));

// 成像原理：点步骤 5，等光点跑到中段
await b.eval(`document.querySelectorAll('.steps li button')[4].click()`);
await sleep(3200);
const ray = await ev(`({
  active: document.querySelector('.steps li.is-active .step-title')?.textContent.trim(),
  sectionOn: [...document.querySelectorAll('.toggles button')].find(b=>b.textContent.trim()==='剖视')?.classList.contains('is-on'),
  demoOn: document.querySelector('.slr-demo button.is-on')?.textContent.trim()
})`);
console.log('RAY', JSON.stringify(ray));
await shot('demo-01-imaging-a.png');
await sleep(2200);
await shot('demo-02-imaging-b.png');

// 镜头拆解：点步骤 6，等镜头抽出
await b.eval(`document.querySelectorAll('.steps li button')[5].click()`);
await sleep(2600);
const lens = await ev(`({
  active: document.querySelector('.steps li.is-active .step-title')?.textContent.trim(),
  sectionOn: [...document.querySelectorAll('.toggles button')].find(b=>b.textContent.trim()==='剖视')?.classList.contains('is-on'),
  demoOn: document.querySelector('.slr-demo button.is-on')?.textContent.trim()
})`);
console.log('LENS', JSON.stringify(lens));
await shot('demo-03-lens-a.png');
await sleep(1800);
await shot('demo-04-lens-b.png');

// 用专属按钮切换回成像原理
await b.eval(`[...document.querySelectorAll('.slr-demo button')].find(b=>b.textContent.includes('成像原理'))?.click()`);
await sleep(1000);
const back = await ev(`document.querySelector('.steps li.is-active .step-title')?.textContent.trim()`);
console.log('BUTTON SWITCH ->', back);

console.log('ERRORS', JSON.stringify([...new Set(b.errors)]));
b.close();
