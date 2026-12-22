import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OVERLAY_LAYER } from '../../scene/InkRenderer';
import { tint } from '../../scene/ink';
import type { Vec3 } from '../types';
import { EXPOSE_PATH, LENS_STAGE, VIEW_PATH, lensTravel, pathPoint, slrDemo } from './demo';

/** 模型坐标（mm）→ 场景坐标：machine-root 用 unit 缩放，overlay 挂在 scene 根，须同步缩放。 */
const UNIT = 0.048;
const v3 = (p: Vec3) => new THREE.Vector3(p[0] * UNIT, p[1] * UNIT, p[2] * UNIT);

/**
 * 一条光路：淡虚线引导 + 一个沿路径匀速跑的亮点。
 * 取景（rust）沿折线经反光镜、五棱镜到目镜；曝光（ink）沿光轴直达感光元件。
 */
function Ray({ path, tone, opacity }: { path: Vec3[]; tone: 'rust' | 'ink'; opacity: number }) {
  const { scene } = useThree();
  const objects = useMemo(() => {
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(path.map(v3)),
      tint(new THREE.LineBasicMaterial({ transparent: true, opacity, depthTest: false }), tone),
    );
    line.layers.set(OVERLAY_LAYER);
    line.frustumCulled = false;
    line.raycast = () => {};
    // 光点：内核 + 半透明光晕。注意 overlay 挂在 scene 根（不受 machine-root 的 unit 缩放），
    // 所以几何尺寸也要乘 UNIT，否则会变成遮住半个画面的大圆球。
    const bead = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.8 * UNIT, 12, 8),
      tint(new THREE.MeshBasicMaterial({ transparent: true, opacity: 1, depthTest: false }), tone),
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(3.4 * UNIT, 12, 8),
      tint(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthTest: false }), tone),
    );
    for (const m of [core, halo]) {
      m.layers.set(OVERLAY_LAYER);
      m.frustumCulled = false;
      m.raycast = () => {};
      bead.add(m);
    }
    return { line, bead, core, halo };
  }, [path, tone, opacity]);

  useEffect(() => {
    scene.add(objects.line, objects.bead);
    return () => {
      scene.remove(objects.line, objects.bead);
      objects.line.geometry.dispose();
      (objects.line.material as THREE.Material).dispose();
      objects.core.geometry.dispose();
      (objects.core.material as THREE.Material).dispose();
      objects.halo.geometry.dispose();
      (objects.halo.material as THREE.Material).dispose();
    };
  }, [scene, objects]);

  useFrame(() => {
    const on = slrDemo.mode === 'ray';
    objects.line.visible = on;
    objects.bead.visible = on;
    if (!on) return;
    const p = pathPoint(path, slrDemo.rayPhase);
    objects.bead.position.set(p[0] * UNIT, p[1] * UNIT, p[2] * UNIT);
  });

  return null;
}

/** 光路关键节点的小圆点（镜片/反光镜/对焦屏/五棱镜/目镜）。 */
function RayNodes() {
  const { scene } = useThree();
  const nodes = useMemo(() => {
    const pts: Vec3[] = [
      [120, 55, 0], [48, 55, 0], [20, 66, 0], [20, 83, 0], [22, 101, 0], [40, 96, 0], [-70, 88, 0],
    ];
    const group = new THREE.Group();
    for (const p of pts) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.9 * UNIT, 8, 6),
        tint(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthTest: false }), 'rust'),
      );
      m.position.copy(v3(p));
      m.layers.set(OVERLAY_LAYER);
      m.raycast = () => {};
      group.add(m);
    }
    return group;
  }, []);
  useEffect(() => {
    scene.add(nodes);
    return () => {
      scene.remove(nodes);
      nodes.traverse((o) => {
        if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
      });
    };
  }, [scene, nodes]);
  useFrame(() => { nodes.visible = slrDemo.mode === 'ray'; });
  return null;
}

/** 成像原理演示：两条光路并行流动 —— 取景经五棱镜到眼睛，曝光直达感光元件。 */
export function LightPathAnimation() {
  return (
    <group>
      <Ray path={VIEW_PATH} tone="rust" opacity={0.95} />
      <Ray path={EXPOSE_PATH} tone="ink" opacity={0.7} />
      <RayNodes />
    </group>
  );
}

/**
 * 镜头拆解演示：把 6 个镜头零件各包一层 group，逐帧按 lensPhase 沿 +x 抽出再合回。
 * 零件仍由 Part 包着，保留编号、点选与明细表联动。
 */
export function LensSlide({ id, children }: { id: string; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const stage = LENS_STAGE.find((s) => s.id === id);
  const index = LENS_STAGE.findIndex((s) => s.id === id);
  useFrame(() => {
    const group = ref.current;
    if (!group || !stage) return;
    const t = slrDemo.mode === 'lens' ? lensTravel(slrDemo.lensPhase, stage.from, stage.to) : 0;
    // 靠前的零件走得更远，展开后沿光轴一字排开，不互相穿过。
    // 幅度控制在 ~30mm 内，配合镜头特写视角，保证零件都留在画面里。
    group.position.x = t * (34 - index * 4);
  });
  return <group ref={ref}>{children}</group>;
}
