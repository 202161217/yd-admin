/**
 * YdTag 组件测试
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTag from "../src/components/base/tag/tag.vue";

describe("YdTag", () => {
  test("renders default slot content", () => {
    const wrapper = mount(YdTag, { slots: { default: "Hello" } });
    expect(wrapper.text()).toContain("Hello");
  });

  test("renders with default props", () => {
    const wrapper = mount(YdTag);
    expect(wrapper.find("span").classes()).toContain("yd-tag");
    expect(wrapper.find("span").classes()).toContain("yd-tag--default");
    expect(wrapper.find("span").classes()).toContain("yd-tag--small");
  });

  test("applies variant classes correctly", () => {
    const variants = ["default", "primary", "success", "warning", "error", "info"] as const;
    for (const variant of variants) {
      const wrapper = mount(YdTag, { props: { variant } });
      expect(wrapper.find("span").classes()).toContain(`yd-tag--${variant}`);
    }
  });

  test("applies size classes correctly", () => {
    const sizes = ["mini", "small", "medium", "large"] as const;
    for (const size of sizes) {
      const wrapper = mount(YdTag, { props: { size } });
      expect(wrapper.find("span").classes()).toContain(`yd-tag--${size}`);
    }
  });

  test("applies plain class when plain is true", () => {
    const wrapper = mount(YdTag, { props: { plain: true } });
    expect(wrapper.find("span").classes()).toContain("yd-tag--plain");
  });

  test("does not apply plain class by default", () => {
    const wrapper = mount(YdTag);
    expect(wrapper.find("span").classes()).not.toContain("yd-tag--plain");
  });

  test("applies round class when round is true", () => {
    const wrapper = mount(YdTag, { props: { round: true } });
    expect(wrapper.find("span").classes()).toContain("yd-tag--round");
  });

  test("does not show close button when closable is false", () => {
    const wrapper = mount(YdTag);
    expect(wrapper.find(".yd-tag__close").exists()).toBe(false);
  });

  test("shows close button when closable is true", () => {
    const wrapper = mount(YdTag, { props: { closable: true } });
    expect(wrapper.find(".yd-tag__close").exists()).toBe(true);
  });

  test("emits close event when close button is clicked", async () => {
    const wrapper = mount(YdTag, { props: { closable: true } });
    await wrapper.find(".yd-tag__close").trigger("click");
    expect(wrapper.emitted("close")).toBeTruthy();
    expect(wrapper.emitted("close")!.length).toBe(1);
  });

  test("does not emit close when close button is absent", async () => {
    const wrapper = mount(YdTag);
    expect(wrapper.emitted("close")).toBeFalsy();
  });

  test("passes multiple class modifiers simultaneously", () => {
    const wrapper = mount(YdTag, {
      props: { variant: "primary", size: "large", plain: true, round: true },
    });
    const classes = wrapper.find("span").classes();
    expect(classes).toContain("yd-tag--primary");
    expect(classes).toContain("yd-tag--large");
    expect(classes).toContain("yd-tag--plain");
    expect(classes).toContain("yd-tag--round");
  });
});
