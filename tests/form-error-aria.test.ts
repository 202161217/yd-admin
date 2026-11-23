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
});
