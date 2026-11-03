/**
 * YdForm 组件测试
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdForm from "../src/components/form/form/form.vue";

describe("YdForm", () => {
  test("renders with default props", () => {
    const wrapper = mount(YdForm);
    expect(wrapper.find("form").exists()).toBe(true);
    expect(wrapper.classes()).toContain("yd-form");
  });

  test("applies layout class correctly", () => {
    const layouts = ["horizontal", "vertical", "inline"] as const;
    for (const layout of layouts) {
      const wrapper = mount(YdForm, { props: { layout } });
      expect(wrapper.classes()).toContain(`yd-form--${layout}`);
    }
  });

  test("applies label position class correctly", () => {
    const positions = ["left", "right", "top"] as const;
    for (const position of positions) {
      const wrapper = mount(YdForm, { props: { labelPosition: position } });
      expect(wrapper.classes()).toContain(`yd-form--label-${position}`);
    }
  });

  test("requiredMarkPosition defaults to left", () => {
    const wrapper = mount(YdForm);
    // 默认值通过 provide 传递，这里只验证 prop 可正常设置
    expect(wrapper.props("requiredMarkPosition")).toBe("left");
  });

  test("requiredMarkPosition can be set to right", () => {
    const wrapper = mount(YdForm, { props: { requiredMarkPosition: "right" } });
    expect(wrapper.props("requiredMarkPosition")).toBe("right");
  });

  test("applies disabled class when disabled", () => {
    const wrapper = mount(YdForm, { props: { disabled: true } });
    expect(wrapper.classes()).toContain("yd-form--disabled");
  });

  test("sets aria-disabled when disabled", () => {
    const wrapper = mount(YdForm, { props: { disabled: true } });
    expect(wrapper.find("form").attributes("aria-disabled")).toBe("true");
  });

  test("does not set aria-disabled when not disabled", () => {
    const wrapper = mount(YdForm, { props: { disabled: false } });
    expect(wrapper.find("form").attributes("aria-disabled")).toBeUndefined();
  });

  test("renders default slot content", () => {
    const wrapper = mount(YdForm, {
      slots: { default: '<div class="form-item">Name</div>' },
    });
    expect(wrapper.find(".form-item").exists()).toBe(true);
  });

  test("exposes form instance methods", () => {
    const wrapper = mount(YdForm);
    const exposed = wrapper.vm as Record<string, unknown>;
    expect(typeof exposed.validate).toBe("function");
    expect(typeof exposed.resetFields).toBe("function");
    expect(typeof exposed.clearValidate).toBe("function");
  });

  test("emits validate event on submit with valid form", async () => {
    const wrapper = mount(YdForm);
    const form = wrapper.find("form");
    await form.trigger("submit");
    const validateEvents = wrapper.emitted("validate");
    expect(validateEvents).toBeTruthy();
    expect(validateEvents![0][0]).toEqual({ valid: true, errors: [] });
  });
});
