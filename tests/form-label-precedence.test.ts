/**
 * 表单标签不能被控件自身的 `aria-label` 盖掉（第四十八轮）。
 *
 * 可访问名按 `aria-labelledby` > `aria-label` > `<label for>` 的顺序解析。
 * 这些选择器一律硬编码了兜底的 `aria-label`（「选择日期」「请选择」…），
 * 在 `<YdFormItem label="字段名">` 里读屏永远念兜底文案，**字段名彻底读不到**：
 *
 *   date-picker  : aria-label="选择日期"
 *   time-picker  : aria-label="选择时间"
 *   cascader     : aria-label="请选择"
 *   select       : aria-label="请选择"
 *   tree-select  : aria-label="树形选择器"
 *
 * 修法是让兜底名在「外层已有标签」时退位。容器型（div[role=combobox]）
 * 还会一并拿到 `aria-labelledby` —— 它们不能被 `<label for>` 关联。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h, nextTick, type Component } from "vue";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";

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
            h(YdFormItem, { label: "字段名", prop: "v" }, { default: () => h(control, props) }),
        }),
    },
    { attachTo: document.body },
  );
  return wrapper;
}

function combobox(): HTMLElement {
  const el = document.querySelector<HTMLElement>('[role="combobox"]');
  if (!el) throw new Error("combobox not rendered");
  return el;
}

function labelText(): string {
  return document.querySelector("label.yd-form-item__label")!.textContent!.trim();
}

describe.each([
  ["date-picker", YdDatePicker, { modelValue: "" }],
  ["time-picker", YdTimePicker, { modelValue: "" }],
  ["cascader", YdCascader, { modelValue: undefined, options: [] }],
  ["color-picker", YdColorPicker, { modelValue: "" }],
] as const)("%s：可标记元素靠 <label for> 取名字", (name, component, props) => {
  test("不再输出会覆盖标签的 aria-label", async () => {
    mountInFormItem(component as never, props as never);
    await nextTick();
    expect(
      combobox().getAttribute("aria-label"),
      `${name} 在表单内不能用自己的兜底名盖掉字段名`,
    ).toBeNull();
  });

  test("控件的 id 就是标签的 for 目标", async () => {
    mountInFormItem(component as never, props as never);
    await nextTick();
    const forId = document.querySelector("label.yd-form-item__label")!.getAttribute("for")!;
    const target = document.getElementById(forId);
    expect(target, `<label for="${forId}"> 必须解析到控件本身`).not.toBeNull();
    expect(target!.tagName, "必须是可标记元素，否则 for 无效").toMatch(
      /^(INPUT|TEXTAREA|SELECT|BUTTON)$/,
    );
  });

  test("脱离表单时保留自己的兜底名", async () => {
    wrapper = mount(component as never, { props: props as never, attachTo: document.body });
    await nextTick();
    expect(combobox().getAttribute("aria-label"), "没有外层标签时不能说不出名字").toBeTruthy();
  });
});

describe.each([
  ["select", YdSelect, { modelValue: undefined, options: [] }],
  ["tree-select", YdTreeSelect, { modelValue: undefined, treeData: [] }],
] as const)("%s：容器型触发器用 aria-labelledby 取名字", (name, component, props) => {
  test("aria-labelledby 指到表单标签，且不残留 aria-label", async () => {
    mountInFormItem(component as never, props as never);
    await nextTick();

    const el = combobox();
    const labelledBy = el.getAttribute("aria-labelledby");
    expect(labelledBy, `${name} 的容器型触发器必须指向标签`).toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent?.trim()).toBe(labelText());
    expect(el.getAttribute("aria-label"), "两者并存时 aria-label 会胜出").toBeNull();
  });

  test("脱离表单时保留自己的兜底名", async () => {
    wrapper = mount(component as never, { props: props as never, attachTo: document.body });
    await nextTick();
    expect(combobox().getAttribute("aria-labelledby")).toBeNull();
    expect(combobox().getAttribute("aria-label")).toBeTruthy();
  });
});

describe("filterable 变体同样让位", () => {
  test("select filterable", async () => {
    mountInFormItem(YdSelect, { modelValue: undefined, options: [], filterable: true });
    await nextTick();
    expect(combobox().tagName).toBe("INPUT");
    expect(combobox().getAttribute("aria-label")).toBeNull();
  });

  test("tree-select filterable", async () => {
    mountInFormItem(YdTreeSelect, { modelValue: undefined, treeData: [], filterable: true });
    await nextTick();
    expect(combobox().tagName).toBe("INPUT");
    expect(combobox().getAttribute("aria-label")).toBeNull();
  });
});

describe("面板自身的名称不受影响", () => {
  test("date-picker 的 dialog 仍有 aria-label（它没有外层标签）", async () => {
    mountInFormItem(YdDatePicker, { modelValue: "" });
    await nextTick();
    combobox().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog, "面板应打开").not.toBeNull();
    expect(dialog!.getAttribute("aria-label"), "面板不是表单字段，必须有名字").toBeTruthy();
  });
});
