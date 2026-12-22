/**
 * 截四个关键状态：装配体、全剖、三视图、拆解。
 * 用法：node scripts/shot-states.mjs http://localhost:5199/ slr <输出目录>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { browser, sleep } from './edge.mjs';

const [base = 'http://localhost:5199/', id = 'slr', out = './shots'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const b = await browser(base);
await b.open(id, 5000);

async function shot(name, wait = 900) {
  await sleep(wait);
  const s = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(out, `${name}.png`), Buffer.from(s.result.data, 'base64'));
  console.log('saved', name);
}

await shot('01-assembly');

// 点第 2 步：全剖
await b.eval(`(()=>{const b=[...document.querySelectorAll('.step-num')];b[1]?.closest('button').click()})()`);
await shot('02-section', 2800);

// 点第 3 步：曝光瞬间（剖视 + 特写传感器）
await b.eval(`(()=>{const b=[...document.querySelectorAll('.step-num')];b[2]?.closest('button').click()})()`);
await shot('03-exposure', 2800);

// 回到第 1 步装配态，切三视图
await b.eval(`(()=>{const b=[...document.querySelectorAll('.step-num')];b[0]?.closest('button').click()})()`);
await sleep(1500);
await b.eval(`[...document.querySelectorAll('.views button')].find(b=>b.textContent.trim()==='三视图')?.click()`);
await shot('04-threeview', 2500);

b.close();
