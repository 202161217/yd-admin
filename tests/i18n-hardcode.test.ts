/**
 * R21 i18n 硬编码清零 —— 守卫测试。
 *
 * 为什么需要这类测试：`aria-label="Clear selection"` / `title="artifact-preview"` 这类
 * **字面量**英文既不会被 lint 抓到（naming §8 只拦 CJK），也不会被快照覆盖，
 * 只有真的用读屏走一遍才会发现 —— 中文界面下读屏念出一串英文，且零报错。
 * R21 已给 naming 守卫加了 §9（literal-i18n-attr）来拦**新增**，这里再从
 * **运行时**与**源码**两侧钉死本轮已修的四处，防止回退。
 */
import { describe, expect, test, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { resolveNestedKey, t } from "../src/locales";
import YdMermaid from "../src/components/base/mermaid/mermaid.vue";
import YdArtifact from "../src/components/data-display/artifact/artifact.vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

/**
 * 强制 markdown 渲染失败，好让错误条真的渲染出来。
 *
 * 不能直接 spy `Marked.prototype.parse` —— marked v18 的 `parse` 是**实例自有属性**
 * （构造函数里赋值的闭包），原型上根本没有。所以整模块换掉。
 */
vi.mock("marked", () => {
  class FakeRenderer {
    code?: unknown;
    listitem?: unknown;
    heading?: unknown;
  }
  class FakeMarked {
    Renderer = FakeRenderer;
    use() {
      return this;
    }
    parse() {
      throw new Error("forced parse failure for i18n test");
    }
  }
  return { Marked: FakeMarked };
});

/** vitest 的工作目录就是仓库根；用 cwd 而不是 __dirname（ESM 下没有 __dirname） */
const ROOT = process.cwd();

function readSrc(rel: string): string {
  return readFileSync(resolve(ROOT, "src", rel), "utf8");
}

/**
 * 等待某个条件成立，超时后**抛带上下文的错误**（而不是静默返回）。
 *
 * 为什么不用固定 sleep：markdown 组件是 150ms 防抖渲染，且 marked 是**动态 import**
 * ——只推 `nextTick` 动不了 import 的 promise 链，必须 `flushPromises`。
 *
 * ⚠️ 默认超时 60s（不是 15s）的原因：实测在本文件里，这条 markdown 用例**单跑就要 ~8s**
 * 才能等到错误条。经分阶段计时定位，耗时**不在防抖、也不在 import**，而是
 * `setTimeout(25)` 被 happy-dom 事件循环的**长阻塞**拖成 1.1s+（探针实测某轮 sleep=1120ms），
 * 多轮累加即 ~8s —— 这是环境固有开销，不是等待条件写错。
 * 全量并发下该开销会被 CPU 争用进一步放大，故沿用本仓库既有做法（重型用例显式放宽到 30~60s，
 * 见 `markdown-codeblock` 的 mermaid 用例、`non-vue-functions` 的 plugin 导入）取 60s。
 */
async function waitForCondition(
  pred: () => boolean,
  message: string,
  timeout = 60000,
): Promise<void> {
  const start = Date.now();
  let rounds = 0;
  for (;;) {
    if (pred()) return;
    if (Date.now() - start > timeout) {
      // 带上轮数：轮数极少说明「每轮本身就很慢」（如 flushPromises 卡住），
      // 轮数很多说明「条件一直不成立」（如 DOM 压根没渲染）—— 两者的排查方向完全不同。
      throw new Error(`等待超时（${timeout}ms / 已轮询 ${rounds} 轮）：${message}`);
    }
    await new Promise<void>((r) => setTimeout(r, 25));
    await flushPromises();
    await nextTick();
    rounds++;
  }
}

/**
 * 冷启动预热：`YdMarkdown` 首次渲染要 `await ensureDeps()` —— 动态 import
 * marked / DOMPurify / highlight.js 等重依赖。`depsCache` 是**模块级单例**，
 * 但本文件在此之前没有任何用例渲染过 markdown，于是这条用例吃下了完整的冷启动开销：
 * 实测**单跑（独占机器）就要 8.8s**，全量并发下所有文件首挂载争抢 CPU 时倍增，
 * 直接顶破这条用例的等待上限 → 表现为「错误条不出现」的假失败。
 *
 * 预热一次即可把这份一次性开销移出被测用例（shiki / math 等文件同款策略）。
 * 注意：本文件的 marked 被 mock 成「parse 必抛」，预热走的正是被测同款错误路径，
 * 预热完 `depsCache` 直接可复用。
 */
{
  const warm = mount(YdMarkdown, { props: { modelValue: "# warm", editable: false } });
  await waitForCondition(
    () => warm.find(".yd-markdown__error").exists(),
    "markdown 冷启动预热未完成（ensureDeps 动态 import 超时）",
    30000,
  );
  warm.unmount();
}

/** 本轮新抽出的文案键（R21-2） */
const NEW_KEYS = [
  "markdown.renderFailed",
  "markdown.dismissError",
  "chatPage.selectionActions",
  "artifact.previewFrame",
  "mermaid.loading",
] as const;

/** 本轮被清掉的字面量（file, 字面量, 说明） */
const CLEARED_LITERALS: Array<[string, string, string]> = [
  ["components/base/markdown/markdown.vue", "Markdown rendering failed", "错误条正文"],
  [
    "components/base/chat-page/chat-page.vue",
    'aria-label="selection actions"',
    "选区工具条可访问名",
  ],
  ["components/data-display/artifact/artifact.vue", 'title="artifact-preview"', "沙箱 iframe 标题"],
  ["components/base/mermaid/mermaid.vue", 'aria-label="loading"', "骨架屏可访问名"],
];

describe("R21 运行时：新抽文案确实来自语言包", () => {
  test("mermaid 骨架屏：role=status 且可访问名是语言包文案而非字面量 loading", () => {
    const wrapper = mount(YdMermaid, { props: { code: "graph TD; A-->B" } });
    const skeleton = wrapper.find(".yd-mermaid__skeleton");
    expect(skeleton.exists()).toBe(true);
    expect(skeleton.attributes("role")).toBe("status");
    const label = skeleton.attributes("aria-label");
    expect(label).toBe(t("mermaid.loading"));
    // 语言包里如果漏了这个键，t() 会原样返回键名 —— 和硬编码一样是「念英文」
    expect(label).not.toBe("mermaid.loading");
    expect(label).not.toBe("loading");
  });

  test("artifact html 预览：iframe 的 title 走语言包", () => {
    const wrapper = mount(YdArtifact, {
      props: {
        artifact: { id: "a1", title: "页面", type: "html", content: "<p>hi</p>" },
      },
    });
    const frame = wrapper.find("iframe");
    expect(frame.exists()).toBe(true);
    const title = frame.attributes("title");
    expect(title).toBe(t("artifact.previewFrame"));
    expect(title).not.toBe("artifact-preview");
    expect(title).not.toBe("artifact.previewFrame");
  });

  test("markdown 渲染失败：错误条正文与关闭按钮都走语言包", async () => {
    const wrapper = mount(YdMarkdown, {
      props: { modelValue: "# hi", editable: false },
    });
    // 渲染是 150ms 防抖 + marked 动态 import：轮询到错误条出现为止。
    // 实测单跑 ~8s（happy-dom 事件循环长阻塞导致 setTimeout 被拖长，详见 waitForCondition 注释），
    // 全量并发下更久 → 显式放宽到 60s。
    await waitForCondition(
      () => wrapper.find(".yd-markdown__error").exists(),
      "markdown 错误条未渲染（疑似 happy-dom 事件循环长阻塞或 marked 未 settle）",
      60000,
    );
    const banner = wrapper.find(".yd-markdown__error");
    expect(banner.exists()).toBe(true);
    expect(banner.text()).toContain(t("markdown.renderFailed"));
    // 原硬编码英文必须彻底消失（含「渲染失败」这类同义但写死的实现）
    expect(banner.text()).not.toContain("Markdown rendering failed");

    const dismiss = wrapper.find(".yd-markdown__error-dismiss");
    expect(dismiss.attributes("aria-label")).toBe(t("markdown.dismissError"));
    // 关闭按钮的唯一内容是装饰性「×」，它对读屏必须隐身
    expect(dismiss.find("span").attributes("aria-hidden")).toBe("true");
    // ⚠️ 必须显式给 per-test 超时：内层 `waitForCondition` 允许 60s，但全局
    // `testTimeout` 是 30s —— 全量并发下内层还没等到就被 runner 先 kill（实测踩过）。
    // 项目内 markdown 类用例统一用 60s（见 tests/markdown-shiki.test.ts 等）。
  }, 60000);
});

describe("R21 语言包：新增键双语齐备且不是占位", () => {
  // T2.5 后 eagerMessages 只预装 zh-CN；双语齐备是**源文件层**不变量（check-locales
  // 守卫同口径），改读 langs/*.json 而非运行时状态。
  const loadLang = (lang: string): Record<string, unknown> =>
    JSON.parse(readFileSync(resolve("src/locales/langs", `${lang}.json`), "utf8"));
  const zh = loadLang("zh-CN");
  const en = loadLang("en-US");

  test.each(NEW_KEYS)("%s 在 zh-CN / en-US 都有非空值", (key) => {
    const zhVal = resolveNestedKey(zh, key);
    const enVal = resolveNestedKey(en, key);
    expect(typeof zhVal).toBe("string");
    expect(typeof enVal).toBe("string");
    expect((zhVal as string).trim()).not.toBe("");
    expect((enVal as string).trim()).not.toBe("");
    // 两语言不能是同一串（否则多半是其中一边忘了翻译，直接复制了另一边）
    expect(zhVal).not.toBe(enVal);
  });

  test("当前 locale 下能真的解析出新键（不是原样回吐键名）", () => {
    for (const key of NEW_KEYS) {
      expect(t(key)).not.toBe(key);
    }
  });
});

describe("R21 源码：已清掉的字面量不得回归", () => {
  // ⚠️ 标题里只写 `%s`、且个数与参数一致：vitest 的 printf 替换会按序消费参数，
  // 多写 `%` 字面量（哪怕是 `%%`）都会把后面的参数吃掉，渲染成 `undefined`。
  // 第三个参数（说明）仅供人读，不参与断言。
  test.each(CLEARED_LITERALS)("%s 不再出现 %s（%s）", (rel, literal) => {
    expect(readSrc(rel)).not.toContain(literal);
  });
});

describe("R21 守卫基线：AI 家族不得进入 literal-i18n-attr 基线", () => {
  const AI_FAMILY =
    /(chat|copilot|prompt|conversation|streaming|markdown|mermaid|artifact|model-selector|token-counter|attachment|voice|audio|mention|source|reasoning|thought|tool-call|agent|stop-button|inline-citation|generative|feedback-buttons|suggestion|code-block)/;

  test("基线里没有 AI 家族组件的条目", () => {
    const raw = readFileSync(resolve(ROOT, "scripts/naming-baseline.json"), "utf8");
    const baseline = JSON.parse(raw) as { entries: string[] };
    const aiEntries = baseline.entries.filter(
      (e) => e.includes("literal-i18n-attr") && AI_FAMILY.test(e.split("::")[0] ?? ""),
    );
    // 基线的语义是「存量债务、只能收缩」；AI 家族是 R21 的整改范围，应当为零。
    // 若这里失败，说明有人在 AI 组件里新加了硬编码文案并用 --update-baseline 掩盖。
    expect(aiEntries).toEqual([]);
  });

  test("基线只含 literal-i18n-attr 之外的旧条目与 literal-i18n-attr 存量", () => {
    const raw = readFileSync(resolve(ROOT, "scripts/naming-baseline.json"), "utf8");
    const baseline = JSON.parse(raw) as { entries: string[] };
    // 基线条目格式必须是 `文件::规则::说明`，否则说明 push() 的用法变了
    for (const e of baseline.entries) {
      expect(e.split("::").length).toBeGreaterThanOrEqual(3);
    }
  });
});
