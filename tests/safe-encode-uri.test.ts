/**
 * 孤立 UTF-16 代理项不得让渲染期抛 `URIError`。
 *
 * `encodeURIComponent("\uD800")` 抛 `URIError: URI malformed`。这类串不是构造怪值：
 * 按字节切分聊天分片、截断的 emoji、损坏的代理对都会产出它，而本库把它送进
 * `encodeURIComponent` 的位置**全在渲染期**：
 * 1. `shikiPlaceholder` → `data-yd-shiki-lang`（代码围栏标记，来自 LLM 输出）
 * 2. `markdown.vue` 的 `codeBlock` 分支 → `data-yd-code-lang`
 * 3. `prompt-library` 的 tab / tabpanel id（分类名，来自消费者数据）
 *
 * 修复口径与第九十二轮 `compress.ts` 的 `toLatin1` 一致：替换为 U+FFFD 而非抛错
 * —— 孤立代理项本身没有合法 UTF-8 表示，替换是唯一能保证「不崩且与
 * `TextEncoder` / 原生流路径一致」的选择。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import { safeEncodeURIComponent } from "../src/utils/safe-encode-uri";
import { shikiPlaceholder } from "../src/utils/shiki-render";
import YdPromptLibrary from "../src/components/base/prompt-library/prompt-library.vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

const LONE_SURROGATES = ["\uD800", "a\uDC00b", "\uD800\uD800", "\uDFFF"];

describe("safeEncodeURIComponent — 孤立代理项", () => {
  test("原生 encodeURIComponent 对这些串抛错（确认前提成立）", () => {
    for (const s of LONE_SURROGATES) {
      expect(() => encodeURIComponent(s)).toThrow();
    }
  });

  test("safeEncodeURIComponent 不抛，且替换为 U+FFFD", () => {
    for (const s of LONE_SURROGATES) {
      expect(() => safeEncodeURIComponent(s)).not.toThrow();
    }
    // "\uD800" 落单 ⇒ 一个 U+FFFD
    expect(safeEncodeURIComponent("\uD800")).toBe(encodeURIComponent("\uFFFD"));
    // "a\uDC00b" ⇒ a + U+FFFD + b
    expect(safeEncodeURIComponent("a\uDC00b")).toBe(encodeURIComponent("a\uFFFDb"));
  });

  test("合法代理对必须原样保留（正对照：不能把 emoji 打碎）", () => {
    const emoji = "\u{1F600}"; // 😀 = D83D DE00
    expect(safeEncodeURIComponent(emoji)).toBe(encodeURIComponent(emoji));
    expect(safeEncodeURIComponent(emoji)).toBe("%F0%9F%98%80");
    // 混合：正常文本 + emoji + 落单低代理
    expect(safeEncodeURIComponent(`前${emoji}后\uDC00`)).toBe(
      encodeURIComponent(`前${emoji}后\uFFFD`),
    );
  });

  test("普通字符串与原生逐字节一致（不改变既有行为）", () => {
    for (const s of ["", "plain", "中文", "a b&c=d", "emoji😀ok"]) {
      expect(safeEncodeURIComponent(s)).toBe(encodeURIComponent(s));
    }
  });
});

describe("shikiPlaceholder — 围栏标记含孤立代理项", () => {
  test("lang 为孤立代理项时不抛，且落点仍是合法属性", () => {
    let html = "";
    expect(() => {
      html = shikiPlaceholder("x = 1", "\uD800");
    }).not.toThrow();
    expect(html).toContain("data-yd-shiki-lang=");
    expect(html).toContain("x = 1");
  });

  test("正常 lang 输出保持不变（正对照）", () => {
    const html = shikiPlaceholder("x = 1", "typescript");
    expect(html).toContain('data-yd-shiki-lang="typescript"');
  });
});

describe("YdPromptLibrary — 分类名含孤立代理项", () => {
  test("从 templates 推导分类时不崩，且 tab 正常渲染", async () => {
    for (const cat of ["\uD800", "a\uDC00b"]) {
      const w = mount(YdPromptLibrary, {
        props: {
          templates: [
            { id: "1", title: "T", content: "c", category: cat },
            { id: "2", title: "U", content: "d", category: "normal" },
          ],
        },
        attachTo: document.body,
      });
      await nextTick();
      await nextTick();
      const tabs = w.findAll('[role="tab"]');
      expect(tabs.length).toBeGreaterThan(0);
      // id 必须是可查询的合法串（含 %EF%BF%BD 即 U+FFFD 的编码）
      for (const tab of tabs) {
        const id = tab.attributes("id") ?? "";
        expect(id).not.toBe("");
        expect(() => document.getElementById(id)).not.toThrow();
      }
      w.unmount();
    }
  });

  test("显式 categories 含孤立代理项时不崩", async () => {
    const w = mount(YdPromptLibrary, {
      props: {
        categories: ["\uD800", "ok"],
        templates: [{ id: "1", title: "T", content: "c", category: "\uD800" }],
      },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    expect(w.findAll('[role="tab"]').length).toBe(3); // ALL + 两个分类
    w.unmount();
  });

  test("普通分类名的 id 与修复前逐字节一致（正对照）", async () => {
    const w = mount(YdPromptLibrary, {
      props: {
        categories: ["写作", "code"],
        templates: [{ id: "1", title: "T", content: "c", category: "写作" }],
      },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    const ids = w.findAll('[role="tab"]').map((t) => t.attributes("id") ?? "");
    expect(ids.some((id) => id.endsWith(`tab-${encodeURIComponent("写作")}`))).toBe(true);
    expect(ids.some((id) => id.endsWith("tab-code"))).toBe(true);
    w.unmount();
  });
});

describe("YdMarkdown — 代码围栏语言含孤立代理项", () => {
  /**
   * ⚠️ 三个坑（都在写这组用例时踩过，记下来防止再犯）：
   * ① **prop 名是 `modelValue`**，不是 `content` —— 传 `content` 会被当成 fallthrough 属性
   *    原样回显在根元素上。我一度按根元素的 `content="…x=1…"` 判定「渲染成功」，
   *    而当时内容区恒为 `<div></div>` —— **那两条断言从头到尾是假绿**。
   * ② **判定必须落在 `.yd-markdown__content` 的 textContent**，不能全文 `includes`：
   *    根元素的 `content` 属性里就有原始文本。
   * ③ 组件有 150ms 渲染防抖 + marked **动态 import**（并发下可达数秒）：
   *    必须 `flushPromises` 推 import 链，超时上限取 60s（与
   *    tests/markdown-codeblock.test.ts 的既有判据一致）。
   */
  async function renderMd(props: Record<string, unknown>) {
    const w = mount(YdMarkdown, { props, attachTo: document.body });
    const deadline = Date.now() + 60000;
    for (;;) {
      const content = w.find(".yd-markdown__content").element;
      if (content.textContent!.trim() !== "") return w;
      if (Date.now() > deadline) {
        w.unmount();
        throw new Error("等待超时：markdown 内容区始终为空");
      }
      await new Promise<void>((r) => setTimeout(r, 50));
      await flushPromises();
      await w.vm.$nextTick();
      await flushPromises();
    }
  }

  test("默认高亮路径：fence 标记含孤立代理项不崩，且占位仍带合法 data 属性", async () => {
    const w = await renderMd({ modelValue: "```\uD800\nx=1\n```" });
    try {
      const content = w.find(".yd-markdown__content");
      expect(content.findAll(".yd-shiki, .hljs-pre").length).toBeGreaterThan(0);
      const attr = content.find("[data-yd-shiki-lang]").attributes("data-yd-shiki-lang");
      // 孤立代理项被替换为 U+FFFD 的编码，而不是抛错或产出非法串
      expect(attr).toBe("%EF%BF%BD");
    } finally {
      w.unmount();
    }
  });

  test("codeBlock 分支：data-yd-code-lang 落点合法", async () => {
    const w = await renderMd({ modelValue: "```\uDC00\nx=1\n```", codeBlock: true });
    try {
      const el = w.find(".yd-markdown__content [data-yd-code-lang]");
      expect(el.exists()).toBe(true);
      expect(el.attributes("data-yd-code-lang")).toBe("%EF%BF%BD");
    } finally {
      w.unmount();
    }
  });

  test("正常 fence 语言不被改写（正对照）", async () => {
    const w = await renderMd({ modelValue: "```typescript\nconst a = 1\n```" });
    try {
      const el = w.find(".yd-markdown__content [data-yd-shiki-lang]");
      expect(el.exists()).toBe(true);
      expect(el.attributes("data-yd-shiki-lang")).toBe("typescript");
    } finally {
      w.unmount();
    }
  });
});
