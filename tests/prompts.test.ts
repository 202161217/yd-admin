/**
 * YdPrompts 组件测试 —— 提示集（Ant Design X Prompts 对位）。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdPrompts from "../src/components/base/prompts/prompts.vue";

const stubs = {
  YdIcon: { props: ["name"], template: "<span class='yd-icon-stub'>{{ name }}</span>" },
};

const ITEMS = [
  { text: "写周报", icon: "edit" },
  { text: "翻译这段话", value: "translate", description: "中英互译" },
];

function mountPrompts(props: Record<string, unknown> = {}) {
  return mount(YdPrompts, { props, global: { stubs } });
}

describe("YdPrompts", () => {
  test("渲染 items 并透传 icon / description", () => {
    const wrapper = mountPrompts({ items: ITEMS });
    const buttons = wrapper.findAll(".yd-prompts__item");
    expect(buttons.length).toBe(2);
    expect(wrapper.find(".yd-icon-stub").text()).toBe("edit");
    expect(wrapper.find(".yd-prompts__item-text").text()).toBe("写周报");
    // 第二项带 description
    const descs = wrapper.findAll(".yd-prompts__item-desc");
    expect(descs.length).toBe(1);
    expect(descs[0]!.text()).toBe("中英互译");
  });

  test("value 缺省回传 text；显式 value 优先", async () => {
    const wrapper = mountPrompts({ items: ITEMS });
    const buttons = wrapper.findAll(".yd-prompts__item");
    await buttons[0]!.trigger("click");
    expect(wrapper.emitted("select")![0]![0]).toMatchObject({ text: "写周报", value: "写周报" });
    await buttons[1]!.trigger("click");
    expect(wrapper.emitted("select")![1]![0]).toMatchObject({ value: "translate" });
  });

  test("label 渲染且作为 list 的可访问名称", () => {
    const wrapper = mountPrompts({ items: [{ text: "A" }], label: "你可能想问" });
    expect(wrapper.find(".yd-prompts__label").text()).toBe("你可能想问");
    expect(wrapper.find('[role="list"]').attributes("aria-label")).toBe("你可能想问");
  });

  test("无 label 时 aria-label 落到语言包缺省", () => {
    const wrapper = mountPrompts({ items: [{ text: "A" }] });
    expect(wrapper.find('[role="list"]').attributes("aria-label")).toBe("提示项");
  });

  test("disabled 禁用全部提示项", () => {
    const wrapper = mountPrompts({ items: ITEMS, disabled: true });
    const buttons = wrapper.findAll(".yd-prompts__item");
    expect(buttons.every((b) => b.attributes("disabled") !== undefined)).toBe(true);
  });

  test("direction=vertical 走竖排列表类", () => {
    const wrapper = mountPrompts({ items: [{ text: "A" }], direction: "vertical" });
    expect(wrapper.find(".yd-prompts__list--vertical").exists()).toBe(true);
  });

  test("items 为空时不渲染任何提示项", () => {
    const wrapper = mountPrompts({ items: [] });
    expect(wrapper.findAll(".yd-prompts__item").length).toBe(0);
  });
});
