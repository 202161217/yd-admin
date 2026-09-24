/**
 * SSR 安全性测试 — 在无 window/document 环境下渲染组件不应崩溃。
 *
 * 这些组件在 docs 构建（VitePress SSR）中曾因 setup 期 / 渲染期访问
 * window / document / DOMPurify 而崩溃，回归测试锁定该行为：
 * - back-top：setup 不再绑定 window
 * - textarea：autosize + immediate watch 的 adjustHeight 有 window 守卫
 * - context-menu：setup 的 onEvent 在无 document 时退化为 no-op
 * - markdown / streaming-markdown：渲染路径有 SSR 早退守卫
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { renderToString } from "vue/server-renderer";
import { h } from "vue";
import YdBackTop from "../src/components/navigation/back-top/back-top.vue";
import YdTextarea from "../src/components/base/textarea/textarea.vue";
import YdContextMenu from "../src/components/feedback/context-menu/context-menu.vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";
import YdStreamingMarkdown from "../src/components/base/streaming-markdown/streaming-markdown.vue";

afterEach(() => {
  vi.unstubAllGlobals();
});

function simulateNoDom() {
  vi.stubGlobal("window", undefined);
  vi.stubGlobal("document", undefined);
}

describe("SSR safety — no window/document", () => {
  test("back-top renders without window", async () => {
    simulateNoDom();
    const html = await renderToString(h(YdBackTop));
    expect(html).toContain("yd-back-top");
  });

  test("textarea with autosize renders without window", async () => {
    simulateNoDom();
    const html = await renderToString(h(YdTextarea, { modelValue: "hello", autosize: true }));
    expect(html).toContain("textarea");
    expect(html).toContain("hello");
  });

  test("context-menu renders without document", async () => {
    simulateNoDom();
    // 内容通过 Teleport 到 body；SSR 下无 document 时输出 teleport 占位而不崩溃
    const html = await renderToString(
      h(YdContextMenu, { visible: true, style: "position: fixed" }),
    );
    expect(html).toContain("teleport");
  });

  test("markdown renders without crashing", async () => {
    simulateNoDom();
    const html = await renderToString(h(YdMarkdown, { content: "**bold**" }));
    expect(html).not.toContain("undefined");
  });

  test("streaming-markdown renders without crashing", async () => {
    simulateNoDom();
    const html = await renderToString(h(YdStreamingMarkdown, { content: "**bold**" }));
    expect(html).not.toContain("undefined");
  });
});
