/**
 * YdDescriptions 与 YdSegmented 测试（P4.3）
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdDescriptions from "../src/components/data-display/descriptions/descriptions.vue";
import YdSegmented from "../src/components/base/segmented/segmented.vue";

describe("YdDescriptions", () => {
  const items = [
    { label: "名称", value: "订单 A" },
    { label: "数量", value: 12 },
    { label: "备注" },
  ];

  test("renders title and items in horizontal mode", () => {
    const wrapper = mount(YdDescriptions, { props: { title: "详情", items } });
    expect(wrapper.find(".yd-descriptions__title").text()).toBe("详情");
    const labels = wrapper.findAll(".yd-descriptions__label");
    expect(labels.length).toBe(3);
    expect(labels[0]!.text()).toBe("名称");
    const contents = wrapper.findAll(".yd-descriptions__content");
    expect(contents[0]!.text()).toBe("订单 A");
    expect(contents[2]!.text()).toBe("");
  });

  test("column splits items into rows", () => {
    const wrapper = mount(YdDescriptions, { props: { items, column: 2 } });
    expect(wrapper.findAll(".yd-descriptions__row").length).toBe(2);
  });

  test("span widens a cell and truncates at row end", () => {
    const wrapper = mount(YdDescriptions, {
      props: {
        items: [
          { label: "A", value: 1 },
          { label: "B", value: 2, span: 5 },
        ],
        column: 2,
      },
    });
    // 第一行被 span=5 截断为占满整行（span=1），B 落入第二行
    expect(wrapper.findAll(".yd-descriptions__row").length).toBe(2);
  });

  test("bordered applies bordered classes", () => {
    const wrapper = mount(YdDescriptions, { props: { items, bordered: true } });
    expect(wrapper.find(".yd-descriptions--bordered-root").exists()).toBe(true);
    expect(wrapper.findAll(".yd-descriptions__content--bordered").length).toBeGreaterThan(0);
  });

  test("vertical direction splits label/content rows", () => {
    const wrapper = mount(YdDescriptions, { props: { items, direction: "vertical", column: 3 } });
    expect(wrapper.findAll(".yd-descriptions__row").length).toBe(2);
  });
});

describe("YdSegmented", () => {
  const options = [
    "日",
    "周",
    { label: "月", value: "month" },
    { label: "禁用", value: "x", disabled: true },
  ];

  test("renders options with selected state", () => {
    const wrapper = mount(YdSegmented, { props: { options, modelValue: "month" } });
    const items = wrapper.findAll(".yd-segmented__item");
    expect(items.length).toBe(4);
    expect(items[2]!.classes()).toContain("yd-segmented__item--selected");
    expect(items[2]!.attributes("aria-checked")).toBe("true");
  });

  test("click emits update:modelValue and change", async () => {
    const wrapper = mount(YdSegmented, { props: { options, modelValue: "日" } });
    await wrapper.findAll(".yd-segmented__item")[1]!.trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["周"]);
    expect(wrapper.emitted("change")![0]).toEqual(["周"]);
  });

  test("disabled option and disabled group are not selectable", async () => {
    const wrapper = mount(YdSegmented, { props: { options, modelValue: "日" } });
    await wrapper.findAll(".yd-segmented__item")[3]!.trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    const disabledGroup = mount(YdSegmented, {
      props: { options: ["a", "b"], modelValue: "a", disabled: true },
    });
    await disabledGroup.findAll(".yd-segmented__item")[1]!.trigger("click");
    expect(disabledGroup.emitted("update:modelValue")).toBeUndefined();
  });

  test("keyboard left/right moves selection, skipping disabled", async () => {
    const wrapper = mount(YdSegmented, { props: { options, modelValue: "周" } });
    await wrapper.find('[role="radiogroup"]').trigger("keydown.right");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["month"]);
    // 父组件同步 v-model 后再按键：跳过"禁用" → 回绕到"日"
    await wrapper.setProps({ modelValue: "month" });
    await wrapper.find('[role="radiogroup"]').trigger("keydown.right");
    expect(wrapper.emitted("update:modelValue")![1]).toEqual(["日"]);
  });

  test("block and size classes", () => {
    const wrapper = mount(YdSegmented, { props: { options: ["a"], block: true, size: "large" } });
    expect(wrapper.find(".yd-segmented--block").exists()).toBe(true);
    expect(wrapper.find(".yd-segmented--large").exists()).toBe(true);
  });
});
