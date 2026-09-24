/**
 * R8 围栏 mermaid 自动接管 — StreamingMarkdown 块级接管与 Markdown 占位渲染。
 * mermaid 组件以 stub 替代，避免测试内真实动态 import mermaid（体积/超时风险）。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { h, defineComponent } from "vue";
import YdStreamingMarkdown from "../src/components/base/streaming-markdown/streaming-markdown.vue";

// highlight.js 精简 mock：接管断言与高亮无关，避免全量并发下大包 import 超时
// （streaming-markdown 用 lib/common，markdown 用完整包，两处都挡掉）
vi.mock("highlight.js/lib/common", () => ({
  default: {
    getLanguage: () => null,
    highlight: () => ({ value: "" }),
    highlightAuto: () => ({ value: "", relevance: 0 }),
  },
}));
vi.mock("highlight.js", () => ({
  default: {
    getLanguage: () => null,
    highlight: () => ({ value: "" }),
    highlightAuto: () => ({ value: "", relevance: 0 }),
  },
}));
vi.mock("highlight.js/styles/github-dark.css", () => ({}));

// 水合路径 mock：renderMermaidSvgCached 会动态 import 真实 mermaid（大包/超时风险），
// 此处仅替换该函数，extractMermaidFence / sanitizeMermaidSvg 保持真实
vi.mock("../src/utils/mermaid-render.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/utils/mermaid-render.js")>();
  return {
    ...actual,
    renderMermaidSvgCached: () => Promise.reject(new Error("blocked in test")),
  };
});

const MermaidStub = defineComponent({
  name: "YdMermaid",
  props: { code: { type: String, required: true } },
  setup: (props) => () => h("div", { class: "mermaid-stub", "data-code": props.code }),
});

async function settle() {
  await flushPromises();
  await new Promise<void>((r) => setTimeout(r, 0));
  await flushPromises();
}

// 预热：首次挂载会异步 import 真实 marked（模块解析在全量并发下可达数百 ms），
// 令 depsCache/importCache 先落地，后续用例的 settle 才可靠（同 markdown-security 做法）
{
  const warm = mount(YdStreamingMarkdown, {
    props: { content: "warmup\n", streaming: true, debounceInterval: 0 },
    global: { stubs: { YdMermaid: MermaidStub } },
  });
  await new Promise<void>((r) => setTimeout(r, 400));
  await flushPromises();
  warm.unmount();
}

function mountStreaming(content: string, extra: Record<string, unknown> = {}) {
  return mount(YdStreamingMarkdown, {
    props: { content, streaming: true, debounceInterval: 0, ...extra },
    global: { stubs: { YdMermaid: MermaidStub } },
  });
}

describe("StreamingMarkdown mermaid 接管", () => {
  test("闭合的 mermaid 围栏块渲染为 YdMermaid，code 为围栏内容", async () => {
    const wrapper = mountStreaming("介绍段落\n\n```mermaid\ngraph TD; A-->B\n```\n");
    await settle();
    const stub = wrapper.findComponent(MermaidStub);
    expect(stub.exists()).toBe(true);
    expect(stub.attributes("data-code")).toBe("graph TD; A-->B");
  });

  test("闭合围栏无尾换行且未 finalize 时不接管（半行不提交起点）", async () => {
    const wrapper = mountStreaming("```mermaid\ngraph TD; A-->B\n```");
    await settle();
    expect(wrapper.findComponent(MermaidStub).exists()).toBe(false);
  });

  test("final 态对 EOF 无换行的闭合围栏补虚拟换行并接管", async () => {
    const wrapper = mountStreaming("```mermaid\ngraph TD; A-->B\n```", { final: true });
    await settle();
    const stub = wrapper.findComponent(MermaidStub);
    expect(stub.exists()).toBe(true);
    expect(stub.attributes("data-code")).toBe("graph TD; A-->B");
  });

  test("未闭合围栏在流式期保持代码块，不接管", async () => {
    const wrapper = mountStreaming("```mermaid\ngraph TD; A-->");
    await settle();
    expect(wrapper.findComponent(MermaidStub).exists()).toBe(false);
    expect(wrapper.text()).toContain("graph TD;");
  });

  test("闭合后流式追加：下一段未提交前不接管（防闪烁），提交后稳定接管", async () => {
    const wrapper = mountStreaming("```mermaid\ngraph LR\n```\n");
    await settle();
    expect(wrapper.findComponent(MermaidStub).exists()).toBe(true);
    // 追加的段落尚无换行（未提交），块文本含半行 → 保持代码块整体渲染，避免半行消失
    await wrapper.setProps({ content: "```mermaid\ngraph LR\n```\n\n普通段落继续" });
    await settle();
    expect(wrapper.findAllComponents(MermaidStub).length).toBe(0);
    expect(wrapper.text()).toContain("普通段落继续");
    // 段落提交后，mermaid 块文本回到围栏自闭合形态 → 恢复接管
    await wrapper.setProps({ content: "```mermaid\ngraph LR\n```\n\n普通段落继续\n" });
    await settle();
    const stubs = wrapper.findAllComponents(MermaidStub);
    expect(stubs.length).toBe(1);
    expect(stubs[0]!.attributes("data-code")).toBe("graph LR");
  });

  test("非 mermaid 围栏不接管", async () => {
    const wrapper = mountStreaming("```ts\nconst a = 1;\n```");
    await settle();
    expect(wrapper.findComponent(MermaidStub).exists()).toBe(false);
  });

  test("mermaid 块的 getRenderedHtml 保留代码块原文（复制/导出契约不变）", async () => {
    const wrapper = mountStreaming("```mermaid\ngraph TD; A-->B\n```", { final: true });
    await settle();
    const vm = wrapper.vm as unknown as { getRenderedHtml: () => string };
    expect(wrapper.findComponent(MermaidStub).exists()).toBe(true);
    // html 经 sanitize 序列化，`>` 转义为 `&gt;`，断言转义前安全子串
    expect(vm.getRenderedHtml()).toContain("graph TD;");
  });

  test("波浪线围栏与多块混排", async () => {
    const wrapper = mountStreaming("~~~mermaid\nx\n~~~\n\n文字\n\n~~~mermaid\ny\n~~~\n");
    await settle();
    const stubs = wrapper.findAllComponents(MermaidStub);
    expect(stubs.length).toBe(2);
    expect(stubs.map((s) => s.attributes("data-code"))).toEqual(["x", "y"]);
  });
});

describe("Markdown mermaid 占位（YdMarkdown）", () => {
  test("mermaid 围栏产出 .yd-md-mermaid 占位并保留代码块回退（水合代码从 <code> 读回）", async () => {
    // 前置段落：避免 happy-dom 把孤立顶层 div 拆包（环境失真，真浏览器无此问题）
    const YdMarkdown = (await import("../src/components/base/markdown/markdown.vue")).default;
    const wrapper = mount(YdMarkdown, {
      props: { modelValue: "概述\n\n```mermaid\ngraph TD; A-->B\n```" },
      global: { stubs: { teleport: true } },
    });
    await new Promise<void>((r) => setTimeout(r, 400));
    await flushPromises();
    const placeholder = wrapper.find(".yd-md-mermaid");
    expect(placeholder.exists()).toBe(true);
    // 水合契约改为读回退 <code> 的 textContent（属性通道被 SAFE_FOR_XML 剥除）；
    // 本套件 renderMermaidSvgCached 被 mock 为失败 → 停在代码块回退形态
    const code = placeholder.element.querySelector("code");
    expect(code?.textContent).toContain("graph TD;");
    wrapper.unmount();
  });
});
