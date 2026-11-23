/**
 * YdCascader 的 `CascaderOption.value` 与 `modelValue` 都声明 `string | number`，
 * 因此 `v-model` 必须回写 `options[].value` 的原值 —— 统一 `String()` 化会让
 * 数字选项回写成字符串，与组件自己声明的类型、消费者手里的 `options` 都不一致。
 *
 * 同时，内部比对必须容忍同值异型：消费者把 emit 出去的 `33` 写成模板里的 `"33"`，
 * 或从 URL query 读回字符串，都不应让标签退化成原始值。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";

const numericOptions = [
  {
    label: "浙江",
    value: 33,
    children: [{ label: "杭州", value: 3301 }],
  },
];

const stringOptions = [
  {
    label: "浙江",
    value: "zj",
    children: [{ label: "杭州", value: "hz" }],
  },
];

async function mountAndPickLeaf(
  modelValue: unknown,
  options: unknown[],
  opts: { multiple?: boolean } = {},
) {
  const wrapper = mount(YdCascader, {
    props: {
      modelValue: modelValue as never,
      options: options as never,
      multiple: opts.multiple ?? false,
    },
    attachTo: document.body,
  });
  await wrapper.find("input").trigger("click");
  await nextTick();
  const panels = [...document.querySelectorAll(".yd-cascader__panel")];
  (panels[0]!.querySelectorAll(".yd-cascader__option")[0] as HTMLElement).click();
  await nextTick();
  const panels2 = [...document.querySelectorAll(".yd-cascader__panel")];
  (panels2[1]!.querySelectorAll(".yd-cascader__option")[0] as HTMLElement).click();
  await nextTick();
  return wrapper;
}

describe("cascader value type fidelity", () => {
  test("数字选项 emit 数字而非字符串", async () => {
    const wrapper = await mountAndPickLeaf([], numericOptions);
    expect(wrapper.emitted("update:modelValue")).toEqual([[[33, 3301]]]);
    expect(wrapper.emitted("change")).toEqual([[[33, 3301]]]);
    wrapper.unmount();
    document.body.textContent = "";
  });

  test("字符串选项 emit 仍为字符串", async () => {
    const wrapper = await mountAndPickLeaf([], stringOptions);
    expect(wrapper.emitted("update:modelValue")).toEqual([[["zj", "hz"]]]);
    wrapper.unmount();
    document.body.textContent = "";
  });

  test("数字选项在 v-model 回写后显示标签而非原始值", async () => {
    const wrapper = mount(YdCascader, {
      props: { modelValue: [33, 3301], options: numericOptions },
    });
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("浙江 / 杭州");
    wrapper.unmount();
  });

  test("同值异型（选项数字、绑定字符串）仍能显示标签", async () => {
    const wrapper = mount(YdCascader, {
      props: { modelValue: ["33", "3301"], options: numericOptions },
    });
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("浙江 / 杭州");
    wrapper.unmount();
  });

  test("多选下数字路径能被识别为已选中（不重复追加）", async () => {
    const wrapper = await mountAndPickLeaf([[33, 3301]], numericOptions, { multiple: true });
    // 已选中同一路径 → 再点一次应移除，而非追加
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual([[]]);
    wrapper.unmount();
    document.body.textContent = "";
  });

  test("多选下同值异型的路径也能被识别为已选中", async () => {
    const wrapper = await mountAndPickLeaf([["33", "3301"]], numericOptions, { multiple: true });
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual([[]]);
    wrapper.unmount();
    document.body.textContent = "";
  });
});
