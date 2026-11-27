/**
 * use-flow-animation 测试 — 粒子动画、路径长度估算、绘制进度与生命周期。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, ref } from "vue";
import { useFlowAnimation } from "../src/components/data-display/flow-chart/use-flow-animation";
import type { FlowConnection } from "../src/components/data-display/flow-chart/types";

let rafCb: ((t: number) => void) | null = null;
let cancelAnimationFrame: ReturnType<typeof vi.fn>;

function setupRaf() {
  rafCb = null;
  vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => {
    rafCb = cb;
    return 1;
  });
  cancelAnimationFrame = vi.fn();
  vi.stubGlobal("cancelAnimationFrame", cancelAnimationFrame);
}

function runTick(t: number) {
  const cb = rafCb;
  rafCb = null;
  cb?.(t);
}

afterEach(() => {
  vi.unstubAllGlobals();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (document as any).hidden;
});

function makeHost(config?: Parameters<typeof useFlowAnimation>[2]) {
  const connections = ref<FlowConnection[]>([
    { id: "a", from: "n1", to: "n2", animated: true },
    { id: "b", from: "n2", to: "n3", animated: false },
  ]);
  const paths = ref<string[]>(["M 0 0 L 100 0 L 100 100", "M 0 0 L 50 0"]);
  const Host = defineComponent({
    setup() {
      return { api: useFlowAnimation(connections, paths, config) };
    },
    render: () => null,
  });
  const wrapper = mount(Host);
  return { wrapper, connections, paths, api: wrapper.vm.api };
}

describe("useFlowAnimation — path helpers", () => {
  test("computeDrawClips staggers and scales dashoffset", () => {
    const { api, wrapper } = makeHost();

    const at0 = api.computeDrawClips(0);
    expect(at0.get("a")).toBe(100);
    expect(at0.get("b")).toBe(100);

    const at100 = api.computeDrawClips(100);
    expect(at100.get("a")).toBeCloseTo(80, 5);
    expect(at100.get("b")).toBeCloseTo(90, 5);

    const done = api.computeDrawClips(600);
    expect(done.get("a")).toBe(0);
    expect(done.get("b")).toBe(0);
    wrapper.unmount();
  });

  test("computeDrawClips falls back to length 100 for malformed paths", () => {
    const connections = ref<FlowConnection[]>([{ id: "a", from: "n1", to: "n2" }]);
    const paths = ref<string[]>(["L 5 5"]);
    const Host = defineComponent({
      setup() {
        return { api: useFlowAnimation(connections, paths, { connectionDraw: true }) };
      },
      render: () => null,
    });
    const wrapper = mount(Host);
    expect(wrapper.vm.api.computeDrawClips(0).get("a")).toBe(100);
    wrapper.unmount();
  });

  test("computeDrawClips handles missing connection ids", () => {
    const connections = ref<FlowConnection[]>([{ id: "a", from: "n1", to: "n2" }]);
    const paths = ref<string[]>(["M 0 0 L 10 0"]);
    const Host = defineComponent({
      setup() {
        return { api: useFlowAnimation(connections, paths) };
      },
      render: () => null,
    });
    const wrapper = mount(Host);
    const map = wrapper.vm.api.computeDrawClips(0);
    expect(map.get("a")).toBe(100);
    wrapper.unmount();
  });
});

describe("useFlowAnimation — particles", () => {
  test("mount spawns particles and computes positions via fallback interpolation", () => {
    setupRaf();
    const { api, wrapper } = makeHost({ particle: true });

    expect(api.isAnimating.value).toBe(true);
    const positions = api.particlePositions.value;
    expect(positions).toHaveLength(2);
    expect(positions[0]).toMatchObject({ connectionId: "a", x: 0, y: 0, size: 4 });
    expect(positions[1]).toMatchObject({ connectionId: "a", x: 50, y: 50 });
    wrapper.unmount();
  });

  test("particle config applies size and color", () => {
    setupRaf();
    const { api, wrapper } = makeHost({ particle: true, particleSize: 8, particleColor: "red" });
    expect(api.particlePositions.value[0]).toMatchObject({ size: 8, color: "red" });
    wrapper.unmount();
  });

  test("tick advances particles and wraps progress", () => {
    setupRaf();
    const { api, wrapper } = makeHost({ particle: true, particleSpeed: 0.6 });

    runTick(0);
    expect(api.particlePositions.value[0]!.x).toBeCloseTo(60, 5);
    expect(api.particlePositions.value[1]!.x).toBeCloseTo(10, 5);

    runTick(0);
    expect(api.particlePositions.value[0]!.x).toBeCloseTo(20, 5);
    expect(api.particlePositions.value[1]!.x).toBeCloseTo(70, 5);
    wrapper.unmount();
  });

  test("particles pause while document is hidden and resume on visibility change", () => {
    setupRaf();
    const { wrapper } = makeHost({ particle: true, particleSpeed: 0.6 });

    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    runTick(0);
    expect(rafCb).toBeNull();

    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(rafCb).not.toBeNull();
    wrapper.unmount();
  });

  test("reset re-spawns particles and cancels animation when none remain", () => {
    setupRaf();
    const { api, connections, wrapper } = makeHost({ particle: true });

    api.reset();
    expect(api.particlePositions.value).toHaveLength(2);

    connections.value = [{ id: "a", from: "n1", to: "n2", animated: false }];
    api.reset();
    expect(api.isAnimating.value).toBe(false);
    expect(api.particlePositions.value).toHaveLength(0);
    expect(cancelAnimationFrame).toHaveBeenCalled();
    wrapper.unmount();
  });

  test("non-particle config stays idle", () => {
    setupRaf();
    const { api, wrapper } = makeHost();
    expect(api.isAnimating.value).toBe(false);
    expect(api.particlePositions.value).toEqual([]);
    wrapper.unmount();
  });

  test("unmount cancels the animation frame", () => {
    setupRaf();
    const { wrapper } = makeHost({ particle: true });
    wrapper.unmount();
    expect(cancelAnimationFrame).toHaveBeenCalled();
  });
});

/**
 * `animationConfig` 的数值项归一。
 *
 * 三项都是 `number`：`NaN` / `Infinity` / 负数全部通过 `vue-tsc` 与 prop 门禁，
 * 且直接进入算术前没有任何兜底。实测后果互不相同：
 *
 * - `particleSpeed: NaN` ⇒ `progress += NaN` 后 `NaN >= 1` 恒 false ⇒ **粒子永久冻结**；
 *   `Infinity` ⇒ 永久停在终点之外（回绕分支永不触发）。
 * - `particleSpeed: 2`（文档注释写的单位是 px/frame，消费者照文档填 2）⇒ 单帧位移 ≥ 1，
 *   旧的 `if (progress >= 1) progress -= 1` 只能回绕一次 ⇒ 每帧 +2、`x` 单调冲出路径终点。
 * - `connectionDrawDuration: NaN` ⇒ dashoffset 为 `NaN`；`Infinity` ⇒ 永久停在起点；
 *   负数 ⇒ 进度为负、dashoffset **超过总长**；`0` ⇒ 首帧 `0 / 0` 也是 `NaN`。
 * - `particleSize: NaN` ⇒ SVG `r="NaN"`，非法属性值被浏览器丢弃 ⇒ 粒子不可见且无报错。
 */
describe("useFlowAnimation — animationConfig 数值归一", () => {
  function makeAnimHost(config: Record<string, unknown>) {
    const connections = ref<FlowConnection[]>([{ id: "a", from: "n1", to: "n2", animated: true }]);
    const paths = ref<string[]>(["M 0 0 L 100 0"]);
    const cfg = ref(config);
    const Host = defineComponent({
      setup() {
        return { api: useFlowAnimation(connections, paths, cfg) };
      },
      render: () => null,
    });
    const wrapper = mount(Host);
    return { wrapper, api: wrapper.vm.api, cfg };
  }

  test('particleSize=NaN falls back to 4 instead of rendering r="NaN"', () => {
    setupRaf();
    const { api, wrapper } = makeAnimHost({ particle: true, particleSize: Number.NaN });
    expect(api.particlePositions.value[0]!.size).toBe(4);
    wrapper.unmount();
  });

  test.each([Number.NaN, Infinity])(
    "particleSpeed=%s falls back to the default (particles keep moving)",
    (speed) => {
      setupRaf();
      const { api, wrapper } = makeAnimHost({ particle: true, particleSpeed: speed });
      const before = api.particlePositions.value.map((p) => p.x);
      runTick(0);
      const after = api.particlePositions.value.map((p) => p.x);
      // 默认速度 0.008 ⇒ 100px 路径上位移 0.8px；NaN / Infinity 下 before === after（冻结）
      expect(after).not.toEqual(before);
      after.forEach((x) => expect(Number.isFinite(x)).toBe(true));
      wrapper.unmount();
    },
  );

  test("particleSpeed=2 (the documented unit) still wraps inside the path", () => {
    setupRaf();
    const { api, wrapper } = makeAnimHost({ particle: true, particleSpeed: 2 });
    // 三帧后 progress = 6 % 1 = 0（起点 0 + 2 + 2 + 2）；旧实现为 6，x 冲到 600
    for (let i = 0; i < 3; i++) runTick(0);
    const xs = api.particlePositions.value.map((p) => p.x);
    xs.forEach((x) => {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
    });
    expect(xs[0]).toBeCloseTo(0, 5);
    wrapper.unmount();
  });

  test.each([
    { label: "NaN", dur: Number.NaN },
    { label: "Infinity", dur: Infinity },
    { label: "-500", dur: -500 },
  ])("connectionDrawDuration=$label falls back to 500ms", ({ dur }) => {
    const { api, wrapper } = makeAnimHost({ connectionDraw: true, connectionDrawDuration: dur });
    // 500ms 的 250ms 处：第一条连线（delay 0）正好画完一半
    const offset = api.computeDrawClips(250).get("a");
    expect(offset).toBeCloseTo(50, 5);
    wrapper.unmount();
  });

  test("connectionDrawDuration=0 means instant draw (no NaN on the first frame)", () => {
    const { api, wrapper } = makeAnimHost({ connectionDraw: true, connectionDrawDuration: 0 });
    // 0 / 0 是 NaN —— 合法但极易漏，读数必须落在「已画完」上而不是「不出 NaN」
    expect(api.computeDrawClips(0).get("a")).toBe(0);
    expect(api.computeDrawClips(250).get("a")).toBe(0);
    wrapper.unmount();
  });

  test("baseline: valid config is untouched (control)", () => {
    const { api, wrapper } = makeAnimHost({
      connectionDraw: true,
      connectionDrawDuration: 1000,
    });
    expect(api.computeDrawClips(250).get("a")).toBeCloseTo(75, 5);
    wrapper.unmount();
  });
});
