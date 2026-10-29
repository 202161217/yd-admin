/**
 * 块级渲染包装层引入的 **CSS 选择器语义变化**回归测试（P3）。
 *
 * 背景：`YdMarkdown` 在 P2 里把内容改成 `v-for` + 块包装层（`.yd-markdown__block`）。
 * 包装层是 `display: contents`，**布局不变**，但 CSS 选择器按 DOM 求值 ——
 * 于是 `.yd-markdown__content p:last-child` 从「整篇最后一个段落」
 * 变成「每个块内的最后一个段落」。
 *
 * 受影响的消费方样式（本测试锁住的就是这两处）：
 * - `chat-bubble.css`：气泡内所有段落的 `margin-bottom` 会被清掉
 * - `reasoning.css`：推理过程里所有段落挤成一坨
 *
 * ⚠️ happy-dom 不做布局、也不解析外部 CSS 文件，所以**不能**断言计算后的 margin。
 * 这里断言的是「选择器文本本身」：既能抓「有人把限定条件改回去」，
 * 也能抓「包装层类名改了但 CSS 没跟着改」。
 * 真正的视觉核验见 `scripts/browser-verify-markdown-blocks.mjs` 的 DOM 断言与
 * 手动真机核对（本文件只保证选择器与 DOM 结构对齐）。
 */
import { describe, expect, test } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

function css(rel: string): string {
  return readFileSync(resolve(root, rel), "utf8");
}

/** 剥掉注释，避免注释里的示例选择器干扰断言 */
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "");
}

/**
 * 把 CSS 压成「单行、单空格」形态再断言。
 *
 * ⚠️ 必须归一化空白：格式化器（`vp check --fix` / oxfmt）会把长选择器按组合子换行
 * （实测 `reasoning.css` 的那条被拆成 4 行），直接 `toContain("A > B > C")` 会假红。
 */
function normalize(text: string): string {
  return stripComments(text)
    .replace(/\s+/g, " ")
    .replace(/\s*([>+~,])\s*/g, "$1")
    .replace(/,\s*/g, ", ")
    .trim();
}

describe("markdown 块包装层的 CSS 选择器适配", () => {
  test("chat-bubble 的末段 margin 只命中整篇最后一个块", () => {
    const text = normalize(css("src/components/base/chat-bubble/chat-bubble.css"));
    // 必须存在限定到块包装层的规则
    expect(text).toContain(".yd-markdown__content>.yd-markdown__block:last-child>p:last-child");
    // 不允许残留裸的 `__content p:last-child`（会命中每个块）
    expect(text).not.toMatch(/\.yd-markdown__content p:last-child/);
  });

  test("reasoning 的末段 margin 同时覆盖 markdown 与 streaming-markdown", () => {
    const text = normalize(css("src/components/base/reasoning/reasoning.css"));
    expect(text).toContain(".yd-markdown__content>.yd-markdown__block:last-child>p:last-child");
    expect(text).toContain(
      ".yd-streaming-markdown__content>.yd-streaming-markdown__block:last-child>p:last-child",
    );
    // 不允许残留裸选择器（两个组件都会受影响）
    expect(text).not.toMatch(/\.yd-markdown__content p:last-child/);
    expect(text).not.toMatch(/\.yd-streaming-markdown__content p:last-child/);
  });

  test("markdown.css 自身不含 :last-child / :first-child / 相邻兄弟选择器", () => {
    // 若有，包装层会让它们逐个块命中 —— 新增时必须先审一遍
    const text = stripComments(css("src/components/base/markdown/markdown.css"));
    const offending = text
      .split("\n")
      .filter(
        (line) => /__content[^{]*:[\w-]*child/.test(line) || /__content[^{]*[+~]\s*\./.test(line),
      );
    expect(offending).toEqual([]);
  });

  test("块包装层类名与组件模板一致（防止 CSS 与 DOM 漂移）", () => {
    const component = readFileSync(
      resolve(root, "src/components/base/markdown/markdown.vue"),
      "utf8",
    );
    // 组件用 ns.e('block')，命名空间是 yd-markdown → .yd-markdown__block
    expect(component).toContain(`ns.e('block')`);
    const cssText = stripComments(css("src/components/base/markdown/markdown.css"));
    expect(cssText).toContain(".yd-markdown__block");
  });
});
