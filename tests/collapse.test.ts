/**
 * YdCollapse 组件测试 — 展开/折叠切换、手风琴模式、禁用项与空态。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdCollapse from "../src/components/data-display/collapse/collapse.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const items = [
  { key: "p1", title: "Panel 1", content: "Body 1" },
  { key: "p2", title: "Panel 2", content: "Body 2" },
  { key: "p3", title: "Panel 3", content: "Body 3", disabled: true },
];

describe("YdCollapse", () => {
  test("renders panel headers and closed content by default", () => {
    const wrapper = mount(YdCollapse, { props: { items } });
    expect(wrapper.text()).toContain("Panel 1");
    expect(wrapper.find(".yd-collapse__content").exists()).toBe(false);
  });

  test("expands a panel on header click and emits events", async () => {
    const wrapper = mount(YdCollapse, { props: { items } });
    const headers = wrapper.findAll(".yd-collapse__header");
    await headers[0]!.trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["p1"]]);
    expect(wrapper.emitted("change")![0]).toEqual([["p1"]]);
    expect(wrapper.find(".yd-collapse__content").text()).toContain("Body 1");
  });

  test("collapses an open panel on second click", async () => {
    const wrapper = mount(YdCollapse, { props: { items, modelValue: ["p1"] } });
    await wrapper.findAll(".yd-collapse__header")[0]!.trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([[]]);
  });

  test("keyboard enter toggles a panel", async () => {
    const wrapper = mount(YdCollapse, { props: { items } });
    await wrapper.findAll(".yd-collapse__header")[1]!.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["p2"]]);
  });

  test("space key toggles a panel without scrolling", async () => {
    const wrapper = mount(YdCollapse, { props: { items } });
    const header = wrapper.findAll(".yd-collapse__header")[1]!;
    await header.trigger("keydown", { key: " " });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["p2"]]);
    expect((header.element as HTMLElement).getAttribute("aria-expanded")).toBe("true");
  });

  test("disabled panels do not toggle", async () => {
    const wrapper = mount(YdCollapse, { props: { items } });
    const header = wrapper.findAll(".yd-collapse__header")[2]!;
    expect(header.attributes("aria-disabled")).toBe("true");
    await header.trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("accordion mode keeps a single open panel", async () => {
    const wrapper = mount(YdCollapse, { props: { items, accordion: true, modelValue: ["p1"] } });
    await wrapper.findAll(".yd-collapse__header")[1]!.trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["p2"]]);
  });

  test("accordion mode closes the open panel when clicked again", async () => {
    const wrapper = mount(YdCollapse, { props: { items, accordion: true, modelValue: ["p1"] } });
    await wrapper.findAll(".yd-collapse__header")[0]!.trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([[]]);
  });

  test("syncs open state when modelValue changes", async () => {
    const wrapper = mount(YdCollapse, { props: { items, modelValue: [] } });
    await wrapper.setProps({ modelValue: ["p2"] });
    expect(wrapper.find(".yd-collapse__content").text()).toContain("Body 2");
  });

  test("marks the active header with the active class", async () => {
    const wrapper = mount(YdCollapse, { props: { items, modelValue: ["p1"] } });
    const header = wrapper.findAll(".yd-collapse__header")[0]!;
    expect(header.classes()).toContain("yd-collapse__header--active");
    expect(header.attributes("aria-expanded")).toBe("true");
  });

  test("renders an empty state when there are no items", () => {
    const wrapper = mount(YdCollapse, { props: { items: [], emptyText: "没有面板" } });
    expect(wrapper.text()).toContain("没有面板");
  });

  test("hides the empty state when showEmpty is false", () => {
    const wrapper = mount(YdCollapse, { props: { items: [], showEmpty: false } });
    expect(wrapper.find(".yd-empty").exists()).toBe(false);
  });
});
