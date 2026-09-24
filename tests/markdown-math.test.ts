/**
 * R8 KaTeX — 组件集成：math prop 默认关保持字面文本，开启后占位 → 真 katex 水合。
 * 安全用例为 markdown-security 风格：恶意 tex 只进占位转义文本与水合后的
 * katex 错误回退，不产 HTML 载荷（真浏览器消毒验证见主计划落地说明）。
 * 注意 happy-dom DOMPurify 会脱掉片段首个元素壳（同 math-render.test.ts 头注），
 * 行内水合断言用稳定的内层 .katex-html 类名。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";
import YdStreamingMarkdown from "../src/components/base/streaming-markdown/streaming-markdown.vue";

// hljs 与数学用例无关，挡掉保持全量并发下套件稳定（同 markdown-security 惯例）
vi.mock("highlight.js", () => ({
  default: {
    getLanguage: () => null,
    highlight: () => ({ value: "" }),
    highlightAuto: () => ({ value: "", relevance: 0 }),
  },
}));
vi.mock("highlight.js/lib/common", () => ({
  default: {
    getLanguage: () => null,
    highlight: () => ({ value: "" }),
    highlightAuto: () => ({ value: "", relevance: 0 }),
  },
}));
vi.mock("highlight.js/styles/github-dark.css", () => ({}));

async function settle(ms = 350): Promise<void> {
  await new Promise<void>((r) => setTimeout(r, ms));
  await flushPromises();
  await nextTick();
  await flushPromises();
}

// 真 katex 在水合时才动态 import（含 css），首轮耗时不定：轮询直到条件成立
async function waitFor(pred: () => boolean, timeout = 8000): Promise<void> {
  const start = Date.now();
  for (;;) {
    if (pred()) return;
    if (Date.now() - start > timeout) throw new Error("math hydration timeout");
    await new Promise<void>((r) => setTimeout(r, 50));
    await flushPromises();
  }
}

// 预热：两个组件各挂一次 math 用例，令 marked 模块解析落地、
// katexPromise（math-render 模块级单例）首次加载完成
{
  const warmMd = mount(YdMarkdown, {
    props: { modelValue: "warm $x^2$", math: true },
    global: { stubs: { teleport: true } },
  });
  await settle(400);
  await waitFor(() => warmMd.find(".katex-html").exists());
  warmMd.unmount();

  const warmStream = mount(YdStreamingMarkdown, {
    props: { content: "warm $x^2$\n", final: true, debounceInterval: 0, math: true },
  });
  await settle(50);
  await waitFor(() => warmStream.find(".katex-html").exists());
  warmStream.unmount();
}

function mountMd(modelValue: string, extra: Record<string, unknown> = {}) {
  return mount(YdMarkdown, {
    props: { modelValue, ...extra },
    global: { stubs: { teleport: true } },
  });
}

describe("YdMarkdown — math prop 集成", () => {
  test("默认关：$x^2$ 保持字面文本，不产占位", async () => {
    const wrapper = mountMd("能量 $x^2$ 守恒");
    await settle();
    const html = wrapper.find(".yd-markdown__content").html();
    expect(html).toContain("$x^2$");
    expect(html).not.toContain("yd-md-math");
    wrapper.unmount();
  });

  test("开启后行内占位水合为 katex 渲染结果", async () => {
    const wrapper = mountMd("能量 $E=mc^2$ 守恒", { math: true });
    await settle();
    await waitFor(() => wrapper.find(".yd-md-math .katex-html").exists());
    expect(wrapper.find(".yd-md-math").attributes("data-yd-math-done")).toBe("1");
    wrapper.unmount();
  });

  test("块级 $$..$$ 水合为 display 模式", async () => {
    const wrapper = mountMd("推导\n\n$$\n\\frac{a}{b}\n$$", { math: true });
    await settle();
    await waitFor(() => wrapper.find(".yd-md-math--display .katex").exists());
    wrapper.unmount();
  });

  test("恶意 tex 载荷：占位转义、水合后仍无 HTML 标签", async () => {
    const wrapper = mountMd("$<img src=x onerror=alert(1)>$", { math: true });
    await settle();
    await waitFor(() => wrapper.find(".yd-md-math").attributes("data-yd-math-done") === "1");
    await settle(50);
    const html = wrapper.find(".yd-markdown__content").html();
    expect(html).not.toContain("<img");
    expect(html).not.toContain("onerror");
    wrapper.unmount();
  });
});

describe("YdStreamingMarkdown — math prop 集成", () => {
  test("默认关：$x^2$ 保持字面文本", async () => {
    const wrapper = mount(YdStreamingMarkdown, {
      props: { content: "能量 $x^2$ 守恒\n", final: true, debounceInterval: 0 },
    });
    await settle();
    const html = wrapper.find(".yd-streaming-markdown").html();
    expect(html).toContain("$x^2$");
    expect(html).not.toContain("yd-md-math");
    wrapper.unmount();
  });

  test("开启后 final 内容水合为 katex", async () => {
    const wrapper = mount(YdStreamingMarkdown, {
      props: { content: "能量 $E=mc^2$ 守恒\n", final: true, debounceInterval: 0, math: true },
    });
    await settle();
    await waitFor(() => wrapper.find(".yd-md-math .katex-html").exists());
    wrapper.unmount();
  });

  test("流式未闭合定界符不产占位（半截保持字面文本）", async () => {
    const wrapper = mount(YdStreamingMarkdown, {
      props: { content: "$$\\alpha + ", streaming: true, debounceInterval: 0, math: true },
    });
    await settle();
    const html = wrapper.find(".yd-streaming-markdown").html();
    expect(html).toContain("$$");
    expect(html).not.toContain("yd-md-math");
    wrapper.unmount();
  });
});
