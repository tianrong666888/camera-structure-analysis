/** 调试：检查 overlay 层的光线对象是否存在、位置与可见性。 */
import { browser, sleep } from './edge.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const file = resolve('..', '\u76f8\u673a\u7ed3\u6784\u89e3\u6790.html');
const b = await browser(pathToFileURL(file).href, { width: 1440, height: 900 });
await sleep(2000);
await b.eval(`document.querySelectorAll('.steps li button')[4].click()`);
await sleep(1500);

// 通过 R3F 的 canvas 无法直接访问 scene；用 window 上挂的调试钩子（若已注入）。
const info = await b.eval(`JSON.stringify({
  canvas: !!document.querySelector('canvas'),
  canvasSize: (()=>{const c=document.querySelector('canvas');return c?[c.width,c.height]:null})(),
  ray: window.__ray ?? 'not exposed'
})`);
console.log('INFO', info);
console.log('ERRORS', JSON.stringify([...new Set(b.errors)]));
b.close();
