/**
 * YdButton 组件基础测试
 * 使用 @vue/test-utils 进行组件挂载和交互测试
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdButton from "../src/components/base/button/button.vue";

describe("YdButton", () => {
  test("renders default slot content", () => {
    const wrapper = mount(YdButton, {
      slots: { default: "Click Me" },
    });
    expect(wrapper.text()).toBe("Click Me");
  });

  test("renders with default props", () => {
    const wrapper = mount(YdButton);
    const button = wrapper.find("button");
    expect(button.classes()).toContain("yd-button");
    expect(button.classes()).toContain("yd-button--default");
    expect(button.classes()).toContain("yd-button--medium");
    expect(button.attributes("type")).toBe("button");
  });

  test("applies variant classes correctly", () => {
    const variants = ["primary", "success", "warning", "error", "default"] as const;
    for (const variant of variants) {
      const wrapper = mount(YdButton, { props: { variant } });
      expect(wrapper.find("button").classes()).toContain(`yd-button--${variant}`);
    }
  });

  test("applies size classes correctly", () => {
    const sizes = ["mini", "small", "medium", "large"] as const;
    for (const size of sizes) {
      const wrapper = mount(YdButton, { props: { size } });
      expect(wrapper.find("button").classes()).toContain(`yd-button--${size}`);
    }
  });

  test("applies plain class", () => {
    const wrapper = mount(YdButton, { props: { plain: true } });
    expect(wrapper.find("button").classes()).toContain("yd-button--plain");
  });

  test("applies round class", () => {
    const wrapper = mount(YdButton, { props: { round: true } });
    expect(wrapper.find("button").classes()).toContain("yd-button--round");
  });

  test("applies circle class", () => {
    const wrapper = mount(YdButton, { props: { circle: true } });
    expect(wrapper.find("button").classes()).toContain("yd-button--circle");
  });

  test("disables button when disabled prop is true", () => {
    const wrapper = mount(YdButton, { props: { disabled: true } });
    const button = wrapper.find("button");
    expect(button.attributes("disabled")).toBeDefined();
    expect(button.classes()).toContain("yd-button--disabled");
  });

  test("shows loading state and prevents click", async () => {
    const wrapper = mount(YdButton, { props: { loading: true } });
    const button = wrapper.find("button");
    expect(button.attributes("disabled")).toBeDefined();
    expect(button.classes()).toContain("yd-button--loading");
    expect(wrapper.find(".yd-button__loading").exists()).toBe(true);
  });

  test("emits click event when clicked", async () => {
    const wrapper = mount(YdButton);
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("click")).toBeTruthy();
    expect(wrapper.emitted("click")!.length).toBe(1);
  });

  test("does not emit click when disabled", async () => {
    const wrapper = mount(YdButton, { props: { disabled: true } });
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("click")).toBeFalsy();
  });

  test("does not emit click when loading", async () => {
    const wrapper = mount(YdButton, { props: { loading: true } });
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("click")).toBeFalsy();
  });

  test("sets native type via prop", () => {
    const wrapper = mount(YdButton, { props: { nativeType: "submit" } });
    expect(wrapper.find("button").attributes("type")).toBe("submit");
  });
});
