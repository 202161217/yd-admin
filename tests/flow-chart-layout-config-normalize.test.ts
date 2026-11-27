/**
 * 布局配置与节点尺寸归一化回归（第 242 轮）
 *
 * 三处缺陷的共同形态：`number` 类型让 `NaN` / `Infinity` / 负数全部合法，
 * `vue-tsc`、`check-prop-drift`（只比 prop 名）、`check-prop-values`（只认字符串
 * 字面量 union）三道门禁同时放行，而后果是**坐标全变 `NaN` 并写回消费者 `v-model`**。
 */
import { describe, expect, test } from "vite-plus/test";
import { ref } from "vue";
import type { FlowConnection, FlowNode } from "../src/components/data-display/flow-chart/types";
import { useLayout } from "../src/components/data-display/flow-chart/use-layout";
import { useCircularLayout } from "../src/components/data-display/flow-chart/use-circular-layout";
import { useForceLayout } from "../src/components/data-display/flow-chart/use-force-layout";
import {
  getLayoutNodeDimensions,
  getNodeHeight,
  getNodeWidth,
} from "../src/components/data-display/flow-chart/utils";

function chain(count: number): { nodes: FlowNode[]; connections: FlowConnection[] } {
  const nodes: FlowNode[] = Array.from({ length: count }, (_, i) => ({
    id: `n${i}`,
    type: "rect",
    x: i * 150,
    y: 0,
    width: 120,
    height: 60,
  }));
  const connections: FlowConnection[] = [];
  for (let i = 0; i < count - 1; i++) {
    connections.push({ id: `c${i}`, from: `n${i}`, to: `n${i + 1}` });
  }
  return { nodes, connections };
}

const allFinite = (nodes: FlowNode[]) =>
  nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y));

describe("getLayoutNodeDimensions 与渲染层同源", () => {
  test.each([0, -20, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "width: %p 时布局尺寸等于渲染尺寸",
    (width) => {
      const node: FlowNode = { id: "a", type: "rect", x: 0, y: 0, width, height: 60 };
      const layout = getLayoutNodeDimensions(node, 120, 60);
      expect(layout.width).toBe(getNodeWidth(node));
      expect(layout.height).toBe(getNodeHeight(node));
    },
  );

  test.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])(
    "circle radius: %p 时布局尺寸等于渲染尺寸",
    (radius) => {
      const node: FlowNode = { id: "a", type: "circle", x: 0, y: 0, radius };
      const layout = getLayoutNodeDimensions(node, 120, 60);
      expect(layout.width).toBe(getNodeWidth(node));
      expect(layout.width).toBeGreaterThan(0);
    },
  );

  test("合法的显式尺寸原样保留（不误伤合法输入）", () => {
    const node: FlowNode = { id: "a", type: "rect", x: 0, y: 0, width: 200, height: 90 };
    expect(getLayoutNodeDimensions(node, 120, 60)).toEqual({ width: 200, height: 90 });
  });

  test("缺省尺寸回落 layoutConfig 提供的默认值", () => {
    const node: FlowNode = { id: "a", type: "rect", x: 0, y: 0 };
    expect(getLayoutNodeDimensions(node, 160, 74)).toEqual({ width: 160, height: 74 });
  });
});

describe("useLayout 配置归一", () => {
  const BAD_NUMBERS = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

  test.each(BAD_NUMBERS)("nodeWidth: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(2);
    const layout = useLayout(ref(nodes), ref(connections), { nodeWidth: bad });
    expect(allFinite(layout.positionedNodes.value)).toBe(true);
    expect(Number.isFinite(layout.layoutResult.value.width)).toBe(true);
  });

  test.each(BAD_NUMBERS)("nodeHeight: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(2);
    const layout = useLayout(ref(nodes), ref(connections), { nodeHeight: bad });
    expect(allFinite(layout.positionedNodes.value)).toBe(true);
  });

  test.each(BAD_NUMBERS)("rankSpacing: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(2);
    const layout = useLayout(ref(nodes), ref(connections), { rankSpacing: bad });
    expect(allFinite(layout.positionedNodes.value)).toBe(true);
  });

  test.each(BAD_NUMBERS)("nodeSpacing: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(2);
    const layout = useLayout(ref(nodes), ref(connections), { nodeSpacing: bad });
    expect(allFinite(layout.positionedNodes.value)).toBe(true);
  });

  test.each(BAD_NUMBERS)("padding: %p 不污染结果尺寸", (bad) => {
    const { nodes, connections } = chain(2);
    const layout = useLayout(ref(nodes), ref(connections), { padding: bad });
    expect(allFinite(layout.positionedNodes.value)).toBe(true);
    expect(Number.isFinite(layout.layoutResult.value.width)).toBe(true);
    expect(Number.isFinite(layout.layoutResult.value.height)).toBe(true);
  });

  test("坏布局尺寸不再把同层后续节点拖成 NaN", () => {
    const { nodes, connections } = chain(2);
    nodes[0]!.width = Number.NaN;
    const layout = useLayout(ref(nodes), ref(connections));
    expect(allFinite(layout.positionedNodes.value)).toBe(true);
  });

  test("显式 0 间距仍然生效（0 是合法值，不得被归一吞掉）", () => {
    const { nodes, connections } = chain(2);
    const zero = useLayout(ref(nodes), ref(connections), { rankSpacing: 0, nodeSpacing: 0 });
    const normal = useLayout(ref(nodes), ref(connections));
    expect(JSON.stringify(zero.positionedNodes.value)).not.toBe(
      JSON.stringify(normal.positionedNodes.value),
    );
  });

  test("坏配置的产出与默认配置逐字节相同（证明是回落而非任意值）", () => {
    const { nodes, connections } = chain(3);
    const bad = useLayout(ref(nodes), ref(connections), {
      nodeWidth: Number.NaN,
      nodeHeight: Number.NaN,
      rankSpacing: Number.NaN,
      nodeSpacing: Number.NaN,
      padding: Number.NaN,
    });
    const def = useLayout(ref(nodes), ref(connections));
    expect(bad.positionedNodes.value).toEqual(def.positionedNodes.value);
    expect(bad.layoutResult.value.width).toBe(def.layoutResult.value.width);
    expect(bad.layoutResult.value.height).toBe(def.layoutResult.value.height);
  });
});

describe("useCircularLayout 配置归一与生效", () => {
  const BAD_NUMBERS = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

  test.each(BAD_NUMBERS)("radius: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(4);
    const api = useCircularLayout(ref(nodes), ref(connections), { radius: bad });
    expect(allFinite(api.runCircularLayout())).toBe(true);
  });

  test.each(BAD_NUMBERS)("startAngle: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(4);
    const api = useCircularLayout(ref(nodes), ref(connections), { startAngle: bad });
    expect(allFinite(api.runCircularLayout())).toBe(true);
  });

  test("nodeSpacing 真正参与环半径计算", () => {
    const nodes: FlowNode[] = Array.from({ length: 8 }, (_, i) => ({
      id: `n${i}`,
      type: "rect",
      x: 0,
      y: 0,
      width: 120,
      height: 60,
    }));
    const tight = useCircularLayout(ref(nodes.slice()), ref([]), { nodeSpacing: 60 });
    const loose = useCircularLayout(ref(nodes.slice()), ref([]), { nodeSpacing: 400 });
    expect(tight.runCircularLayout().map((n) => [n.x, n.y])).not.toEqual(
      loose.runCircularLayout().map((n) => [n.x, n.y]),
    );
  });

  test("nodeSpacing 缺省值保持既有排布（100，不是文档曾写的 60）", () => {
    const nodes: FlowNode[] = Array.from({ length: 8 }, (_, i) => ({
      id: `n${i}`,
      type: "rect",
      x: 0,
      y: 0,
      width: 120,
      height: 60,
    }));
    const omitted = useCircularLayout(ref(nodes.slice()), ref([]));
    const explicit = useCircularLayout(ref(nodes.slice()), ref([]), { nodeSpacing: 100 });
    expect(omitted.runCircularLayout().map((n) => [n.x, n.y])).toEqual(
      explicit.runCircularLayout().map((n) => [n.x, n.y]),
    );
  });

  test("配置对象在两次调用之间被修改时生效（不再是 setup 快照）", () => {
    const { nodes, connections } = chain(4);
    const config = { radius: 100 };
    const api = useCircularLayout(ref(nodes), ref(connections), config);
    const before = api.runCircularLayout().map((n) => [n.x, n.y]);
    config.radius = 400;
    const after = api.runCircularLayout().map((n) => [n.x, n.y]);
    expect(after).not.toEqual(before);
  });

  test("合法 radius 生效且 0 / 负数回落为自动计算", () => {
    const { nodes, connections } = chain(4);
    const explicit = useCircularLayout(ref(nodes), ref(connections), { radius: 120 });
    const auto = useCircularLayout(ref(nodes), ref(connections));
    const zero = useCircularLayout(ref(nodes), ref(connections), { radius: 0 });
    expect(explicit.runCircularLayout().map((n) => [n.x, n.y])).not.toEqual(
      auto.runCircularLayout().map((n) => [n.x, n.y]),
    );
    expect(zero.runCircularLayout().map((n) => [n.x, n.y])).toEqual(
      auto.runCircularLayout().map((n) => [n.x, n.y]),
    );
  });
});

describe("useForceLayout 配置归一", () => {
  const BAD_NUMBERS = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

  test.each(BAD_NUMBERS)("width: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(4);
    const api = useForceLayout(ref(nodes), ref(connections), { width: bad, maxIterations: 30 });
    expect(allFinite(api.runForceLayout())).toBe(true);
  });

  test.each(BAD_NUMBERS)("height: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(4);
    const api = useForceLayout(ref(nodes), ref(connections), { height: bad, maxIterations: 30 });
    expect(allFinite(api.runForceLayout())).toBe(true);
  });

  test.each(BAD_NUMBERS)("chargeStrength: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(4);
    const api = useForceLayout(ref(nodes), ref(connections), {
      chargeStrength: bad,
      maxIterations: 30,
    });
    expect(allFinite(api.runForceLayout())).toBe(true);
  });

  test.each(BAD_NUMBERS)("linkDistance: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(4);
    const api = useForceLayout(ref(nodes), ref(connections), {
      linkDistance: bad,
      maxIterations: 30,
    });
    expect(allFinite(api.runForceLayout())).toBe(true);
  });

  test.each(BAD_NUMBERS)("centerGravity: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(4);
    const api = useForceLayout(ref(nodes), ref(connections), {
      centerGravity: bad,
      maxIterations: 30,
    });
    expect(allFinite(api.runForceLayout())).toBe(true);
  });

  test.each(BAD_NUMBERS)("velocityDecay: %p 不污染坐标", (bad) => {
    const { nodes, connections } = chain(4);
    const api = useForceLayout(ref(nodes), ref(connections), {
      velocityDecay: bad,
      maxIterations: 30,
    });
    expect(allFinite(api.runForceLayout())).toBe(true);
  });

  test.each([Number.NaN, Number.POSITIVE_INFINITY])(
    "maxIterations: %p 不会退化成「一次都不迭代」",
    (bad) => {
      const { nodes, connections } = chain(4);
      const api = useForceLayout(ref(nodes), ref(connections), { maxIterations: bad });
      const result = api.runForceLayout();
      // 未迭代时输出等于初始位置（相邻 150px、同高）
      const moved = result.some((n, i) => n.y !== nodes[i]!.y || n.x !== nodes[i]!.x);
      expect(moved).toBe(true);
    },
  );

  test.each([Number.NaN, Number.POSITIVE_INFINITY])("alphaThreshold: %p 不会跳过迭代", (bad) => {
    const { nodes, connections } = chain(4);
    const api = useForceLayout(ref(nodes), ref(connections), {
      alphaThreshold: bad,
      maxIterations: 30,
    });
    const result = api.runForceLayout();
    const moved = result.some((n, i) => n.y !== nodes[i]!.y || n.x !== nodes[i]!.x);
    expect(moved).toBe(true);
  });

  test("坏配置的产出与默认配置逐字节相同", () => {
    const { nodes, connections } = chain(4);
    const bad = useForceLayout(ref(nodes), ref(connections), {
      width: Number.NaN,
      height: Number.NaN,
      chargeStrength: Number.NaN,
      linkDistance: Number.NaN,
      centerGravity: Number.NaN,
      velocityDecay: Number.NaN,
      maxIterations: Number.NaN,
      alphaThreshold: Number.NaN,
    });
    // 对照组不传 config —— 坏值全部回落到与「未配置」相同的默认值，两者必须逐字节等价。
    // 不能拿 `{ maxIterations: 30 }` 当基准：那是消费者的显式选择，本就应该与默认值不同。
    const def = useForceLayout(ref(nodes), ref(connections));
    expect(bad.runForceLayout().map((n) => [n.x, n.y])).toEqual(
      def.runForceLayout().map((n) => [n.x, n.y]),
    );
  });
});
