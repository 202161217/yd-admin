import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdProgress from "../src/components/data-display/progress/progress.vue";

/**
 * `percent` 的浮点精度泄漏。
 *
 * `percent` 的类型是 `number`，而消费者最自然的算法是 `(done / total) * 100`
 * —— 不写 `Math.round` 就得到 `33.33333333333333`。旧实现只做夹紧、不取整，
 * 于是屏幕上与 `aria-valuetext` 里都直接出现长尾小数；`0.1 + 0.2` 更是会
 * 渲染成 `0.30000000000000004%`。
 *
 * 同族的 chart-pie / chart-donut / chart-funnel / chart-heatmap 全部用
 * `Math.round` 输出百分比，`progress` 是遗漏。
 */
describe("YdProgress — percent 浮点精度", () => {
  test("三分之一不渲染长尾小数", () => {
    const wrapper = mount(YdProgress, { props: { percent: 100 / 3 } });
    expect(wrapper.text()).toBe("33%");
  });

  test("0.1 + 0.2 的浮点残差不泄漏到 UI", () => {
    const wrapper = mount(YdProgress, { props: { percent: 0.1 + 0.2 } });
    expect(wrapper.text()).toBe("0%");
    expect(wrapper.text()).not.toContain("0000000004");
  });

  test("aria-valuenow / aria-valuetext 与可见文本同源且取整", () => {
    const wrapper = mount(YdProgress, { props: { percent: 66.66666666666667 } });
    expect(wrapper.attributes("aria-valuenow")).toBe("67");
    expect(wrapper.attributes("aria-valuetext")).toBe("67%");
    expect(wrapper.text()).toBe("67%");
  });

  test("取整后仍夹紧在 [0, 100]：99.6 → 100，-0.4 → 0", () => {
    const high = mount(YdProgress, { props: { percent: 99.6 } });
    expect(high.attributes("aria-valuenow")).toBe("100");
    const low = mount(YdProgress, { props: { percent: -0.4 } });
    expect(low.attributes("aria-valuenow")).toBe("0");
  });

  test("既有的整数与夹紧行为不变（回归）", () => {
    expect(mount(YdProgress, { props: { percent: 40 } }).text()).toBe("40%");
    expect(mount(YdProgress, { props: { percent: -20 } }).attributes("aria-valuenow")).toBe("0");
    expect(mount(YdProgress, { props: { percent: 150 } }).attributes("aria-valuenow")).toBe("100");
  });

  test("非有限值仍回落 0（NaN / Infinity）", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const wrapper = mount(YdProgress, { props: { percent: bad } });
      expect(wrapper.attributes("aria-valuenow")).toBe("0");
      expect(wrapper.text()).not.toMatch(/NaN|Infinity/);
    }
  });

  test("format 插槽收到的也是取整后的值", () => {
    const wrapper = mount(YdProgress, {
      props: { percent: 33.33333333333333 },
      slots: { format: `<template #format="{ percent }">p={{ percent }}</template>` },
    });
    expect(wrapper.text()).toContain("p=33");
  });
});
