import { describe, expect, test } from "vite-plus/test";
import { ref } from "vue";
import {
  circularLayout,
  concentricLayout,
  radialLayout,
} from "../src/components/data-display/knowledge-graph/circular-layout";
import { simulateForce } from "../src/components/data-display/knowledge-graph/force-simulation";
import type {
  KgEntity,
  KgLayoutConfig,
  KgPositions,
  KgRelation,
  KnowledgeGraphData,
} from "../src/components/data-display/knowledge-graph/types";
import { useGraphLayout } from "../src/components/data-display/knowledge-graph/use-graph-layout";
import { useVirtualRender } from "../src/components/data-display/knowledge-graph/use-virtual-render";
import {
  computeBoundingBox,
  computeFitToView,
  IDENTITY_TRANSFORM,
} from "../src/components/data-display/knowledge-graph/utils";
import type { UseViewportReturn } from "../src/components/data-display/knowledge-graph/use-viewport";

/*
 * 第二百四十三轮（kg 布局 / 视口配置归一）的回归用例。
 *
 * 三条缺口：
 * ① `KgLayoutConfig` 的 `number` 字段容许 `NaN` / `±Infinity`，而布局与仿真的算术后果是静默的；
 * ② `computeBoundingBox` 的 `Math.min/max` 累加器会被单个坏坐标 / 坏 `__radius` 污染；
 * ③ `computeFitToView` 只判 `viewWidth <= 0`：`NaN` 与「视口小于两倍 padding」都能产出
 *    `scale: NaN` / `scale: 0` / 负值 —— 其中 `scale: 0` 让虚拟裁剪的格子循环永不终止。
 *
 * 断言一律落在「输出是否等于默认配置的输出」而不是「输出不含 NaN」——
 * 后者在多个缺陷形态下恒真（0 与负 scale 都不含 NaN）。
 */

const entities: KgEntity[] = Array.from({ length: 12 }, (_, i) => ({
  id: `e${i}`,
  type: "t",
  label: `E${i}`,
}));

const relations: KgRelation[] = entities.slice(1).map((e, i) => ({
  id: `r${i}`,
  source: entities[0]!.id,
  target: e.id,
  type: "link",
}));

function round(p: KgPositions): Record<string, { x: number; y: number }> {
  return Object.fromEntries(
    Object.entries(p).map(([k, v]) => [k, { x: +v.x.toFixed(6), y: +v.y.toFixed(6) }]),
  );
}

const layouts = {
  circular: (cfg: { width?: number; height?: number }) => circularLayout(entities, cfg),
  radial: (cfg: { width?: number; height?: number }) =>
    radialLayout(entities, relations, entities[0]!.id, cfg),
  concentric: (cfg: { width?: number; height?: number }) => concentricLayout(entities, cfg),
} as const;

describe("kg 布局配置归一", () => {
  const badNumbers: Array<[string, number]> = [
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-Infinity", Number.NEGATIVE_INFINITY],
    ["0", 0],
    ["-100", -100],
  ];

  test("三个布局对坏 width/height 产出与默认配置完全一致的结果", () => {
    for (const [name, fn] of Object.entries(layouts)) {
      const baseline = round(fn({}));
      for (const [badName, bad] of badNumbers) {
        for (const key of ["width", "height"] as const) {
          expect(round(fn({ [key]: bad })), `${name} / ${key}=${badName}`).toEqual(baseline);
        }
      }
    }
  });

  test("布局对合法的正尺寸仍然生效（正对照：归一没有吃掉合法输入）", () => {
    const base = round(circularLayout(entities, {}));
    const custom = round(circularLayout(entities, { width: 1600, height: 1200 }));
    expect(custom).not.toEqual(base);
    const avg = (p: Record<string, { x: number }>) =>
      Object.values(p).reduce((s, v) => s + v.x, 0) / Object.keys(p).length;
    expect(avg(custom)).toBeCloseTo(avg(base) * 2, 3);
  });

  test("simulateForce 对坏配置产出与默认配置完全一致的结果", () => {
    const baseline = round(simulateForce(entities, relations, {}));
    const cases: Array<[string, Partial<KgLayoutConfig>]> = [
      ["width NaN", { width: Number.NaN }],
      ["height Infinity", { height: Number.POSITIVE_INFINITY }],
      ["linkDistance NaN", { linkDistance: Number.NaN }],
      ["chargeStrength Infinity", { chargeStrength: Number.POSITIVE_INFINITY }],
      ["centerGravity NaN", { centerGravity: Number.NaN }],
      ["velocityDecay NaN", { velocityDecay: Number.NaN }],
      ["velocityDecay 2", { velocityDecay: 2 }],
      ["velocityDecay -1", { velocityDecay: -1 }],
      ["maxIterations NaN", { maxIterations: Number.NaN }],
      ["maxIterations -1", { maxIterations: -1 }],
      ["maxIterations 0", { maxIterations: 0 }],
      ["maxIterations Infinity", { maxIterations: Number.POSITIVE_INFINITY }],
      ["alphaThreshold NaN", { alphaThreshold: Number.NaN }],
      ["alphaThreshold 0", { alphaThreshold: 0 }],
      ["alphaThreshold -0.5", { alphaThreshold: -0.5 }],
      ["alphaThreshold 2", { alphaThreshold: 2 }],
      ["warmupTicks NaN", { warmupTicks: Number.NaN }],
      ["warmupTicks Infinity", { warmupTicks: Number.POSITIVE_INFINITY }],
    ];
    for (const [label, cfg] of cases) {
      expect(round(simulateForce(entities, relations, cfg)), label).toEqual(baseline);
    }
  });

  test("simulateForce 对合法边界值仍然生效（正对照）", () => {
    const baseline = round(simulateForce(entities, relations, {}));
    // alphaThreshold 合法域是 (0,1]：1 让 alpha 首轮即归零 ⇒ 结果必然不同
    expect(round(simulateForce(entities, relations, { alphaThreshold: 1 }))).not.toEqual(baseline);
    // velocityDecay 合法域 [0,1]，两端都是消费者的显式选择
    expect(round(simulateForce(entities, relations, { velocityDecay: 0 }))).not.toEqual(baseline);
    expect(round(simulateForce(entities, relations, { velocityDecay: 1 }))).not.toEqual(baseline);
    expect(round(simulateForce(entities, relations, { maxIterations: 50 }))).not.toEqual(baseline);
    // 负 chargeStrength 是默认用法（-260），0 表示无电荷力
    expect(round(simulateForce(entities, relations, { chargeStrength: 0 }))).not.toEqual(baseline);
    // 负 warmupTicks 语义上是「不预热」，finiteCoord 保留它；0 与负数等价于默认 0
    expect(round(simulateForce(entities, relations, { warmupTicks: -5 }))).toEqual(baseline);
  });

  test("preset 布局跳过坏坐标与缺坐标，其余实体照常定位", () => {
    const data: KnowledgeGraphData = {
      schema: { entityTypes: {}, relationTypes: {} },
      entities: [
        { id: "ok", type: "t", label: "ok", x: 10, y: 20 },
        { id: "nan", type: "t", label: "nan", x: Number.NaN, y: 30 },
        { id: "inf", type: "t", label: "inf", x: 40, y: Number.POSITIVE_INFINITY },
        { id: "none", type: "t", label: "none" },
      ],
      relations: [],
    };
    const viewport = {
      transform: ref({ ...IDENTITY_TRANSFORM }),
      viewSize: ref({ width: 800, height: 600 }),
      setViewSize: () => {},
      zoomBy: () => {},
      zoomIn: () => {},
      zoomOut: () => {},
      resetZoom: () => {},
      panBy: () => {},
      fitView: () => {},
      centerOn: () => {},
    } as unknown as UseViewportReturn;

    const { positions } = useGraphLayout({
      data: ref(data),
      type: ref("preset"),
      config: ref<KgLayoutConfig>({}),
      viewport,
    });
    expect(Object.keys(positions.value)).toEqual(["ok"]);
    expect(positions.value.ok).toEqual({ x: 10, y: 20 });
  });

  test("computeBoundingBox 忽略坏半径与坏坐标，不被 NaN 污染", () => {
    const list: KgEntity[] = [
      { id: "a", type: "t", label: "a", properties: { __radius: Number.NaN } },
      { id: "b", type: "t", label: "b", properties: { __radius: Number.POSITIVE_INFINITY } },
      { id: "c", type: "t", label: "c", properties: { __radius: -50 } },
      { id: "d", type: "t", label: "d", properties: { __radius: 5 } },
    ];
    const pos: KgPositions = {
      a: { x: 100, y: 100 },
      b: { x: 100, y: 100 },
      c: { x: 100, y: 100 },
      d: { x: 100, y: 100 },
    };
    // 坏半径回落到 size/2 = 5；合法半径 5 与它同值
    expect(computeBoundingBox(list, pos, 10)).toEqual({
      minX: 95,
      minY: 95,
      maxX: 105,
      maxY: 105,
    });

    // 坏坐标实体直接跳过
    const badPos: KgPositions = { x: { x: Number.NaN, y: 0 }, y: { x: 0, y: Number.NaN } };
    const single: KgEntity[] = [
      { id: "x", type: "t", label: "x" },
      { id: "y", type: "t", label: "y" },
    ];
    expect(computeBoundingBox(single, badPos, 10)).toBeNull();
    expect(computeBoundingBox([], {}, 10)).toBeNull();
  });

  test("computeFitToView 对不可用视口 / 塞不下内容一律回退恒等变换", () => {
    const box = { minX: 0, minY: 0, maxX: 200, maxY: 150 };
    const degenerate: Array<[string, number, number, number]> = [
      ["width NaN", Number.NaN, 600, 40],
      ["height NaN", 800, Number.NaN, 40],
      ["width Infinity", Number.POSITIVE_INFINITY, 600, 40],
      ["height Infinity", 800, Number.POSITIVE_INFINITY, 40],
      ["width 0", 0, 600, 40],
      ["height 0", 800, 0, 40],
      ["height == 2*padding ⇒ scale 0", 800, 80, 40],
      ["height < 2*padding ⇒ negative scale", 800, 60, 40],
      ["width < 2*padding ⇒ negative scale", 60, 600, 40],
      ["fitSelected 路径：height == 2*60", 800, 120, 60],
    ];
    for (const [label, w, h, pad] of degenerate) {
      expect(computeFitToView(box, w, h, pad), label).toEqual(IDENTITY_TRANSFORM);
    }
    expect(computeFitToView(null, 800, 600)).toEqual(IDENTITY_TRANSFORM);
  });

  test("computeFitToView 对可用视口仍算出正 scale（正对照）", () => {
    const box = { minX: 0, minY: 0, maxX: 200, maxY: 150 };
    const t = computeFitToView(box, 800, 600);
    expect(t.scale).toBeGreaterThan(0);
    // 内容中心映射到视口中心
    expect(t.x + 100 * t.scale).toBeCloseTo(400, 6);
    expect(t.y + 75 * t.scale).toBeCloseTo(300, 6);
    // 放大上限 4 仍生效
    expect(computeFitToView({ minX: 0, minY: 0, maxX: 1, maxY: 1 }, 10_000, 10_000).scale).toBe(4);
  });

  test("虚拟裁剪在 scale 为 0 / 负值时不会进入死循环", () => {
    const big: KgEntity[] = Array.from({ length: 2100 }, (_, i) => ({
      id: `v${i}`,
      type: "t",
      label: `v${i}`,
    }));
    const pos: KgPositions = Object.fromEntries(
      big.map((e, i) => [e.id, { x: (i % 50) * 30, y: Math.floor(i / 50) * 30 }]),
    );
    const degenerate: Array<
      [string, { x: number; y: number; scale: number }, { width: number; height: number }]
    > = [
      ["scale 0", { x: 400, y: 40, scale: 0 }, { width: 800, height: 80 }],
      ["scale negative", { x: 400, y: 40, scale: -0.0066 }, { width: 800, height: 80 }],
      ["scale NaN", { x: 400, y: 40, scale: Number.NaN }, { width: 800, height: 80 }],
      ["x NaN", { x: Number.NaN, y: 40, scale: 1 }, { width: 800, height: 80 }],
      ["viewSize NaN", { x: 0, y: 0, scale: 1 }, { width: Number.NaN, height: 80 }],
    ];
    for (const [label, transform, viewSize] of degenerate) {
      const { visibleIds } = useVirtualRender({
        entities: ref(big),
        positions: ref(pos),
        transform: ref(transform),
        viewSize: ref(viewSize),
        getRadii: () => new Map(),
      });
      // 缺陷版在 scale<=0 时永不返回（`-Infinity + 1 === -Infinity`），由用例超时兜住；
      // 修复后应退回全量渲染，而不是「按坏范围裁出空集」
      expect(visibleIds.value.length, label).toBe(big.length);
    }
    // 正对照：合法变换下裁剪确实生效（不能因为兜底把虚拟渲染整体关掉）
    const { visibleIds: normal } = useVirtualRender({
      entities: ref(big),
      positions: ref(pos),
      transform: ref({ x: 400, y: 40, scale: 1 }),
      viewSize: ref({ width: 800, height: 80 }),
      getRadii: () => new Map(),
    });
    expect(normal.value.length).toBeGreaterThan(0);
    expect(normal.value.length).toBeLessThan(big.length);
  }, 20_000);
});
