/**
 * R7c — YdMarkdown 的 highlight prop 缺陷修复与 codeBlock 接管（YdCodeBlock 挂载）。
 * 2026-10 引擎切换：高亮统一走 shiki 占位 → 水合，断言基于 `.yd-shiki` 占位结构
 * 与 `--shiki-*` 变量产物（走真实 shiki，不 mock 引擎）。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

/**
 * 轮询等待条件成立。
 *
 * 每轮都 `flushPromises` + `$nextTick`：marked / shiki 都是**动态 import**，只推
 * nextTick 动不了 import 的 promise 链。超时**抛带上下文的错误**，而不是静默
 * return —— 否则失败现场只剩「DOM 断言不符」，看不出真实原因是等超时。
 *
 * 默认 60s：本文件多条用例要触发 markdown 首次渲染 / shiki / mermaid 动态 import，
 * 单跑就要数秒，全量并发下（多个 markdown 文件同时 import）实测到十数秒，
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
  test("默认 highlight=true：ts 围栏产 shiki 占位", async () => {
    const wrapper = await renderMd("概述\n\n```ts\nconst a = 1;\n```");
    expect(wrapper.find(".yd-shiki").exists()).toBe(true);
    expect(wrapper.find(".hljs-pre").exists()).toBe(true);
    wrapper.unmount();
  });

  test("highlight=false：跳过高亮，输出转义纯文本", async () => {
    const wrapper = await renderMd("概述\n\n```ts\nconst a = 1;\n```", { highlight: false });
    const html = wrapper.find(".yd-markdown__content").html();
    expect(wrapper.find(".yd-shiki").exists()).toBe(false);
    expect(html).toContain("const a = 1;");
    wrapper.unmount();
  });

  /**
   * ⚠️ 同一实例内切换 highlight 必须生效。
   *
   * 为什么单列一条：`ensureDeps()` 会把**按首次渲染时的 props 构造好的 renderer**
   * 缓存进实例级的 `depsCache`，且**永不清除**。于是同一实例上把
   * `highlight: true` 改成 `false` 后，重渲染仍复用旧 renderer → 高亮不消失。
   * 这属于「prop 声明了、改了却不生效」的静默缺陷（与 R7c 修的
   * 「highlight prop 声明未读取」同源，只是那次修的是「首次渲染」，这条管「变更」）。
   *
   * `shikiPlaceholder` 是同步纯函数、产出 `.yd-shiki` 占位，因此断言
   * 「占位出现 / 消失」不需要等真实水合完成，测试成本低。
   */
  test("同一实例内 highlight 由 true 改 false：占位必须消失（renderer 缓存需随 props 失效）", async () => {
    const wrapper = await renderMd("概述\n\n```ts\nconst a = 1;\n```", { highlight: true });
    expect(wrapper.find(".yd-shiki").exists()).toBe(true);

    await wrapper.setProps({ highlight: false });
    await waitForRender(
      wrapper,
      () => !wrapper.find(".yd-shiki").exists(),
      "切换 highlight=false 后 shiki 占位消失",
    );
    const html = wrapper.find(".yd-markdown__content").html();
    expect(wrapper.find(".yd-shiki").exists()).toBe(false);
    expect(html).toContain("const a = 1;");
    wrapper.unmount();
  });

  /**
   * 同一实例内切换 codeBlock 也必须生效（depsCache 失效 watch 的第二条源；
   * 引擎切换前的第二条源 `highlighter` 已随 prop 移除，本用例顶上等价覆盖）。
   */
  test("同一实例内 codeBlock 由开改关：YdCodeBlock 卸载，回到占位 HTML 输出", async () => {
    const wrapper = await renderMd("概述\n\n```ts\nconst a = 1;\n```", { codeBlock: true });
    expect(wrapper.find(".yd-code-block").exists()).toBe(true);

    await wrapper.setProps({ codeBlock: false });
    await waitForRender(
      wrapper,
      () => !wrapper.find(".yd-code-block").exists(),
      "切换 codeBlock=false 后 YdCodeBlock 卸载",
    );
    expect(wrapper.find(".yd-code-block").exists()).toBe(false);
    expect(wrapper.find(".hljs-pre").exists()).toBe(true);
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
    // YdCodeBlock 自身高亮走 shiki（异步）：等 highlight 容器出现后断言代码文本
    await waitForRender(
      wrapper,
      () => block.find(".yd-code-block__highlight").exists(),
      "YdCodeBlock shiki 高亮容器出现",
    );
    expect(block.find(".yd-code-block__highlight").text()).toContain("const a = 1;");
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
