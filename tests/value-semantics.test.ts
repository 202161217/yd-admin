/**
 * 状态型控件的「值语义」守卫（第四十五轮）。
 *
 * 读屏获取控件状态只靠 role + aria-*：没有 `role="progressbar"` 的进度条
 * 只是一个 div；radiogroup 里多个 `aria-checked="true"` 是非法单选组；
 * 没有 `role="status"` 的加载指示器不会播报。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdProgress from "../src/components/data-display/progress/progress.vue";
import YdRate from "../src/components/base/rate/rate.vue";
import YdSpin from "../src/components/feedback/spin/spin.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

describe("YdProgress progressbar semantics", () => {
  test("exposes role and value range", async () => {
    wrapper = mount(YdProgress, { props: { percent: 42 } });
    await nextTick();
    const bar = wrapper.find("[role='progressbar']");
    expect(bar.exists(), "progress must be a progressbar, not a plain div").toBe(true);
    expect(bar.attributes("aria-valuenow")).toBe("42");
    expect(bar.attributes("aria-valuemin")).toBe("0");
    expect(bar.attributes("aria-valuemax")).toBe("100");
    expect(bar.attributes("aria-valuetext")).toBe("42%");
  });

  test("clamps the announced value and the visible text alike", async () => {
    // 文档承诺「自动夹在 0~100」：此前只有宽度被夹，文案与语义值都按原值走
    wrapper = mount(YdProgress, { props: { percent: 150 } });
    await nextTick();
    expect(wrapper.find("[role='progressbar']").attributes("aria-valuenow")).toBe("100");
    expect(wrapper.find(".yd-progress__text").text()).toBe("100%");

    wrapper.unmount();
    wrapper = mount(YdProgress, { props: { percent: -20 } });
    await nextTick();
    expect(wrapper.find("[role='progressbar']").attributes("aria-valuenow")).toBe("0");
    expect(wrapper.find(".yd-progress__text").text()).toBe("0%");
  });

  test("accepts an accessible name", async () => {
    wrapper = mount(YdProgress, { props: { percent: 10, ariaLabel: "上传进度" } });
    await nextTick();
    expect(wrapper.find("[role='progressbar']").attributes("aria-label")).toBe("上传进度");
  });
});

describe("YdRate radiogroup semantics", () => {
  test("exactly one radio is checked", async () => {
    wrapper = mount(YdRate, { props: { modelValue: 3, count: 5 } });
    await nextTick();
    const checked = wrapper
      .findAll("[role='radio']")
      .filter((i) => i.attributes("aria-checked") === "true");
    expect(checked.length, "a radiogroup allows exactly one checked item").toBe(1);
    expect(checked[0]!.attributes("aria-label")).toContain("3");
  });

  test("half value marks the round-up star as checked", async () => {
    wrapper = mount(YdRate, { props: { modelValue: 2.5, count: 5, allowHalf: true } });
    await nextTick();
    const checked = wrapper
      .findAll("[role='radio']")
      .map((i, idx) => ({ idx: idx + 1, on: i.attributes("aria-checked") === "true" }))
      .filter((x) => x.on);
    expect(checked.map((x) => x.idx)).toEqual([3]);
  });

  test("no value means nothing is checked", async () => {
    wrapper = mount(YdRate, { props: { modelValue: 0 } });
    await nextTick();
    const checked = wrapper
      .findAll("[role='radio']")
      .filter((i) => i.attributes("aria-checked") === "true");
    expect(checked.length).toBe(0);
  });

  test("only one radio is a tab stop", async () => {
    wrapper = mount(YdRate, { props: { modelValue: 3, count: 5 }, attachTo: document.body });
    await nextTick();
    const stops = wrapper.findAll("[role='radio']").filter((i) => i.attributes("tabindex") === "0");
    expect(stops.length, "roving tabindex: one tab stop per group").toBe(1);
    // 基准落在当前分值那颗
    expect(stops[0]!.attributes("aria-label")).toContain("3");
  });

  test("arrow keys move and select", async () => {
    wrapper = mount(YdRate, { props: { modelValue: 2, count: 5 }, attachTo: document.body });
    await nextTick();
    const stars = wrapper.findAll("[role='radio']");
    await stars[1]!.trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([3]);
    await stars[1]!.trigger("keydown", { key: "Home" });
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([1]);
    // 边界不越界
    await stars[1]!.trigger("keydown", { key: "End" });
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([5]);
  });

  test("disabled rate is not reachable by tab", async () => {
    wrapper = mount(YdRate, { props: { disabled: true, modelValue: 2 } });
    await nextTick();
    const stops = wrapper.findAll("[role='radio']").filter((i) => i.attributes("tabindex") === "0");
    expect(stops.length).toBe(0);
  });
});

describe("YdSpin status semantics", () => {
  test("announces loading state", async () => {
    wrapper = mount(YdSpin, { props: { loading: true } });
    await nextTick();
    const root = wrapper.find("[role='status']");
    expect(root.exists(), "a spinner must be a live status region").toBe(true);
    expect(root.attributes("aria-live")).toBe("polite");
    expect(root.attributes("aria-label")).toBeTruthy();
  });

  test("prefers the tip as the accessible name", async () => {
    wrapper = mount(YdSpin, { props: { loading: true, tip: "保存中" } });
    await nextTick();
    expect(wrapper.find("[role='status']").attributes("aria-label")).toBe("保存中");
  });

  test("no status role when not loading", async () => {
    wrapper = mount(YdSpin, { props: { loading: false } });
    await nextTick();
    expect(wrapper.find("[role='status']").exists()).toBe(false);
    expect(wrapper.attributes("aria-live")).toBeUndefined();
  });
});
