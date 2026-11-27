/**
 * `YdRate.checkedIndex` 的夹紧回归。
 *
 * `modelValue` 是受控 prop，消费者把它与 `count` 分别配置很常见（把同一份
 * 「评分 4/5」数据同时用于 5 星详情页与 3 星紧凑卡片）。`aria-checked` 只在
 * 「第 i 颗 === checkedIndex」时置真，越界值让**每一颗都不匹配** —— 整个
 * radiogroup 没有任何选中项，读屏无法播报当前分值。
 *
 * 同文件的 `focusIndex` 一直会夹到 `safeCount`，这里是漏改的同族。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdRate from "../src/components/base/rate/rate.vue";

let wrapper: ReturnType<typeof mount> | null = null;

afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
  wrapper = null;
});

function checkedFlags(component: ReturnType<typeof mount>) {
  return component.findAll('[role="radio"]').map((s) => s.attributes("aria-checked"));
}

describe("YdRate checkedIndex clamping", () => {
  test("in-range value marks exactly one star as checked", () => {
    wrapper = mount(YdRate, { props: { modelValue: 3, count: 5 } });
    expect(checkedFlags(wrapper)).toEqual(["false", "false", "true", "false", "false"]);
  });

  test("modelValue beyond count clamps to the last star", () => {
    wrapper = mount(YdRate, { props: { modelValue: 9, count: 3 } });
    expect(checkedFlags(wrapper)).toEqual(["false", "false", "true"]);
  });

  test("Infinity clamps to the last star", () => {
    wrapper = mount(YdRate, { props: { modelValue: Number.POSITIVE_INFINITY, count: 4 } });
    expect(checkedFlags(wrapper)).toEqual(["false", "false", "false", "true"]);
  });

  test("NaN leaves every star unchecked", () => {
    wrapper = mount(YdRate, { props: { modelValue: Number.NaN, count: 3 } });
    expect(checkedFlags(wrapper)).toEqual(["false", "false", "false"]);
  });

  test("half-star value still rounds up within range", () => {
    wrapper = mount(YdRate, { props: { modelValue: 2.5, count: 5, allowHalf: true } });
    expect(checkedFlags(wrapper)).toEqual(["false", "false", "true", "false", "false"]);
  });
});
