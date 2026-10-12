/**
 * YdTable 样式不变式守卫（防回归）。
 *
 * 单测环境（jsdom）**没有布局引擎**，下列缺陷在 jsdom 里全是绿的，只有真机才暴露：
 *
 * 1. **固定列的 `position` 被后置的 `position: relative` 规则静默覆盖。**
 *    `position: sticky` 只由 `.yd-table__*--fixed-*` 一处声明；而筛选下拉 / 拖拽手柄 /
 *    修改标记 / 树连线各自需要 `position: relative` 建立定位上下文。两者**特异性相同或更高**、
 *    只要声明更靠后就会赢 —— sticky 退化成 relative，`left` 偏移变成「相对自身平移」，
 *    表头与表体固定列错位。（实测：`.yd-table__th--resizable` 与 `.yd-table__th` 两处都中招。）
 *
 * 2. **真实 `<table>` 内汇总行 / 表尾行的盒类型写错 → 整张表列宽塌陷。**
 *    `.yd-table__summary-row` / `.yd-table__footer-row` 的 `display: flex` 是为**虚拟模式**
 *    （同一个 class 挂在 `<div>` 上）准备的。普通模式下它们分别挂在 `<tfoot>` 与 `<tr>` 上，
 *    继承 flex 会被浏览器包进匿名行 / 单元格 → 整张表多出一行「只有 1 个单元格」的行，
 *    第 0 列吞掉全部余量（实测：600px 的表被撑到 1100px、col0 由 100px 变 600px），
 *    汇总行 / 表尾与表体列全部错位，固定列偏移一并失效。
 *
 * 3. **虚拟模式下宽表 + 固定列的 `sticky` 活动范围被包含块钳死。**
 *    虚拟模式的表头 / 行都是 `display: flex; width: 100%`，而 `100%` 解析到的是**视口宽**
 *    （`.yd-table__virtual-container` 的宽），不是列总宽；列总宽 > 视口宽时列是**溢出**在
 *    盒子外面的，盒子的**内容盒只有视口那么宽** → `sticky` 的活动范围 =「包含块」∩「滚动视口」
 *    横向滚到最右时不再相交 → 固定列随内容滚走（实测 L.left 由应有的 12 变成 -1996）。
 *    修法是给表头与虚拟行都补 `min-width: max-content`。
 *
 * 真机取证：`.probe-table-fixed.html`（headless Edge，36 项断言）·
 * `scripts/browser-verify-virtual-x.mjs`（`pnpm verify:browser:virtual-x`，17 项）。
 * 本文件是**文本守卫**：它只能拦住「被改回去」，不能替代真机验证。
 */
import { describe, test, expect } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const CSS_PATH = join(process.cwd(), "src/components/data-display/table/table.css");
const rawCss = readFileSync(CSS_PATH, "utf8");
/** 剥注释：注释里的示例代码会干扰静态解析 */
const css = rawCss.replace(/\/\*[\s\S]*?\*\//g, "");

/** 匹配「扁平规则块」（含 @media 内部的规则；@media 自身因体内含花括号而不匹配） */
function ruleBlocks(source: string): { selector: string; body: string }[] {
  const out: { selector: string; body: string }[] = [];
  for (const m of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    // 选择器捕获可能带上上一块的收尾 `}`，取最后一段
    const selector = (m[1].split("}").pop() ?? "").trim();
    out.push({ selector, body: m[2] });
  }
  return out;
}

const blocks = ruleBlocks(css);

/** 归一化选择器：压掉换行/多空格，便于按逗号拆开比对 */
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

/** 所有声明了 `position: sticky` 的规则，其选择器按逗号拆开后的集合 */
const stickySelectors = new Set(
  blocks
    .filter((b) => /position:\s*sticky/.test(b.body))
    .flatMap((b) => b.selector.split(",").map(norm)),
);

/** 是否是「单元格」选择器（th / td / *-cell） */
const CELL_RE = /\.yd-table__(?:th|td|skeleton-cell|summary-cell|footer-cell)\b/;
/** 固定列类 */
const FIXED_RE = /--fixed-(?:left|right)\b/;

describe("YdTable 样式不变式 — 固定列的 position 不被 relative 规则覆盖", () => {
  const relativeCellRules = blocks.filter(
    (b) => /position:\s*relative/.test(b.body) && CELL_RE.test(b.selector),
  );

  test("守卫自证：确实解析到了已知的 relative 单元格规则", () => {
    // 防「解析器写错 → 空集合 → 全绿假通过」
    expect(blocks.length).toBeGreaterThan(100);
    expect(relativeCellRules.length).toBeGreaterThan(0);
    expect(relativeCellRules.map((b) => b.selector)).toContain(
      ".yd-table__th:not(.yd-table__th--fixed-left):not(.yd-table__th--fixed-right)",
    );
  });

  test("每条 relative 单元格规则都要么排除固定列、要么有更高特异性的 sticky 兜底", () => {
    const unscopedWithoutFallback: string[] = [];
    for (const { selector } of relativeCellRules) {
      // 规则可能是逗号分隔的多选择器 → 逐个分支检查
      for (const part of selector.split(",").map(norm)) {
        if (FIXED_RE.test(part)) continue; // 该分支已在选择器里排除固定列
        // 否则必须存在「同选择器 + 固定列类」的 `position: sticky` 兜底
        // （⚠️ 兜底规则通常是多选择器块，选择器后面跟的是 `,` 而非 `{`，不能直接拼正则）
        const hasFallback = ["--fixed-left", "--fixed-right"].every((fx) =>
          [...stickySelectors].some((s) => s.startsWith(`${part}.`) && s.includes(fx)),
        );
        if (!hasFallback) unscopedWithoutFallback.push(part);
      }
    }
    expect(unscopedWithoutFallback).toEqual([]);
  });

  test("骨架屏 / 汇总行 / 表尾的固定列类必须声明 position: sticky", () => {
    for (const cell of ["skeleton-cell", "summary-cell", "footer-cell"]) {
      expect(css).toMatch(
        new RegExp(`\\.yd-table__${cell}--fixed-left[^{]*\\{[^}]*position:\\s*sticky`),
      );
      expect(css).toMatch(
        new RegExp(`\\.yd-table__${cell}--fixed-right[^{]*\\{[^}]*position:\\s*sticky`),
      );
    }
  });
});

describe("YdTable 样式不变式 — 虚拟模式下宽表 + 固定列的 sticky 活动范围", () => {
  /*
   * ⚠️⚠️ 虚拟模式的表头 / 行都是 `display: flex; width: 100%`，而 `100%` 解析到的是
   * **视口宽**（`.yd-table__virtual-container` 的宽），不是列总宽 —— 列总宽 > 视口宽时
   * 这些列是**溢出**在盒子外面的，盒子的**内容盒只有视口那么宽**。
   * 而 `position: sticky` 的活动范围 =「最近包含块」∩「滚动视口」，横向滚到最右时二者
   * 不再相交 → sticky 退化成「钉在包含块边缘」→ 固定列随内容一起滚走。
   *
   * 真机实测（视口 676px、列总宽 3240px、scrollLeft=2564）：修复前 L.left = -1996.0
   * （= 包含块右缘 -1876 − 列宽 120），修复后 12.0。
   * ⚠️ 右侧固定列修复前「看起来正常」只是巧合（滚到最右时末列自然位置恰好落在容器右缘），
   * 所以判据必须同时覆盖左、右两侧 —— 见 `scripts/browser-verify-virtual-x.mjs`。
   */
  const BODY_PATH = join(process.cwd(), "src/components/data-display/table/table-body.vue");
  const bodyRaw = readFileSync(BODY_PATH, "utf8");

  /**
   * ⚠️ 必须先剥注释再匹配 —— 否则「把修复注释掉」也会让守卫保持绿色。
   * （实测：把 `minWidth: 'max-content',` 这一行注释掉后，不剥注释的守卫**仍然通过**。）
   * 只剥「整行注释」/ 块注释 / HTML 注释；行尾注释后面的代码照旧参与匹配。
   */
  const stripComments = (s: string) =>
    s
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^[ \t]*\/\/.*$/gm, "");
  const bodySource = stripComments(bodyRaw);

  /**
   * 取某个具名函数的**函数体**（按花括号配对）。
   *
   * ⚠️ 为什么不再锚 `position: 'absolute'` 这类字面量：它有**两个**致命脆弱点 ——
   * ① 依赖**字符串引号风格**：格式化把 `'` 规范成 `"` 就失配；
   * ② `indexOf` 取的是**首次出现**：同一个字面量在别处也有（模板里展开行的 `:style`），
   *    一旦虚拟行的内联样式被抽成 `virtualRowStyle`，锚点就**静默漂到别的元素**上
   *    （实测：锚点漂到展开行，窗口里自然找不到 `minWidth`，守卫由绿转红，
   *    而真正的修复 `minWidth: "max-content"` 一直好好地在那儿）。
   * 锚「函数体」则与引号风格、与函数在文件中的位置都无关。
   */
  function functionBody(source: string, name: string): string | null {
    const start = source.indexOf(`function ${name}(`);
    if (start < 0) return null;
    const open = source.indexOf("{", start);
    if (open < 0) return null;
    let depth = 0;
    for (let i = open; i < source.length; i += 1) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) return source.slice(open, i + 1);
      }
    }
    return null;
  }

  const rowStyleBody = functionBody(bodySource, "virtualRowStyle");

  test("守卫自证：注释剥离器真的在剥注释", () => {
    // 防「剥离器写错 → 注释也被当成代码 → 假绿」
    expect(stripComments("// minWidth: 'x'\ncode")).not.toContain("minWidth");
    expect(stripComments("/* minWidth: 'x' */code")).not.toContain("minWidth");
    expect(stripComments("<!-- minWidth: 'x' -->code")).not.toContain("minWidth");
    expect(stripComments("code // 行尾注释保留代码")).toContain("code");
    expect(stripComments("minWidth: 'max-content', // 行尾注释")).toContain("minWidth");
  });

  test("守卫自证：解析到了虚拟表头规则与虚拟行内联样式", () => {
    // 防「解析器写错 → 空集合 → 全绿假通过」
    const headerRule = blocks.find((b) => norm(b.selector) === ".yd-table__virtual-header");
    expect(headerRule, "没解析到 .yd-table__virtual-header 规则块").toBeTruthy();
    // 虚拟行的内联样式：取 `virtualRowStyle` 的**函数体**（与引号风格、出现位置都无关）
    expect(rowStyleBody, "table-body.vue 里没解析到 `virtualRowStyle` 的函数体").toBeTruthy();
    // 窗口必须真的覆盖到那个 style 对象（否则后面的断言是空转）
    expect(rowStyleBody).toMatch(/position:\s*["']absolute["']/);
    expect(rowStyleBody).toMatch(/display:\s*["']flex["']/);
    expect(rowStyleBody).toMatch(/width:\s*["']100%["']/);
  });

  test("虚拟表头必须同时有 `width: 100%` 与 `min-width: max-content`", () => {
    const headerRule = blocks.find((b) => norm(b.selector) === ".yd-table__virtual-header");
    expect(headerRule?.body).toMatch(/width:\s*100%/);
    // 用 min-width 而不是 width: max-content —— 列少时仍需撑满视口（底色要铺满）
    expect(headerRule?.body).toMatch(/min-width:\s*max-content/);
    expect(headerRule?.body).not.toMatch(/[^-]width:\s*max-content/);
  });

  test("虚拟模式的行必须同时有 `width: '100%'` 与 `minWidth: 'max-content'`", () => {
    expect(rowStyleBody).toMatch(/minWidth:\s*["']max-content["']/);
    expect(rowStyleBody).toMatch(/width:\s*["']100%["']/);
    // 与表头同理：必须是 minWidth（列少时仍要撑满视口，hover 底色才铺得满）
    expect(rowStyleBody).not.toMatch(/[^-]width:\s*["']max-content["']/);
  });
});

describe("YdTable 样式不变式 — 真实 <table> 内汇总行 / 表尾行的盒类型", () => {
  test("summary-row 在 <table> 内是 table-row-group（不是 table-row / flex）", () => {
    expect(css).toMatch(/table\s+\.yd-table__summary-row\s*\{[^}]*display:\s*table-row-group/);
    // 反向：table-row 会把 <tfoot> 塌陷成一行
    expect(css).not.toMatch(/table\s+\.yd-table__summary-row\s*\{[^}]*display:\s*table-row\s*;/);
  });

  test("footer-row 在 <table> 内是 table-row（不是 flex）", () => {
    expect(css).toMatch(/table\s+\.yd-table__footer-row\s*\{[^}]*display:\s*table-row\s*;/);
  });

  test("虚拟模式仍是 flex（同一 class 挂在 <div> 上）", () => {
    // 基础规则保留 flex，仅由 `table ` 作用域覆盖 —— 两个模式才能共存
    expect(css).toMatch(/\.yd-table__summary-row\s*\{[^}]*display:\s*flex/);
    expect(css).toMatch(/\.yd-table__footer-row\s*\{[^}]*display:\s*flex/);
  });
});
