/**
 * 表单容器的 DOM id 唯一性与表单标签关联（审计第 220 轮）。
 *
 * 两个独立面：
 * 1. **id 唯一性** —— `<YdCheckbox>` / `<YdRadio>` 直接读 `formItemContext.inputId`。
 *    单个控件这样做是对的（`label[for]` 依赖它）；但组容器（`YdCheckboxGroup` /
 *    `YdRadioGroup` / `YdTransfer`）会渲染多个实例，它们读到**同一个** id，
 *    于是 `label[for]` 只命中第一个（点字段标签勾上第一个选项），
 *    `getElementById` 失去唯一性，辅助技术把 N 个控件报成同一个。
 * 2. **无标记容器** —— `YdSegmented`（radiogroup）/ `YdVoiceInput`（group）/
 *    `YdTransfer`（group）没有 `<label for>` 能关联的原生控件，必须改用
 *    `aria-labelledby` 指向 FormItem 的标签；`YdUpload` 的 file input 是
 *    `hidden`（点标签会弹出文件选择器），所以它挂在 `role="button"` 的触发器上。
 * 3. **可标记容器** —— `YdInputTag` 内部有可见 `<input>`，应承接 `inputId`，
 *    让 `label[for]` 真正生效。
 */
import { beforeEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h, nextTick, type Component } from "vue";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import YdCheckboxGroup from "../src/components/base/checkbox/checkbox-group.vue";
import YdRadioGroup from "../src/components/base/radio/radio-group.vue";
import YdSegmented from "../src/components/base/segmented/segmented.vue";
import YdVoiceInput from "../src/components/base/voice-input/voice-input.vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";
import YdInputTag from "../src/components/base/input-tag/input-tag.vue";
import YdUpload from "../src/components/base/upload/upload.vue";

const LABEL_TEXT = "字段标签";

/**
 * 清理必须放在 beforeEach，不能只放在每个用例末尾。
 * `attachTo: document.body` 的节点会留在 body 上，而用例末尾的 `innerHTML = ""`
 * 在**前一条断言抛错时不会执行** —— 残留的 FormItem 仍占着 `yd-form-input-v-1`，
 * 下一条用例的 `getElementById(id)` 就能解析到它的 `<input data-input-id>`，
 * 于是「容器没承接 inputId」的缺陷被上一条用例的残留掩盖成通过（实测）。
 */
beforeEach(() => {
  document.body.innerHTML = "";
});

function mountInFormItem(control: Component, props: Record<string, unknown>) {
  return mount(
    {
      render: () =>
        h(YdForm, null, {
          default: () =>
            h(YdFormItem, { label: LABEL_TEXT, prop: "v" }, { default: () => h(control, props) }),
        }),
    },
    { attachTo: document.body },
  );
}

function formItemLabel(): HTMLLabelElement {
  const label = document.querySelector<HTMLLabelElement>("label.yd-form-item__label");
  if (!label) throw new Error("form-item label not rendered");
  return label;
}

describe("组容器内多个实例不得共享 FormItem 的 inputId", () => {
  test("checkbox-group：每个复选框的 id 互不相同且不占用 label[for]", async () => {
    const wrapper = mountInFormItem(YdCheckboxGroup, {
      modelValue: [],
      options: [
        { label: "A", value: "a" },
        { label: "B", value: "b" },
        { label: "C", value: "c" },
      ],
    });
    await nextTick();
    const inputs = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
    );
    expect(inputs, "三个选项必须都渲染出来").toHaveLength(3);
    const ids = inputs.map((el) => el.id).filter(Boolean);
    expect(ids, "组内复选框不得占用 FormItem 的 inputId（会重复）").toHaveLength(0);
    // 正向对照：容器自己以标签为可访问名
    const group = document.querySelector('[role="group"]')!;
    const labelledBy = group.getAttribute("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)?.textContent).toContain(LABEL_TEXT);
    wrapper.unmount();
    document.body.innerHTML = "";
  });

  test("radio-group：每个 radio 的 id 互不相同且不占用 label[for]", async () => {
    const wrapper = mountInFormItem(YdRadioGroup, {
      modelValue: "a",
      options: [
        { label: "A", value: "a" },
        { label: "B", value: "b" },
      ],
    });
    await nextTick();
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(inputs, "两个选项必须都渲染出来").toHaveLength(2);
    expect(inputs.map((el) => el.id).filter(Boolean)).toHaveLength(0);
    const group = document.querySelector('[role="radiogroup"]')!;
    expect(group.getAttribute("aria-labelledby")).toBeTruthy();
    wrapper.unmount();
    document.body.innerHTML = "";
  });

  test("transfer：两栏的复选框都不占用 inputId", async () => {
    const wrapper = mountInFormItem(YdTransfer, {
      modelValue: [],
      data: [
        { key: "1", label: "A" },
        { key: "2", label: "B" },
      ],
    });
    await nextTick();
    const inputs = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
    );
    expect(inputs.length, "两栏共渲染若干复选框").toBeGreaterThan(0);
    expect(inputs.map((el) => el.id).filter(Boolean)).toHaveLength(0);
    wrapper.unmount();
    document.body.innerHTML = "";
  });

  test("单独使用的 checkbox 仍保留 inputId（label[for] 契约不变）", async () => {
    const wrapper = mountInFormItem(
      (await import("../src/components/base/checkbox/checkbox.vue")).default,
      {
        modelValue: false,
      },
    );
    await nextTick();
    const id = formItemLabel().getAttribute("for")!;
    const target = document.getElementById(id);
    expect(target, "单独使用时 label[for] 必须解析到复选框").not.toBeNull();
    expect(target!.tagName).toBe("INPUT");
    wrapper.unmount();
    document.body.innerHTML = "";
  });
});

describe("无原生控件的容器以 FormItem 标签为可访问名", () => {
  const containers: {
    name: string;
    comp: Component;
    props: Record<string, unknown>;
    role: string;
  }[] = [
    {
      name: "segmented",
      comp: YdSegmented,
      props: { modelValue: "a", options: [{ label: "A", value: "a" }] },
      role: "radiogroup",
    },
    { name: "voice-input", comp: YdVoiceInput, props: {}, role: "group" },
    {
      name: "transfer",
      comp: YdTransfer,
      props: { modelValue: [], data: [{ key: "1", label: "A" }] },
      role: "group",
    },
    { name: "upload", comp: YdUpload, props: {}, role: "button" },
  ];

  for (const c of containers) {
    test(`${c.name}：${c.role} 以标签为可访问名`, async () => {
      const wrapper = mountInFormItem(c.comp, c.props);
      await nextTick();
      const node = document.querySelector(`[role="${c.role}"][aria-labelledby]`);
      expect(node, `${c.name} 的 ${c.role} 必须指向 FormItem 标签`).not.toBeNull();
      const labelledBy = node!.getAttribute("aria-labelledby")!;
      expect(document.getElementById(labelledBy)?.textContent).toContain(LABEL_TEXT);
      // 不能同时留 aria-label —— 它优先级更高，会把表单标签盖掉
      expect(node!.getAttribute("aria-label")).toBeNull();
      wrapper.unmount();
      document.body.innerHTML = "";
    });
  }
});

describe("有原生控件的容器承接 inputId", () => {
  test("input-tag：label[for] 解析到内部 input", async () => {
    const wrapper = mountInFormItem(YdInputTag, { modelValue: [] });
    await nextTick();
    const id = formItemLabel().getAttribute("for")!;
    const target = document.getElementById(id);
    expect(target, "input-tag 的内部输入框必须能被 label 关联").not.toBeNull();
    expect(target!.tagName).toBe("INPUT");
    wrapper.unmount();
    document.body.innerHTML = "";
  });
});

describe("校验错误经 aria-invalid / aria-describedby 下发", () => {
  const errorTargets: {
    name: string;
    comp: Component;
    props: Record<string, unknown>;
    selector: string;
  }[] = [
    {
      name: "segmented",
      comp: YdSegmented,
      props: { modelValue: "", options: [] },
      selector: '[role="radiogroup"]',
    },
    { name: "voice-input", comp: YdVoiceInput, props: {}, selector: '[role="group"]' },
    { name: "upload", comp: YdUpload, props: {}, selector: '[role="button"]' },
    { name: "input-tag", comp: YdInputTag, props: { modelValue: [] }, selector: "input" },
  ];

  for (const c of errorTargets) {
    test(`${c.name}：校验失败时目标节点带 aria-invalid 与错误文案引用`, async () => {
      const wrapper = mount(
        {
          render: () =>
            h(
              YdForm,
              { model: { v: "" }, rules: { v: [{ required: true, message: "必填" }] } },
              {
                default: () =>
                  h(
                    YdFormItem,
                    { label: LABEL_TEXT, prop: "v" },
                    { default: () => h(c.comp, c.props) },
                  ),
              },
            ),
        },
        { attachTo: document.body },
      );
      await nextTick();
      await (wrapper.findComponent(YdForm).vm as unknown as { validate: () => Promise<boolean> })
        .validate()
        .catch(() => false);
      await nextTick();
      await nextTick();
      const node = document.querySelector(c.selector);
      expect(node, `${c.name} 的目标节点必须存在`).not.toBeNull();
      expect(node!.getAttribute("aria-invalid"), `${c.name} 必须标记校验失败`).toBe("true");
      const describedBy = node!.getAttribute("aria-describedby");
      expect(describedBy, `${c.name} 必须关联错误文案`).toBeTruthy();
      expect(document.getElementById(describedBy!)?.textContent).toContain("必填");
      wrapper.unmount();
      document.body.innerHTML = "";
    });
  }
});
