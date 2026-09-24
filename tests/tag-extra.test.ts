/**
 * YdTag 补充测试 — 覆盖 checkable 点击分支（handleClick）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTag from "../src/components/base/tag/tag.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTag (extra)", () => {
  test("checkable tag toggles checked state and emits events on click", async () => {
    const wrapper = mount(YdTag, { props: { checkable: true, checked: false } });
    const span = wrapper.find("span.yd-tag");
    await span.trigger("click");
    expect(wrapper.emitted("update:checked")![0]).toEqual([true]);
    expect(wrapper.emitted("change")![0]).toEqual([true]);
    expect(span.classes()).toContain("yd-tag--checkable");
  });

  test("checkable tag emits false when already checked", async () => {
    const wrapper = mount(YdTag, { props: { checkable: true, checked: true } });
    await wrapper.find("span.yd-tag").trigger("click");
    expect(wrapper.emitted("update:checked")![0]).toEqual([false]);
    expect(wrapper.emitted("change")![0]).toEqual([false]);
  });

  test("checkable tag toggles via keyboard enter", async () => {
    const wrapper = mount(YdTag, { props: { checkable: true, checked: false } });
    await wrapper.find("span.yd-tag").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:checked")![0]).toEqual([true]);
  });

  test("non-checkable tag does not emit on click", async () => {
    const wrapper = mount(YdTag, { props: { checkable: false } });
    await wrapper.find("span.yd-tag").trigger("click");
    expect(wrapper.emitted("update:checked")).toBeFalsy();
  });

  test("emits close when close button clicked", async () => {
    const wrapper = mount(YdTag, { props: { closable: true } });
    await wrapper.find("button.yd-tag__close").trigger("click");
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("renders dot when dot prop is set", () => {
    const wrapper = mount(YdTag, { props: { dot: true } });
    expect(wrapper.find(".yd-tag__dot").exists()).toBe(true);
  });

  test("applies variant and size classes", () => {
    const wrapper = mount(YdTag, {
      props: { variant: "success", size: "large", plain: true, round: true, bordered: true },
    });
    const cls = wrapper.find("span.yd-tag").classes();
    expect(cls).toContain("yd-tag--success");
    expect(cls).toContain("yd-tag--large");
    expect(cls).toContain("yd-tag--plain");
    expect(cls).toContain("yd-tag--round");
    expect(cls).toContain("yd-tag--border");
  });
});
