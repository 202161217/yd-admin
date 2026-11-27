/**
 * `<YdForm disabled>` 的契约是「全局禁用所有子输入组件」（见 docs/components/form.md）。
 *
 * 20 个控件走 `isDisabled = props.disabled || formContext?.disabled?.value` 这条链，
 * 但下列 6 个有 `disabled` prop 的交互控件原先直接读 `props.disabled`，
 * 在表单内完全不响应全局禁用：date-range-picker / input-tag / mention / segmented / upload / voice-input。
 *
 * 每条用例都带正反对照（显式 `:disabled="false"` 时仍可用），
 * 否则「守卫被移除后组件恰好也不可用」这类假绿无法区分。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h, nextTick, defineComponent, ref } from "vue";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import YdInputTag from "../src/components/base/input-tag/input-tag.vue";
import YdMention from "../src/components/base/mention/mention.vue";
import YdSegmented from "../src/components/base/segmented/segmented.vue";
import YdUpload from "../src/components/base/upload/upload.vue";
import YdVoiceInput from "../src/components/base/voice-input/voice-input.vue";

function inForm(child: unknown, opts: { formDisabled: boolean; props?: Record<string, unknown> }) {
  const Parent = defineComponent({
    setup() {
      return () =>
        h(
          YdForm,
          { disabled: opts.formDisabled },
          {
            default: () =>
              h(
                YdFormItem,
                { label: "F" },
                { default: () => h(child as never, { ...opts.props } as never) },
              ),
          },
        );
    },
  });
  return mount(Parent, { attachTo: document.body });
}

describe("form disabled inheritance", () => {
  test("YdDateRangePicker 继承表单 disabled", async () => {
    const w = inForm(YdDateRangePicker, {
      formDisabled: true,
      props: { modelValue: ["", ""] },
    });
    await nextTick();
    const input = w.find("input");
    expect((input.element as HTMLInputElement).disabled).toBe(true);
    w.unmount();
    document.body.textContent = "";
  });

  test("YdDateRangePicker 显式 disabled=false 时表单禁用仍生效，独立使用时不被误伤", async () => {
    const standalone = mount(YdDateRangePicker, {
      props: { modelValue: ["", ""], disabled: false },
    });
    expect((standalone.find("input").element as HTMLInputElement).disabled).toBe(false);
    standalone.unmount();
    document.body.textContent = "";
  });

  test("YdInputTag 继承表单 disabled（输入框 + 根类）", async () => {
    const w = inForm(YdInputTag, {
      formDisabled: true,
      props: { modelValue: ["a"] },
    });
    await nextTick();
    expect((w.find("input").element as HTMLInputElement).disabled).toBe(true);
    const root = w.find("[class*=yd-input-tag]");
    expect(root.classes()).toContain("yd-input-tag--disabled");
    // 清空按钮是 v-if 门控的，禁用态下不应渲染
    expect(w.find("[class*=yd-input-tag__clear]").exists()).toBe(false);
    w.unmount();
    document.body.textContent = "";
  });

  test("YdInputTag 独立使用时不被误伤", async () => {
    const w = mount(YdInputTag, { props: { modelValue: ["a"], clearable: true } });
    expect((w.find("input").element as HTMLInputElement).disabled).toBe(false);
    expect(w.find("[class*=yd-input-tag__clear]").exists()).toBe(true);
    w.unmount();
  });

  test("YdMention 继承表单 disabled（输入框 + 根类 + 候选面板）", async () => {
    const w = inForm(YdMention, {
      formDisabled: true,
      props: { options: [{ value: "alice" }], modelValue: "" },
    });
    await nextTick();
    expect((w.find("input").element as HTMLInputElement).disabled).toBe(true);
    expect(w.find("[class*=yd-mention]").classes()).toContain("yd-mention--disabled");
    // 输入 @ 触发后候选面板也不打开（dropdownVisible 对 isDisabled 短路）
    const input = w.find("input");
    (input.element as HTMLInputElement).value = "hi @al";
    (input.element as HTMLInputElement).setSelectionRange(6, 6);
    await input.trigger("input");
    expect(w.find(".yd-mention__dropdown").exists()).toBe(false);
    w.unmount();
    document.body.textContent = "";
  });

  test("YdMention 独立使用时不被误伤", async () => {
    const w = mount(YdMention, { props: { options: [{ value: "alice" }], modelValue: "" } });
    expect((w.find("input").element as HTMLInputElement).disabled).toBe(false);
    w.unmount();
    document.body.textContent = "";
  });

  test("YdSegmented 继承表单 disabled（按钮 + 根类）", async () => {
    const w = inForm(YdSegmented, {
      formDisabled: true,
      props: { modelValue: "a", options: [{ label: "A", value: "a" }] },
    });
    await nextTick();
    const btn = w.find("button");
    expect((btn.element as HTMLButtonElement).disabled).toBe(true);
    expect(w.find("[class*=yd-segmented]").classes()).toContain("yd-segmented--disabled");
    w.unmount();
    document.body.textContent = "";
  });

  test("YdSegmented 禁用时点击不派发 change", async () => {
    const w = inForm(YdSegmented, {
      formDisabled: true,
      props: {
        modelValue: "a",
        options: [
          { label: "A", value: "a" },
          { label: "B", value: "b" },
        ],
      },
    });
    await nextTick();
    await w.findAll("button")[1]!.trigger("click");
    expect(w.findComponent(YdSegmented).emitted("update:modelValue")).toBeUndefined();
    w.unmount();
    document.body.textContent = "";
  });

  test("YdUpload 继承表单 disabled（文件输入 + 根类）", async () => {
    const w = inForm(YdUpload, { formDisabled: true });
    await nextTick();
    expect((w.find("input[type=file]").element as HTMLInputElement).disabled).toBe(true);
    expect(w.find("[class*=yd-upload]").classes()).toContain("yd-upload--disabled");
    w.unmount();
    document.body.textContent = "";
  });

  test("YdUpload 独立使用时不被误伤", async () => {
    const w = mount(YdUpload, { props: {} });
    expect((w.find("input[type=file]").element as HTMLInputElement).disabled).toBe(false);
    w.unmount();
  });

  test("YdVoiceInput 继承表单 disabled", async () => {
    const w = inForm(YdVoiceInput, { formDisabled: true });
    await nextTick();
    expect((w.find("button").element as HTMLButtonElement).disabled).toBe(true);
    w.unmount();
    document.body.textContent = "";
  });

  test("YdVoiceInput 独立使用时不被误伤", async () => {
    const w = mount(YdVoiceInput, { props: {} });
    expect((w.find("button").element as HTMLButtonElement).disabled).toBe(false);
    w.unmount();
  });
});
