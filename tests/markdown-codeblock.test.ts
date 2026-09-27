/**
 * R7c — YdMarkdown 的 highlight prop 缺陷修复与 codeBlock 接管（YdCodeBlock 挂载）。
 * highlight.js mock 成可辨识输出，用于断言 highlight=false 时确实跳过引擎。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

vi.mock("highlight.js", () => ({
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
 * 每轮都 `flushPromises` + `$nextTick`：marked 是**动态 import**，只推 nextTick
 * 动不了 import 的 promise 链。超时**抛带上下文的错误**，而不是静默 return ——
 * 否则失败现场只剩「DOM 断言不符」，看不出真实原因是等超时。
 *
 * 默认 60s：本文件多条用例要触发 markdown 首次渲染 / mermaid 动态 import，
 * 单跑就要数秒，全量并发下（多个 markdown 文件同时 import mermaid）实测到十数秒，
 * 与文件内既有 mermaid 用例的 60s 显式放宽保持一致。
 *
 * @param label 超时信息里的人读描述（例如「codeBlock 挂载为 2 个」）
 */
async function waitForRender(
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

async function renderMd(modelValue: string, extra: Record<string, unknown> = {}) {
  const wrapper = mount(YdMarkdown, {
    props: { modelValue, ...extra },
    global: { stubs: { teleport: true } },
  });
  // 组件 150ms 渲染防抖 + marked 异步 import（全量并发下模块解析可达数秒）：
  // 轮直到内容非空，替代旧的固定 350ms 等待（R8-KaTeX 批全量跑暴露的时序脆弱）
  await waitForRender(
    wrapper,
    () => wrapper.find(".yd-markdown__content").element.textContent!.trim() !== "",
    "markdown 内容非空",
  );
  return wrapper;
}

describe("YdMarkdown — highlight prop（声明未读取缺陷修复）", () => {
  test("默认 highlight=true：ts 围栏走 hljs 标记输出", async () => {
    const wrapper = await renderMd("概述\n\n```ts\nconst a = 1;\n```");
    expect(wrapper.find(".yd-markdown__content").html()).toContain('<span class="tok">');
    wrapper.unmount();
  });

  test("highlight=false：跳过 hljs，输出转义纯文本", async () => {
    const wrapper = await renderMd("概述\n\n```ts\nconst a = 1;\n```", { highlight: false });
    const html = wrapper.find(".yd-markdown__content").html();
    expect(html).not.toContain('<span class="tok">');
    expect(html).toContain("const a = 1;");
    wrapper.unmount();
  });
});

describe("YdMarkdown — codeBlock 接管为 YdCodeBlock", () => {
  test("默认关：保持原 hljs-pre HTML 输出，不挂载组件", async () => {
    const wrapper = await renderMd("概述\n\n```ts\nconst a = 1;\n```");
    expect(wrapper.find(".hljs-pre").exists()).toBe(true);
    expect(wrapper.find(".yd-md-code").exists()).toBe(false);
    expect(wrapper.find(".yd-code-block").exists()).toBe(false);
    wrapper.unmount();
  });

  test("开启后占位被挂载为 YdCodeBlock（带行号，语言与代码读回正确）", async () => {
    const wrapper = await renderMd("概述\n\n```ts\nconst a = 1;\nlet b = 2;\n```", {
      codeBlock: true,
    });
    expect(wrapper.find(".yd-md-code").exists()).toBe(true);
    const block = wrapper.find(".yd-code-block");
    expect(block.exists()).toBe(true);
    expect(block.find(".yd-code-block__language").text()).toBe("ts");
    expect(block.findAll(".yd-code-block__line-number")).toHaveLength(2);
    expect(block.find(".yd-code-block__code").text()).toContain("const a = 1;");
    wrapper.unmount();
  });

  test("内容变更后重新挂载：实例数与围栏数一致（旧挂载已随 HTML 提交前卸载）", async () => {
    const wrapper = await renderMd("概述\n\n```ts\nconst a = 1;\n```", { codeBlock: true });
    expect(wrapper.findAll(".yd-code-block")).toHaveLength(1);

    await wrapper.setProps({
      modelValue: "概述\n\n```ts\nlet b = 2;\n```\n\n```ts\nlet c = 3;\n```",
    });
    await waitForRender(
      wrapper,
      () => wrapper.findAll(".yd-code-block").length === 2,
      "重新挂载后 codeBlock 实例数为 2",
    );
    expect(wrapper.findAll(".yd-code-block")).toHaveLength(2);
    wrapper.unmount();
  });

  // 本用例会触发 mermaid 的**动态 import + 首次渲染**，是本套件里最重的一步：
  // 单跑（独占机器）约 0.3s，但全量并发下曾实测到 14.7s（同一时刻另有一个
  // markdown 文件也在动态 import mermaid）。全局默认 30s 的余量在这种情况下不够，
  // 显式放宽到 60s（与 non-vue-functions 的 plugin barrel 导入同类处置）。
  test("mermaid 围栏不受 codeBlock 接管影响（走图表水合/代码回退通道）", async () => {
    const wrapper = await renderMd("概述\n\n```mermaid\ngraph TD; A-->B\n```", {
      codeBlock: true,
    });
    expect(wrapper.find(".yd-md-mermaid").exists()).toBe(true);
    expect(wrapper.find(".yd-md-code").exists()).toBe(false);
    wrapper.unmount();
  }, 60000);
});
