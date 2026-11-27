/**
 * YdStreamingMarkdown 组件测试 — 覆盖渲染（svg 安全过滤）、finalize 流程与代码块复制
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import YdStreamingMarkdown from "../src/components/base/streaming-markdown/streaming-markdown.vue";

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

async function mountRendered(props: Record<string, unknown>) {
  const wrapper = mount(YdStreamingMarkdown, { props, attachTo: document.body });
  await flushPromises();
  // 渲染经过 50ms 防抖定时器 + 异步模块加载；满载下定时器可能延迟，
  // 因此对非空内容轮询等待 v-html 实际就绪，避免固定延时导致 flaky
  if (props.content) {
    const content = wrapper.find(".yd-streaming-markdown__content");
    const start = Date.now();
    while (Date.now() - start < 2000 && content.element.innerHTML === "") {
      await new Promise((resolve) => setTimeout(resolve, 10));
      await flushPromises();
    }
  }
  return wrapper;
}

describe("YdStreamingMarkdown — rendering", () => {
  test("renders basic markdown to html", async () => {
    const wrapper = await mountRendered({ content: "# Title\n\nhello **bold**" });
    // happy-dom 的 DOMPurify 对 h1 等块级标签过滤不稳定（见 markdown-security.test.ts 说明），
    // 因此断言文本内容与可靠的 inline 标签
    expect(wrapper.find(".yd-streaming-markdown__content").text()).toContain("Title");
    expect(wrapper.html()).toContain("<strong>bold</strong>");
  });

  test("empty content renders nothing", async () => {
    const wrapper = await mountRendered({ content: "" });
    expect(wrapper.find(".yd-streaming-markdown__content").text()).toBe("");
  });

  test("external links get target=_blank and rel=noopener", async () => {
    const wrapper = await mountRendered({ content: "[site](https://example.com)" });
    expect(wrapper.html()).toContain('target="_blank"');
    expect(wrapper.html()).toContain('rel="noopener noreferrer"');
  });

  test("javascript: links are stripped", async () => {
    const wrapper = await mountRendered({
      content: "[bad](javascript:alert(1))",
    });
    expect(wrapper.html()).not.toContain("javascript:");
    expect(wrapper.html()).toContain("bad");
  });

  test("data: svg image is blocked (renderer.image safeHref)", async () => {
    const wrapper = await mountRendered({
      content: "![x](data:image/svg+xml,%3Csvg%20onload=alert(1)%3E)",
    });
    // src 被 safeHref 拒绝后 renderer.image 不输出 src 属性
    expect(wrapper.html()).not.toContain("data:image");
    expect(wrapper.html()).not.toContain("onload");
  });

  test("http image is allowed", async () => {
    const wrapper = await mountRendered({
      content: "![alt](https://example.com/a.png)",
    });
    expect(wrapper.html()).toContain('src="https://example.com/a.png"');
    expect(wrapper.html()).toContain('alt="alt"');
  });
});

describe("YdStreamingMarkdown — finalize", () => {
  test("emits done when final becomes true", async () => {
    const wrapper = mount(YdStreamingMarkdown, {
      props: { content: "hello", streaming: true, final: false },
    });
    await flushPromises();
    await wrapper.setProps({ final: true });
    await flushPromises();
    expect(wrapper.emitted("done")).toBeTruthy();
    // 完成后光标隐藏
    expect(wrapper.find(".yd-streaming-markdown__cursor").exists()).toBe(false);
  });

  test("cursor shows while streaming", async () => {
    const wrapper = await mountRendered({
      content: "hello",
      streaming: true,
      final: false,
      showCursor: true,
    });
    expect(wrapper.find(".yd-streaming-markdown__cursor").exists()).toBe(true);
  });

  test("cursor hidden when showCursor is false", async () => {
    const wrapper = await mountRendered({
      content: "hello",
      streaming: true,
      showCursor: false,
    });
    expect(wrapper.find(".yd-streaming-markdown__cursor").exists()).toBe(false);
  });

  test("cursor hidden after final", async () => {
    const wrapper = await mountRendered({
      content: "hello",
      streaming: false,
      final: true,
    });
    expect(wrapper.find(".yd-streaming-markdown__cursor").exists()).toBe(false);
  });

  test("custom cursor color applies style var", async () => {
    const wrapper = await mountRendered({
      content: "hello",
      streaming: true,
      cursorColor: "#ff0000",
    });
    expect(wrapper.find(".yd-streaming-markdown__cursor").attributes("style")).toContain(
      "--yd-streaming-cursor-color",
    );
  });
});

describe("YdStreamingMarkdown — code copy delegation", () => {
  test("clicking copy button copies code text", async () => {
    // happy-dom 的 DOMPurify 会在内容只有代码块时剥掉 .hljs-pre 包装 div
    // （标记的渲染器输出不变，属 happy-dom 过滤限制，见 markdown-security.test.ts），
    // 因此使用带标题的内容确保结构保留
    const wrapper = await mountRendered({
      content: "# T\n\n```js\nconst a = 1;\n```",
    });
    const writeText = (globalThis.navigator.clipboard as { writeText: ReturnType<typeof vi.fn> })
      .writeText;
    await wrapper.find("[data-yd-copy]").trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith("const a = 1;");
  });

  test("unknown language code is escaped", async () => {
    const wrapper = await mountRendered({
      content: "```zzz\n<script>alert(1)</script>\n```",
    });
    expect(wrapper.html()).not.toContain("<script>alert(1)</script>");
    expect(wrapper.html()).toContain("&lt;script&gt;");
  });

  test("clicking elsewhere does not copy", async () => {
    const wrapper = await mountRendered({
      content: "```js\nconst a = 1;\n```",
    });
    const writeText = (globalThis.navigator.clipboard as { writeText: ReturnType<typeof vi.fn> })
      .writeText;
    await wrapper.trigger("click");
    await flushPromises();
    expect(writeText).not.toHaveBeenCalled();
  });
});

/**
 * `debounceInterval` 归一。它是公开 prop（文档标称「渲染防抖间隔」），类型 `number`
 * 但 `NaN` / 负数 / `Infinity` 全部合法，且被直接写进 `setTimeout`：
 * 三者都会被钳到 ≈0ms ⇒ **每个分片都立即渲染，防抖整条失效**（流式场景下每帧一次全量解析）。
 * `0` 是合法值（显式不防抖），不能回落成 50。
 *
 * 断言落在「传给 setTimeout 的延时」上：渲染链路是异步 + 动态 import，
 * 用 DOM 是否已更新来反推防抖时长受环境速度影响，证伪不出来。
 */
describe("YdStreamingMarkdown — debounceInterval 归一", () => {
  function captureDelays(): { delays: number[]; restore: () => void } {
    const delays: number[] = [];
    const original = globalThis.setTimeout;
    const spy = vi.spyOn(globalThis, "setTimeout").mockImplementation(((
      fn: () => void,
      ms?: number,
      ...args: unknown[]
    ) => {
      if (typeof ms === "number") delays.push(ms);
      return original(fn, 0, ...args);
    }) as typeof setTimeout);
    return { delays, restore: () => spy.mockRestore() };
  }

  test.each([Number.NaN, Infinity, -50])(
    "debounceInterval=%s falls back to 50ms",
    async (debounceInterval) => {
      const capture = captureDelays();
      const wrapper = mount(YdStreamingMarkdown, {
        props: { content: "hello", debounceInterval },
        attachTo: document.body,
      });
      await flushPromises();
      capture.restore();
      // 挂载期的渲染防抖定时器必须拿到归一后的 50，而不是 NaN / Infinity / 负数
      expect(capture.delays).toContain(50);
      expect(capture.delays).not.toContain(debounceInterval);
      wrapper.unmount();
    },
  );

  test("debounceInterval=0 is preserved as a legal value", async () => {
    const capture = captureDelays();
    const wrapper = mount(YdStreamingMarkdown, {
      props: { content: "hello", debounceInterval: 0 },
      attachTo: document.body,
    });
    await flushPromises();
    capture.restore();
    expect(capture.delays).toContain(0);
    expect(capture.delays).not.toContain(50);
    wrapper.unmount();
  });
});
