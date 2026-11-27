/**
 * YdToolCall 组件测试 — 覆盖 copyText 复制、展开/折叠、审批交互
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import YdToolCall from "../src/components/base/tool-call/tool-call.vue";

const originalClipboard = globalThis.navigator?.clipboard;

beforeEach(() => {
  Object.defineProperty(globalThis.navigator, "clipboard", {
    value: { writeText: vi.fn<() => Promise<void>>(() => Promise.resolve()) },
    configurable: true,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(globalThis.navigator, "clipboard", {
    value: originalClipboard,
    configurable: true,
  });
  document.body.innerHTML = "";
});

describe("YdToolCall — collapse/expand", () => {
  test("content is hidden by default and toggles on header click", async () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", input: { q: "vue" } },
    });
    expect(wrapper.find(".yd-tool-call__content").exists()).toBe(false);
    await wrapper.find(".yd-tool-call__header").trigger("click");
    expect(wrapper.find(".yd-tool-call__content").exists()).toBe(true);
    await wrapper.find(".yd-tool-call__header").trigger("click");
    expect(wrapper.find(".yd-tool-call__content").exists()).toBe(false);
  });

  test("renders expanded when defaultExpanded is true", () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", input: "x", defaultExpanded: true },
    });
    expect(wrapper.find(".yd-tool-call__content").exists()).toBe(true);
  });

  test("header click does nothing when collapsible is false", async () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", input: "x", collapsible: false, defaultExpanded: true },
    });
    expect(wrapper.find(".yd-tool-call__content").exists()).toBe(true);
    await wrapper.find(".yd-tool-call__header").trigger("click");
    expect(wrapper.find(".yd-tool-call__content").exists()).toBe(true);
  });

  // 第二百三十六轮：`collapsible: false` 的语义是「始终展开、不可折叠」，
  // 同族的 reasoning / sources 都用 `!collapsible || isExpanded` 渲染内容区，
  // 只有 tool-call 判裸 `isExpanded` —— 默认 defaultExpanded: false 时整块内容
  // （input / output / error / 审批按钮）永不渲染，而头部仍宣称 aria-expanded="true"。
  // 上一条用例传了 defaultExpanded: true，结构上看不见这个组合。
  test("collapsible=false renders content without defaultExpanded", () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", input: "in", output: "out", collapsible: false },
    });
    expect(wrapper.find(".yd-tool-call__content").exists()).toBe(true);
    expect(wrapper.text()).toContain("in");
    expect(wrapper.text()).toContain("out");
  });

  test("collapsible=false header advertises expanded with a resolvable aria-controls", () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", input: "x", collapsible: false },
      attachTo: document.body,
    });
    const header = wrapper.find(".yd-tool-call__header");
    expect(header.attributes("aria-expanded")).toBe("true");
    const id = header.attributes("aria-controls");
    expect(id, "内容常驻时应当有 aria-controls").toBeTruthy();
    expect(document.getElementById(id!)).not.toBeNull();
  });

  test("collapsible=false hides the expand chevron", () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", input: "x", collapsible: false },
    });
    expect(wrapper.find(".yd-tool-call__expand-icon").exists()).toBe(false);
  });
});

describe("YdToolCall — copy buttons", () => {
  // 文件首个用例承担 tool-call.vue 的编译/transform 开销，并发全量下会顶破
  // 默认超时（与 demo-apps / branch-push-11 同类装载抖动），显式放宽。
  test("input copy button copies formatted input", async () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", input: { q: "vue", n: 3 }, defaultExpanded: true },
    });
    const writeText = (globalThis.navigator.clipboard as { writeText: ReturnType<typeof vi.fn> })
      .writeText;
    await wrapper.findAll(".yd-tool-call__copy-btn")[0]!.trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith(JSON.stringify({ q: "vue", n: 3 }, null, 2));
  }, 30000);

  test("output copy button copies formatted output", async () => {
    const wrapper = mount(YdToolCall, {
      props: {
        toolName: "search",
        input: "in",
        output: { results: [1, 2] },
        defaultExpanded: true,
      },
    });
    const writeText = (globalThis.navigator.clipboard as { writeText: ReturnType<typeof vi.fn> })
      .writeText;
    await wrapper.findAll(".yd-tool-call__copy-btn")[1]!.trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith(JSON.stringify({ results: [1, 2] }, null, 2));
  });

  test("string input is copied verbatim", async () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", input: "raw text", defaultExpanded: true },
    });
    const writeText = (globalThis.navigator.clipboard as { writeText: ReturnType<typeof vi.fn> })
      .writeText;
    await wrapper.find(".yd-tool-call__copy-btn").trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith("raw text");
  });

  test("copied state flips only the clicked field, not the sibling button", async () => {
    const wrapper = mount(YdToolCall, {
      props: {
        toolName: "search",
        input: "in",
        output: "out",
        defaultExpanded: true,
      },
    });
    const buttons = wrapper.findAll(".yd-tool-call__copy-btn");
    // aria-label 随 locale 懒装载时序在原始键与译名之间摆动，两态皆合法
    // （同 tool-ui-blind-spots 的处理方式）
    expect(["toolCall.copyInput", "复制输入参数"]).toContain(buttons[0]!.attributes("aria-label"));
    expect(["toolCall.copyOutput", "复制执行结果"]).toContain(buttons[1]!.attributes("aria-label"));

    await buttons[0]!.trigger("click");
    await flushPromises();
    expect(["toolCall.copied", "已复制"]).toContain(buttons[0]!.attributes("aria-label"));
    expect(["toolCall.copyOutput", "复制执行结果"]).toContain(buttons[1]!.attributes("aria-label"));

    await buttons[1]!.trigger("click");
    await flushPromises();
    expect(["toolCall.copied", "已复制"]).toContain(buttons[1]!.attributes("aria-label"));
  });

  test("copy button shows copied icon temporarily", async () => {
    vi.useFakeTimers();
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", input: "x", defaultExpanded: true },
    });
    await wrapper.find(".yd-tool-call__copy-btn").trigger("click");
    await flushPromises();
    expect(wrapper.find(".yd-tool-call__copy-btn").attributes("title")).toBe("已复制");
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.find(".yd-tool-call__copy-btn").attributes("title")).toBe("复制");
    vi.useRealTimers();
  });
});

describe("YdToolCall — status & approval", () => {
  test("renders status icon per status", () => {
    const statuses = ["pending", "running", "success", "error", "approval"] as const;
    for (const status of statuses) {
      const wrapper = mount(YdToolCall, {
        props: { toolName: "search", status, defaultExpanded: true },
      });
      expect(wrapper.find(".yd-tool-call--" + status).exists()).toBe(true);
    }
  });

  test("shows error message when error is set", () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", error: "boom", defaultExpanded: true },
    });
    expect(wrapper.text()).toContain("boom");
  });

  test("approval actions emit approve/reject", async () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", status: "approval", input: "x", defaultExpanded: true },
    });
    await wrapper.find(".yd-tool-call__approval-btn--approve").trigger("click");
    await wrapper.find(".yd-tool-call__approval-btn--reject").trigger("click");
    expect(wrapper.emitted("approve")).toBeTruthy();
    expect(wrapper.emitted("reject")).toBeTruthy();
  });

  test("approval actions not shown for other statuses", () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", status: "success", defaultExpanded: true },
    });
    expect(wrapper.find(".yd-tool-call__approval-actions").exists()).toBe(false);
  });

  test("formats duration", async () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "search", duration: 2500, defaultExpanded: true },
    });
    expect(wrapper.text()).toContain("2.5s");
  });
});
