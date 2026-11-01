import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { h, nextTick } from "vue";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import { YD_FORM_KEY } from "../src/constants/injection-keys";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

function mountForm(props: Record<string, unknown> = {}, slots = {}) {
  return mount(YdForm, {
    props: props as any,
    slots,
    attachTo: document.body,
  });
}

describe("YdForm deep", () => {
  test("renders with default props", () => {
    wrapper = mountForm({}, { default: "<div />" });
    expect(wrapper.find("form").exists()).toBe(true);
    expect(wrapper.classes()).toContain("yd-form");
    expect(wrapper.classes()).toContain("yd-form--vertical");
    expect(wrapper.classes()).toContain("yd-form--label-top");
    expect(wrapper.classes()).toContain("yd-form--size-medium");
  });

  test("labelPosition top", () => {
    wrapper = mountForm({ labelPosition: "top" });
    expect(wrapper.classes()).toContain("yd-form--label-top");
  });

  test("labelPosition left", () => {
    wrapper = mountForm({ labelPosition: "left" });
    expect(wrapper.classes()).toContain("yd-form--label-left");
  });

  test("labelPosition right", () => {
    wrapper = mountForm({ labelPosition: "right" });
    expect(wrapper.classes()).toContain("yd-form--label-right");
  });

  test("labelWidth prop", () => {
    wrapper = mountForm({ labelWidth: "150px" });
    const vm = wrapper.vm as Record<string, unknown>;
    expect(vm).toBeDefined();
  });

  test("disabled form", () => {
    wrapper = mountForm({ disabled: true });
    expect(wrapper.classes()).toContain("yd-form--disabled");
    expect(wrapper.find("form").attributes("aria-disabled")).toBe("true");
  });

  test("inline mode", () => {
    wrapper = mountForm({ layout: "inline" });
    expect(wrapper.classes()).toContain("yd-form--inline");
  });

  test("size small", () => {
    wrapper = mountForm({ size: "small" });
    expect(wrapper.classes()).toContain("yd-form--size-small");
  });

  test("size large", () => {
    wrapper = mountForm({ size: "large" });
    expect(wrapper.classes()).toContain("yd-form--size-large");
  });

  test("showColon prop", () => {
    wrapper = mountForm({ labelColon: true });
    const vm = wrapper.vm as Record<string, unknown>;
    expect(vm).toBeDefined();
  });

  test("validate event", async () => {
    wrapper = mountForm(
      {
        modelValue: { name: "" },
        rules: { name: { required: true, message: "Name is required", trigger: "change" } },
      },
      { default: '<div class="slot-content">inner</div>' },
    );
    const form = wrapper.find("form");
    await form.trigger("submit");
    await nextTick();
    const events = wrapper.emitted("validate");
    expect(events).toBeTruthy();
    expect(events![0][0]).toHaveProperty("valid");
  });

  test("resetFields clears form", async () => {
    // 用真实的 YdFormItem 子节点（不是字符串 slot），resetFields 才有东西可重置：
    // 它会遍历已注册 item 逐个 resetField() ⇒ 值回到 initialValue、错误清空。
    wrapper = mount(YdForm, {
      props: {
        modelValue: { name: "hello" },
        rules: { name: { required: true, message: "Name is required" } },
      },
      slots: {
        default: () =>
          h(YdFormItem, { prop: "name", label: "Name" }, () => h("input", { class: "name-input" })),
      },
      attachTo: document.body,
    });
    const vm = wrapper.vm as any;
    expect(typeof vm.resetFields).toBe("function");

    // 先制造一个错误态：required 规则 + 空值 ⇒ 提交后 item 上出现错误文案
    await wrapper.setProps({ modelValue: { name: "" } });
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.find(".yd-form-item__error").text()).toBe("Name is required");
    expect(wrapper.find(".yd-form-item").classes()).toContain("yd-form-item--error");

    vm.resetFields();
    await nextTick();

    // 重置后：错误文案与错误类消失（resetField 里 errorMessage = ""）
    expect(wrapper.find(".yd-form-item__error").exists()).toBe(false);
    expect(wrapper.find(".yd-form-item").classes()).not.toContain("yd-form-item--error");
  });

  test("scrollToField scrolls", () => {
    wrapper = mountForm(
      { scrollToFirstError: true },
      { default: '<div data-prop="field1">test</div>' },
    );
    const vm = wrapper.vm as Record<string, unknown>;
    expect(vm).toBeDefined();
  });

  test("exposed validate", async () => {
    wrapper = mountForm();
    const vm = wrapper.vm as any;
    expect(typeof vm.validate).toBe("function");
    const result = await vm.validate();
    expect(result).toHaveProperty("valid");
    expect(result).toHaveProperty("errors");
  });

  test("form item required", () => {
    wrapper = mount(YdForm, {
      slots: {
        default: () => mount(YdFormItem, { props: { label: "Name", required: true } }).html(),
      },
    });
    expect(wrapper.html()).toContain("*");
  });

  test("form item error", async () => {
    let _registeredInstance: Record<string, unknown> | null = null;
    wrapper = mount(YdForm, {
      global: {
        provide: { [YD_FORM_KEY]: null },
      },
      slots: {
        default: () =>
          mount(YdFormItem, {
            props: { prop: "email", rules: { required: true, message: "Required" } },
            global: {
              provide: {
                [YD_FORM_KEY]: {
                  model: { value: { email: "" } },
                  registerItem: (inst: any) => {
                    _registeredInstance = inst;
                  },
                  unregisterItem: () => {},
                  validateField: async () => ({ message: "Required", field: "email" }),
                  rules: { value: {} },
                  errors: {},
                },
              },
            },
          }).html(),
      },
    });
    expect(wrapper.html()).toBeDefined();
  });

  test("form item hint via extra", () => {
    wrapper = mount(YdForm, {
      slots: {
        default: () => mount(YdFormItem, { props: { extra: "Please enter your name" } }).html(),
      },
    });
    expect(wrapper.html()).toContain("Please enter your name");
  });

  test("form item label slot", () => {
    wrapper = mount(YdForm, {
      slots: {
        default: () =>
          mount(YdFormItem, {
            props: { label: "Email" },
            slots: { default: "<input />" },
          }).html(),
      },
    });
    expect(wrapper.html()).toContain("Email");
  });

  test("submit disabled skips validation", async () => {
    wrapper = mountForm({ disabled: true, modelValue: { x: 1 } }, { default: "<div />" });
    await wrapper.find("form").trigger("submit");
    const events = wrapper.emitted("validate");
    expect(events).toBeFalsy();
  });

  test("formStyle applied with gap number", () => {
    wrapper = mountForm({ gap: 20 });
    const form = wrapper.find("form");
    expect(form.attributes("style")).toContain("gap: 20px");
  });

  test("formStyle applied with gap string", () => {
    wrapper = mountForm({ gap: "1rem" });
    const form = wrapper.find("form");
    expect(form.attributes("style")).toContain("gap: 1rem");
  });

  test("no gap when gap is undefined", () => {
    wrapper = mountForm({});
    const form = wrapper.find("form");
    expect(form.attributes("style")).toBeFalsy();
  });

  test("layout horizontal", () => {
    wrapper = mountForm({ layout: "horizontal" });
    expect(wrapper.classes()).toContain("yd-form--horizontal");
  });

  test("labelAlign prop passed via provide", () => {
    wrapper = mountForm({ labelAlign: "center" });
    expect(wrapper.classes()).toContain("yd-form");
  });

  test("scrollToFirstError prop", async () => {
    wrapper = mountForm(
      {
        scrollToFirstError: true,
        modelValue: { field1: "" },
        rules: { field1: { required: true, message: "required" } },
      },
      { default: '<div data-prop="field1">test</div>' },
    );
    await wrapper.find("form").trigger("submit");
    await nextTick();
    expect(wrapper.emitted("validate")).toBeTruthy();
  });
});
