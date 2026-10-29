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

  /**
   * 块级增量（P2）的核心不变量：**未变化块里的组件实例必须原地保留**。
   *
   * 为什么单列一条：这条曾在实现里真实翻车 —— `codeMounts` 按 DOM 属性
   * （`data-yd-block-key`，即 `domKey`）记账，而渲染前对账却拿长缓存键 `key`
   * 去比对，两边永远不等，于是每帧把所有实例判成「已消失」→ 全部卸载重挂。
   * 表现为「看起来一切正常」（DOM 结构一样、既有测试全绿），只有实例身份丢了：
   * 真机实测 `keptIdentity` 0/5、单次输入 22 条 mutation 记录。
   *
   * 判据必须是**同一个 DOM 节点**，不能是「重建后长得一样」。
   */
  test("未变化块里的 YdCodeBlock 实例在内容变更后原地保留（不重建）", async () => {
    const doc = [
      "开头段落",
      "```ts",
      "const a = 1;",
      "```",
      "中间段落",
      "```ts",
      "const b = 2;",
      "```",
      "末尾段落",
    ].join("\n\n");
    const wrapper = await renderMd(doc, { codeBlock: true });
    await waitForRender(
      wrapper,
      () => wrapper.findAll(".yd-code-block").length === 2,
      "首轮两个 codeBlock 已挂载",
    );

    const before = wrapper.findAll(".yd-code-block").map((w) => w.element);
    expect(before).toHaveLength(2);

    // 只改末尾段落：两个代码块所在的块 key 都没变
    await wrapper.setProps({ modelValue: doc.replace("末尾段落", "末尾段落（已改）") });
    await waitForRender(wrapper, () => wrapper.text().includes("已改"), "末尾改动已渲染");

    const after = wrapper.findAll(".yd-code-block").map((w) => w.element);
    expect(after).toHaveLength(2);
    // 身份断言：必须是同一批 DOM 节点，而不是「重建出等价的节点」
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toBe(before[1]);
    wrapper.unmount();
  });

  /**
   * 块模式 → 退回模式（块数超限）的切换路径：挂载账必须先清再重挂。
   *
   * 触发方式：`buildMarkdownBlocks` 的 maxBlocks 默认 2000，用 2001 个段落越限，
   * 使组件进入整篇 `v-html` 退回分支。缺陷形态：退回路径若不清 `codeMounts`，
   * 第一次退回时以空 key（""）重新记账看似正常，但**第二次**退回渲染时
   * `codeMounts.has("")` 跳过重挂，而 v-html 已把旧 DOM 整棵替换 ——
   * 代码块直接从页面上消失（且旧实例作用域泄漏）。
   * 所以这里连续两次退回内容变更，两次都断言组件存在。
   */
  test("块模式切到退回模式后，连续两次内容变更都保持 YdCodeBlock 挂载", async () => {
    // 首轮：块模式 + 一个代码块
    const wrapper = await renderMd("概述\n\n```ts\nconst a = 1;\n```", { codeBlock: true });
    expect(wrapper.findAll(".yd-code-block")).toHaveLength(1);

    // 越过 2000 块护栏 → 退回整篇渲染；文档里保留一个围栏
    // 围栏不能放在文档开头：happy-dom 的消毒会剥掉**第一个顶层元素**的壳
    // （整篇消毒路径同样受影响，见 src/utils/sanitize-html.ts 头注），
    // 与既有用例一致 —— 前面先放一个段落。
    const huge =
      "概述\n\n```ts\nconst first = 1;\n```\n\n" +
      Array.from({ length: 2001 }, (_, i) => `段落 ${i}`).join("\n\n");
    await wrapper.setProps({ modelValue: huge });
    await waitForRender(
      wrapper,
      () => wrapper.findAll(".yd-code-block").length === 1 && wrapper.text().includes("段落 2000"),
      "退回模式下代码块已挂载",
    );
    expect(wrapper.findAll(".yd-code-block")).toHaveLength(1);

    // 第二次退回内容变更：清账修复后必须重新挂载（不清账则此处消失）
    const huge2 = huge.replace("const first = 1;", "const first = 424242;");
    await wrapper.setProps({ modelValue: huge2 });
    await waitForRender(wrapper, () => wrapper.text().includes("424242"), "第二次退回内容已渲染");
    expect(wrapper.findAll(".yd-code-block")).toHaveLength(1);
    wrapper.unmount();
  }, 60000);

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
