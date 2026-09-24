import { describe, expect, test } from "vite-plus/test";
import { entitiesInRect } from "../src/components/data-display/knowledge-graph/utils";
import { createKgForceEngine } from "../src/components/data-display/knowledge-graph/engines/kg-force";
import type { KnowledgeGraphData } from "../src/components/data-display/knowledge-graph/types";

const positions = {
  a: { x: 10, y: 10 },
  b: { x: 100, y: 100 },
  c: { x: 250, y: 40 },
};

describe("entitiesInRect（圈选命中）", () => {
  test("命中矩形内的实体", () => {
    const hit = entitiesInRect(["a", "b", "c"], positions, { x0: 0, y0: 0, x1: 120, y1: 120 });
    expect(hit.sort()).toEqual(["a", "b"]);
  });

  test("反向拖拽（右下 → 左上）内部自动归一化", () => {
    const hit = entitiesInRect(["a", "b", "c"], positions, { x0: 120, y0: 120, x1: 0, y1: 0 });
    expect(hit.sort()).toEqual(["a", "b"]);
  });

  test("边界包含与空结果", () => {
    expect(entitiesInRect(["a"], positions, { x0: 10, y0: 10, x1: 10, y1: 10 })).toEqual(["a"]);
    expect(entitiesInRect(["a"], positions, { x0: 500, y0: 500, x1: 600, y1: 600 })).toEqual([]);
  });

  test("缺少坐标的 id 被忽略", () => {
    expect(entitiesInRect(["ghost"], positions, { x0: 0, y0: 0, x1: 999, y1: 999 })).toEqual([]);
  });
});

describe("createKgForceEngine（外部引擎适配器）", () => {
  test("name 为 kg-force", () => {
    expect(createKgForceEngine().name).toBe("kg-force");
  });

  test("为每个实体返回有限坐标", () => {
    const data: KnowledgeGraphData = {
      schema: {
        entityTypes: { person: { label: "人物", color: "#3b82f6" } },
        relationTypes: { knows: { label: "认识", color: "#94a3b8" } },
      },
      entities: [
        { id: "u1", type: "person", label: "张三" },
        { id: "u2", type: "person", label: "李四" },
      ],
      relations: [{ id: "r1", source: "u1", target: "u2", type: "knows" }],
    };
    const engine = createKgForceEngine();
    const out = engine.compute(data, { width: 400, height: 300, maxIterations: 20 });
    expect(Object.keys(out).sort()).toEqual(["u1", "u2"]);
    for (const p of Object.values(out)) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
  });

  test("透传 initial 坐标（preserveExisting 场景）", () => {
    const data: KnowledgeGraphData = {
      schema: {
        entityTypes: { person: { label: "人物", color: "#3b82f6" } },
        relationTypes: {},
      },
      entities: [{ id: "u1", type: "person", label: "张三" }],
      relations: [],
    };
    const engine = createKgForceEngine();
    const out = engine.compute(data, { maxIterations: 1 }, { initial: { u1: { x: 7, y: 9 } } });
    expect(out.u1).toBeDefined();
  });
});
