/**
 * 表单校验错误必须与控件在无障碍树上关联（第 39 轮）。
 *
 * `YdFormItem` 在有错误时提供 `aria-invalid="true"` + `aria-describedby="<错误元素 id>"`，
 * 但**提供方正确不等于链路通** —— 控件必须把它透传到真正获得焦点的元素上，
 * 否则读屏只念「必填」而不知道哪儿错了，`role="alert"` 的播报也接不上错误上下文。
 *
 * 修复前实测：
 * - `YdCheckbox` / `YdRadio` / `YdInputNumber` / `YdTimePicker` / `YdDatePicker` /
 *   `YdCascader` / `YdPinInput` / `YdSwitch` / `YdRate` / `YdSlider` / `YdRadioGroup` /
 *   `YdCheckboxGroup` / `YdPromptInput`：控件上 `aria-invalid=null`。
 * - `YdSelect` / `YdTreeSelect`：连 `YD_FORM_ITEM_KEY` 都没注入，
 *   控件 id 自造（`yd-select-control-*`），`label[for]` 与 FormItem 的 `<label>` 断开。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import type { Component } from "vue";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import YdInput from "../src/components/base/input/input.vue";
import YdTextarea from "../src/components/base/textarea/textarea.vue";
import YdCheckbox from "../src/components/base/checkbox/checkbox.vue";
import YdCheckboxGroup from "../src/components/base/checkbox/checkbox-group.vue";
import YdRadio from "../src/components/base/radio/radio.vue";
import YdRadioGroup from "../src/components/base/radio/radio-group.vue";
import YdInputNumber from "../src/components/base/input-number/input-number.vue";
import YdSwitch from "../src/components/base/switch/switch.vue";
import YdRate from "../src/components/base/rate/rate.vue";
import YdSlider from "../src/components/base/slider/slider.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";
import YdPinInput from "../src/components/base/pin-input/pin-input.vue";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";
import YdMention from "../src/components/base/mention/mention.vue";

/** 把控件放进一个校验失败的 YdFormItem，返回 wrapper（已触发 validate） */
async function mountWithError(child: Component, props: Record<string, unknown> = {}) {
  const model = ref<Record<string, unknown>>({ a: "" });
  const rules = { a: [{ required: true, message: "必填项" }] };
  const wrapper = mount(
    defineComponent({
      setup() {
        return () =>
          h(
            YdForm,
            { modelValue: model.value, rules },
            {
              default: () =>
                h(
                  YdFormItem,
                  { label: "字段", prop: "a" },
                  { default: () => h(child, { modelValue: undefined, ...props }) },
                ),
            },
          );
      },
    }),
    { attachTo: document.body },
  );
  await nextTick();
  await wrapper
    .findComponent(YdForm)
    .vm.validate()
    .catch(() => {});
  await nextTick();
  await nextTick();
  return wrapper;
}

type Case = {
  name: string;
  component: Component;
  props?: Record<string, unknown>;
  /** 真正承载 `aria-invalid` 的元素选择器 */
  selector: string;
};

const CASES: Case[] = [
  { name: "YdInput", component: YdInput, selector: "input" },
  { name: "YdTextarea", component: YdTextarea, selector: "textarea" },
  { name: "YdCheckbox", component: YdCheckbox, selector: 'input[type="checkbox"]' },
  {
    name: "YdCheckboxGroup",
    component: YdCheckboxGroup,
    props: { options: [{ label: "A", value: "a" }] },
    selector: '[role="group"]',
  },
  { name: "YdRadio", component: YdRadio, selector: 'input[type="radio"]' },
  {
    name: "YdRadioGroup",
    component: YdRadioGroup,
    props: { options: [{ label: "A", value: "a" }] },
    selector: '[role="radiogroup"]',
  },
  { name: "YdInputNumber", component: YdInputNumber, selector: "input" },
  { name: "YdSwitch", component: YdSwitch, selector: 'button[role="switch"]' },
  { name: "YdRate", component: YdRate, selector: '[role="radiogroup"]' },
  { name: "YdSlider", component: YdSlider, selector: '[role="slider"]' },
  {
    name: "YdSelect",
    component: YdSelect,
    props: { options: [{ label: "A", value: "a" }] },
    selector: '[role="combobox"]',
  },
  {
    name: "YdTreeSelect",
    component: YdTreeSelect,
    props: { treeData: [{ key: "a", title: "A" }] },
    selector: '[role="combobox"]',
  },
  { name: "YdCascader", component: YdCascader, props: { options: [] }, selector: "input" },
  { name: "YdColorPicker", component: YdColorPicker, selector: '[role="combobox"]' },
  { name: "YdDatePicker", component: YdDatePicker, selector: "input" },
  { name: "YdTimePicker", component: YdTimePicker, selector: "input" },
  { name: "YdPinInput", component: YdPinInput, props: { length: 4 }, selector: "input" },
  { name: "YdPromptInput", component: YdPromptInput, selector: "textarea" },
  { name: "YdMention", component: YdMention, selector: 'input[role="combobox"]' },
];

describe("表单错误与控件的 aria 关联", () => {
  for (const c of CASES) {
    test(`${c.name} 的错误态透传到可交互元素`, async () => {
      const wrapper = await mountWithError(c.component, c.props);
      const errEl = wrapper.find(".yd-form-item__error");
      expect(errEl.exists(), `${c.name}: 表单应渲染错误元素`).toBe(true);
      const errorId = errEl.attributes("id");
      expect(errorId, `${c.name}: 错误元素必须有 id 供 aria-describedby 指向`).toBeTruthy();

      const control = wrapper.find(c.selector);
      expect(control.exists(), `${c.name}: 未找到可交互元素 ${c.selector}`).toBe(true);
      expect(control.attributes("aria-invalid"), `${c.name}: 控件必须标记 aria-invalid`).toBe(
        "true",
      );
      expect(control.attributes("aria-describedby"), `${c.name}: 控件必须指向错误元素`).toBe(
        errorId,
      );
      wrapper.unmount();
    });
  }
});

describe("Select 族的 label 关联（曾完全不注入 FormItem 上下文）", () => {
  for (const c of [
    {
      name: "YdSelect",
      component: YdSelect,
      props: { options: [{ label: "A", value: "a" }] },
    },
    {
      name: "YdTreeSelect",
      component: YdTreeSelect,
      props: { treeData: [{ key: "a", title: "A" }] },
    },
  ]) {
    test(`${c.name} 的 label[for] 与控件 id 一致`, async () => {
      const wrapper = await mountWithError(c.component, c.props);
      const label = wrapper.find(".yd-form-item__label");
      expect(label.exists(), `${c.name}: FormItem 应渲染 label`).toBe(true);
      const control = wrapper.find('[role="combobox"]');
      expect(control.exists(), `${c.name}: 应渲染 combobox`).toBe(true);
      expect(control.attributes("id"), `${c.name}: 控件必须带 id`).toBeTruthy();
      expect(label.attributes("for"), `${c.name}: label[for] 必须指向控件`).toBe(
        control.attributes("id"),
      );
      wrapper.unmount();
    });
  }
});

describe("filterable 分支同样透传错误态", () => {
  test("YdSelect filterable 的 <input role=combobox> 带 aria-invalid", async () => {
    const wrapper = await mountWithError(YdSelect, {
      options: [{ label: "A", value: "a" }],
      filterable: true,
    });
    const control = wrapper.find('input[role="combobox"]');
    expect(control.exists()).toBe(true);
    expect(control.attributes("aria-invalid")).toBe("true");
    expect(control.attributes("aria-describedby")).toBe(
      wrapper.find(".yd-form-item__error").attributes("id"),
    );
    wrapper.unmount();
  });

  test("YdTreeSelect filterable 的 <input role=combobox> 带 aria-invalid", async () => {
    const wrapper = await mountWithError(YdTreeSelect, {
      treeData: [{ key: "a", title: "A" }],
      filterable: true,
    });
    const control = wrapper.find('input[role="combobox"]');
    expect(control.exists()).toBe(true);
    expect(control.attributes("aria-invalid")).toBe("true");
    wrapper.unmount();
  });
});

describe("Mention 的表单关联（第 281 轮：input 曾无 id、无 aria 透传）", () => {
  test("label[for] 与 input id 一致", async () => {
    const wrapper = await mountWithError(YdMention);
    const label = wrapper.find(".yd-form-item__label");
    expect(label.exists(), "FormItem 应渲染 label").toBe(true);
    const control = wrapper.find('input[role="combobox"]');
    expect(control.exists()).toBe(true);
    expect(control.attributes("id"), "input 必须承接 FormItem 的 inputId").toBeTruthy();
    expect(label.attributes("for")).toBe(control.attributes("id"));
    wrapper.unmount();
  });
});

describe("错误元素的播报通道（第 281 轮）", () => {
  test("role=alert 不被显式 aria-live 降级", async () => {
    const wrapper = await mountWithError(YdInput);
    const errEl = wrapper.find(".yd-form-item__error");
    expect(errEl.exists()).toBe(true);
    expect(errEl.attributes("role")).toBe("alert");
    // 显式 aria-live="polite" 会覆盖 role=alert 隐含的 assertive —— 全库其余 5 处
    // alert 均为裸 role，form-item 是唯一显式降级者（错误应尽快播报）。
    expect(errEl.attributes("aria-live")).toBeUndefined();
    wrapper.unmount();
  });
});

describe("无错误时不添加 aria 属性（不制造噪音）", () => {
  test("YdSelect 无错误时既无 aria-invalid 也无 aria-describedby", async () => {
    const wrapper = mount(YdSelect, {
      props: { modelValue: "", options: [{ label: "A", value: "a" }] },
    });
    const control = wrapper.find('[role="combobox"]');
    expect(control.attributes("aria-invalid")).toBeUndefined();
    expect(control.attributes("aria-describedby")).toBeUndefined();
    wrapper.unmount();
  });

  test("YdMention 无 FormItem 上下文时不渲染错误 aria（正对照）", async () => {
    const wrapper = mount(YdMention, { props: { modelValue: "" } });
    const control = wrapper.find('input[role="combobox"]');
    expect(control.exists()).toBe(true);
    expect(control.attributes("aria-invalid")).toBeUndefined();
    expect(control.attributes("aria-describedby")).toBeUndefined();
    expect(control.attributes("aria-required")).toBeUndefined();
    wrapper.unmount();
  });
});

describe("必填字段的 aria-required（第 279 轮）", () => {
  /**
   * 必填态与错误态相互独立：required prop 直接挂 FormItem，不触发 validate。
   * 修复前 ariaAttrs 只在 errorMessage 非空时产出属性，required 字段全程静音。
   */
  async function mountWithRequired(
    child: Component,
    childProps: Record<string, unknown> = {},
    itemProps: Record<string, unknown> = {},
  ) {
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              YdForm,
              { modelValue: { a: "" } },
              {
                default: () =>
                  h(
                    YdFormItem,
                    { label: "字段", prop: "a", required: true, ...itemProps },
                    { default: () => h(child, { modelValue: undefined, ...childProps }) },
                  ),
              },
            );
        },
      }),
      { attachTo: document.body },
    );
    await nextTick();
    await nextTick();
    return wrapper;
  }

  for (const c of [
    { name: "YdInput", component: YdInput, props: {}, selector: "input" },
    {
      name: "YdSelect",
      component: YdSelect,
      props: { options: [{ label: "A", value: "a" }] },
      selector: '[role="combobox"]',
    },
    {
      name: "YdCheckboxGroup",
      component: YdCheckboxGroup,
      props: { options: [{ label: "A", value: "a" }] },
      selector: '[role="group"]',
    },
    { name: "YdMention", component: YdMention, props: {}, selector: 'input[role="combobox"]' },
  ]) {
    test(`${c.name} 必填时控件带 aria-required`, async () => {
      const wrapper = await mountWithRequired(c.component, c.props);
      const control = wrapper.find(c.selector);
      expect(control.exists(), `${c.name}: 未找到可交互元素 ${c.selector}`).toBe(true);
      expect(control.attributes("aria-required"), `${c.name}: 必填字段必须播报 required`).toBe(
        "true",
      );
      wrapper.unmount();
    });
  }

  test("requiredMark=false 只隐藏星号，aria-required 语义仍在", async () => {
    const wrapper = await mountWithRequired(YdInput, {}, { requiredMark: false });
    expect(wrapper.find(".yd-form-item__required").exists()).toBe(false);
    const control = wrapper.find("input");
    expect(control.exists()).toBe(true);
    expect(control.attributes("aria-required")).toBe("true");
    wrapper.unmount();
  });

  test("非必填字段不播报 aria-required（正对照）", async () => {
    const wrapper = await mountWithRequired(YdInput, {}, { required: false });
    const control = wrapper.find("input");
    expect(control.exists()).toBe(true);
    expect(control.attributes("aria-required")).toBeUndefined();
    wrapper.unmount();
  });
});
