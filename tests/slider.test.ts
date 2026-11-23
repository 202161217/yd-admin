/**
 * YdSlider slider component tests.
 */
import { describe, expect, test, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdSlider from "../src/components/base/slider/slider.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

function mockRect(el: HTMLElement, rect: Partial<DOMRect> = { left: 0, width: 200, right: 200 }) {
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue(rect as DOMRect);
}

describe("YdSlider", () => {
  test("renders classes and aria attributes", () => {
    const wrapper = mount(YdSlider, {
      props: { modelValue: 50, min: 0, max: 100, ariaLabel: "volume" },
    });
    expect(wrapper.classes()).toContain("yd-slider");
    expect(wrapper.attributes("role")).toBe("slider");
    expect(wrapper.attributes("aria-valuenow")).toBe("50");
    expect(wrapper.attributes("aria-valuemin")).toBe("0");
    expect(wrapper.attributes("aria-valuemax")).toBe("100");
    expect(wrapper.attributes("aria-label")).toBe("volume");
    expect(wrapper.attributes("aria-disabled")).toBe("false");
  });

  test("size and disabled classes", () => {
    const small = mount(YdSlider, { props: { size: "small" } });
    expect(small.classes()).toContain("yd-slider--small");
    const disabled = mount(YdSlider, { props: { disabled: true } });
    expect(disabled.classes()).toContain("yd-slider--disabled");
  });

  test("track width and handle position reflect percent", () => {
    const wrapper = mount(YdSlider, { props: { modelValue: 50, min: 0, max: 100 } });
    const track = wrapper.find(".yd-slider__track");
    expect(track.attributes("style")).toContain("width: 50%");
    const handle = wrapper.find(".yd-slider__handle");
    expect(handle.attributes("style")).toContain("left: 50%");
  });

  test("percent is 0 when min equals max", () => {
    const wrapper = mount(YdSlider, { props: { modelValue: 5, min: 5, max: 5 } });
    const track = wrapper.find(".yd-slider__track");
    expect(track.attributes("style")).toContain("width: 0%");
  });

  test("tooltip shows modelValue by default", () => {
    const wrapper = mount(YdSlider, { props: { modelValue: 42 } });
    expect(wrapper.find(".yd-slider__tooltip").text()).toBe("42");
  });

  test("tooltip hidden when showTooltip is false", () => {
    const wrapper = mount(YdSlider, { props: { showTooltip: false } });
    expect(wrapper.find(".yd-slider__tooltip").exists()).toBe(false);
  });

  test("rail click emits update and change", async () => {
    const wrapper = mount(YdSlider, { props: { min: 0, max: 200 } });
    const rail = wrapper.find(".yd-slider__rail");
    mockRect(rail.element, { left: 0, width: 200, right: 200 });
    await rail.trigger("click", { clientX: 100 });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([100]);
    expect(wrapper.emitted("change")![0]).toEqual([100]);
  });

  test("disabled blocks rail click", async () => {
    const wrapper = mount(YdSlider, { props: { disabled: true } });
    await wrapper.find(".yd-slider__rail").trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  test("click snaps to nearest step", async () => {
    const wrapper = mount(YdSlider, { props: { min: 0, max: 100, step: 25 } });
    const rail = wrapper.find(".yd-slider__rail");
    mockRect(rail.element, { left: 0, width: 100, right: 100 });
    await rail.trigger("click", { clientX: 37 });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([25]);
  });

  test("click clamps to min and max", async () => {
    const wrapper = mount(YdSlider, { props: { min: 10, max: 90, step: 1 } });
    const rail = wrapper.find(".yd-slider__rail");
    mockRect(rail.element, { left: 0, width: 100, right: 100 });
    await rail.trigger("click", { clientX: 0 });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([10]);
    await rail.trigger("click", { clientX: 100 });
    expect(wrapper.emitted("update:modelValue")![1]).toEqual([90]);
  });

  test("arrow keys step up and down", async () => {
    const wrapper = mount(YdSlider, {
      props: { modelValue: 50, min: 0, max: 100, step: 5 },
    });
    const root = wrapper.find(".yd-slider");
    await root.trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([55]);
    await root.trigger("keydown", { key: "ArrowLeft" });
    expect(wrapper.emitted("update:modelValue")![1]).toEqual([45]);
    await root.trigger("keydown", { key: "ArrowUp" });
    expect(wrapper.emitted("update:modelValue")![2]).toEqual([55]);
    await root.trigger("keydown", { key: "ArrowDown" });
    expect(wrapper.emitted("update:modelValue")![3]).toEqual([45]);
  });

  test("Home and End go to min and max", async () => {
    const wrapper = mount(YdSlider, {
      props: { modelValue: 50, min: 0, max: 100, step: 5 },
    });
    const root = wrapper.find(".yd-slider");
    await root.trigger("keydown", { key: "Home" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([0]);
    await root.trigger("keydown", { key: "End" });
    expect(wrapper.emitted("update:modelValue")![1]).toEqual([100]);
  });

  test("disabled blocks keyboard", async () => {
    const wrapper = mount(YdSlider, { props: { disabled: true, modelValue: 50 } });
    await wrapper.find(".yd-slider").trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  test("drag emits update during move and change on up", async () => {
    const wrapper = mount(YdSlider, {
      props: { modelValue: 50, min: 0, max: 100 },
      attachTo: document.body,
    });
    const handle = wrapper.find(".yd-slider__handle");
    const rail = wrapper.find(".yd-slider__rail");
    const railRect = { left: 0, width: 200, right: 200, top: 0, bottom: 10, x: 0, y: 0 } as DOMRect;
    vi.spyOn(rail.element, "getBoundingClientRect").mockReturnValue(railRect);
    Object.defineProperty(handle.element, "parentElement", {
      value: rail.element,
      configurable: true,
    });
    await handle.trigger("mousedown");
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 160 }));
    // move 上的 update 已合帧到 rAF —— 等一帧落地（mouseup 仍同步 emit）
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    document.dispatchEvent(new MouseEvent("mouseup", { clientX: 160 }));
    const updates = wrapper.emitted("update:modelValue") ?? [];
    expect(updates.length).toBeGreaterThanOrEqual(2);
    expect(updates.at(-1)).toEqual([80]);
    expect(wrapper.emitted("change")!.at(-1)).toEqual([80]);
  });

  // `rect.width === 0` 时 `(x - left) / width` 是 NaN（0/0），而 `Math.min/max` **拦不住 NaN** ——
  // 修复前会 emit 出 NaN 污染消费者 v-model。宽度为 0 的元素仍可收到合成点击，
  // `width: 0` 初始态与折叠容器内都可能命中。
  test("轨道宽度为 0 时点击不 emit NaN（几何不可用就不改值）", async () => {
    const wrapper = mount(YdSlider, {
      props: { modelValue: 50, min: 0, max: 100 },
      attachTo: document.body,
    });
    const rail = wrapper.find(".yd-slider__rail");
    // 关键：left === clientX 且 width === 0 —— 这正是 0/0 产生 NaN 的那一格
    vi.spyOn(rail.element, "getBoundingClientRect").mockReturnValue({
      left: 100,
      width: 0,
      right: 100,
      top: 0,
      bottom: 10,
      x: 100,
      y: 0,
    } as DOMRect);
    await rail.trigger("click", { clientX: 100 });

    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    expect(wrapper.emitted("change")).toBeUndefined();
  });

  test("正向对照：正常宽度下点击左边界仍 emit 最小值", async () => {
    const wrapper = mount(YdSlider, {
      props: { modelValue: 50, min: 0, max: 100 },
      attachTo: document.body,
    });
    const rail = wrapper.find(".yd-slider__rail");
    vi.spyOn(rail.element, "getBoundingClientRect").mockReturnValue({
      left: 100,
      width: 200,
      right: 300,
      top: 0,
      bottom: 10,
      x: 100,
      y: 0,
    } as DOMRect);
    await rail.trigger("click", { clientX: 100 });

    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([0]);
    expect(wrapper.emitted("change")!.at(-1)).toEqual([0]);
  });

  test("onBeforeUnmount cleans up drag listeners", async () => {
    const wrapper = mount(YdSlider, {
      props: { modelValue: 50, min: 0, max: 100 },
      attachTo: document.body,
    });
    const handle = wrapper.find(".yd-slider__handle");
    const rail = wrapper.find(".yd-slider__rail");
    const railRect = { left: 0, width: 200, right: 200, top: 0, bottom: 10, x: 0, y: 0 } as DOMRect;
    vi.spyOn(rail.element, "getBoundingClientRect").mockReturnValue(railRect);
    Object.defineProperty(handle.element, "parentElement", {
      value: rail.element,
      configurable: true,
    });
    await handle.trigger("mousedown");

    // 前置：拖拽已生效 —— 文档级 mousemove 会算出新值并 emit（100/200 ⇒ 50）
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 100 }));
    // 合帧到 rAF —— 等一帧落地
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    const updates = wrapper.emitted("update:modelValue")!;
    const changes = wrapper.emitted("change");
    expect(updates).toEqual([[50]]);

    wrapper.unmount();

    // ⚠️ `wrapper.emitted()` 在 unmount 后会被清空（VTU 的 removeEventHistory），
    //    因此上面先取到数组引用，用它观察卸载后的行为。
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 160 }));
    document.dispatchEvent(new MouseEvent("mouseup", { clientX: 160 }));

    // 监听器已移除：没有任何新增 emit
    expect(updates).toHaveLength(1);
    // 尤其不能触发 change —— 那会让宿主持久化一个已销毁组件的值
    expect(changes ?? []).toHaveLength(0);
  });
});
