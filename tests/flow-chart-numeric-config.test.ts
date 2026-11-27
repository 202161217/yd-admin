/**
 * flow-chart 数值配置归一化 —— `useGridSnap` 与 `useVirtualRender`。
 *
 * 两处的配置项类型都是 `number`：`0` / `NaN` / `Infinity` / 负数全部合法，
 * `vue-tsc` 与 prop 门禁全部放行。实测后果：
 *
 * - `useGridSnap` 的 `gridSize` 为 0/NaN/Infinity ⇒ `snapNodePosition` 返回 `NaN`，
 *   而 `use-drag-resize` 把返回值**直接写回** `node.x` / `node.y` —— 拖动一次
 *   节点就永久失去坐标（节点从画布消失，无报错）。
 * - `useVirtualRender` 的 `gridSize: 0` ⇒ `Math.floor(x / 0)` = ±Infinity ⇒
 *   `for (c = -Infinity; c <= Infinity; c++)` **死循环**；`buffer: NaN` ⇒
 *   可见节点 0 个；`threshold: NaN` ⇒ 虚拟渲染静默关闭。
 */
import { describe, expect, test } from "vite-plus/test";
import { ref } from "vue";
import { useGridSnap } from "../src/components/data-display/flow-chart/use-grid-snap";
import { useVirtualRender } from "../src/components/data-display/flow-chart/use-virtual-render";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

describe("useGridSnap — gridSize 归一化", () => {
  test("baseline snaps to the configured grid (control)", () => {
    const snap = useGridSnap({ gridSize: 20 });
    expect(snap.snapToGrid(37)).toBe(40);
    expect(snap.snapNodePosition(37, -13)).toEqual({ x: 40, y: -20 });
  });

  test.each([0, Number.NaN, Infinity])(
    "gridSize=%s falls back to 20 instead of producing NaN",
    (gridSize) => {
      const snap = useGridSnap({ gridSize });
      const snapped = snap.snapNodePosition(37, -13);
      // 返回值会被直接写进 node.x / node.y —— NaN 会让节点永久消失
      expect(Number.isFinite(snapped.x)).toBe(true);
      expect(Number.isFinite(snapped.y)).toBe(true);
      expect(snapped).toEqual({ x: 40, y: -20 });
    },
  );

  // 负网格的 snap 结果与正网格数值相同（`Math.round(-37/20)*20` 与 `Math.round(37/20)*20`
  // 都落在 ±40 的同一点），「断言不出 NaN」区分不出实现 —— 必须断言归一化后的
  // gridSize 本身，否则这条用例在任何实现下都是绿的。
  test("gridSize=-20 is normalized to 20 (not merely NaN-free)", () => {
    const snap = useGridSnap({ gridSize: -20 });
    expect(snap.gridSize.value).toBe(20);
  });

  test("disabled grid snap still returns the raw value untouched", () => {
    const snap = useGridSnap({ gridSize: Number.NaN, enabled: false });
    expect(snap.snapToGrid(37)).toBe(37);
  });
});

describe("useVirtualRender — 配置归一化", () => {
  function makeNodes(count: number): FlowNode[] {
    return Array.from({ length: count }, (_, i) => ({
      id: `n${i}`,
      label: `N${i}`,
      type: "rect" as const,
      x: (i % 20) * 100,
      y: Math.floor(i / 20) * 100,
    }));
  }

  function setup(config?: Record<string, unknown>) {
    const nodes = ref<FlowNode[]>(makeNodes(520));
    const connections = ref<FlowConnection[]>([]);
    const viewport = ref({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });
    const api = useVirtualRender(
      nodes,
      connections,
      viewport,
      config as Parameters<typeof useVirtualRender>[3],
    );
    return api;
  }

  test("baseline: virtual rendering is active and returns a visible subset (control)", () => {
    const api = setup();
    expect(api.isActive.value).toBe(true);
    const visible = api.visibleNodes.value.length;
    expect(visible).toBeGreaterThan(0);
    expect(visible).toBeLessThan(520);
  });

  // gridSize=0 时 `Math.floor(x / 0)` = ±Infinity，循环边界变 ±Infinity 且
  // `-Infinity + 1` 仍是 `-Infinity` —— 不加归一化会**挂死进程**。
  // 这条用例在修复前不是「失败」而是「超时」，因此断言只做「能算出结果」。
  test.each([0, Number.NaN, -300])(
    "gridSize=%s does not hang and returns the same subset as the default",
    (gridSize) => {
      const api = setup({ gridSize });
      expect(api.isActive.value).toBe(true);
      expect(api.visibleNodes.value.length).toBe(setup().visibleNodes.value.length);
    },
  );

  test.each([Number.NaN, Infinity])(
    "buffer=%s does not collapse the visible set to zero",
    (buffer) => {
      const api = setup({ buffer });
      const visible = api.visibleNodes.value.length;
      expect(visible).toBeGreaterThan(0);
      expect(visible).toBe(setup().visibleNodes.value.length);
    },
  );

  test("threshold=NaN keeps virtual rendering active", () => {
    const api = setup({ threshold: Number.NaN });
    expect(api.isActive.value).toBe(true);
  });

  test("threshold=0 is a legal value meaning 'always active'", () => {
    const api = setup({ threshold: 0 });
    expect(api.isActive.value).toBe(true);
  });
});
