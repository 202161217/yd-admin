/**
 * YdThoughtChain 表征测试。
 */
import { expect, test, describe } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { YdThoughtChain } from "../src/components/base/thought-chain/index";
import type { ThoughtNode } from "../src/components/base/thought-chain/types";

const tree: ThoughtNode[] = [
  {
    id: "1",
    title: "分析需求",
    status: "success",
    children: [
      { id: "1-1", title: "拆解任务", status: "running" },
      { id: "1-2", title: "检索资料", status: "pending" },
    ],
  },
  { id: "2", title: "生成代码", status: "error" },
];

describe("YdThoughtChain", () => {
  test("renders all nodes with status classes", () => {
    const wrapper = mount(YdThoughtChain, { props: { items: tree } });
    expect(wrapper.findAll(".yd-thought-chain__item").length).toBe(4);
    const dots = wrapper.findAll(".yd-thought-chain__dot");
    expect(dots[0].classes()).toContain("is-success");
    expect(dots[1].classes()).toContain("is-running");
    expect(dots[3].classes()).toContain("is-error");
  });

  test("renders title when provided", () => {
    const wrapper = mount(YdThoughtChain, { props: { items: tree, title: "思考过程" } });
    expect(wrapper.find(".yd-thought-chain__title").text()).toBe("思考过程");
  });

  /**
   * R11-3：`ThoughtNode.icon` 此前只声明、从未渲染（死字段）。现已实现，
   * 渲染在状态点与标题之间；不传则不占位（保持原有 DOM 结构不变）。
   */
  test("node.icon 渲染为图标，未传时不渲染", () => {
    const wrapper = mount(YdThoughtChain, {
      props: {
        items: [
          { id: "a", title: "检索资料", status: "success", icon: "search" },
          { id: "b", title: "无图标节点", status: "pending" },
        ] satisfies ThoughtNode[],
      },
    });
    const icons = wrapper.findAll(".yd-thought-chain__icon");
    expect(icons.length).toBe(1);
    // 图标位于状态点之后、标题之前
    const row = wrapper.findAll(".yd-thought-chain__row")[0]!;
    const children = [...row.element.children].map((el) => el.className);
    expect(children[0]).toContain("__dot");
    expect(children[1]).toContain("__icon");
    expect(children[2]).toContain("__label");
    // 装饰性图标对辅助技术隐藏
    expect(icons[0]!.attributes("aria-hidden")).toBe("true");
  });

  /**
   * R12-1：折叠按钮的 `aria-label` 此前是硬编码英文三元表达式
   * （`open ? 'collapse' : 'expand'`）——中文界面下读屏念英文，且属于
   * 「绑定表达式内的字面量」，`check-naming.js` §9.8 只拦未绑定形式，
   * 故该缺陷对守卫不可见。现已 i18n 化为 `thoughtChain.expand/collapse`。
   */
  test("折叠按钮带 i18n 化的 aria-label 与 aria-expanded", () => {
    const wrapper = mount(YdThoughtChain, {
      props: {
        items: [
          { id: "d", title: "含描述", status: "success", description: "展开后的补充说明" },
        ] satisfies ThoughtNode[],
      },
    });
    const toggle = wrapper.find(".yd-thought-chain__toggle");
    expect(toggle.exists()).toBe(true);
    // 默认展开态：标签应为「收起描述」语义，且 aria-expanded=true
    expect(toggle.attributes("aria-label")).toBe("收起描述");
    expect(toggle.attributes("aria-expanded")).toBe("true");
  });
});
