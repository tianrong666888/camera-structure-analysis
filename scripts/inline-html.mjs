/** 把 Vite 单 chunk 产物内联成一个可双击打开的 HTML 文件。 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dist = resolve(process.argv[2] ?? 'dist-single');
const out = resolve(process.argv[3] ?? join('..', '\u76f8\u673a\u7ed3\u6784\u89e3\u6790.html'));

let html = readFileSync(join(dist, 'index.html'), 'utf8');
const assetsDir = join(dist, 'assets');
// 从 index.html 的引用解析本次构建的真实文件名（emptyOutDir 关闭时会残留旧 hash 产物）。
const jsMatch = html.match(/src="\.\/assets\/([^"]+\.js)"/);
const cssMatch = html.match(/href="\.\/assets\/([^"]+\.css)"/);
const jsFile = jsMatch?.[1];
const cssFile = cssMatch?.[1];
if (!jsFile) throw new Error('未找到 JS 产物');

const js = readFileSync(join(dist, 'assets', jsFile), 'utf8').replace(/<\/script>/gi, '<\\/script>');
html = html.replace(/<link rel="modulepreload"[^>]*>/g, '');
html = html.replace(/<script[^>]*src="[^"]*\.js"[^>]*>\s*<\/script>/, () => `<script type="module">\n${js}\n</script>`);
if (!html.includes('<script type="module">')) throw new Error('JS 内联失败');
if (cssFile) {
  let css = readFileSync(join(dist, 'assets', cssFile), 'utf8');
  const fontsDir = join(dist, 'fonts');
  if (existsSync(fontsDir)) {
    for (const f of readdirSync(fontsDir)) {
      if (!f.endsWith('.woff2')) continue;
      const b64 = readFileSync(join(fontsDir, f)).toString('base64');
      css = css.split(`url(../fonts/${f})`).join(`url(data:font/woff2;base64,${b64})`);
    }
  }
  if (css.includes('url(../fonts/')) throw new Error('字体内联失败');
  html = html.replace(/<link[^>]*rel="stylesheet"[^>]*>/, () => `<style>\n${css}\n</style>`);
  if (!html.includes('<style>')) throw new Error('CSS 内联失败');
}
writeFileSync(out, html);
console.log(`OK ${out} ${(Buffer.byteLength(html) / 1048576).toFixed(2)} MB`);
