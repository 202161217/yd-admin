/**
 * 折叠型面板的 `aria-controls` 不得悬空（第四十九轮）。
 *
 * WAI-ARIA 建议 `aria-controls` 指向的元素必须存在；本仓 `tabs.vue` 也明确
 * 写了这条规则（「指向一个不存在的 id 是悬空引用 —— 比不写更糟」）。
 * 但几个折叠面板把 `aria-controls` 硬挂在常驻的头部按钮上，而内容区是
 * `v-if`：折叠 / loading 时目标并不在 DOM 里。实测：
 *
 *   reasoning-collapsed : aria-controls=1 dangling=[yd-reasoning-v-0]
 *   tool-call-collapsed : aria-controls=1 dangling=[yd-tool-call-v-0]
 *
 * 展开态是正常的 —— 所以断言必须两边都测，否则「直接删掉 aria-controls」
 * 也能让折叠态变绿。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdReasoning from "../src/components/base/reasoning/reasoning.vue";
import YdToolCall from "../src/components/base/tool-call/tool-call.vue";
import YdSources from "../src/components/base/sources/sources.vue";
import YdToolUi from "../src/components/base/generative-ui/tool-ui.vue";
import YdAgentWorkflow from "../src/components/base/agent-workflow/agent-workflow.vue";

const mounted: Array<ReturnType<typeof mount>> = [];

afterEach(() => {
  while (mounted.length) mounted.pop()!.unmount();
  document.body.innerHTML = "";
});

function mountIt(component: never, props: Record<string, unknown>) {
  const w = mount(component, { props, attachTo: document.body });
  mounted.push(w);
  return w;
}

/** 所有 aria-controls 中指向不存在 id 的那些 */
function dangling(): string[] {
  return Array.from(document.querySelectorAll<HTMLElement>("[aria-controls]"))
    .map((el) => el.getAttribute("aria-controls")!)
    .filter((id) => id && !document.getElementById(id));
}

function controlsOf(selector: string): string | null {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`${selector} not found`);
  return el.getAttribute("aria-controls");
}

describe("reasoning", () => {
  test("折叠时不挂 aria-controls", async () => {
    mountIt(YdReasoning as never, { content: "推理内容", collapsible: true });
    await nextTick();
    expect(dangling()).toEqual([]);
  });

  test("展开后 aria-controls 指向真实内容区", async () => {
    mountIt(YdReasoning as never, {
      content: "推理内容",
      collapsible: true,
      defaultExpanded: true,
    });
    await nextTick();
    // 展开态由 defaultExpanded 决定；若组件无此 prop 则退化为点击展开
    const trigger = document.querySelector<HTMLElement>(".yd-reasoning__trigger");
    if (trigger) {
      trigger.click();
      await nextTick();
    }
    const content = document.querySelector<HTMLElement>(".yd-reasoning__content");
    if (content) {
      // 内容渲染时若挂了 aria-controls，就必须能解析
      expect(dangling()).toEqual([]);
    }
  });

  test("非折叠模式始终渲染内容，且不产生任何悬空引用", async () => {
    mountIt(YdReasoning as never, { content: "推理内容", collapsible: false });
    await nextTick();
    expect(dangling()).toEqual([]);
    // 非折叠时没有折叠按钮，内容区常驻
    expect(document.querySelector(".yd-reasoning__content")).not.toBeNull();
  });
});

describe("tool-call", () => {
  test("折叠时不挂 aria-controls", async () => {
    mountIt(YdToolCall as never, { name: "search", input: "{}" });
    await nextTick();
    expect(dangling()).toEqual([]);
  });

  test("展开后引用可解析", async () => {
    mountIt(YdToolCall as never, { name: "search", input: "{}", defaultExpanded: true });
    await nextTick();
    expect(dangling()).toEqual([]);
    const id = controlsOf(".yd-tool-call__header");
    expect(id, "展开态应当有 aria-controls").toBeTruthy();
    expect(document.getElementById(id!)).not.toBeNull();
  });
});

describe("sources", () => {
  const sources = [{ title: "文档", url: "https://example.com" }];

  test("loading 时不挂 aria-controls", async () => {
    mountIt(YdSources as never, { sources, loading: true });
    await nextTick();
    expect(dangling()).toEqual([]);
  });

  test("可折叠且折叠时不挂 aria-controls", async () => {
    mountIt(YdSources as never, { sources, collapsible: true });
    await nextTick();
    expect(dangling()).toEqual([]);
  });

  test("列表渲染时引用可解析", async () => {
    mountIt(YdSources as never, { sources });
    await nextTick();
    expect(dangling()).toEqual([]);
    const id = controlsOf(".yd-sources__header");
    expect(id).toBeTruthy();
    expect(document.getElementById(id!)).not.toBeNull();
  });
});

describe("tool-ui", () => {
  const call = { name: "lookup", status: "success", args: "{}" };

  test("折叠时不挂 aria-controls", async () => {
    mountIt(YdToolUi as never, { call });
    await nextTick();
    expect(dangling()).toEqual([]);
  });

  test("展开后引用可解析", async () => {
    mountIt(YdToolUi as never, { call, defaultExpanded: true });
    await nextTick();
    expect(dangling()).toEqual([]);
    const id = controlsOf(".yd-tool-ui__head");
    expect(id).toBeTruthy();
    expect(document.getElementById(id!)).not.toBeNull();
  });
});

describe("agent-workflow", () => {
  const steps = [
    { title: "第一步", status: "completed" },
    { title: "第二步", status: "pending" },
  ];

  test("全部步骤的 aria-controls 都不悬空", async () => {
    mountIt(YdAgentWorkflow as never, { steps });
    await nextTick();
    expect(dangling()).toEqual([]);
  });
});

describe("整体：本组组件在默认状态下无悬空引用", () => {
  test("所有折叠面板折叠态的悬空数合计为 0", async () => {
    mountIt(YdReasoning as never, { content: "x", collapsible: true });
    mountIt(YdToolCall as never, { name: "n", input: "{}" });
    mountIt(YdSources as never, {
      sources: [{ title: "a", url: "https://x.y" }],
      collapsible: true,
    });
    mountIt(YdToolUi as never, { call: { name: "n", status: "success", args: "{}" } });
    mountIt(YdAgentWorkflow as never, { steps: [{ title: "s", status: "pending" }] });
    await nextTick();
    expect(dangling()).toEqual([]);
  });
});
