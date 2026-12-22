/** 单文件 HTML 的完整功能验收：从 file:// 打开，逐项点击并检查状态。 */
import { browser, sleep } from './edge.mjs';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';

const file = resolve('..', '\u76f8\u673a\u7ed3\u6784\u89e3\u6790.html');
const shots = resolve('shots');
const downloads = resolve('shots', '_downloads');
mkdirSync(shots, { recursive: true });
mkdirSync(downloads, { recursive: true });

const b = await browser(pathToFileURL(file).href, { width: 1280, height: 800 });
await sleep(2200);
const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok });
  console.log(ok ? '✓' : '✗', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 150));
};
const ev = async (expr) => JSON.parse(await b.eval(`JSON.stringify(${expr})`));
const clickText = (t) => b.eval(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes(${JSON.stringify(t)}));if(b){b.click();return true}return false})()`);
const shot = async (name) => {
  const r = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(shots, name), Buffer.from(r.result.data, 'base64'));
};
const sectionOn = () => ev(`[...document.querySelectorAll('.toggles button')].find(b=>b.textContent.trim()==='剖视')?.classList.contains('is-on')`);

// 初始状态
const init = await ev(`({
  title: document.title,
  h1: document.querySelector('.mast-title')?.textContent,
  en: document.querySelector('.mast-en')?.textContent,
  machine: document.querySelector('.subject h2')?.textContent,
  parts: document.querySelectorAll('.parts tbody tr').length,
  steps: document.querySelectorAll('.steps li').length,
  canvas: !!document.querySelector('canvas'),
  catalogue: !!document.querySelector('.catalogue'),
  searchPlaceholder: document.getElementById('part-search')?.placeholder
})`);
check('初始：标题/相机/24零件/6步骤/无弹窗', init.title === '相机结构解析' && init.h1 === '相机结构解析' && init.en === 'CAMERA STRUCTURE' && init.machine === '35mm 单反相机' && init.parts === 24 && init.steps === 6 && init.canvas && !init.catalogue, init);
check('搜索示例词为相机零件', init.searchPlaceholder?.includes('反光镜'), init.searchPlaceholder);

// 四个讲解步骤
for (let i = 0; i < 4; i += 1) {
  await b.eval(`document.querySelectorAll('.steps li button')[${i}].click()`);
  await sleep(1000);
  const st = await ev(`({active: document.querySelector('.steps li.is-active .step-title')?.textContent ?? null, section: [...document.querySelectorAll('.toggles button')].find(b=>b.textContent.trim()==='剖视')?.classList.contains('is-on') ?? null})`);
  check(`步骤 ${i + 1} 切换生效`, !!st.active, st);
  if (i === 1) await shot('final-02-section.png');
  if (i === 2) await shot('final-03-exposure.png');
  if (i === 3) await shot('final-04-exploded.png');
}

// 剖视开关
await clickText('01装配体');
await sleep(700);
const beforeSection = await sectionOn();
await clickText('剖视');
await sleep(700);
const afterSection = await sectionOn();
check('剖视开关可切换', beforeSection === false && afterSection === true, { beforeSection, afterSection });
await clickText('剖视');
await sleep(500);

// 视图切换
for (const view of ['三视图', '主视', '俯视', '透视']) {
  await clickText(view);
  await sleep(800);
  const on = await ev(`document.querySelector('.views button.is-on')?.textContent.trim()`);
  check(`视图「${view}」切换`, on === view, on);
  if (view === '三视图') await shot('final-05-threeview.png');
}

// 运转/暂停 + 蓝图 + 标注 + 虚线/投影
const runBefore = await ev(`document.querySelector('.toggles button')?.textContent.trim()`);
await clickText(runBefore);
await sleep(300);
const runAfter = await ev(`document.querySelector('.toggles button')?.textContent.trim()`);
check('运转/暂停可切换', runBefore !== runAfter, { runBefore, runAfter });

const themeBefore = await ev(`document.querySelector('.meta-theme')?.classList.contains('is-on')`);
await clickText('蓝图');
await sleep(300);
const themeAfter = await ev(`document.querySelector('.meta-theme')?.classList.contains('is-on')`);
check('蓝图切换', themeBefore !== themeAfter, { themeBefore, themeAfter });
if (themeAfter) await clickText('蓝图');
await sleep(300);

// 结构树
await clickText('结构树');
await sleep(400);
const tree = await ev(`!!document.querySelector('.tree-drawer')`);
check('结构树可打开', tree, tree);
await clickText('结构树');
await sleep(300);

// 说明弹窗内容
await clickText('说明');
await sleep(400);
const guide = await ev(`({
  open: !!document.querySelector('.guide'),
  lead: document.querySelector('.guide-lead')?.textContent ?? '',
  bad: /(基础机构|动力传动|大型装备|747|活塞环|喷注器|刹车盘|每台机器)/.test(document.querySelector('.guide')?.textContent ?? ''),
  sections: document.querySelectorAll('.guide-section').length
})`);
check('说明弹窗：相机专属且无旧机器残留', guide.open && guide.lead.includes('35mm 单反相机') && !guide.bad && guide.sections >= 7, guide);
await shot('final-06-guide.png');
await b.eval(`document.querySelector('.guide .catalogue-close')?.click()`);
await sleep(300);

// 目录弹窗：只有一台相机 + 缩略图加载
await clickText('目录');
await sleep(500);
const cat = await ev(`({
  open: !!document.querySelector('.catalogue:not(.guide)'),
  cards: document.querySelectorAll('.catalogue-card').length,
  name: document.querySelector('.catalogue-card .card-name')?.textContent,
  thumbOK: (()=>{const i=document.querySelector('.catalogue-card .card-thumb');return !!i && i.complete && i.naturalWidth>0})()
})`);
check('目录只有相机且缩略图正常', cat.open && cat.cards === 1 && cat.name === '35mm 单反相机' && cat.thumbOK, cat);
await shot('final-07-catalogue.png');
await b.eval(`document.querySelector('.catalogue:not(.guide) .catalogue-close')?.click()`);
await sleep(300);

// 搜索零件
await b.eval(`(()=>{const i=document.getElementById('part-search');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'反光镜');i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
await sleep(500);
const search = await ev(`({count: document.querySelectorAll('.search-results li').length, first: document.querySelector('.search-name')?.textContent})`);
check('搜索「反光镜」有结果', search.count > 0 && search.first?.includes('反光镜'), search);
await b.eval(`document.getElementById('part-search').blur()`);
await sleep(300);

// 点选零件 → 说明卡（选机匣，避开默认已选中的反光镜）
await b.eval(`document.querySelectorAll('.parts tbody tr')[0].click()`);
await sleep(500);
const picked = await ev(`({name: document.querySelector('.caption h3')?.textContent, body: document.querySelector('.caption-body')?.textContent?.slice(0,40)})`);
check('零件点选弹出说明卡', picked.name === '机匣', picked);

// 逐步拆解
const stepBefore = await ev(`document.querySelector('.stepper-count')?.textContent.trim()`);
await b.eval(`document.querySelector('.stepper button[aria-label="下一步"]')?.click()`);
await sleep(500);
const stepAfter = await ev(`document.querySelector('.stepper-count')?.textContent.trim()`);
check('逐步拆解按钮生效', stepBefore !== stepAfter, { stepBefore, stepAfter });

// 拆解滑杆
await b.eval(`(()=>{const i=document.querySelector('.slider input[type=range]');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'0.7');i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
await sleep(500);
const slider = await ev(`document.querySelector('.slider output')?.textContent.trim()`);
check('拆解滑杆生效', slider === '70%', slider);

// 导出菜单 + JSON 下载（拦截 a.click 验证导出逻辑，不依赖 headless 落盘）
await b.eval(`(()=>{window.__dl=[];const orig=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){window.__dl.push({name:this.download,isBlob:this.href.startsWith('blob:')});return orig.call(this)}})()`);
await clickText('导出');
await sleep(300);
const menu = await ev(`[...document.querySelectorAll('.export-menu button')].map(b=>b.textContent.trim())`);
check('导出菜单三项齐全', menu.length === 3 && menu.some(m => m.includes('图版 PNG')) && menu.some(m => m.includes('拆装动画')) && menu.some(m => m.includes('零件数据')), menu);
await b.eval(`[...document.querySelectorAll('.export-menu button')].find(b=>b.textContent.includes('零件数据'))?.click()`);
await sleep(1600);
const dl = await ev(`window.__dl`);
check('JSON 导出触发下载且文件名正确', dl.some(x => x.name === 'camera-slr.json' && x.isBlob), dl);

// 复位
await clickText('复位');
await sleep(700);
const reset = await ev(`({explode: document.querySelector('.slider output')?.textContent.trim(), step: document.querySelector('.stepper-count')?.textContent.trim()})`);
check('复位生效', reset.explode === '0%', reset);

await shot('final-01-assembly.png');
console.log('ERRORS', JSON.stringify([...new Set(b.errors)]));
const failed = results.filter(r => !r.ok);
console.log('SUMMARY', `${results.length - failed.length}/${results.length} passed`, failed.map(f => f.name));
b.close();
