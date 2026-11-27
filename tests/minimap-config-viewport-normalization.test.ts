import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useMinimap } from "../src/components/data-display/flow-chart/use-minimap";
import type {
  FlowNode,
  FlowConnection,
  MinimapConfig,
} from "../src/components/data-display/flow-chart/types";

function rect(id: string, x: number, y: number): FlowNode {
  return { id, type: "rect", x, y, width: 120, height: 60, label: id };
}

const nodes = () => ref([rect("a", 0, 0), rect("b", 200, 0)]);
const connections = () => ref<FlowConnection[]>([]);

interface ViewportOverrides {
  panX?: number;
  panY?: number;
  zoom?: number;
  containerWidth?: number;
  containerHeight?: number;
}

function viewport(overrides: ViewportOverrides = {}) {
  return ref({
    panX: -40,
    panY: -30,
    zoom: 1,
    containerWidth: 800,
    containerHeight: 600,
    ...overrides,
  });
}

/** `null` 不在 `MinimapConfig` 的可选域内 —— 显式断言类型以复刻消费者的运行时输入。 */
function make(config?: MinimapConfig | null, vp: ViewportOverrides = {}) {
  return useMinimap(nodes(), connections(), viewport(vp), config as MinimapConfig);
}

/** 所有对外产出的几何量都必须可渲染：NaN / Infinity 写进 SVG 属性会被浏览器整条丢弃。 */
function expectRenderable(api: ReturnType<typeof useMinimap>) {
  const r = api.minimapResult.value;
  expect(Number.isFinite(r.scale)).toBe(true);
  expect(r.scale).toBeGreaterThan(0);
  expect(Number.isFinite(r.offsetX)).toBe(true);
  expect(Number.isFinite(r.offsetY)).toBe(true);
  for (const n of r.nodes) {
    expect(Number.isFinite(n.x)).toBe(true);
    expect(Number.isFinite(n.y)).toBe(true);
    expect(Number.isFinite(n.width)).toBe(true);
    expect(Number.isFinite(n.height)).toBe(true);
  }
  for (const key of ["x", "y", "width", "height"] as const) {
    expect(Number.isFinite(r.viewport[key])).toBe(true);
  }
  expect(r.viewport.width).toBeGreaterThan(0);
  expect(r.viewport.height).toBeGreaterThan(0);
}

describe("useMinimap: minimapConfig 尺寸归一", () => {
  // 对照组必须是「未配置」：`{ width: 120 }` 是消费者的显式选择，不能当回落基准。
  const baseline = make({});
  const snapshot = {
    scale: baseline.scale.value,
    offset: baseline.offset.value,
    nodes: baseline.minimapNodes.value,
    viewport: baseline.minimapViewport.value,
  };

  test("baseline config resolves to the documented defaults", () => {
    expect(baseline.config.value.width).toBe(120);
    expect(baseline.config.value.height).toBe(90);
    expectRenderable(baseline);
  });

  for (const bad of [NaN, 0, -50, Infinity]) {
    test(`width: ${String(bad)} falls back to 120 instead of producing NaN/Infinity geometry`, () => {
      const api = make({ width: bad });
      expect(api.config.value.width).toBe(120);
      expectRenderable(api);
      // 回落语义 ⇒ 产出必须与「未配置」逐字段相同（不是「另一个合法值」）
      expect(api.scale.value).toBe(snapshot.scale);
      expect(api.offset.value).toEqual(snapshot.offset);
      expect(api.minimapNodes.value).toEqual(snapshot.nodes);
      expect(api.minimapViewport.value).toEqual(snapshot.viewport);
    });
  }

  for (const bad of [NaN, 0, -30, Infinity]) {
    test(`height: ${String(bad)} falls back to 90`, () => {
      const api = make({ height: bad });
      expect(api.config.value.height).toBe(90);
      expectRenderable(api);
      expect(api.scale.value).toBe(snapshot.scale);
      expect(api.minimapViewport.value).toEqual(snapshot.viewport);
    });
  }

  test(':minimap-config="null" 按全部默认值处理，不抛错', () => {
    const api = make(null);
    expect(api.config.value).toEqual(baseline.config.value);
    expect(api.scale.value).toBe(snapshot.scale);
    expectRenderable(api);
  });

  test("正向对照：显式 240×180 仍然生效（归一没有吃掉合法值）", () => {
    const api = make({ width: 240, height: 180 });
    expect(api.config.value.width).toBe(240);
    expect(api.config.value.height).toBe(180);
    expect(api.scale.value).toBeCloseTo(snapshot.scale * 2, 6);
    expect(api.minimapViewport.value.width).toBeCloseTo(snapshot.viewport.width * 2, 6);
  });
});

describe("useMinimap: viewport.zoom 归一（zoom 只作除数与乘数）", () => {
  const baseline = make({});
  const snapshot = {
    viewport: baseline.minimapViewport.value,
    click: baseline.handleMinimapClick(60, 45),
    drag: baseline.handleMinimapDrag(10, 10, 20, 20),
  };

  test("baseline zoom=1 产出可渲染几何", () => {
    expectRenderable(baseline);
    expect(Number.isFinite(snapshot.click.panX)).toBe(true);
  });

  for (const bad of [0, NaN, Infinity, -2]) {
    test(`zoom: ${String(bad)} 回落 1：视口矩形与点击/拖拽结果均为有限的对照组值`, () => {
      const api = make({}, { zoom: bad });
      expectRenderable(api);
      expect(api.minimapViewport.value).toEqual(snapshot.viewport);
      expect(api.handleMinimapClick(60, 45)).toEqual(snapshot.click);
      expect(api.handleMinimapDrag(10, 10, 20, 20)).toEqual(snapshot.drag);
    });
  }

  test("正向对照：zoom=2 仍然影响视口与点击平移", () => {
    const api = make({}, { zoom: 2 });
    // 世界宽 = 800 / 2，视口在缩略图上收窄一半
    expect(api.minimapViewport.value.width).toBeCloseTo(snapshot.viewport.width / 2, 6);
    const click = api.handleMinimapClick(60, 45);
    expect(click.panX).not.toBe(snapshot.click.panX);
    expect(Number.isFinite(click.panX)).toBe(true);
  });

  test("拖拽增量不累积：同一手势逐帧写回 pan 仍线性", () => {
    const vp = viewport();
    const api = useMinimap(nodes(), connections(), vp, {});
    api.beginMinimapDrag(0, 0);
    const frames: number[] = [];
    for (const dx of [10, 20, 30]) {
      const r = api.handleMinimapDrag(0, 0, dx, 0);
      vp.value.panX = r.panX;
      frames.push(r.panX);
    }
    api.endMinimapDrag();
    expect(frames[1] - frames[0]).toBeCloseTo(frames[0] - -40, 6);
    expect(frames[2] - frames[1]).toBeCloseTo(frames[1] - frames[0], 6);
  });
});
