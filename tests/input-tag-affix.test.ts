/**
 * YdInputTag 与 YdAffix 测试（P4.4）
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdInputTag from "../src/components/base/input-tag/input-tag.vue";
import YdAffix from "../src/components/navigation/affix/affix.vue";

describe("YdInputTag", () => {
  test("enter adds a tag and emits add", async () => {
    const wrapper = mount(YdInputTag, { props: { modelValue: [] } });
    const input = wrapper.find("input");
    (input.element as HTMLInputElement).value = "tag1";
    void input.trigger("input");
    await input.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["tag1"]]);
    expect(wrapper.emitted("add")![0]).toEqual(["tag1"]);
  });

  test("backspace removes last tag when input is empty", async () => {
    const wrapper = mount(YdInputTag, { props: { modelValue: ["a", "b"] } });
    await wrapper.find("input").trigger("keydown", { key: "Backspace" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["a"]]);
    expect(wrapper.emitted("remove")![0]).toEqual(["b"]);
  });

  test("duplicates are rejected by default", async () => {
    const wrapper = mount(YdInputTag, { props: { modelValue: ["a"] } });
    const input = wrapper.find("input");
    (input.element as HTMLInputElement).value = "a";
    void input.trigger("input");
    await input.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  test("beforeAdd hook can block adding", async () => {
    const wrapper = mount(YdInputTag, {
      props: { modelValue: [], beforeAdd: () => false },
    });
    const input = wrapper.find("input");
    (input.element as HTMLInputElement).value = "bad";
    void input.trigger("input");
    await input.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  test("maxTags blocks adding beyond the limit", async () => {
    const wrapper = mount(YdInputTag, { props: { modelValue: ["a"], maxTags: 1 } });
    const input = wrapper.find("input");
    (input.element as HTMLInputElement).value = "b";
    void input.trigger("input");
    await input.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  test("comma-separated input splits into tags", async () => {
    const wrapper = mount(YdInputTag, { props: { modelValue: [] } });
    const input = wrapper.find("input");
    (input.element as HTMLInputElement).value = "x,y";
    void input.trigger("input");
    const events = wrapper.emitted("update:modelValue")!;
    expect(events[events.length - 1]).toEqual([["x", "y"]]);
  });

  test("clear button emits clear", async () => {
    const wrapper = mount(YdInputTag, { props: { modelValue: ["a"], clearable: true } });
    await wrapper.find(".yd-input-tag__clear").trigger("click");
    expect(wrapper.emitted("clear")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([[]]);
  });
});

describe("YdAffix", () => {
  test("renders slot content", () => {
    const wrapper = mount(YdAffix, { props: { offsetTop: 10 }, slots: { default: "TOP" } });
    expect(wrapper.text()).toContain("TOP");
    expect(wrapper.find(".yd-affix.is-fixed").exists()).toBe(false);
  });

  test("fixed state applies when scrolled past offset", async () => {
    const wrapper = mount(YdAffix, {
      props: { offsetTop: 10 },
      slots: { default: "FIX" },
      attachTo: document.body,
    });
    // 触发 window 滚动事件：mock getBoundingClientRect 使元素已在阈值上方
    wrapper.find(".yd-affix").element.getBoundingClientRect = () =>
      ({ top: 5, bottom: 40 }) as DOMRect;
    window.dispatchEvent(new Event("scroll"));
    await new Promise((r) => setTimeout(r, 0));
    expect(wrapper.find(".yd-affix.is-fixed").exists()).toBe(true);
    expect(wrapper.emitted("change")![0]).toEqual([true]);
    wrapper.unmount();
  });
});
