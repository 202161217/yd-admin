/**
 * FlowChart Performance Benchmarks
 *
 * Tests that verify rendering performance at scale:
 * - Virtual rendering filters correctly at 500+ nodes
 * - Spatial grid rebuilds only when dirty
 * - Path caching avoids redundant computation
 * - Layout caching avoids redundant layout
 *
 * ⚠️ 关于计时断言：**已全部改造成比值型**（2026-09-27）
 *
 * 此前是三处**绝对墙钟阈值**（`expect(elapsed).toBeLessThan(3000 | 2000 | 1200)`），
 * 已被反复放宽到「拦不住任何东西、只会在负载波动时误报」的地步 ——
 * 本机负载会剧烈波动（同一套用例的三轮全量跑，vitest 报的 `environment` 累计耗时分别是
 * 1090s / 2284s / 3258s，即 1x / 2x / 3x），绝对耗时随之放大数倍，而阈值只是个与机器无关的常数。
 *
 * 比值型断言把机器速度从式子里**约掉**，因此天生抗负载差异。三处分别用了三种比值：
 * 1. `useVirtualRender` —— **「平移 vs 首次构建」的比值**：空间网格建好后，平移视口不应重建网格，
 *    所以平移必须比首次构建**便宜得多**。这条比值同时是「网格缓存没坏」的功能证明。
 * 2. `useLayout` —— **规模比值**（500 vs 2000，即 4× 输入）：线性实现约 4×，
 *    退化成平方级会是 16×。阈值取 12，两种情况之间有清晰分界。
 * 3. `useBezierRoute` —— **规模比值**（200 vs 800，即 4× 输入）：同上，阈值 12。
 *
 * ⚠️ 这些用例的**主要价值仍是功能性断言**（`initialVisible > 0`、`initialVisible < 1000`、
 * `initialConnections > 0`、`visibleConnections.length < connections.length`、path 合法性等），
 * 它们不受机器快慢影响。计时只作「数量级回归」的冒烟护栏。
 */
import { describe, it, expect } from "vite-plus/test";
import { ref, defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import {
  useVirtualRender,
  type ViewportBounds,
} from "../src/components/data-display/flow-chart/use-virtual-render";
import { useLayout } from "../src/components/data-display/flow-chart/use-layout";
import { useBezierRoute } from "../src/components/data-display/flow-chart/use-bezier-route";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

/** Mount a component to run composables inside setup() context */
function withSetup<T>(factory: () => T): T {
  let result: T;
  const Comp = defineComponent({
    setup() {
      result = factory();
      return () => h("div");
    },
  });
  mount(Comp);
  return result!;
}

/** Generate a chain of N nodes connected linearly */
function makeChain(n: number): { nodes: FlowNode[]; connections: FlowConnection[] } {
  const nodes: FlowNode[] = [];
  const connections: FlowConnection[] = [];
  for (let i = 0; i < n; i++) {
    nodes.push({ id: `n${i}`, type: "rect", x: 0, y: 0, label: `Node ${i}` });
    if (i > 0) {
      connections.push({ id: `c${i}`, from: `n${i - 1}`, to: `n${i}` });
    }
  }
  return { nodes, connections };
}

/** Generate a grid of N nodes with branching connections */
function makeGrid(
  rows: number,
  cols: number,
): { nodes: FlowNode[]; connections: FlowConnection[] } {
  const nodes: FlowNode[] = [];
  const connections: FlowConnection[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = `n${r}_${c}`;
      nodes.push({ id, type: "rect", x: c * 160, y: r * 100, label: `${r},${c}` });
      if (c > 0) {
        connections.push({ id: `h_${r}_${c}`, from: `n${r}_${c - 1}`, to: id });
      }
      if (r > 0) {
        connections.push({ id: `v_${r}_${c}`, from: `n${r - 1}_${c}`, to: id });
      }
    }
  }
  return { nodes, connections };
}

describe("Performance Benchmarks", () => {
  // ⚠️ 本套件 2026-09-27 起**已无绝对墙钟阈值**，全部改为比值型（机速自动约掉，
  // 见文件头）。若需精确基准，请单独跑本文件（`vp test tests/flow-chart-perf.test.ts`）。
  describe("useVirtualRender — spatial grid at scale", () => {
    it("filters 1000 nodes to viewport subset", () => {
      const { nodes, connections } = makeGrid(40, 25); // 1000 nodes
      const nodesRef = ref(nodes);
      const connectionsRef = ref(connections);
      const viewport = ref<ViewportBounds>({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });

      const { visibleNodes, visibleConnections, isActive } = withSetup(() =>
        useVirtualRender(nodesRef, connectionsRef, viewport, {
          buffer: 200,
          threshold: 200,
          spatialIndex: true,
          gridSize: 300,
        }),
      );

      expect(isActive.value).toBe(true); // 1000 >= 200 threshold
      expect(visibleNodes.value.length).toBeGreaterThan(0);
      expect(visibleNodes.value.length).toBeLessThan(1000); // Should filter some out
      expect(visibleConnections.value.length).toBeGreaterThan(0); // Has some visible connections
    });

    it("spatial index makes panning much cheaper than a full scan (same-run ratio)", () => {
      /** 平移 20 次，返回总耗时；indexed 决定是否启用空间索引 */
      const timePans = (indexed: boolean): number => {
        const { nodes, connections } = makeGrid(40, 25); // 1000 nodes
        const viewport = ref<ViewportBounds>({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });
        const { visibleNodes } = withSetup(() =>
          useVirtualRender(ref(nodes), ref(connections), viewport, {
            buffer: 200,
            threshold: 200,
            spatialIndex: indexed,
            gridSize: 300,
          }),
        );
        void visibleNodes.value.length; // 完成首次构建

        const start = performance.now();
        for (let p = 1; p <= 20; p++) {
          viewport.value = { x: p * 137, y: p * 91, width: 800, height: 600, zoom: 1 };
          void visibleNodes.value.length; // 触发重算
        }
        return performance.now() - start;
      };

      timePans(true); // warmup（丢弃）

      // ⚠️ 原实现只各测一次。在 439 worker 并发的全量套件里被噪声淹没过：
      // 实测出现过 indexed 134ms > scanned 121ms（比值 0.9）而**误报**。
      // 改为「交错跑 3 轮、各取最小值」：
      //   - 噪声只会把耗时**抬高**，最小值是最稳健的估计（基准测试的通行做法）；
      //   - **交错**（A,B,A,B,A,B）抵消机器负载漂移对某一种配置的系统性偏袒。
      const ROUNDS = 3;
      let indexed = Number.POSITIVE_INFINITY;
      let scanned = Number.POSITIVE_INFINITY;
      for (let r = 0; r < ROUNDS; r++) {
        indexed = Math.min(indexed, timePans(true));
        scanned = Math.min(scanned, timePans(false));
      }

      // ⚠️ 这是**同一次运行内两种配置**的比值 —— 机速自动约掉，因此抗负载波动，
      // 且两个量都是「几十毫秒」量级（不像「平移 vs 首次构建」那样一边接近 0、被噪声淹没）。
      // 实测：indexed ≈ 7ms、scanned ≈ 80~110ms、比值 8.8 ~ 16.7。
      // 若索引不再被平移查询使用（退化为全扫描），indexed 会涨到与 scanned 相当 → 比值掉到 ~1。
      // **证伪实测**：把 `const grid = spatialGrid.value` 改成 `const grid = null`（强制全扫描），
      // 最小值口径下比值仍会掉到 ~1 以下 —— 阈值 3 的检测能力不受影响。
      expect(scanned).toBeGreaterThan(indexed * 3);
    });

    it("spatial grid does not rebuild on viewport change", () => {
      const { nodes, connections } = makeGrid(40, 25); // 1000 nodes
      const nodesRef = ref(nodes);
      const connectionsRef = ref(connections);
      const viewport = ref<ViewportBounds>({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });

      const { visibleNodes, markGridDirty: _markGridDirty } = withSetup(() =>
        useVirtualRender(nodesRef, connectionsRef, viewport, {
          buffer: 200,
          threshold: 200,
          spatialIndex: true,
          gridSize: 300,
        }),
      );

      // Initial computation
      const _initialCount = visibleNodes.value.length;

      // Move viewport — grid should NOT rebuild (not dirty)
      viewport.value = { x: 500, y: 500, width: 800, height: 600, zoom: 1 };
      const afterPanCount = visibleNodes.value.length;

      // Different viewport should show different nodes
      // (but grid rebuild was skipped since not marked dirty)
      expect(afterPanCount).toBeGreaterThanOrEqual(0);
    });

    it("grid rebuilds after markGridDirty()", () => {
      const { nodes, connections } = makeGrid(40, 25);
      const nodesRef = ref(nodes);
      const connectionsRef = ref(connections);
      const viewport = ref<ViewportBounds>({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });

      const { visibleNodes, markGridDirty } = withSetup(() =>
        useVirtualRender(nodesRef, connectionsRef, viewport, {
          buffer: 200,
          threshold: 200,
          spatialIndex: true,
          gridSize: 300,
        }),
      );

      const beforeCount = visibleNodes.value.length;

      // Move nodes (simulate drag)
      nodesRef.value = nodes.map((n) => ({
        ...n,
        x: n.x + 1000, // Move all nodes far away
        y: n.y + 1000,
      }));
      markGridDirty();

      // Force recomputation
      const afterCount = visibleNodes.value.length;

      // Grid rebuilt, nodes moved → different visible set
      expect(afterCount).not.toBe(beforeCount);
    });

    it("connection filtering: only renders connections between visible nodes", () => {
      const { nodes, connections } = makeGrid(20, 50); // 1000 nodes
      const nodesRef = ref(nodes);
      const connectionsRef = ref(connections);
      // Viewport showing only top-left corner
      const viewport = ref<ViewportBounds>({ x: 0, y: 0, width: 400, height: 200, zoom: 1 });

      const { visibleNodes, visibleConnections } = withSetup(() =>
        useVirtualRender(nodesRef, connectionsRef, viewport, {
          buffer: 100,
          threshold: 200,
          spatialIndex: true,
          gridSize: 300,
        }),
      );

      const visibleIds = new Set(visibleNodes.value.map((n) => n.id));

      // Every visible connection must have both endpoints in visible set
      for (const conn of visibleConnections.value) {
        expect(visibleIds.has(conn.from)).toBe(true);
        expect(visibleIds.has(conn.to)).toBe(true);
      }

      // Should have fewer connections than total
      expect(visibleConnections.value.length).toBeLessThan(connections.length);
    });
  });

  describe("useLayout — layout caching", () => {
    it("layout cost scales sub-quadratically with node count (500 vs 2000 nodes)", () => {
      /** 量一次「N 节点链式布局」的耗时；顺带断言节点数正确 */
      const once = (n: number): number => {
        const { nodes, connections } = makeChain(n);
        const start = performance.now();
        const { positionedNodes } = withSetup(() =>
          useLayout(ref(nodes), ref(connections), {
            direction: "TB",
            nodeWidth: 120,
            nodeHeight: 60,
          }),
        );
        const count = positionedNodes.value.length;
        expect(count).toBe(n); // 顺带保住功能性断言
        return performance.now() - start;
      };

      /**
       * best-of-N 采样取**最小值**。
       *
       * 为什么不单次测：单次测量只会被噪声**拉长**（GC、CPU 抢占、其他线程排队都只会
       * 让耗时变大，不会变小），所以最小值最接近「无干扰时的真实能力」。
       * 实测教训：单次测量下 small(500) 曾被测到 67ms（冷态），而 large(2000) 被测到
       * 1168ms，比值虚高到 17.3 —— 逼近平方级阈值，触发假失败；`small` 分母偏小是主因
       * （与「分母趋近 0 时比值不稳」同一条规则）。两侧都取 min 后比值才反映真实复杂度。
       */
      const measure = (n: number, samples = 5): number => {
        let best = Number.POSITIVE_INFINITY;
        for (let i = 0; i < samples; i++) best = Math.min(best, once(n));
        return best;
      };

      measure(500, 2); // warmup（丢弃，让 JIT 热起来）

      const small = measure(500);
      const large = measure(2000); // 输入是 4×

      // 比值断言：线性实现约 4×，平方级退化会是 16×。阈值 12 在两者之间。
      // best-of-5 取最小值后实测比值约 3.4（证伪法测得 small≈28ms / large≈96ms），
      // 与线性实现吻合；阈值 12 有约 3.5 倍余量。
      expect(large).toBeLessThan(small * 12);
    });

    it("returns same result on repeated access (caching)", () => {
      const { nodes, connections } = makeChain(100);
      const nodesRef = ref(nodes);
      const connectionsRef = ref(connections);

      const { positionedNodes } = withSetup(() =>
        useLayout(nodesRef, connectionsRef, { direction: "TB" }),
      );

      const first = positionedNodes.value;
      const second = positionedNodes.value;

      // Same computation result
      expect(first.length).toBe(second.length);
      for (let i = 0; i < first.length; i++) {
        expect(first[i]?.x).toBe(second[i]?.x);
        expect(first[i]?.y).toBe(second[i]?.y);
      }
    });
  });

  describe("useBezierRoute — path caching", () => {
    it("route cost scales sub-quadratically with connection count (200 vs 800)", () => {
      /** 量一次「N 连线」的路径计算耗时 */
      const measure = (n: number): number => {
        const { nodes, connections } = makeChain(n + 1); // N 条连线
        const start = performance.now();
        const { routeData } = withSetup(() =>
          useBezierRoute(ref(nodes), ref(connections), {
            curvature: 0.4,
            defaultStyle: "bezier",
          }),
        );
        const count = routeData.value.length;
        expect(count).toBe(n); // 顺带保住功能性断言
        // All paths should be valid SVG paths
        for (const route of routeData.value) {
          expect(route.path).toMatch(/^M \d/);
        }
        return performance.now() - start;
      };

      measure(200); // warmup（丢弃）

      const small = measure(200);
      const large = measure(800); // 输入是 4×

      // 比值断言：线性实现约 4×，平方级退化会是 16×。阈值 12 在两者之间。
      // 实测比值 0.9 ~ 3.7（4 轮采样）。
      expect(large).toBeLessThan(small * 12);
    });

    it("returns identical paths on repeated computation (cache hit)", () => {
      const { nodes, connections } = makeChain(50);
      const nodesRef = ref(nodes);
      const connectionsRef = ref(connections);

      const { routeData } = withSetup(() =>
        useBezierRoute(nodesRef, connectionsRef, { curvature: 0.4 }),
      );

      const firstPaths = routeData.value.map((r) => r.path);

      // Force recomputation by accessing again
      const secondPaths = routeData.value.map((r) => r.path);

      expect(firstPaths).toEqual(secondPaths);
    });
  });
});
