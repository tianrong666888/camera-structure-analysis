import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { M, Part } from '../../scene/Part';
import { Callout } from '../../scene/Overlay';
import { HALF_PI } from '../../scene/parts';
import { useStudio } from '../../state';
import type { MachineDef, Vec3 } from '../types';
import { Box, Cyl, Plate, Turn, YZ_X, level, poly, roundRect, tube } from '../kit';
import { BOLT_SETS, CAM, CAMERA, CENTRE_LINES, GUIDES, NEIGHBOURS, PARTS, STEPS } from './data';
import { slrDemo } from './demo';
import { LensSlide, LightPathAnimation } from './anim';

/**
 * 一次拍照循环的相位（0–1）。所有动作共用这一个相位量：
 *   0.00–0.18 取景（反光镜落下 45°）
 *   0.18–0.32 反光镜抬起
 *   0.32–0.62 快门开 → 曝光（帘幕上升，露出感光元件）
 *   0.62–0.80 快门关（帘幕回落）
 *   0.80–1.00 反光镜落下复位
 */
export const camMotion = { phase: 0 };

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

/** 反光镜抬升角（弧度）：0 = 落下成 45°，1 = 完全抬起贴住对焦屏。纯函数，供单测。 */
export function mirrorLift(p: number): number {
  if (p < 0.18) return 0;
  if (p < 0.32) return ramp(p, 0.18, 0.32);
  if (p < 0.8) return 1;
  return 1 - ramp(p, 0.8, 1);
}

/** 快门开度（0–1）：0 = 帘幕遮住感光元件，1 = 全开。纯函数，供单测。 */
export function shutterOpen(p: number): number {
  if (p < 0.32) return 0;
  if (p < 0.42) return ramp(p, 0.32, 0.42);
  if (p < 0.56) return 1;
  if (p < 0.68) return 1 - ramp(p, 0.56, 0.68);
  return 0;
}

/** 相位推进：只在"运转"时前进，dt 截断防跳帧。两个演示各有自己的相位。 */
export function SlrDriver() {
  useFrame((_, rawDt) => {
    if (!useStudio.getState().running) return;
    const dt = Math.min(rawDt, 0.05);
    camMotion.phase = (camMotion.phase + dt * 0.22) % 1;
    if (slrDemo.mode === 'ray') slrDemo.rayPhase = (slrDemo.rayPhase + dt * 0.2) % 1;
    if (slrDemo.mode === 'lens') slrDemo.lensPhase = (slrDemo.lensPhase + dt * 0.16) % 1;
  }, -1);
  return null;
}

/** 反光镜：绕上边缘铰链（沿 z 轴）翻转。铰链组先平移到轴心，再转，再归位。 */
function Mirror() {
  const pivot = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!pivot.current) return;
    const t = mirrorLift(camMotion.phase);
    // 落下 -45°（镜面朝前下把光折向上），抬起转到接近水平贴住对焦屏。
    pivot.current.rotation.z = -HALF_PI / 2 + t * HALF_PI / 2;
  });
  const h = CAM.hinge;
  const L = CAM.mirrorLen;
  return (
    <Part id="mirror">
      <group ref={pivot} position={h}>
        <group position={[-h[0], -h[1], -h[2]]}>
          {/* 镜面：从铰链 (6,80) 斜向下延伸到 (34,52)，厚 1.6，宽 44 */}
          <Plate k="slr-mirror" shape={poly([[6, 80], [34, 52], [33, 51], [5, 79]])} depth={44} p={[0, 0, -22]} />
        </group>
      </group>
      <Callout id="mirror" p={[20, 66, -23]} />
    </Part>
  );
}

/** 快门帘幕：单片薄板沿 y 上升露出感光元件。 */
function Shutter() {
  const curtain = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!curtain.current) return;
    curtain.current.position.y = shutterOpen(camMotion.phase) * 26;
  });
  return (
    <Part id="shutter">
      <group ref={curtain}>
        <Box c={[CAM.sensorX + 1.2, CAM.axisY, 0]} s={[1.4, 25, 38]} />
      </group>
      <Callout id="shutter" p={[CAM.sensorX + 2, CAM.axisY + 13, 20]} />
    </Part>
  );
}

/** 机匣：薄壁盒，前壁开卡口孔、后壁开目镜孔；侧板只留远侧（z<0），近侧剖掉露出内部。 */
function BodyShell() {
  const { bx0, bx1, by0, by1, hz, wall, axisY } = CAM;
  const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
  const depth = bx1 - bx0, height = by1 - by0;
  return (
    <Part id="body-shell">
      {/* 前壁：开半径 30 的卡口孔（形状在 y-z 平面，沿 x 拉伸） */}
      <Plate k="slr-body-front" shape={roundRect(by0, -hz, by1, hz, 3, [[axisY, 0, 30]])} depth={wall} p={[bx1 - wall, 0, 0]} r={YZ_X} />
      {/* 后壁：开半径 16 的目镜孔 */}
      <Plate k="slr-body-back" shape={roundRect(by0, -hz, by1, hz, 3, [[88, 0, 16]])} depth={wall} p={[bx0, 0, 0]} r={YZ_X} />
      {/* 顶板、底板 */}
      <Box c={[cx, by1 - wall / 2, 0]} s={[depth, wall, hz * 2]} />
      <Box c={[cx, by0 + wall / 2, 0]} s={[depth, wall, hz * 2]} />
      {/* 两侧板：装配时是完整封闭机身；剖视切掉 z>0 的近侧板，露出内部光路 */}
      <Box c={[cx, cy, -hz + wall / 2]} s={[depth, height, wall]} />
      <Box c={[cx, cy, hz - wall / 2]} s={[depth, height, wall]} />
      <Callout id="body-shell" p={[bx0 + 12, by1 - 6, -hz * 0.6]} />
    </Part>
  );
}

function LensMount() {
  return (
    <Part id="mount">
      <Turn k="slr-mount" profile={tube(35, CAM.mountX - 1, CAM.mountX + 6, 4)} axis="x" p={[0, CAM.axisY, 0]} seg={48} />
      <Callout id="mount" p={[CAM.mountX + 2, CAM.axisY + 36, 0]} />
    </Part>
  );
}

function LensBarrel() {
  return (
    <Part id="lens-barrel">
      <Turn k="slr-barrel" profile={tube(38, 40, CAM.lensEnd, 3.2)} axis="x" p={[0, CAM.axisY, 0]} seg={48} />
      <Callout id="lens-barrel" p={[100, CAM.axisY + 40, 0]} />
    </Part>
  );
}

function FocusRing() {
  return (
    <Part id="focus-ring">
      <Turn k="slr-focus" profile={tube(41, 62, 88, 3)} axis="x" p={[0, CAM.axisY, 0]} seg={48} />
      <Callout id="focus-ring" p={[75, CAM.axisY + 43, 0]} />
    </Part>
  );
}

function Aperture() {
  return (
    <Part id="aperture">
      <Turn k="slr-aperture" profile={tube(34, 70, 72, 18)} axis="x" p={[0, CAM.axisY, 0]} seg={48} />
      <Callout id="aperture" p={[71, CAM.axisY + 36, 0]} />
    </Part>
  );
}

function FrontElement() {
  return (
    <Part id="front-element">
      <Turn k="slr-fe" profile={tube(33, CAM.lensEnd - 5, CAM.lensEnd, 2)} axis="x" p={[0, CAM.axisY, 0]} seg={48} />
      <Callout id="front-element" p={[CAM.lensEnd - 2, CAM.axisY + 35, -8]} />
    </Part>
  );
}

function RearElement() {
  return (
    <Part id="rear-element">
      <Turn k="slr-re" profile={tube(28, 46, 50, 2)} axis="x" p={[0, CAM.axisY, 0]} seg={48} />
      <Callout id="rear-element" p={[48, CAM.axisY + 30, 8]} />
    </Part>
  );
}

function FocusingScreen() {
  return (
    <Part id="focusing-screen">
      <Box c={[20, 83, 0]} s={[34, 1.2, 44]} />
      <Callout id="focusing-screen" p={[34, 84, -20]} />
    </Part>
  );
}

/** 五棱镜：屋脊五边形（x-y 平面），沿 z 拉伸 44。 */
function Pentaprism() {
  const x0 = CAM.prismX0, x1 = CAM.prismX1;
  return (
    <Part id="pentaprism">
      <Plate
        k="slr-prism"
        shape={poly([[x0, 85], [x1, 85], [x1, 100], [x0 + 22, 108], [x0, 100]])}
        depth={44} p={[0, 0, -22]}
      />
      <Callout id="pentaprism" p={[x1 - 4, 104, -23]} />
    </Part>
  );
}

function Eyepiece() {
  return (
    <Part id="eyepiece">
      <Turn k="slr-eyepiece" profile={tube(15, -82, -64, 3)} axis="x" p={[0, 88, 0]} seg={40} />
      <Callout id="eyepiece" p={[-80, 88 + 16, 0]} />
    </Part>
  );
}

function Sensor() {
  return (
    <Part id="sensor">
      <Box c={[CAM.sensorX, CAM.axisY, 0]} s={[1.6, CAM.sensorH, CAM.sensorW]} />
      <Callout id="sensor" p={[CAM.sensorX + 1, CAM.axisY - 14, 19]} />
    </Part>
  );
}

function TopCover() {
  return (
    <Part id="top-cover">
      <Box c={[-18, 104, 0]} s={[104, 4, CAM.hz * 2]} />
      <Callout id="top-cover" p={[-40, 106, -50]} />
    </Part>
  );
}

function PrismCover() {
  const x0 = CAM.prismX0, x1 = CAM.prismX1;
  return (
    <Part id="prism-cover">
      <Plate
        k="slr-prism-cover"
        shape={poly([[x0 - 2, 106], [x1 + 2, 106], [x1 + 2, 103], [x0 + 22, 111], [x0 - 2, 103]])}
        depth={48} p={[0, 0, -24]}
      />
      <Callout id="prism-cover" p={[x1, 110, -25]} />
    </Part>
  );
}

function ShutterButton() {
  return (
    <Part id="shutter-button">
      <Cyl c={[18, 108, 0]} r={5} len={4} axis="y" seg={24} />
      <Callout id="shutter-button" p={[18, 111, 0]} />
    </Part>
  );
}

function ModeDial() {
  return (
    <Part id="mode-dial">
      <Cyl c={[-30, 108, 0]} r={12} len={4} axis="y" seg={32} />
      <Callout id="mode-dial" p={[-30, 111, 0]} />
    </Part>
  );
}

function HotShoe() {
  return (
    <Part id="hot-shoe">
      <Box c={[22, 112, 0]} s={[22, 2.5, 18]} />
      <Callout id="hot-shoe" p={[22, 114, 0]} />
    </Part>
  );
}

function BackCover() {
  return (
    <Part id="back-cover">
      <Plate k="slr-back" shape={roundRect(CAM.by0, -CAM.hz, CAM.by1, CAM.hz, 3, [[88, 0, 16]])} depth={2} p={[-74, 0, 0]} r={YZ_X} />
      <Callout id="back-cover" p={[-76, 60, -40]} />
    </Part>
  );
}

function Lcd() {
  return (
    <Part id="lcd">
      <Plate k="slr-lcd" shape={roundRect(40, -34, 78, 34, 2)} depth={1} p={[-76.5, 0, 0]} r={YZ_X} />
      <Callout id="lcd" p={[-78, 70, 0]} />
    </Part>
  );
}

function Grip() {
  return (
    <Part id="grip">
      <Plate k="slr-grip" shape={poly([[-10, 10], [24, 10], [24, 74], [-10, 74]])} depth={14} p={[0, 0, -84]} />
      <Callout id="grip" p={[8, 42, -85]} />
    </Part>
  );
}

function Battery() {
  return (
    <Part id="battery">
      <Box c={[6, 34, -80]} s={[26, 34, 10]} />
      <Callout id="battery" p={[6, 50, -81]} />
    </Part>
  );
}

function BottomCover() {
  return (
    <Part id="bottom-cover">
      <Box c={[(CAM.bx0 + CAM.bx1) / 2, 5, 0]} s={[CAM.bx1 - CAM.bx0, 4, CAM.hz * 2]} />
      <Callout id="bottom-cover" p={[-40, 3, -50]} />
    </Part>
  );
}

function TripodMount() {
  return (
    <Part id="tripod-mount">
      <Turn k="slr-tripod" profile={tube(13, -2, 3, 4)} axis="y" p={[-18, 0, 0]} seg={32} />
      <Callout id="tripod-mount" p={[-18, -2, 0]} />
    </Part>
  );
}

export function Slr() {
  return (
    <group>
      <BodyShell />
      <LensSlide id="mount"><LensMount /></LensSlide>
      <LensSlide id="lens-barrel"><LensBarrel /></LensSlide>
      <LensSlide id="focus-ring"><FocusRing /></LensSlide>
      <LensSlide id="aperture"><Aperture /></LensSlide>
      <LensSlide id="front-element"><FrontElement /></LensSlide>
      <LensSlide id="rear-element"><RearElement /></LensSlide>
      <Mirror />
      <FocusingScreen />
      <Pentaprism />
      <Eyepiece />
      <Shutter />
      <Sensor />
      <TopCover />
      <PrismCover />
      <ShutterButton />
      <ModeDial />
      <HotShoe />
      <BackCover />
      <Lcd />
      <Grip />
      <Battery />
      <BottomCover />
      <TripodMount />
      <LightPathAnimation />
    </group>
  );
}

/** 标题栏里的演示切换：成像原理 / 镜头拆解，直接跳到对应讲解步骤。 */
function SlrControls() {
  const step = useStudio((s) => s.step);
  const set = useStudio((s) => s.set);
  const go = (index: number) => {
    const { state, apply } = STEPS[index];
    apply?.();
    const { viewNonce } = useStudio.getState();
    set({
      step: index, explode: state.explode, section: state.section, running: state.running,
      selected: state.select, focus: state.focus, view: 'perspective', viewNonce: viewNonce + 1,
    });
  };
  return (
    <div className="slr-demo" role="group" aria-label="专项演示">
      <button type="button" className={step === 4 ? 'is-on' : ''} onClick={() => go(4)} title="两条光路同时流动：取景经五棱镜到目镜，曝光直达感光元件">成像原理</button>
      <button type="button" className={step === 5 ? 'is-on' : ''} onClick={() => go(5)} title="镜头六件沿光轴依次抽出再合回">镜头拆解</button>
    </div>
  );
}

export const slr: MachineDef = level({
  id: 'slr',
  unit: 0.048,
  bounds: [[-84, 0, -86], [CAM.lensEnd, 116, CAM.hz]],
  name: '35mm 单反相机',
  en: '35mm SLR Camera',
  subtitle: '装配体 · 全剖视 · 三视图 · 拍照联动 · 成像原理 · 镜头拆解',
  summary: '24 种零件 · 镜头/反光镜/五棱镜/快门/感光元件，可拆解可剖视，会模拟拍照，双光路成像与镜头拆解动画',
  drawingNo: 'CAM-SLR-00',
  scale: '1 : 2',
  parts: PARTS,
  boltSets: BOLT_SETS,
  neighbours: NEIGHBOURS,
  guides: GUIDES,
  centreLines: CENTRE_LINES,
  steps: STEPS,
  camera: CAMERA,
  Model: Slr,
  Driver: SlrDriver,
  Controls: SlrControls,
});
