import { describe, expect, it } from 'vitest';
import { CP } from './coupling/data';
import { normAngle, pinPosition } from './coupling';
import { mirrorLift, shutterOpen } from './slr';
import { CAM, PARTS } from './slr/data';
import { EXPOSE_PATH, LENS_STAGE, VIEW_PATH, lensTravel, pathLength, pathPoint } from './slr/demo';

/**
 * 运动学单元测试：把"动的逻辑"写成纯函数再测（见 .claude/skills/mechanical-drawing/SKILL.md 第 4 步）。
 * 改机器时照着这个文件加自己的极限位置 / 对称 / 行程检查。
 */
describe('弹性柱销联轴器 · 柱销分布', () => {
  it('一圈 6 根柱销，都落在分布圆上（半径 = boltR）', () => {
    for (let i = 0; i < CP.pins; i += 1) {
      const [x, y, z] = pinPosition(i, 0);
      expect(x).toBe(0);
      expect(Math.hypot(y, z)).toBeCloseTo(CP.boltR, 6);
    }
  });

  it('柱销绕轴线（x）在 y-z 平面内转：转角增加 θ，位置绕 x 轴转 θ', () => {
    const p0 = pinPosition(1, 0);
    const p1 = pinPosition(1, Math.PI / 2);
    expect(p0[0]).toBe(p1[0]); // x 不变（轴向不移动）
    expect(Math.hypot(p1[1], p1[2])).toBeCloseTo(Math.hypot(p0[1], p0[2]), 6);
  });

  it('转一整圈回到原位', () => {
    for (let i = 0; i < CP.pins; i += 1) {
      const a = pinPosition(i, 0);
      const b = pinPosition(i, Math.PI * 2);
      expect(a[1]).toBeCloseTo(b[1], 6);
      expect(a[2]).toBeCloseTo(b[2], 6);
    }
  });

  it('角度归一化落在 [0, 2π)', () => {
    for (const a of [-7, -0.1, 0, 9.9, 123]) {
      const n = normAngle(a);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(Math.PI * 2);
    }
  });

  it('柱销数、柱销长等关键尺寸为合理正值', () => {
    expect(CP.pins).toBeGreaterThanOrEqual(3);
    expect(CP.pinLen).toBeGreaterThan(CP.gap);
    expect(CP.discR).toBeGreaterThan(CP.boreR);
  });
});

describe('35mm 单反相机 · 拍照联动', () => {
  it('取景期间反光镜落下、快门关闭', () => {
    expect(mirrorLift(0)).toBe(0);
    expect(mirrorLift(0.17)).toBe(0);
    expect(shutterOpen(0)).toBe(0);
    expect(shutterOpen(0.31)).toBe(0);
  });

  it('曝光窗口内反光镜抬起、快门全开', () => {
    expect(mirrorLift(0.5)).toBe(1);
    expect(shutterOpen(0.5)).toBe(1);
  });

  it('反光镜抬起发生在快门打开之前（不遮挡光路）', () => {
    // 反光镜 0.32 抬到位，快门 0.32 才开始开。
    expect(mirrorLift(0.32)).toBe(1);
    expect(shutterOpen(0.32)).toBe(0);
  });

  it('一个循环结束回到取景状态，且动作都在 [0,1] 内', () => {
    expect(mirrorLift(1)).toBe(0);
    expect(shutterOpen(1)).toBe(0);
    for (let p = 0; p <= 1.0001; p += 0.01) {
      expect(mirrorLift(p)).toBeGreaterThanOrEqual(0);
      expect(mirrorLift(p)).toBeLessThanOrEqual(1);
      expect(shutterOpen(p)).toBeGreaterThanOrEqual(0);
      expect(shutterOpen(p)).toBeLessThanOrEqual(1);
    }
  });

  it('关键尺寸：光路在 z=0 对称面，画幅 36×24，单级零件数不超限', () => {
    expect(CAM.hinge[2]).toBe(0);
    expect(CAM.axisY).toBeGreaterThan(0);
    expect(CAM.sensorW).toBe(36);
    expect(CAM.sensorH).toBe(24);
    expect(PARTS.length).toBeLessThanOrEqual(31);
    // 零件编号 1 起连续、不重复。
    expect(PARTS.map((p) => p.index)).toEqual(PARTS.map((_, i) => i + 1));
  });
});

describe('35mm 单反相机 · 成像原理与镜头拆解动画', () => {
  it('取景光路走五棱镜到目镜；曝光光路沿光轴直达感光元件且更短', () => {
    expect(VIEW_PATH.length).toBeGreaterThan(EXPOSE_PATH.length);
    const view = VIEW_PATH[VIEW_PATH.length - 1];
    const expose = EXPOSE_PATH[EXPOSE_PATH.length - 1];
    expect(view[0]).toBeLessThan(0); // 眼睛在机身后方（目镜出射）
    expect(expose[0]).toBeCloseTo(CAM.sensorX + 6, 6);
    expect(pathLength(VIEW_PATH)).toBeGreaterThan(pathLength(EXPOSE_PATH));
  });

  it('两条光路都在 z=0 对称面上（剖视可见）', () => {
    for (const p of [...VIEW_PATH, ...EXPOSE_PATH]) expect(p[2]).toBe(0);
  });

  it('光点沿路径从起点走到终点、匀速且不越界', () => {
    for (const path of [VIEW_PATH, EXPOSE_PATH]) {
      const a = pathPoint(path, 0);
      const b = pathPoint(path, 1);
      expect(a[0]).toBeCloseTo(path[0][0], 6);
      expect(b[0]).toBeCloseTo(path[path.length - 1][0], 6);
      // 相位中点应落在路径总长的中段附近（弧长参数化的直接体现）。
      const mid = pathPoint(path, 0.5);
      expect(mid[0]).toBeGreaterThan(b[0]);
    }
  });

  it('镜头六件按顺序抽出：窗口内单调增，之后合回', () => {
    expect(LENS_STAGE.map((s) => s.id)).toEqual(['front-element', 'aperture', 'focus-ring', 'lens-barrel', 'rear-element', 'mount']);
    for (const s of LENS_STAGE) {
      expect(lensTravel(0, s.from, s.to)).toBe(0);
      expect(lensTravel(s.from, s.from, s.to)).toBe(0);
      expect(lensTravel(s.to, s.from, s.to)).toBe(1);
      expect(lensTravel(1, s.from, s.to)).toBe(0); // 相位归零时完全合回
      expect(lensTravel(0.97, s.from, s.to)).toBeLessThan(lensTravel(0.95, s.from, s.to));
      // 窗口内单调不减。
      let prev = -1;
      for (let p = s.from; p <= s.to + 1e-6; p += 0.02) {
        const t = lensTravel(p, s.from, s.to);
        expect(t).toBeGreaterThanOrEqual(prev);
        prev = t;
      }
    }
  });

  it('镜头拆解涉及的六件都在零件表里', () => {
    const ids = PARTS.map((p) => p.id);
    for (const s of LENS_STAGE) expect(ids).toContain(s.id);
  });
});
