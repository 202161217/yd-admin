/**
 * 表单标签与控件的关联（第四十七轮）。
 *
 * `YdFormItem` 的 `<label for="{{ inputId }}">` 指向一个注入下发的 id，
 * 控件必须自己把它落到合适的元素上，否则：
 *   - 点标签不会聚焦控件；
 *   - 控件在可访问性树上没有名字（读屏只念 "checkbox, 未选中"）。
 *
 * 两类控件需要两种接法：
 *   ① **可标记元素**（input / textarea / button…）→ `<label for>` 天然生效，
 *      控件只需带 `id`；
 *   ② **容器型角色**（`role="group"` / `radiogroup` / `slider` 的 div）→
 *      `for` 对它们无效，必须反过来用 `aria-labelledby` 指向标签自身。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h, nextTick, type Component } from "vue";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import YdInput from "../src/components/base/input/input.vue";
import YdSwitch from "../src/components/base/switch/switch.vue";
import YdRate from "../src/components/base/rate/rate.vue";
import YdSlider from "../src/components/base/slider/slider.vue";
import YdCheckbox from "../src/components/base/checkbox/checkbox.vue";
import YdCheckboxGroup from "../src/components/base/checkbox/checkbox-group.vue";
import YdRadioGroup from "../src/components/base/radio/radio-group.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

function mountInFormItem(control: Component, props: Record<string, unknown> = {}) {
  wrapper = mount(
    {
      render: () =>
        h(YdForm, null, {
          default: () =>
            h(YdFormItem, { label: "字段标签", prop: "v" }, { default: () => h(control, props) }),
        }),
    },
    { attachTo: document.body },
  );
  return wrapper;
}

function labelledControl(): HTMLLabelElement {
  const label = document.querySelector<HTMLLabelElement>("label.yd-form-item__label");
  if (!label) throw new Error("form-item label not rendered");
  return label;
}

describe("label 与可标记元素（<label for> 天然生效）", () => {
  test("input：label[for] 解析到 input", async () => {
    mountInFormItem(YdInput, { modelValue: "" });
    await nextTick();
    const id = labelledControl().getAttribute("for")!;
    const target = document.getElementById(id);
    expect(target, "label[for] 必须解析到真实元素").not.toBeNull();
    expect(target!.tagName).toBe("INPUT");
  });

  test("switch：label[for] 解析到 button", async () => {
    mountInFormItem(YdSwitch, { modelValue: false });
    await nextTick();
    const id = labelledControl().getAttribute("for")!;
    const target = document.getElementById(id);
    expect(target, "role=switch 的 button 可被 label for 关联").not.toBeNull();
    expect(target!.tagName).toBe("BUTTON");
    expect(target!.getAttribute("role")).toBe("switch");
  });

  test("checkbox：label[for] 解析到内部 input", async () => {
    mountInFormItem(YdCheckbox, { modelValue: false });
    await nextTick();
    const id = labelledControl().getAttribute("for")!;
    expect(document.getElementById(id)?.tagName).toBe("INPUT");
  });

  test("date-range-picker：label[for] 解析到 input", async () => {
    mountInFormItem(YdDateRangePicker, { modelValue: ["", ""] });
    await nextTick();
    const id = labelledControl().getAttribute("for")!;
    const target = document.getElementById(id);
    expect(target, "区间选择器的输入框必须能被 label 关联").not.toBeNull();
    expect(target!.tagName).toBe("INPUT");
    expect(target!.getAttribute("role")).toBe("combobox");
  });
});

describe("容器型角色改用 aria-labelledby（<label for> 对它们无效）", () => {
  test("rate：radiogroup 以标签为可访问名", async () => {
    mountInFormItem(YdRate, { modelValue: 0 });
    await nextTick();
    const group = document.querySelector('[role="radiogroup"]')!;
    const labelledBy = group.getAttribute("aria-labelledby");
    expect(labelledBy, "radiogroup 必须指向标签").toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent).toContain("字段标签");
    // 不能同时留 aria-label —— 它优先级更高，会把表单标签盖掉
    expect(group.getAttribute("aria-label")).toBeNull();
  });

  test("slider：role=slider 以标签为可访问名", async () => {
    mountInFormItem(YdSlider, { modelValue: 0 });
    await nextTick();
    const slider = document.querySelector('[role="slider"]')!;
    const labelledBy = slider.getAttribute("aria-labelledby");
    expect(labelledBy, "slider 必须指向标签").toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent).toContain("字段标签");
    expect(slider.getAttribute("aria-label")).toBeNull();
  });

  test("checkbox-group：role=group 以标签为可访问名", async () => {
    mountInFormItem(YdCheckboxGroup, { modelValue: [], options: [{ label: "A", value: "a" }] });
    await nextTick();
    const group = document.querySelector('[role="group"]')!;
    const labelledBy = group.getAttribute("aria-labelledby");
    expect(labelledBy, "checkbox group 必须指向标签").toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent).toContain("字段标签");
  });

  test("radio-group：radiogroup 以标签为可访问名", async () => {
    mountInFormItem(YdRadioGroup, { modelValue: "", options: [{ label: "A", value: "a" }] });
    await nextTick();
    const group = document.querySelector('[role="radiogroup"]')!;
    const labelledBy = group.getAttribute("aria-labelledby");
    expect(labelledBy, "radio group 必须指向标签").toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent).toContain("字段标签");
  });
});

describe("脱离表单时保留自身的默认可访问名", () => {
  test("rate 不传 ariaLabel 时仍有本地化名称", async () => {
    wrapper = mount(YdRate, { props: { modelValue: 0 } });
    await nextTick();
    const group = wrapper.find('[role="radiogroup"]');
    expect(group.attributes("aria-label"), "无表单上下文时不能变成无名字").toBeTruthy();
    expect(group.attributes("aria-labelledby")).toBeUndefined();
  });

  test("slider 无表单上下文时不产生悬空 aria-labelledby", async () => {
    wrapper = mount(YdSlider, { props: { modelValue: 0 } });
    await nextTick();
    const slider = wrapper.find('[role="slider"]');
    expect(slider.attributes("aria-labelledby")).toBeUndefined();
  });

  test("switch 无表单上下文时不产生空 id", async () => {
    wrapper = mount(YdSwitch, { props: { modelValue: false } });
    await nextTick();
    expect(wrapper.find('[role="switch"]').attributes("id")).toBeUndefined();
  });
});

describe("labelId 与标签的渲染条件保持同步", () => {
  test("标签渲染时下发可解析的 labelId，不渲染时回落到自身名称", async () => {
    // ① 默认（showTitle 未关）：标签渲染 → 必须下发可解析的 labelId
    mountInFormItem(YdRate, { modelValue: 0 });
    await nextTick();
    const group = document.querySelector('[role="radiogroup"]')!;
    const labelledBy = group.getAttribute("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)).not.toBeNull();
    wrapper?.unmount();
    document.body.innerHTML = "";

    // ② 显式关掉标签：绝不下发指向不存在元素的 id
    wrapper = mount(
      {
        render: () =>
          h(YdForm, null, {
            default: () =>
              h(
                YdFormItem,
                { label: "字段标签", showTitle: false },
                {
                  default: () => h(YdRate, { modelValue: 0 }),
                },
              ),
          }),
      },
      { attachTo: document.body },
    );
    await nextTick();
    const hidden = document.querySelector('[role="radiogroup"]')!;
    expect(hidden.getAttribute("aria-labelledby"), "无标签时不得下发 labelId").toBeNull();
    expect(hidden.getAttribute("aria-label"), "回落自身名称").toBeTruthy();
  });
});
