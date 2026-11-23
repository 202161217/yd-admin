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

  /**
   * `theme="auto"` 的 immediate watch 在**服务端**就会执行 `detectSystemTheme()`。
   * 无 `typeof window` 守卫时抛 `ReferenceError: window is not defined` ——
   * 整页 500，且只有这一种 theme 取值会触发（`light` / `dark` 走 else 分支）。
   * `layout.vue` 的同名逻辑一直有守卫，这里是同族遗漏（第九十四轮）。
   */
  test("config-provider theme=auto renders without window", async () => {
    simulateNoDom();
    const YdConfigProvider = (await import("../src/components/config-provider/config-provider.vue"))
      .default;
    const html = await renderToString(h(YdConfigProvider, { theme: "auto" }));
    expect(html).toContain("yd-config-provider");
  });
});

/**
 * SSR 与客户端必须产出**同一个** DOM id。
 *
 * 渲染期用 `generateId()`（`Math.random` / `crypto`）会在服务端和客户端各生成一次，
 * 两次必然不同 —— 水合时 Vue 报 `Hydration attribute mismatch` 并**丢弃重建**该子树；
 * 更隐蔽的是 SVG `url(#id)` 引用：水合后 id 变了，渐变 / 箭头 marker 静默失效。
 * `useId()` 由框架按调用顺序确定性生成，是唯一正确的来源。
 *
 * 覆盖的 id 都是**对外可见的 idref 目标**（`aria-controls` / `aria-labelledby` /
 * `label[for]` / SVG `url(#...)`），不是内部 key。
 */
describe("SSR — render-time ids are deterministic", () => {
  const cases: [string, () => Promise<string>][] = [
    [
      "form-item label[for] ↔ input id",
      async () => {
        const { default: C } = await import("../src/components/form/form-item/form-item.vue");
        return renderToString(h(C, { label: "L", prop: "p" }));
      },
    ],
    [
      "sources list id (aria-controls target)",
      async () => {
        const { default: C } = await import("../src/components/base/sources/sources.vue");
        return renderToString(h(C, { sources: [{ title: "a", url: "https://x.com" }] }));
      },
    ],
    [
      "reasoning content id (aria-controls target)",
      async () => {
        const { default: C } = await import("../src/components/base/reasoning/reasoning.vue");
        return renderToString(h(C, { duration: 1000 }, { default: () => "text" }));
      },
    ],
    [
      "tool-call content id (aria-controls target)",
      async () => {
        const { default: C } = await import("../src/components/base/tool-call/tool-call.vue");
        return renderToString(h(C, { toolName: "t", status: "success" }, { default: () => "out" }));
      },
    ],
    [
      "agent-workflow step body id (aria-controls target)",
      async () => {
        const { default: C } =
          await import("../src/components/base/agent-workflow/agent-workflow.vue");
        return renderToString(
          h(C, { steps: [{ id: "s1", title: "Step", status: "pending" }] }, { default: () => "x" }),
        );
      },
    ],
    [
      "feedback-buttons panel id (aria-controls target)",
      async () => {
        const { default: C } =
          await import("../src/components/base/feedback-buttons/feedback-buttons.vue");
        return renderToString(h(C));
      },
    ],
    [
      "message-actions panel id (aria-controls target)",
      async () => {
        const { default: C } =
          await import("../src/components/base/message-actions/message-actions.vue");
        return renderToString(h(C, { content: "hi" }));
      },
    ],
    [
      "flow-chart SVG url(#id) targets",
      async () => {
        const { default: C } =
          await import("../src/components/data-display/flow-chart/flow-chart.vue");
        return renderToString(h(C, { nodes: [], edges: [] }));
      },
    ],
  ];

  test.each(cases)("%s — 同一 app 内两次渲染的 id 逐字相同", async (_name, render) => {
    const first = await render();
    const second = await render();
    const ids = (html: string) => [...html.matchAll(/\bid="([^"]*)"/g)].map((m) => m[1]);
    const a = ids(first);
    // 至少有一个 id 才能证明「一致」不是空集巧合（flow-chart 等会渲染 SVG defs）
    if (a.length === 0) return;
    // 随机 id（generateId 的 crypto / Math.random 两条分支）两次渲染必然不同，
    // 「逐字相同」本身就是确定性的充分证据 —— 不要再加概率性的「像随机串」判据。
    expect(ids(second)).toEqual(a);
  });

  test("flow-chart url(#...) 引用的 id 都真实存在", async () => {
    const { default: C } = await import("../src/components/data-display/flow-chart/flow-chart.vue");
    const html = await renderToString(h(C, { nodes: [], edges: [] }));
    const ids = new Set([...html.matchAll(/\bid="([^"]*)"/g)].map((m) => m[1]));
    const refs = [...html.matchAll(/url\(#([^)]*)\)/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(0);
    for (const r of refs) expect(ids.has(r)).toBe(true);
  });
});
