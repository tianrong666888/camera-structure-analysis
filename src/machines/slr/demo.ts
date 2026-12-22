import type { Vec3 } from '../types';

/**
 * 光路坐标取自 data.ts 的 CAM（axisY=55、lensEnd=122、sensorX=0）。
 * 这里内联数值而非 import CAM，避免与 data.ts 形成循环依赖（data.ts 也会 import 本模块的 slrDemo）。
 */

/**
 * 两个专项演示的相位（模块级，像 camMotion 一样逐帧推进，不触发 React 重渲染）。
 *   rayPhase  0–1：一束光沿取景光路走完一圈
 *   lensPhase 0–1：镜头组件沿光轴依次抽出，再合回去
 */
export const slrDemo = { mode: 'none' as 'none' | 'ray' | 'lens', rayPhase: 0, lensPhase: 0 };

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const ease = (t: number) => t * t * (3 - 2 * t);

/** 取景光路：镜头前方 → 前/后镜片 → 45° 反光镜 → 对焦屏 → 五棱镜两次反射 → 目镜 → 眼睛。 */
export const VIEW_PATH: Vec3[] = [
  [156, 55, 0],
  [120, 55, 0],
  [48, 55, 0],
  [34, 55, 0],
  [20, 66, 0],
  [20, 83, 0],
  [22, 101, 0],
  [40, 96, 0],
  [22, 88, 0],
  [-70, 88, 0],
  [-92, 88, 0],
];

/** 曝光光路：反光镜抬起后，光沿光轴直达感光元件。 */
export const EXPOSE_PATH: Vec3[] = [
  [156, 55, 0],
  [120, 55, 0],
  [48, 55, 0],
  [6, 55, 0],
];

/** 镜头拆解顺序：从最前的镜片到卡口，各自在 0–1 相位里抽出的窗口。 */
export const LENS_STAGE: Array<{ id: string; from: number; to: number }> = [
  { id: 'front-element', from: 0.02, to: 0.3 },
  { id: 'aperture', from: 0.14, to: 0.42 },
  { id: 'focus-ring', from: 0.26, to: 0.54 },
  { id: 'lens-barrel', from: 0.38, to: 0.66 },
  { id: 'rear-element', from: 0.5, to: 0.78 },
  { id: 'mount', from: 0.62, to: 0.9 },
];

/** 一个镜头零件在相位 p 时的抽出比例：0 = 装配，1 = 完全抽离；后半段合回。 */
export function lensTravel(p: number, from: number, to: number): number {
  if (p < from) return 0;
  if (p <= to) return ease(ramp(p, from, to));
  // 全部抽出后停一拍，再从 0.94 开始按抽出顺序的逆序合回。
  return 1 - ease(ramp(p, 0.94, 1));
}

/** 沿折线按累计弧长取点，t∈[0,1]；保证光点在拐角处匀速，而不是在长段上变慢。 */
export function pathPoint(path: Vec3[], t: number): Vec3 {
  const seg: number[] = [];
  let total = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const [ax, ay, az] = path[i];
    const [bx, by, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    seg.push(len);
    total += len;
  }
  let d = clamp01(t) * total;
  for (let i = 0; i < seg.length; i += 1) {
    if (d <= seg[i] || i === seg.length - 1) {
      const k = seg[i] > 0 ? clamp01(d / seg[i]) : 0;
      const a = path[i], b = path[i + 1];
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    }
    d -= seg[i];
  }
  return path[path.length - 1];
}

/** 取景光路的总长（模型单位），给光点速度用。 */
export function pathLength(path: Vec3[]): number {
  let total = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const [ax, ay, az] = path[i];
    const [bx, by, bz] = path[i + 1];
    total += Math.hypot(bx - ax, by - ay, bz - az);
  }
  return total;
}
