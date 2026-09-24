/**
 * YdCollapse 补充测试 — 覆盖展开/收起交互、Transition 钩子、accordion、
 * disabled、watch(modelValue)、empty 状态等分支。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdCollapse from "../src/components/data-display/collapse/collapse.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const items = [
  { key: "a", title: "A", content: "Content A" },
  { key: "b", title: "B", content: "Content B" },
  { key: "c", title: "C", content: "Content C", disabled: true },
];

describe("YdCollapse (extra)", () => {
  test("clicking a header expands the item and emits update:modelValue/change", async () => {
    const wrapper = mount(YdCollapse, { props: { items } });
    const headers = wrapper.findAll(".yd-collapse__header");
    await headers[0].trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["a"]]);
    expect(wrapper.emitted("change")![0]).toEqual([["a"]]);
    expect(wrapper.find(".yd-collapse__content").exists()).toBe(true);
  });

  test("clicking an expanded header collapses it", async () => {
    const wrapper = mount(YdCollapse, { props: { items, modelValue: ["a"] } });
    const headers = wrapper.findAll(".yd-collapse__header");
    await headers[0].trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([[]]);
  });

  test("keyboard enter and space toggle the item", async () => {
    const wrapper = mount(YdCollapse, { props: { items } });
    const header = wrapper.find(".yd-collapse__header");
    await header.trigger("keydown", { key: "Enter" });
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["a"]]);

    const wrapper2 = mount(YdCollapse, { props: { items } });
    const header2 = wrapper2.find(".yd-collapse__header");
    await header2.trigger("keydown", { key: " ", code: "Space" });
    await wrapper2.vm.$nextTick();
    expect(wrapper2.emitted("update:modelValue")![0]).toEqual([["a"]]);
  });

  test("accordion mode keeps only one item open", async () => {
    const wrapper = mount(YdCollapse, { props: { items, accordion: true } });
    const headers = wrapper.findAll(".yd-collapse__header");
    await headers[0].trigger("click");
    await headers[1].trigger("click");
    await wrapper.vm.$nextTick();
    // last emit should only contain "b"
    const emits = wrapper.emitted("update:modelValue")!;
    expect(emits[emits.length - 1]).toEqual([["b"]]);
  });

  test("disabled item does not toggle", async () => {
    const wrapper = mount(YdCollapse, { props: { items } });
    const headers = wrapper.findAll(".yd-collapse__header");
    await headers[2].trigger("click");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("external modelValue change updates active state via watch", async () => {
    const wrapper = mount(YdCollapse, { props: { items, modelValue: [] } });
    await wrapper.setProps({ modelValue: ["b"] });
    await wrapper.vm.$nextTick();
    const headers = wrapper.findAll(".yd-collapse__header");
    expect(headers[1].classes()).toContain("yd-collapse__header--active");
  });

  test("renders YdEmpty when items is empty", () => {
    const wrapper = mount(YdCollapse, { props: { items: [], showEmpty: true } });
    expect(wrapper.find(".yd-empty").exists()).toBe(true);
  });

  test("does not render YdEmpty when showEmpty is false", () => {
    const wrapper = mount(YdCollapse, { props: { items: [], showEmpty: false } });
    expect(wrapper.find(".yd-empty").exists()).toBe(false);
  });
});
