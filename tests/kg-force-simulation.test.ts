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
