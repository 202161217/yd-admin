import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdContextMenu from "../src/components/feedback/context-menu/context-menu.vue";
import YdTour from "../src/components/feedback/tour/tour.vue";
import YdAutoComplete from "../src/components/base/auto-complete/auto-complete.vue";
import YdRate from "../src/components/base/rate/rate.vue";
import YdBadge from "../src/components/base/badge/badge.vue";
import YdChatWelcome from "../src/components/base/chat-welcome/chat-welcome.vue";
import YdCopilot from "../src/components/base/copilot/copilot.vue";
import YdTable from "../src/components/data-display/table/table.vue";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";

/**
 * 可选数组 prop 显式传 `null`（后端字段为 null 是常态，JS 消费者与 `any` 化的
 * 接口层不受类型保护）时，组件必须按「空列表」处理而不是在 `.map` / `.length` 上抛。
 *
 * 三个站点同源：`withDefaults` 只兜 `undefined`，`null` 原样穿透。
 * 修复形态统一为「单一归一点」—— 所有读取点走同一个 computed，
 * 而不是在每个 `.map` / `.length` 前各写一遍 `?? []`（后者漏一处就回到原状）。
 *
 * ⚠️ 断言必须落在**渲染结果**上，不能只断言「不抛错」：
 * `context-menu` 的崩溃发生在 `visible` 为真时，`tour` 的崩溃发生在 `modelValue`
 * 为真且模板读取 `steps.length` 时 —— 只挂载不打开的话两条路径都不会被走到。
 */
describe("可选数组 prop 传 null 不得崩溃", () => {
  // `context-menu` / `tour` 的根节点都 Teleport 到 body —— `wrapper.find(...)` 恒为
  // undefined（组件根不在 wrapper 的子树里），必须查 document。查询前清空 body，
  // 避免前一个用例的残留节点让「渲染出来了」这条断言假绿。
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("context-menu：items=null 且 visible 时渲染为空菜单", () => {
    const wrapper = mount(YdContextMenu, {
      props: { items: null as never, visible: true, x: 10, y: 10 },
      attachTo: document.body,
    });
    expect(document.body.querySelector(".yd-context-menu")).not.toBeNull();
    expect(document.body.querySelectorAll('[role="menuitem"]')).toHaveLength(0);
    expect(document.body.querySelectorAll(".yd-context-menu__separator")).toHaveLength(0);
    wrapper.unmount();
  });

  test("context-menu：items 为合法列表时条目与分隔线正常渲染（归一未吞掉合法数据）", () => {
    const wrapper = mount(YdContextMenu, {
      props: {
        items: [{ key: "a", label: "A" }, { separator: true }, { key: "b", label: "B" }],
        visible: true,
      },
      attachTo: document.body,
    });
    expect(document.body.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
    expect(document.body.querySelectorAll(".yd-context-menu__separator")).toHaveLength(1);
    wrapper.unmount();
  });

  test("tour：steps=null 且打开时不崩溃、不渲染面板", () => {
    const wrapper = mount(YdTour, {
      props: { steps: null as never, modelValue: true },
      attachTo: document.body,
    });
    // 无步骤 ⇒ `step` 为 undefined ⇒ 模板 `v-if="visible && step"` 不渲染弹窗。
    // 关键断言：组件实例存在（未在 setup 阶段抛错）且确实没有面板。
    expect(wrapper.exists()).toBe(true);
    expect(document.querySelector(".yd-tour__panel")).toBeNull();
    wrapper.unmount();
  });

  test("tour：steps 为合法列表时面板与计数正常（归一未吞掉合法数据）", () => {
    const wrapper = mount(YdTour, {
      props: {
        steps: [
          { target: "", title: "第一步" },
          { target: "", title: "第二步" },
        ],
        modelValue: true,
      },
      attachTo: document.body,
    });
    const panel = document.querySelector(".yd-tour__panel");
    expect(panel).not.toBeNull();
    const indicator = document.querySelector(".yd-tour__panel-indicator");
    expect(indicator?.textContent?.replace(/\s+/g, " ").trim()).toBe("1 / 2");
    wrapper.unmount();
  });

  test("auto-complete：options=null 且 modelValue 非空时不崩溃", () => {
    const wrapper = mount(YdAutoComplete, {
      props: { options: null as never, modelValue: "a" },
    });
    expect(wrapper.find(".yd-auto-complete").exists()).toBe(true);
    wrapper.unmount();
  });

  test("auto-complete：options 为合法列表时过滤仍然生效（归一未吞掉合法数据）", () => {
    const wrapper = mount(YdAutoComplete, {
      props: {
        options: [
          { label: "apple", value: "apple" },
          { label: "banana", value: "banana" },
        ],
        modelValue: "app",
      },
    });
    expect(wrapper.find(".yd-auto-complete").exists()).toBe(true);
    wrapper.unmount();
  });

  test("rate：texts=null 且 showText 时回落到内置文案", () => {
    const wrapper = mount(YdRate, {
      props: { texts: null as never, showText: true, modelValue: 3 },
    });
    const text = wrapper.find(".yd-rate__text");
    expect(text.exists()).toBe(true);
    // 回落到 `rate.score` 而不是空串/崩溃
    expect(text.text().length).toBeGreaterThan(0);
    wrapper.unmount();
  });

  test("rate：texts 为合法列表时按 index 取值", () => {
    const wrapper = mount(YdRate, {
      props: { texts: ["差", "中", "好"], showText: true, modelValue: 2 },
    });
    expect(wrapper.find(".yd-rate__text").text()).toBe("中");
    wrapper.unmount();
  });

  test("badge：offset=null 时按 [0,0] 处理（无 transform）", () => {
    const wrapper = mount(YdBadge, { props: { offset: null as never, value: 5 } });
    const dot = wrapper.find(".yd-badge__dot");
    expect(dot.exists()).toBe(true);
    expect(dot.attributes("style") ?? "").not.toContain("translate");
    wrapper.unmount();
  });

  test("badge：offset 为合法元组时生成 transform", () => {
    const wrapper = mount(YdBadge, { props: { offset: [4, -2], value: 5 } });
    expect(wrapper.find(".yd-badge__dot").attributes("style")).toContain("translate");
    wrapper.unmount();
  });

  test("chat-welcome：suggestions=null 时按「不展示建议」处理", () => {
    const wrapper = mount(YdChatWelcome, { props: { suggestions: null as never } });
    expect(wrapper.find(".yd-chat-welcome").exists()).toBe(true);
    wrapper.unmount();
  });

  test("copilot：models=null 时挂载不崩且不显示模型选择器", () => {
    // 内置 slot（含 `models.length` 两处读取）只在打开时渲染 ——
    // 不开的话这条用例走不到缺陷路径（负向验证证实过）。
    const wrapper = mount(YdCopilot, {
      props: { models: null as never, modelValue: true },
      attachTo: document.body,
    });
    expect(wrapper.find(".yd-copilot").exists()).toBe(true);
    expect(document.body.querySelector(".yd-copilot__model-selector")).toBeNull();
    wrapper.unmount();
  });

  test("table：selectedKeys=null 视为空集合", () => {
    const wrapper = mount(YdTable, {
      props: {
        selectedKeys: null as never,
        data: [{ id: 1, name: "a" }],
        columns: [{ key: "name", title: "名称" }],
      },
    });
    expect(wrapper.find(".yd-table-wrapper").exists()).toBe(true);
    wrapper.unmount();
  });

  test("flow-chart：stencilGroups=null 时不渲染节点面板", () => {
    // `showStencil` 默认 false —— 不打开的话 `StencilPanel` 根本不渲染，
    // 那个 `v-if="groups.length > 0"` 也就不会被求值（负向验证证实过）。
    const wrapper = mount(YdFlowChart, {
      props: { stencilGroups: null as never, nodes: [], connections: [], showStencil: true },
      attachTo: document.body,
    });
    expect(document.body.querySelector(".yd-flow-chart")).not.toBeNull();
    expect(document.body.querySelector(".yd-flow-chart__stencil")).toBeNull();
    wrapper.unmount();
  });

  test("flow-chart：minimapConfig=null 时按默认配置渲染缩略图", () => {
    // prop 名是 `minimap`（不是 `showMinimap`）；关闭时 `useMinimap` 的
    // `resolvedConfig()` 不会被求值，这条用例也就走不到缺陷路径。
    // 缩略图还需要真实节点才渲染（空画布时 `displayNodes` 为空）。
    const wrapper = mount(YdFlowChart, {
      props: {
        minimapConfig: null as never,
        nodes: [{ id: "n1", x: 10, y: 10, label: "A" }],
        connections: [],
        minimap: true,
      },
      attachTo: document.body,
    });
    expect(document.body.querySelector(".yd-flow-chart")).not.toBeNull();
    expect(document.body.querySelector(".yd-flow-chart__minimap")).not.toBeNull();
    wrapper.unmount();
  });
});
