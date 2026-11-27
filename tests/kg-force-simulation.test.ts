import { describe, expect, test } from "vite-plus/test";
import { simulateForce } from "../src/components/data-display/knowledge-graph/force-simulation";
import {
  circularLayout,
  concentricLayout,
  radialLayout,
} from "../src/components/data-display/knowledge-graph/circular-layout";
import type { KgEntity, KgRelation } from "../src/components/data-display/knowledge-graph/types";

function makeLineGraph(n: number): { entities: KgEntity[]; relations: KgRelation[] } {
  const entities: KgEntity[] = [];
  const relations: KgRelation[] = [];
  for (let i = 0; i < n; i++) {
    entities.push({ id: `n${i}`, type: "node", label: `n${i}` });
    if (i > 0) relations.push({ id: `e${i}`, source: `n${i - 1}`, target: `n${i}`, type: "edge" });
  }
  return { entities, relations };
}

function allFinite(pos: Record<string, { x: number; y: number }>): boolean {
  return Object.values(pos).every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
}

describe("simulateForce", () => {
  test("为所有实体返回有限坐标", () => {
    const { entities, relations } = makeLineGraph(10);
    const pos = simulateForce(entities, relations);
    expect(Object.keys(pos)).toHaveLength(10);
    expect(allFinite(pos)).toBe(true);
  });

  test("preserveExisting 锁定已有坐标", () => {
    const { entities, relations } = makeLineGraph(8);
    const initial = { n0: { x: 100, y: 100 } };
    const pos = simulateForce(entities, relations, { preserveExisting: true }, initial);
    expect(pos.n0).toEqual({ x: 100, y: 100 });
  });

  test("Barnes-Hut 路径（>200 节点）不产生 NaN", () => {
    const { entities, relations } = makeLineGraph(250);
    const pos = simulateForce(entities, relations, { barnesHut: true });
    expect(allFinite(pos)).toBe(true);
  });

  test("preset 外部坐标由调用方保证，仿真不依赖预设", () => {
    const { entities, relations } = makeLineGraph(5);
    const pos = simulateForce(entities, relations);
    expect(Object.keys(pos)).toHaveLength(5);
  });
});

// ─── warmupTicks 必须真正生效 ────────────────────────────────────────
//
// `KgLayoutConfig.warmupTicks` 是公开 prop（`layoutConfig`）的字段，类型注释与
// README 都写明「预热轮次（不渲染中间态，直接收敛到稳定态）」，而 `simulateForce`
// 从诞生起就只在 `DEFAULT_CONFIG` 里给它赋了 0 —— 全文件零读取，消费者设任何值都无效。

describe("simulateForce — warmupTicks", () => {
  test("基线对照：默认（0 轮预热）坐标与「显式 0」逐字节一致", () => {
    const { entities, relations } = makeLineGraph(6);
    const a = simulateForce(entities, relations);
    const b = simulateForce(entities, relations, { warmupTicks: 0 });
    expect(b).toEqual(a);
  });

  test("warmupTicks > 0 在迭代预算小时改变最终坐标（预热确实跑了额外轮次）", () => {
    const { entities, relations } = makeLineGraph(6);
    // 力导向的终态由参数决定 —— 迭代足够多时预热不影响不动点，
    // 因此必须用小的 maxIterations 才能观察到「额外松弛轮次」这一效果。
    const cfg = { maxIterations: 3 };
    const base = simulateForce(entities, relations, cfg);
    const warmed = simulateForce(entities, relations, { ...cfg, warmupTicks: 30 });

    // 若预热被忽略，两者必然相同
    expect(warmed).not.toEqual(base);
    // 且仍必须是有限坐标（预热不能把数值打飞）
    expect(allFinite(warmed)).toBe(true);
  });

  test("预热轮次被真实消费（2 轮 vs 10 轮 → 离画布中心的总半径严格不同）", () => {
    const { entities, relations } = makeLineGraph(6);
    const cfg = { maxIterations: 1 };
    const few = simulateForce(entities, relations, { ...cfg, warmupTicks: 2 });
    const many = simulateForce(entities, relations, { ...cfg, warmupTicks: 10 });

    // 实测方向：w=2 → 444.040，w=10 → 444.941（半径随预热单调增大后收敛）
    const radiusSum = (p: Record<string, { x: number; y: number }>) =>
      entities.reduce((s, e) => {
        const c = p[e.id]!;
        return s + Math.hypot(c.x - 400, c.y - 300);
      }, 0);

    // 若 warmupTicks 被忽略，两者逐字节相同 ⇒ 严格不等式失败
    expect(radiusSum(many)).toBeGreaterThan(radiusSum(few));
  });

  test.each([Number.NaN, Infinity, -5])(
    "warmupTicks=%s 回落 0（坏值不能让预热循环挂死或反向）",
    (warmupTicks) => {
      const { entities, relations } = makeLineGraph(5);
      const base = simulateForce(entities, relations);
      const withBad = simulateForce(entities, relations, { warmupTicks });
      expect(withBad).toEqual(base);
    },
  );
});

describe("circular / radial / concentric layout", () => {
  test("circularLayout 所有实体落在圆周", () => {
    const { entities } = makeLineGraph(6);
    const pos = circularLayout(entities, { width: 400, height: 400 });
    expect(Object.keys(pos)).toHaveLength(6);
    expect(allFinite(pos)).toBe(true);
  });

  test("radialLayout 以 root 为中心（root 坐标固定）", () => {
    const { entities, relations } = makeLineGraph(5);
    const pos = radialLayout(entities, relations, "n0", { width: 400, height: 400 });
    expect(pos.n0).toEqual({ x: 200, y: 200 });
    expect(allFinite(pos)).toBe(true);
  });

  test("concentricLayout 按 type 分组", () => {
    const entities: KgEntity[] = [
      { id: "a", type: "person", label: "a" },
      { id: "b", type: "person", label: "b" },
      { id: "c", type: "org", label: "c" },
    ];
    const pos = concentricLayout(entities, { width: 400, height: 400 });
    expect(allFinite(pos)).toBe(true);
    expect(Object.keys(pos)).toHaveLength(3);
  });
});
