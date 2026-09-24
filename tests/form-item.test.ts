/**
 * YdFormItem form-item component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import { YD_FORM_KEY } from "../src/constants/injection-keys";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdFormItem", () => {
  test("renders label", () => {
    const wrapper = mount(YdFormItem, { props: { label: "Username" } });
    expect(wrapper.find("label").text()).toContain("Username");
  });

  test("no label renders no label element", () => {
    const wrapper = mount(YdFormItem, { props: { label: "" } });
    expect(wrapper.find("label").exists()).toBe(false);
  });

  test("showTitle false hides label", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", showTitle: false },
    });
    expect(wrapper.find("label").exists()).toBe(false);
  });

  test("required shows asterisk", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true },
    });
    expect(wrapper.find(".yd-form-item__required").text()).toBe("*");
  });

  test("labelColon prop", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", labelColon: true },
    });
    expect(wrapper.find(".yd-form-item__label-colon").text()).toBe(":");
  });

  test("extra text renders", () => {
    const wrapper = mount(YdFormItem, {
      props: { extra: "Some hint" },
    });
    expect(wrapper.find(".yd-form-item__extra").text()).toBe("Some hint");
  });

  test("error class applied on validate", async () => {
    let registeredInstance: any = null;
    const wrapper = mount(YdFormItem, {
      props: {
        prop: "name",
        rules: { required: true, message: "Required" },
      },
      global: {
        provide: {
          [YD_FORM_KEY]: {
            model: { value: { name: "" } },
            registerItem: (inst: any) => {
              registeredInstance = inst;
            },
            unregisterItem: () => {},
            validateField: async () => ({
              message: "Required",
              field: "name",
            }),
          },
        },
      },
    });
    await registeredInstance.validate("");
    await nextTick();
    expect(wrapper.classes()).toContain("yd-form-item--error");
  });

  test("span class applied", () => {
    const wrapper = mount(YdFormItem, { props: { span: 12 } });
    expect(wrapper.classes()).toContain("yd-form-item--span-12");
  });

  test("vertical layout class", () => {
    const v = mount(YdFormItem, { props: { vertical: true } });
    expect(v.classes()).toContain("yd-form-item--vertical");
    const h = mount(YdFormItem, { props: { vertical: false } });
    expect(h.classes()).toContain("yd-form-item--horizontal");
  });

  test("labelBackground class", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "X", labelBackground: true },
    });
    expect(wrapper.classes()).toContain("yd-form-item--label-bg");
  });

  test("labelBold class", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "X", labelBold: true },
    });
    expect(wrapper.classes()).toContain("yd-form-item--label-bold");
  });

  test("labelOverflow classes", () => {
    for (const o of ["ellipsis", "clip", "wrap"]) {
      const wrapper = mount(YdFormItem, {
        props: { label: "X", labelOverflow: o },
      });
      expect(wrapper.classes()).toContain(`yd-form-item--label-${o}`);
    }
  });

  test("labelPrefix renders", () => {
    const wrapper = mount(YdFormItem, {
      props: {
        label: "Name",
        labelPrefix: { icon: "icon-star", content: "pre" },
      },
    });
    expect(wrapper.find(".yd-form-item__label-prefix").text()).toContain("pre");
  });

  test("labelSuffix renders", () => {
    const wrapper = mount(YdFormItem, {
      props: {
        label: "Name",
        labelSuffix: { content: "suf" },
      },
    });
    expect(wrapper.find(".yd-form-item__label-suffix").text()).toContain("suf");
  });

  test("default slot renders", () => {
    const wrapper = mount(YdFormItem, {
      slots: { default: "<input />" },
    });
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("resetField clears error", async () => {
    let registeredInstance: any = null;
    const wrapper = mount(YdFormItem, {
      props: {
        prop: "name",
        rules: { required: true, message: "Required" },
      },
      global: {
        provide: {
          [YD_FORM_KEY]: {
            model: { value: { name: "" } },
            registerItem: (inst: any) => {
              registeredInstance = inst;
            },
            unregisterItem: () => {},
            validateField: async () => ({
              message: "Required",
              field: "name",
            }),
          },
        },
      },
    });
    await registeredInstance.validate("");
    await nextTick();
    expect(wrapper.classes()).toContain("yd-form-item--error");
    registeredInstance.resetField();
    await nextTick();
    expect(wrapper.classes()).not.toContain("yd-form-item--error");
  });

  test("clearValidate clears error", async () => {
    let registeredInstance: any = null;
    const wrapper = mount(YdFormItem, {
      props: {
        prop: "name",
        rules: { required: true, message: "Required" },
      },
      global: {
        provide: {
          [YD_FORM_KEY]: {
            model: { value: { name: "" } },
            registerItem: (inst: any) => {
              registeredInstance = inst;
            },
            unregisterItem: () => {},
            validateField: async () => ({
              message: "Required",
              field: "name",
            }),
          },
        },
      },
    });
    await registeredInstance.validate("");
    await nextTick();
    expect(wrapper.classes()).toContain("yd-form-item--error");
    registeredInstance.clearValidate();
    await nextTick();
    expect(wrapper.classes()).not.toContain("yd-form-item--error");
  });

  test("data-prop attribute", () => {
    const wrapper = mount(YdFormItem, { props: { prop: "email" } });
    expect(wrapper.attributes("data-prop")).toBe("email");
  });
});
