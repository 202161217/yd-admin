/**
 * `YdPinInput` 在 FormItem 内的 id 唯一性。
 *
 * HTML 要求 id 在文档内唯一，而 `label[for]` 与 `aria-labelledby` 都依赖这一点。
 * 缺陷版把 FormItem 的 `inputId` 复制给全部 N 个格子 —— 实测 6 个 `<input>` 的
 * id 完全相同、`document.querySelectorAll("#id")` 返回 6 个元素。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h, defineComponent } from "vue";
import YdPinInput from "../src/components/base/pin-input/pin-input.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import YdForm from "../src/components/form/form/form.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

function mountInFormItem(childProps: Record<string, unknown>) {
  const Host = defineComponent({
    render() {
      return h(YdForm, null, {
        default: () =>
          h(YdFormItem, { label: "Code" }, { default: () => h(YdPinInput, childProps) }),
      });
    },
  });
  return mount(Host, { attachTo: document.body });
}

describe("YdPinInput — id 唯一性", () => {
  test("每个格子的 id 互不相同", () => {
    const wrapper = mountInFormItem({ length: 6 });

    const ids = wrapper.findAll("input").map((i) => i.attributes("id"));
    expect(ids).toHaveLength(6);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(6);

    wrapper.unmount();
  });

  test("label[for] 精确命中一个元素（不是 N 个）", () => {
    const wrapper = mountInFormItem({ length: 4 });

    const forId = wrapper.find("label").attributes("for");
    expect(forId).toBeTruthy();
    expect(document.querySelectorAll(`#${CSS.escape(forId!)}`)).toHaveLength(1);

    wrapper.unmount();
  });

  test("显式 id 时首格沿用、其余带后缀", () => {
    const wrapper = mountInFormItem({ length: 3, id: "otp" });

    const ids = wrapper.findAll("input").map((i) => i.attributes("id"));
    expect(ids).toEqual(["otp", "otp-2", "otp-3"]);

    wrapper.unmount();
  });

  test("未提供任何 id 时格子不渲染 id 属性（而不是渲染 undefined）", () => {
    const wrapper = mount(YdPinInput, { props: { length: 3 } });

    const ids = wrapper.findAll("input").map((i) => i.attributes("id"));
    expect(ids).toEqual([undefined, undefined, undefined]);

    wrapper.unmount();
  });
});
