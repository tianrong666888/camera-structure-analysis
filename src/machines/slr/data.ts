import type { BoltSetDef, CameraDef, GuideDef, PartDef, StepDef, Vec3 } from '../types';
import { slrDemo } from './demo';

/**
 * 35mm 单反相机 · 35mm SLR Camera
 *
 * 是什么、讲什么：光线从镜头进来，被 45° 反光镜向上折到对焦屏，经五棱镜两次反射后
 *   从目镜进入眼睛——所以取景看到的和胶片/传感器拍到的是同一束光。按下快门时反光镜
 *   抬起、快门帘幕打开，光才落到感光元件上。动画让人看懂「取景—抬起—曝光—复位」的因果。
 *
 * 尺寸来源：通用 35mm 单反的公开结构与典型尺寸，按毫米建模，非具体型号，不画商标。
 *
 * 单位与坐标：毫米。+x 朝前（镜头方向），+y 朝上，地面 y=0（相机底面），
 *   左右对称面 z=0。光路（镜头→反光镜→对焦屏→五棱镜→目镜）整个放在 z=0 平面上，
 *   剖视固定沿 z=0 切掉 z>0 那半，剖开后从 +z 看进去正好看到完整光路剖面。
 *
 * 分级：24 个零件，一级即可（不超过线稿渲染器 31 个零件的上限）。
 */

/** 关键尺寸（毫米）。模型与说明共用。 */
export const CAM = {
  /** 机身外壳范围与壁厚。 */
  bx0: -70, bx1: 35, by0: 8, by1: 102, hz: 70, wall: 5,
  /** 光轴高度（y）与镜头前端 x。 */
  axisY: 55, lensEnd: 122, mountX: 35,
  /** 反光镜铰链（上边缘）与镜面长度。 */
  hinge: [6, 80, 0] as Vec3, mirrorLen: 40,
  /** 感光元件位置（x）与画幅 36×24。 */
  sensorX: 0, sensorW: 36, sensorH: 24,
  /** 五棱镜 x 范围。 */
  prismX0: 0, prismX1: 44,
};

export const PARTS: PartDef[] = [
  {
    id: 'body-shell', index: 1, name: '机匣', en: 'Body Shell', role: '承力 · 容置光路',
    material: '镁铝合金',
    description: '薄壁盒形机匣，前壁开卡口孔、后壁开目镜孔，壁厚 5 mm。剖开后内部是空的，反光镜腔、快门腔都装在里面。',
    explode: [0, 0, 0], stage: [1, 1],
  },
  {
    id: 'mount', index: 2, name: '镜头卡口', en: 'Lens Mount', role: '连接镜头',
    material: '不锈钢',
    description: '机匣前壁上的金属环，内径 30 mm，把镜头锁定在光轴上，保证镜片组与感光元件同心。',
    explode: [45, 0, 0], stage: [0.05, 0.35],
  },
  {
    id: 'lens-barrel', index: 3, name: '镜筒', en: 'Lens Barrel', role: '支承镜片组',
    material: '铝合金',
    description: '外径 38 mm 的薄壁筒，从卡口向前伸出到 x=122，内部中空让光线通过，外圆装对焦环。',
    explode: [74, 0, 0], stage: [0.04, 0.32],
  },
  {
    id: 'focus-ring', index: 4, name: '对焦环', en: 'Focus Ring', role: '调焦',
    material: '铝合金 · 滚花',
    description: '套在镜筒中段的粗环，转动它带动镜片组沿光轴前后移动，改变像距完成对焦。',
    explode: [58, 0, 0], stage: [0.06, 0.34],
  },
  {
    id: 'aperture', index: 5, name: '光圈', en: 'Aperture', role: '控制通光量',
    material: '不锈钢叶片',
    description: '镜筒中段的可变圆孔，内径 15 mm（示意值）。缩小光圈减少进光量、加大景深；动画里固定开度。',
    explode: [47, 0, 0], stage: [0.1, 0.38],
  },
  {
    id: 'front-element', index: 6, name: '前镜片组', en: 'Front Element', role: '会聚光线',
    material: '光学玻璃',
    description: '镜头最前端的双凸透镜，外径 33 mm，把前方景物的光线会聚进镜筒。',
    explode: [92, 0, 0], stage: [0.03, 0.3],
  },
  {
    id: 'rear-element', index: 7, name: '后镜片组', en: 'Rear Element', role: '校正像差',
    material: '光学玻璃',
    description: '靠近卡口的第二组透镜，外径 28 mm，与前组配合把像准确成在感光元件平面上。',
    explode: [35, 0, 0], stage: [0.12, 0.4],
  },
  {
    id: 'mirror', index: 8, name: '反光镜', en: 'Reflex Mirror', role: '折转光路 45°',
    material: '镀银玻璃',
    description: '45° 斜置的平面镜，上边缘铰接在对焦屏下方。取景时落下把水平光线向上折进五棱镜；曝光时向上翻起让光直达感光元件。',
    explode: [25, 44, 0], stage: [0.55, 0.85],
  },
  {
    id: 'focusing-screen', index: 9, name: '对焦屏', en: 'Focusing Screen', role: '成像 · 判断对焦',
    material: '磨砂玻璃',
    description: '水平放在反光镜上方，反光镜折上来的光在这里成实像，眼睛看到的对焦情况就取自这一层。',
    explode: [13, 54, 0], stage: [0.5, 0.8],
  },
  {
    id: 'pentaprism', index: 10, name: '五棱镜', en: 'Pentaprism', role: '两次反射 · 校正左右',
    material: '光学玻璃',
    description: '屋顶形五面体，把对焦屏上上下颠倒、左右相反的像再翻正两次，送到目镜。这是单反取景与画面一致的关键。',
    explode: [0, 73, 0], stage: [0.45, 0.75],
  },
  {
    id: 'eyepiece', index: 11, name: '取景目镜', en: 'Eyepiece', role: '放大取景像',
    material: '光学玻璃',
    description: '机匣后壁上的圆筒镜片，光轴高度 88 mm，把五棱镜送来的像放大后送进眼睛。',
    explode: [-80, 25, 0], stage: [0.3, 0.6],
  },
  {
    id: 'shutter', index: 12, name: '快门帘幕', en: 'Shutter Curtain', role: '控制曝光时间',
    material: '铝合金薄片',
    description: '紧贴感光元件前方的帘幕，平时遮住感光元件；曝光时向上移开一段固定时间，进光时长就是快门速度。',
    explode: [-45, 0, 0], stage: [0.7, 0.95],
  },
  {
    id: 'sensor', index: 13, name: '感光元件', en: 'Image Sensor', role: '光电转换',
    material: 'CMOS 硅片',
    description: '36×24 mm（全画幅）的薄片，位于机匣内 x=0 平面。曝光时把落在上面的光转换成电信号。',
    explode: [-62, 0, 0], stage: [0.72, 0.97],
  },
  {
    id: 'top-cover', index: 14, name: '顶盖', en: 'Top Cover', role: '包覆 · 承载控件',
    material: '镁铝合金',
    description: '机匣上方的薄板，装快门按钮和模式转盘；五棱镜舱单独高出机身，形成单反标志性的尖顶。',
    explode: [0, 56, 0], stage: [0.15, 0.45],
  },
  {
    id: 'prism-cover', index: 15, name: '五棱镜舱盖', en: 'Prism Housing', role: '包覆五棱镜',
    material: '镁铝合金',
    description: '罩住五棱镜的屋顶形外盖，与顶盖连成一体；剖视时切掉近侧一半，露出里面的五棱镜。',
    explode: [0, 74, 0], stage: [0.18, 0.48],
  },
  {
    id: 'shutter-button', index: 16, name: '快门按钮', en: 'Shutter Button', role: '触发拍照',
    material: '不锈钢',
    description: '顶盖前部的小圆柱，按下就启动一轮「反光镜抬起—快门开合—反光镜落下」的循环。',
    explode: [0, 78, 0], stage: [0.1, 0.4],
  },
  {
    id: 'mode-dial', index: 17, name: '模式转盘', en: 'Mode Dial', role: '选择曝光模式',
    material: '铝合金',
    description: '顶盖上的圆盘，切换自动、光圈优先、快门优先、手动等曝光模式。',
    explode: [0, 82, 0], stage: [0.1, 0.4],
  },
  {
    id: 'hot-shoe', index: 18, name: '热靴', en: 'Hot Shoe', role: '外接闪光灯',
    material: '不锈钢',
    description: '五棱镜舱顶部的金属座，卡入闪光灯并同时接通触发电路。',
    explode: [0, 90, 0], stage: [0.08, 0.38],
  },
  {
    id: 'back-cover', index: 19, name: '后盖', en: 'Back Cover', role: '包覆 · 装显示屏',
    material: '镁铝合金',
    description: '机匣后壁外侧的薄板，开目镜孔；拆下它才能取出感光元件与快门组件。',
    explode: [-90, 0, 0], stage: [0.25, 0.55],
  },
  {
    id: 'lcd', index: 20, name: '显示屏', en: 'LCD Monitor', role: '回放 · 参数设置',
    material: '玻璃面板',
    description: '后盖外侧的矩形屏，回放照片和显示拍摄参数；取景时单反主要靠光学目镜，屏幕可关闭。',
    explode: [-112, 0, 0], stage: [0.2, 0.5],
  },
  {
    id: 'grip', index: 21, name: '手柄', en: 'Grip', role: '握持 · 容纳电池',
    material: '工程塑料包胶',
    description: '机身左侧（z<0）的凸起握持部，内部空腔装电池。放在 z<0 那半，剖视切掉近侧后不挡住光路。',
    explode: [0, 0, -78], stage: [0.2, 0.5],
  },
  {
    id: 'battery', index: 22, name: '电池', en: 'Battery', role: '供电',
    material: '锂离子电芯',
    description: '手柄内的长方形电池，给机身、镜头对焦马达和感光元件供电。',
    explode: [0, 0, -60], stage: [0.35, 0.65],
  },
  {
    id: 'bottom-cover', index: 23, name: '底盖', en: 'Bottom Cover', role: '包覆 · 装三脚架孔',
    material: '镁铝合金',
    description: '机匣下方的薄板，中央装三脚架螺孔，拆下后可维护电池仓与底部机构。',
    explode: [0, -66, 0], stage: [0.3, 0.6],
  },
  {
    id: 'tripod-mount', index: 24, name: '三脚架螺孔', en: 'Tripod Socket', role: '固定三脚架',
    material: '不锈钢',
    description: '底盖中央的金属环，内孔配 1/4 英寸标准螺丝，把相机固定在三脚架上。',
    explode: [0, -84, 0], stage: [0.28, 0.58],
  },
];

/** 局部展开时一起散开的邻居。 */
export const NEIGHBOURS: Record<string, string[]> = {
  'lens-barrel': ['mount', 'lens-barrel', 'focus-ring', 'aperture', 'front-element', 'rear-element'],
  mount: ['mount', 'lens-barrel'],
  'focus-ring': ['focus-ring', 'lens-barrel'],
  aperture: ['aperture', 'front-element', 'rear-element'],
  'front-element': ['front-element', 'aperture'],
  'rear-element': ['rear-element', 'aperture'],
  mirror: ['mirror', 'focusing-screen', 'pentaprism'],
  'focusing-screen': ['focusing-screen', 'mirror', 'pentaprism'],
  pentaprism: ['pentaprism', 'focusing-screen', 'prism-cover'],
  shutter: ['shutter', 'sensor', 'back-cover'],
  sensor: ['sensor', 'shutter', 'back-cover'],
  grip: ['grip', 'battery'],
  battery: ['battery', 'grip'],
};

export const GUIDES: GuideDef[] = [
  { stage: 'lens-barrel', origin: [80, CAM.axisY, 0] },
  { stage: 'mirror', origin: [24, 66, 0] },
  { stage: 'pentaprism', origin: [22, 100, 0] },
  { stage: 'sensor', origin: [CAM.sensorX, CAM.axisY, 0] },
  { stage: 'back-cover', origin: [-72, 80, 0] },
];

/** 光轴点画线；半径给卡口视图一个十字中心线。 */
export const CENTRE_LINES: Array<[Vec3, Vec3, number?]> = [
  [[CAM.lensEnd + 8, CAM.axisY, 0], [-84, CAM.axisY, 0], 30],
  [[-74, 88, 0], [-60, 88, 0]],
];

export const STEPS: StepDef[] = [
  {
    title: '装配体 · 光学取景', en: 'Assembly · Optical Viewfinder',
    body: '光从镜头进来，被 45° 反光镜向上折到对焦屏，再经五棱镜两次反射从目镜进入眼睛。取景看到的，就是即将被拍下的那束光。',

    state: { explode: 0, section: false, running: true, select: 'mirror', focus: null },
    apply: () => { slrDemo.mode = 'none'; },
  },
  {
    title: '全剖 · 看光路', en: 'Section · Light Path',
    body: '沿 z=0 切掉近侧一半：镜头、反光镜、对焦屏、五棱镜、目镜和感光元件都在剖面上。注意手柄放在远侧，剖开后不挡光路。',

    state: { explode: 0, section: true, running: true, select: 'mirror', focus: null },
    apply: () => { slrDemo.mode = 'none'; },
  },
  {
    title: '曝光瞬间', en: 'Exposure',
    body: '反光镜向上翻起让开光路，快门帘幕向上移开，光直接落到感光元件上曝光；随后帘幕复位、反光镜落下，完成一次拍照。',

    state: { explode: 0, section: true, running: true, select: 'sensor', focus: 'sensor' },
    apply: () => { slrDemo.mode = 'none'; },
  },
  {
    title: '拆卸顺序', en: 'Disassembly',
    body: '先取下镜头组与顶盖、后盖、底盖，再依次取出五棱镜、对焦屏、反光镜，最后拆快门与感光元件；机匣留在原位作为基座。',

    state: { explode: 1, section: false, running: false, select: null, focus: null },
    apply: () => { slrDemo.mode = 'none'; },
  },
  {
    title: '成像原理 · 双光路', en: 'Imaging · Two Light Paths',
    body: '两条光路同时演示：锈色光沿镜头→反光镜→对焦屏→五棱镜→目镜进入眼睛，这就是取景；墨色光沿光轴直达感光元件，这是按下快门后的曝光。光点沿路径循环流动。',

    state: { explode: 0, section: false, running: true, select: null, focus: null },
    apply: () => { slrDemo.mode = 'ray'; slrDemo.rayPhase = 0; },
  },
  {
    title: '镜头拆解 · 顺序', en: 'Lens Teardown',
    body: '镜头六件沿光轴依次抽出、再合回：前镜片组 → 光圈 → 对焦环 → 镜筒 → 后镜片组 → 卡口。每件的抽出窗口错开，看清镜片与光圈在筒内的前后关系。',

    state: { explode: 0, section: false, running: true, select: null, focus: 'lens' },
    apply: () => { slrDemo.mode = 'lens'; slrDemo.lensPhase = 0; },
  },
];

export const BOLT_SETS: Record<string, BoltSetDef> = {};

export const CAMERA: CameraDef = {
  target: [18, 58, 0],
  // 这些是模型单位（毫米），level() 会按 unit 换算成场景单位。
  // offset 从右前上方看（+z 侧，剖视切掉近侧）；长度略放大让镜头前端不压到右栏。
  offset: [225, 180, 340],
  orthoDistance: 470,
  // 爆炸时零件散得开，镜头要退得更远（scale 加大）并往散开中心挪。
  exploded: { target: [18, 58, 0], scale: 1.7 },
  foci: {
    sensor: { target: [2, 55, 0], scale: 0.5 },
    prism: { target: [22, 96, 0], scale: 0.5 },
    // 镜头拆解特写：以镜头与抽出后的行程中心为目标，视角退远一点容纳整排零件。
    lens: { target: [80, 55, 0], scale: 0.86 },
  },
};
