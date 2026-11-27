/**
 * 可见文本 / 可访问名的数值泄漏（第二百一十九轮）。
 *
 * 这一族与第二百一十八轮的 rate / flow-toolbar 同源：`number` prop 的 `NaN` 与
 * `Infinity` 会原样拼进模板文案与 `aria-label`。断言一律落在**渲染出的字符串**上，
 * 因为「属性/文本里有没有 NaN」这类判据不依赖具体实现位置。
 *
 * 每条用例都配一个正向对照：坏值修好之后，合法值必须仍然照常显示 ——
 * 只有负向断言的用例无法区分「修好了」与「整块不渲染了」。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";

import YdFlowStatusBar from "../src/components/data-display/flow-chart/components/flow-status-bar.vue";
import YdBadge from "../src/components/base/badge/badge.vue";
import YdAgentStatusBar from "../src/components/base/agent-status-bar/agent-status-bar.vue";
import YdToolCall from "../src/components/base/tool-call/tool-call.vue";
import YdTextarea from "../src/components/base/textarea/textarea.vue";

const NAN = Number.NaN;
const INF = Number.POSITIVE_INFINITY;

/** 断言整棵子树的文本与 `aria-label` / `title` 里都不含非法数值串。 */
function expectClean(wrapper: ReturnType<typeof mount>, where: string) {
  const root = wrapper.element as HTMLElement;
  const all = [root, ...Array.from(root.querySelectorAll("*"))];
  const bag: string[] = [];
  for (const el of all) {
    bag.push(el.textContent ?? "");
    for (const a of ["aria-label", "title", "aria-valuetext", "aria-valuenow"]) {
      const v = el.getAttribute(a);
      if (v !== null) bag.push(v);
    }
  }
  const text = wrapper.text();
  expect(text, `${where}: 可见文本`).not.toMatch(/NaN|Infinity/);
  for (const s of bag) expect(s, `${where}: 文本/属性`).not.toMatch(/NaN|Infinity/);
}

describe("flow-status-bar：计数的 NaN/Infinity 不得上屏", () => {
  const base = {
    zoom: 1,
    nodeCount: 3,
    connectionCount: 2,
    selectedCount: 1,
    isVirtualRendering: false,
  };

  test("三种计数在 Infinity 下都不渲染 Infinity", () => {
    const wrapper = mount(YdFlowStatusBar, {
      props: { ...base, nodeCount: INF, connectionCount: INF, selectedCount: INF },
    });
    expectClean(wrapper, "all-inf");
    // 回落 0 ⇒ 未选中项整段不渲染
    expect(wrapper.text()).not.toContain("已选中");
  });

  test("NaN 与负数同样归零", () => {
    const wrapper = mount(YdFlowStatusBar, {
      props: { ...base, nodeCount: NAN, connectionCount: -5, selectedCount: -1 },
    });
    expectClean(wrapper, "nan-negative");
    expect(wrapper.text()).toContain("0");
    expect(wrapper.text()).not.toContain("已选中");
  });

  test("正向对照：合法计数照常显示", () => {
    const wrapper = mount(YdFlowStatusBar, { props: base });
    expect(wrapper.text()).toContain("3");
    expect(wrapper.text()).toContain("2");
    expect(wrapper.text()).toContain("已选中");
  });
});

describe("badge：Infinity 必须封顶（不是回落原值）", () => {
  test("Infinity 渲染 max+，与 number 的超限行为一致", () => {
    const over = mount(YdBadge, { props: { value: 150 } });
    const inf = mount(YdBadge, { props: { value: INF } });
    expect(over.find(".yd-badge__dot").text()).toBe("99+");
    expect(inf.find(".yd-badge__dot").text()).toBe("99+");
  });

  test("自定义 max 下 Infinity 同样饱和", () => {
    const wrapper = mount(YdBadge, { props: { value: INF, max: 5 } });
    expect(wrapper.find(".yd-badge__dot").text()).toBe("5+");
  });

  test("NaN 不渲染数字，也不在 aria-label 里播报", () => {
    const wrapper = mount(YdBadge, { props: { value: NAN } });
    expect(wrapper.find(".yd-badge__dot").exists()).toBe(false);
    expect(wrapper.attributes("aria-label")).toBeUndefined();
  });

  test("非正数不渲染，也不播报", () => {
    // `showBadge` 要求 `value > 0`：`-3` / `0` 都不显示徽标，
    // 根元素也就不该再给出一个界面上不存在的计数。
    for (const value of [-3, 0]) {
      const wrapper = mount(YdBadge, { props: { value } });
      expect(wrapper.find(".yd-badge__dot").exists(), `value=${value}`).toBe(false);
      expect(wrapper.attributes("aria-label"), `value=${value}`).toBeUndefined();
    }
    // 插槽内容仍在
    const withSlot = mount(YdBadge, { props: { value: 0 }, slots: { default: "邮件" } });
    expect(withSlot.text()).toContain("邮件");
  });

  test("正向对照：正常值与自定义 label 的可访问名不变", () => {
    expect(mount(YdBadge, { props: { value: 3 } }).attributes("aria-label")).toBe("3");
    expect(
      mount(YdBadge, { props: { value: 3, ariaLabel: "custom label" } }).attributes("aria-label"),
    ).toBe("custom label");
    // 封顶后的名称是实际渲染的文本
    expect(mount(YdBadge, { props: { value: 150 } }).attributes("aria-label")).toBe("99+");
  });
});

describe("agent-status-bar：步骤计数", () => {
  test("currentStep=Infinity 不渲染 Infinity", () => {
    const wrapper = mount(YdAgentStatusBar, { props: { currentStep: INF, totalSteps: 5 } });
    expectClean(wrapper, "current-inf");
    expect(wrapper.text()).toContain("0/5");
  });

  test("totalSteps=Infinity 时整段进度不渲染（Infinity > 0 曾恒真）", () => {
    const wrapper = mount(YdAgentStatusBar, { props: { currentStep: 2, totalSteps: INF } });
    expectClean(wrapper, "total-inf");
    expect(wrapper.text()).not.toContain("已完成");
  });

  test("正向对照：合法步骤照常拼接", () => {
    const wrapper = mount(YdAgentStatusBar, { props: { currentStep: 2, totalSteps: 5 } });
    expect(wrapper.text()).toContain("2/5");
  });
});

describe("tool-call：链式序号", () => {
  test("Infinity 不渲染序号", () => {
    const wrapper = mount(YdToolCall, { props: { toolName: "search", index: INF } });
    expectClean(wrapper, "index-inf");
    expect(wrapper.find(".yd-tool-call__index").exists()).toBe(false);
  });

  test("负序号不渲染", () => {
    const wrapper = mount(YdToolCall, { props: { toolName: "search", index: -2 } });
    expect(wrapper.find(".yd-tool-call__index").exists()).toBe(false);
  });

  test("正向对照：合法序号照常显示", () => {
    const wrapper = mount(YdToolCall, { props: { toolName: "search", index: 3 } });
    expect(wrapper.find(".yd-tool-call__index").text()).toBe("3");
  });
});

describe("textarea：rows / maxlength 与计数文案同源", () => {
  test("maxlength=Infinity 不渲染 Infinity 计数", () => {
    const wrapper = mount(YdTextarea, {
      props: { modelValue: "abc", showWordLimit: true, maxlength: INF },
    });
    expectClean(wrapper, "maxlength-inf");
    expect(wrapper.find(".yd-textarea__word-limit").exists()).toBe(false);
    expect(wrapper.find("textarea").attributes("maxlength")).toBeUndefined();
  });

  test("rows=Infinity 不写进原生属性", () => {
    const wrapper = mount(YdTextarea, { props: { rows: INF } });
    expect(wrapper.find("textarea").attributes("rows")).toBeUndefined();
  });

  test("正向对照：合法 maxlength 的计数与属性一致", () => {
    const wrapper = mount(YdTextarea, {
      props: { modelValue: "abc", showWordLimit: true, maxlength: 10 },
    });
    expect(wrapper.find(".yd-textarea__word-limit").text()).toBe("3/10");
    expect(wrapper.find("textarea").attributes("maxlength")).toBe("10");
    expect(
      mount(YdTextarea, { props: { rows: 5 } })
        .find("textarea")
        .attributes("rows"),
    ).toBe("5");
  });
});
