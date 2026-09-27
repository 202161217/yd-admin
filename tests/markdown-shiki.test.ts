/**
 * R7d — YdMarkdown / YdStreamingMarkdown 的 highlighter prop（shiki 懒加载适配层）。
 * 走真实 shiki（optional peer，仓库 devDependencies 已装）。happy-dom 环境边界
 * （首元素剥壳/属性不严格执行）下断言只取水合 DOM 上稳定性质；真浏览器验证批收口视觉与消毒。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";
import YdStreamingMarkdown from "../src/components/base/streaming-markdown/streaming-markdown.vue";

vi.mock("highlight.js", () => ({
  default: {
    getLanguage: (lang: string) => lang === "ts",
    highlight: (code: string, opts: { language: string }) => ({
      value: `<span class="tok">${opts.language}</span>${code}`,
    }),
    highlightAuto: () => ({ value: "", relevance: 0 }),
  },
}));
vi.mock("highlight.js/lib/common", () => ({
  default: {
    getLanguage: (lang: string) => lang === "ts",
    highlight: (code: string, opts: { language: string }) => ({
      value: `<span class="tok">${opts.language}</span>${code}`,
    }),
    highlightAuto: () => ({ value: "", relevance: 0 }),
  },
}));
vi.mock("highlight.js/styles/github-dark.css", () => ({}));

/**
 * 轮询等待条件成立。
 *
 * 每轮 `flushPromises` + `$nextTick`：shiki 是**动态 import**（optional peer，冷启动
 * 要加载 core/engine/theme），只推 nextTick 动不了 import 的 promise 链。
 * 超时**抛带上下文的错误**，而不是静默 return —— 否则失败现场只剩「DOM 断言不符」。
 *
 * 默认 60s：shiki 冷启动 + mermaid 动态 import 在并发下可顶破 30s（见本文件多处
 * 的显式 60s 放宽），统一取 60s。
 */
async function waitFor(
  wrapper: { vm: { $nextTick(): Promise<void> } },
  pred: () => boolean,
  label = "渲染条件",
  timeout = 60000,
) {
  const start = Date.now();
  for (;;) {
    if (pred()) return;
    if (Date.now() - start > timeout) {
      throw new Error(`等待超时（${timeout}ms）：${label} 未达成`);
    }
    await new Promise<void>((r) => setTimeout(r, 50));
    await flushPromises();
    await wrapper.vm.$nextTick();
    await flushPromises();
  }
}

// 冷启动预热：首轮加载触发 shiki core/engine/theme 动态 import 与 wasm-free 引擎
// 初始化，全量并发下可达数秒（markdown-math 同款策略）
{
  const warm = mount(YdMarkdown, {
    props: { modelValue: "```js\nconst w = 1;\n```", highlighter: "shiki" },
    global: { stubs: { teleport: true } },
  });
  await waitFor(warm, () => warm.find(".yd-shiki--done").exists(), "shiki 冷启动预热完成");
  warm.unmount();
}

async function renderMd(modelValue: string, extra: Record<string, unknown> = {}) {
  const wrapper = mount(YdMarkdown, {
    props: { modelValue, ...extra },
    global: { stubs: { teleport: true } },
  });
  await waitFor(
    wrapper,
    () => wrapper.find(".yd-markdown__content").element.textContent!.trim() !== "",
    "markdown 内容非空",
  );
  return wrapper;
}

describe("YdMarkdown — highlighter prop", () => {
  // 本 describe 首个用例在容器预热块（上方 IIFE）之后仍承担首个真实渲染断言：
  // 全量并发下 shiki 动态 import + JS regex 引擎初始化可顶破默认超时（与 demo-apps /
  // branch-push-11 同类装载抖动），显式放宽；后续用例共享已初始化的引擎。
  // 30s 仍不够：实测有一轮全量跑时整机比平时慢一倍（vitest 报的 environment 累计
  // 2284s vs 1090s），本用例顶破 30s，故提到 60s。
  test("默认 hljs：ts 围栏走 hljs mock 输出，不产生 shiki 占位", async () => {
    const wrapper = await renderMd("```ts\nconst a = 1;\n```");
    expect(wrapper.find(".yd-markdown__content").html()).toContain('<span class="tok">');
    expect(wrapper.find(".yd-shiki").exists()).toBe(false);
    wrapper.unmount();
  }, 60000);

  test("shiki：占位水合为高亮产物（done 标记 + --shiki 变量）", async () => {
    const wrapper = await renderMd("```ts\nconst a = 1;\nlet b = 2;\n```", {
      highlighter: "shiki",
    });
    const mark = wrapper.find(".yd-shiki");
    expect(mark.exists()).toBe(true);
    await waitFor(
      wrapper,
      () => mark.find(".yd-shiki--done").exists() || mark.html().includes("--shiki-light:"),
      "shiki 占位水合出高亮产物",
    );
    expect(mark.html()).toContain("--shiki-light:");
    // 回退 code 已被产物替换（token 化后 shiki-src 消失）
    expect(mark.find(".shiki-src").exists()).toBe(false);
    wrapper.unmount();
  });

  test("shiki + highlight=false：不产占位，走 escaped 纯文本", async () => {
    const wrapper = await renderMd("```ts\nconst a = 1;\n```", {
      highlighter: "shiki",
      highlight: false,
    });
    expect(wrapper.find(".yd-shiki").exists()).toBe(false);
    expect(wrapper.find(".yd-markdown__content").html()).toContain("const a = 1;");
    wrapper.unmount();
  });

  // 本用例会触发 mermaid 的**动态 import + 首次渲染**，是全套件最重的一步之一：
  // 单跑约 0.3s，但两个 markdown 文件同时动态 import mermaid 时实测到 13.7s。
  // 全局默认 30s 在这种叠加下余量不足，显式放宽到 60s。
  test("shiki 模式下 mermaid 围栏仍走图表通道（不被占位截胡）", async () => {
    const wrapper = await renderMd("概述\n\n```mermaid\ngraph TD; A-->B\n```", {
      highlighter: "shiki",
    });
    expect(wrapper.find(".yd-md-mermaid").exists()).toBe(true);
    expect(wrapper.find(".yd-shiki").exists()).toBe(false);
    wrapper.unmount();
  }, 60000);
});

describe("YdStreamingMarkdown — highlighter prop", () => {
  // 本用例是文件里首个挂载 YdStreamingMarkdown 的用例，要承担该 .vue 的编译/transform
  // 开销（单跑约 3s），并发全量下会顶破默认超时（与 demo-apps / branch-push-11
  // 同类装载抖动），显式放宽。30s 在「整机比平时慢一倍」的那轮全量跑里仍被顶破，提到 60s。
  test("默认 hljs：final 渲染走 hljs mock，无 shiki 占位", async () => {
    const wrapper = mount(YdStreamingMarkdown, {
      props: { content: "```ts\nconst a = 1;\n```", final: true, debounceInterval: 0 },
    });
    await waitFor(
      wrapper,
      () => wrapper.html().includes('<span class="tok">'),
      "streaming markdown 走 hljs mock 输出",
    );
    expect(wrapper.html().includes('<span class="tok">')).toBe(true);
    wrapper.unmount();
  }, 60000);

  test("流式期纯文本：未闭合代码块不产 shiki 占位", async () => {
    const wrapper = mount(YdStreamingMarkdown, {
      props: {
        content: "```js\nconst a =",
        streaming: true,
        final: false,
        debounceInterval: 0,
        highlighter: "shiki",
      },
    });
    await waitFor(
      wrapper,
      () => wrapper.find(".yd-streaming-markdown__content").element.textContent!.trim() !== "",
      "streaming 内容非空",
    );
    expect(wrapper.find(".yd-shiki").exists()).toBe(false);
    wrapper.unmount();
  });

  test("final + shiki：闭合围栏水合为高亮产物", async () => {
    const wrapper = mount(YdStreamingMarkdown, {
      props: {
        content: "```js\nconst a = 1;\n```\n",
        final: true,
        debounceInterval: 0,
        highlighter: "shiki",
      },
    });
    await waitFor(
      wrapper,
      () => {
        const mark = wrapper.find(".yd-shiki");
        return mark.exists() && mark.html().includes("--shiki-light:");
      },
      "final + shiki 水合出高亮产物",
    );
    expect(wrapper.find(".yd-shiki").html()).toContain("--shiki-light:");
    wrapper.unmount();
  });

  test("getRenderedHtml 契约：shiki 模式仍返回块 HTML（含占位结构，不含水合产物异步性破坏）", async () => {
    const wrapper = mount(YdStreamingMarkdown, {
      props: {
        content: "```js\nconst a = 1;\n```\n",
        final: true,
        debounceInterval: 0,
        highlighter: "shiki",
      },
    });
    await waitFor(
      wrapper,
      () => wrapper.find(".yd-shiki").exists(),
      "shiki 占位出现（供 getRenderedHtml 契约断言）",
    );
    const html = (wrapper.vm as unknown as { getRenderedHtml(): string }).getRenderedHtml();
    expect(html).toContain("yd-shiki");
    // 水合完成后块 html 仍是占位串（产物只活在 DOM，导出文本稳定为代码原文）
    expect(html).toContain("const a = 1;");
    wrapper.unmount();
  });
});
