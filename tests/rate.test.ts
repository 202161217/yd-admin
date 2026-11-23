/**
 * YdRate 组件测试 — 星级渲染、点击/悬停、半星、禁用与文本。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdRate from "../src/components/base/rate/rate.vue";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("YdRate", () => {
  test("renders count stars with the active class", () => {
    const wrapper = mount(YdRate, { props: { modelValue: 3, count: 5 } });
    const stars = wrapper.findAll('[role="radio"]');
    expect(stars).toHaveLength(5);
    expect(stars[0]!.classes()).toContain("yd-rate__star--active");
    expect(stars[2]!.classes()).toContain("yd-rate__star--active");
    expect(stars[3]!.classes()).not.toContain("yd-rate__star--active");
    // radiogroup 内只允许一个 checked：modelValue=3 → 只有第 3 颗
    expect(stars[2]!.attributes("aria-checked")).toBe("true");
    expect(stars[0]!.attributes("aria-checked")).toBe("false");
    expect(stars[1]!.attributes("aria-checked")).toBe("false");
  });

  test("clicking a star emits update:modelValue and change", async () => {
    const wrapper = mount(YdRate, { props: { modelValue: 0 } });
    await wrapper.findAll('[role="radio"]')[3]!.trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([4]);
    expect(wrapper.emitted("change")![0]).toEqual([4]);
  });

  test("keyboard enter and space select a star", async () => {
    const wrapper = mount(YdRate, { props: { modelValue: 0 } });
    const star = wrapper.findAll('[role="radio"]')[2]!;
    await star.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([3]);
    await star.trigger("keydown", { key: " " });
    expect(wrapper.emitted("update:modelValue")![1]).toEqual([3]);
  });

  test("disabled rate ignores clicks and sets tabindex -1", async () => {
    const wrapper = mount(YdRate, { props: { disabled: true, modelValue: 2 } });
    expect(wrapper.find('[role="radio"]').attributes("tabindex")).toBe("-1");
    await wrapper.findAll('[role="radio"]')[4]!.trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("allowHalf emits a half value when clicking the left half", async () => {
    const wrapper = mount(YdRate, { props: { allowHalf: true, modelValue: 0 } });
    const star = wrapper.findAll('[role="radio"]')[2]!;
    const el = star.element as HTMLElement;
    el.getBoundingClientRect = () => ({ left: 0, width: 40 }) as DOMRect;
    await star.trigger("click", { clientX: 10 });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([2.5]);
  });

  test("allowHalf emits a full value when clicking the right half", async () => {
    const wrapper = mount(YdRate, { props: { allowHalf: true, modelValue: 0 } });
    const star = wrapper.findAll('[role="radio"]')[2]!;
    const el = star.element as HTMLElement;
    el.getBoundingClientRect = () => ({ left: 0, width: 40 }) as DOMRect;
    await star.trigger("click", { clientX: 30 });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([3]);
  });

  test("hover highlights stars and leave resets them", async () => {
    const wrapper = mount(YdRate, { props: { modelValue: 0 } });
    const stars = wrapper.findAll('[role="radio"]');
    await stars[2]!.trigger("mouseenter");
    expect(stars[0]!.classes()).toContain("yd-rate__star--active");
    expect(stars[3]!.classes()).not.toContain("yd-rate__star--active");
    await stars[2]!.trigger("mouseleave");
    expect(stars[0]!.classes()).not.toContain("yd-rate__star--active");
  });

  test("hover does nothing when disabled", async () => {
    const wrapper = mount(YdRate, { props: { disabled: true, modelValue: 0 } });
    const stars = wrapper.findAll('[role="radio"]');
    await stars[0]!.trigger("mouseenter");
    expect(stars[2]!.classes()).not.toContain("yd-rate__star--active");
  });

  test("shows a custom text for the current score", () => {
    const wrapper = mount(YdRate, {
      props: { modelValue: 2, showText: true, texts: ["很差", "差", "一般"] },
    });
    expect(wrapper.find(".yd-rate__text").text()).toBe("差");
  });

  test("falls back to the localized score text", () => {
    const wrapper = mount(YdRate, { props: { modelValue: 2, showText: true } });
    expect(wrapper.find(".yd-rate__text").exists()).toBe(true);
  });

  test("applies the disabled modifier class", () => {
    const wrapper = mount(YdRate, { props: { disabled: true } });
    expect(wrapper.find(".yd-rate--disabled").exists()).toBe(true);
  });
});
