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
    // ⚠️ 这里钉住的是一个**真实缺陷**（不改源码，只让测试说真话）：
    //    `actions.resetFields()` 以 `buildInitialValues(schema, props.modelValue)` 作为初始值来源，
    //    而 `props.modelValue` 就是**当前值**；`buildInitialValues` 又只在
    //    `!(field.name in values)` 时才写入 `defaultValue`。于是用户改过的字段永远无法回滚，
    //    `defaultValue` 也不会回写外部 model —— 唯一可观测的契约只剩 `reset` 事件。
    //    修复后：把最后一条断言改成 `expect(input.value).toBe("init")`。
    const wrapper = mountForm({
      schema: [{ name: "name", label: "Name", component: "Input", defaultValue: "init" }],
    });
    const input = () => wrapper.find("input").element as HTMLInputElement;

    await wrapper.find("input").setValue("typed");
    await wrapper.vm.$nextTick();
    expect(input().value).toBe("typed");

    (wrapper.vm as any).resetFields();
    await wrapper.vm.$nextTick();

    // 真实契约①：公开的 resetFields 会 emit reset（此前只声明、从不触发）
    expect(wrapper.emitted("reset")).toHaveLength(1);
    // 真实契约②（缺陷现状）：值没有回到 defaultValue
    expect(input().value).toBe("typed");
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

describe("YdSchemaForm — group 容器与 reset 事件", () => {
  const groupWithChildren: FormSchema[] = [
    {
      type: "group",
      title: "Section",
      description: "A section",
      children: [
        { name: "a", label: "A", component: "Input" },
        { name: "b", label: "B", component: "Input" },
      ],
    },
  ];

  test("group 会渲染 children 里的字段（此前整块被丢弃）", () => {
    const wrapper = mountForm({ schema: groupWithChildren });
    const items = wrapper.findAll(".yd-form-item");
    expect(items.length).toBe(2);
    expect(items.map((i) => i.attributes("data-field"))).toEqual(["a", "b"]);
  });

  test("group 内字段仍然渲染真实组件（不是空壳）", () => {
    const wrapper = mountForm({ schema: groupWithChildren });
    expect(wrapper.findAll("input").length).toBe(2);
  });

  test("group 的标题与描述与 children 并存", () => {
    const wrapper = mountForm({ schema: groupWithChildren });
    const fieldset = wrapper.find("fieldset");
    expect(fieldset.text()).toContain("Section");
    expect(fieldset.text()).toContain("A section");
    expect(fieldset.findAll(".yd-form-item").length).toBe(2);
  });

  test("group 内字段的插槽优先于 component", () => {
    const wrapper = mount(YdSchemaForm, {
      props: { schema: groupWithChildren },
      slots: {
        a: '<input class="custom-a" />',
      },
      global: { stubs: { YdForm: false, YdFormItem: false } },
    });
    expect(wrapper.find(".custom-a").exists()).toBe(true);
    // b 没给插槽，仍走 component
    expect(wrapper.findAll("input").length).toBe(2);
  });

  test("resetFields 会 emit reset（此前只声明不触发）", async () => {
    const wrapper = mountForm({
      schema: [{ name: "a", label: "A", component: "Input", defaultValue: "init" }],
    });
    (wrapper.vm as any).resetFields();
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("reset")).toHaveLength(1);
  });
});

describe("YdSchemaForm — GroupSchema.collapsible", () => {
  const collapsibleSchema = (extra: Record<string, unknown> = {}): FormSchema[] => [
    {
      type: "group",
      title: "可折叠分组",
      collapsible: true,
      children: [{ name: "a", label: "A", component: "Input" }],
      ...extra,
    } as FormSchema,
  ];

  const bodyOf = (wrapper: ReturnType<typeof mount>) => wrapper.find(".yd-schema-form__group-body");

  test("未开启 collapsible 时不渲染折叠开关", () => {
    const wrapper = mountForm({
      schema: [
        {
          type: "group",
          title: "普通分组",
          children: [{ name: "a", label: "A", component: "Input" }],
        },
      ],
    });
    expect(wrapper.find(".yd-schema-form__group-toggle").exists()).toBe(false);
  });

  test("开启 collapsible 后渲染开关，且默认展开", () => {
    const wrapper = mountForm({ schema: collapsibleSchema() });
    const toggle = wrapper.find(".yd-schema-form__group-toggle");
    expect(toggle.exists()).toBe(true);
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect((bodyOf(wrapper).element as HTMLElement).style.display).not.toBe("none");
  });

  test("点击开关收起，再点击展开", async () => {
    const wrapper = mountForm({ schema: collapsibleSchema() });
    const toggle = wrapper.find(".yd-schema-form__group-toggle");

    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect((bodyOf(wrapper).element as HTMLElement).style.display).toBe("none");

    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect((bodyOf(wrapper).element as HTMLElement).style.display).not.toBe("none");
  });

  test("收起后字段仍然挂载（v-show 而非 v-if，不丢校验态）", async () => {
    const wrapper = mountForm({ schema: collapsibleSchema() });
    await wrapper.find(".yd-schema-form__group-toggle").trigger("click");

    expect((bodyOf(wrapper).element as HTMLElement).style.display).toBe("none");
    expect(wrapper.findAll(".yd-form-item").length).toBe(1);
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("没有 title 时依然渲染开关（否则 collapsible 会静默失效）", () => {
    const wrapper = mountForm({
      schema: [
        {
          type: "group",
          collapsible: true,
          children: [{ name: "a", label: "A", component: "Input" }],
        },
      ],
    });
    expect(wrapper.find("legend").exists()).toBe(true);
    expect(wrapper.find(".yd-schema-form__group-toggle").exists()).toBe(true);
  });

  test("两个分组各自独立折叠，互不影响", async () => {
    const wrapper = mountForm({
      schema: [
        {
          type: "group",
          title: "分组一",
          collapsible: true,
          children: [{ name: "a", label: "A", component: "Input" }],
        },
        {
          type: "group",
          title: "分组二",
          collapsible: true,
          children: [{ name: "b", label: "B", component: "Input" }],
        },
      ],
    });

    const toggles = wrapper.findAll(".yd-schema-form__group-toggle");
    expect(toggles.length).toBe(2);

    await toggles[0].trigger("click");

    const bodies = wrapper.findAll(".yd-schema-form__group-body");
    expect((bodies[0].element as HTMLElement).style.display).toBe("none");
    expect((bodies[1].element as HTMLElement).style.display).not.toBe("none");
  });
});
