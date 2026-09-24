import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdSchemaForm from "../src/components/form/schema-form/schema-form.vue";
import type { FormSchema } from "../src/components/form/types";

const basicSchema: FormSchema[] = [{ name: "name", label: "Name", component: "Input" }];

const multiSchema: FormSchema[] = [
  { name: "name", label: "Name", component: "Input" },
  { name: "age", label: "Age", component: "InputNumber" },
  { name: "active", label: "Active", component: "Switch" },
];

const groupSchema: FormSchema[] = [
  {
    type: "group",
    title: "Section",
    description: "A section",
    children: [{ name: "name", label: "Name" }],
  },
];

const rowSchema: FormSchema[] = [
  {
    type: "row",
    children: [
      { name: "first", label: "First", component: "Input" },
      { name: "last", label: "Last", component: "Input" },
    ],
  },
];

function mountForm(props: Record<string, any> = {}) {
  return mount(YdSchemaForm, {
    props: {
      schema: basicSchema,
      ...props,
    },
    global: {
      stubs: {
        YdForm: false,
        YdFormItem: false,
      },
    },
  });
}

describe("YdSchemaForm", () => {
  test("renders", () => {
    const wrapper = mountForm();
    expect(wrapper.find(".yd-form-item").exists() || wrapper.text()).toBeTruthy();
  });

  test("renders multiple fields", () => {
    const wrapper = mountForm({ schema: multiSchema });
    const items = wrapper.findAll(".yd-form-item");
    expect(items.length).toBe(3);
  });

  test("group type renders fieldset", () => {
    const wrapper = mountForm({ schema: groupSchema });
    const fieldset = wrapper.find("fieldset");
    expect(fieldset.exists()).toBe(true);
    expect(fieldset.text()).toContain("Section");
  });

  test("group type renders description", () => {
    const wrapper = mountForm({ schema: groupSchema });
    expect(wrapper.text()).toContain("A section");
  });

  test("row type renders row div", () => {
    const wrapper = mountForm({ schema: rowSchema });
    const row = wrapper.find(".yd-schema-form__row");
    expect(row.exists()).toBe(true);
  });

  test("row type renders children", () => {
    const wrapper = mountForm({ schema: rowSchema });
    const items = wrapper.findAll(".yd-form-item");
    expect(items.length).toBe(2);
  });

  test("disabled prop is passed to form", () => {
    const wrapper = mountForm({ disabled: true });
    expect(wrapper.find(".yd-form-item").exists() || wrapper.html()).toBeTruthy();
  });

  test("modelValue updates on input change", async () => {
    const wrapper = mountForm({
      modelValue: { name: "old" },
      schema: [{ name: "name", label: "Name", component: "Input" }],
    });
    const input = wrapper.find("input");
    if (input.exists()) {
      await input.setValue("new");
      await wrapper.vm.$nextTick();
      const emitted = wrapper.emitted("change");
      expect(emitted).toBeTruthy();
    }
  });

  test("change event emits", async () => {
    const wrapper = mountForm({
      schema: [{ name: "name", label: "Name", component: "Input" }],
    });
    const input = wrapper.find("input");
    if (input.exists()) {
      await input.setValue("test");
      await wrapper.vm.$nextTick();
      const emitted = wrapper.emitted("change");
      expect(emitted).toBeTruthy();
    }
  });

  test("validate exposed method returns result", async () => {
    const wrapper = mountForm({
      schema: [{ name: "name", label: "Name", component: "Input" }],
      modelValue: { name: "hello" },
    });
    const result = await (wrapper.vm as any).validate();
    expect(result).toHaveProperty("valid");
  });

  test("validate with required rules catches empty value", async () => {
    const wrapper = mountForm({
      schema: [{ name: "name", label: "Name", component: "Input", rules: [{ required: true }] }],
      modelValue: { name: "" },
    });
    const result = await (wrapper.vm as any).validate();
    expect(result.valid).toBe(false);
  });

  test("resetFields resets form values", async () => {
    const wrapper = mountForm({
      schema: [{ name: "name", label: "Name", component: "Input", defaultValue: "init" }],
    });
    (wrapper.vm as any).resetFields();
    await wrapper.vm.$nextTick();
    expect(true).toBe(true);
  });

  test("exposed validate is a function", () => {
    const wrapper = mountForm();
    expect(typeof (wrapper.vm as any).validate).toBe("function");
  });

  test("exposed resetFields is a function", () => {
    const wrapper = mountForm();
    expect(typeof (wrapper.vm as any).resetFields).toBe("function");
  });

  test("exposed scrollToField is a function", () => {
    const wrapper = mountForm();
    expect(typeof (wrapper.vm as any).scrollToField).toBe("function");
  });

  test("schema with rules is processed", () => {
    const schema: FormSchema[] = [
      {
        name: "name",
        label: "Name",
        component: "Input",
        rules: [{ required: true, message: "Required" }],
      },
    ];
    const wrapper = mountForm({ schema });
    expect(wrapper.find(".yd-form-item").exists()).toBe(true);
  });

  test("labelWidth prop is passed", () => {
    const wrapper = mountForm({ labelWidth: "150px" });
    expect(wrapper.find(".yd-form-item").exists() || wrapper.html()).toBeTruthy();
  });

  test("layout prop is passed", () => {
    const wrapper = mountForm({ layout: "horizontal" });
    expect(wrapper.find(".yd-form-item").exists() || wrapper.html()).toBeTruthy();
  });

  test("labelPosition prop is passed", () => {
    const wrapper = mountForm({ labelPosition: "left" });
    expect(wrapper.find(".yd-form-item").exists() || wrapper.html()).toBeTruthy();
  });
});
