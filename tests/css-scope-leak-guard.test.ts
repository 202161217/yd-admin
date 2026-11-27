/**
 * 组件 CSS 作用域守卫（防回归）。
 *
 * 组件样式会被打平进 `dist/style.css` 与按需 `dist/styles/*.css`，由消费者页面
 * 全局加载（没有 Shadow DOM、没有 Vue scoped）。因此**顶层选择器必须自带
 * `.yd-*` / `[data-theme]` 作用域**，否则会命中宿主页面上无关的元素。
 *
 * 本轮实测缺陷（第二百二十五轮）：`table-body.css` 顶部写的是裸
 * `input[type="checkbox"], input[type="radio"]` —— `accent-color` /
 * `vertical-align` / `cursor` / `:disabled` 的 `opacity: 0.6` 会作用于
 * 宿主页面上**每一个**复选框与单选框。四道组件门禁全看不见：`vue-tsc` 不看
 * CSS、`check-prop-drift` / `check-prop-values` 只比属性名与取值、
 * `check-tokens` 只查 token 是否存在。
 *
 * 判据：每个顶层规则块的**每一个**逗号分隔的选择器，都必须能匹配到组件自身
 * 的作用域根 —— 首个复合选择器需含 `.yd-` 类、`[data-theme=` 或
 * `[class*="yd-`。允许的例外另行登记并写明理由。
 */
import { describe, test, expect } from "vite-plus/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const SRC = join(process.cwd(), "src");

/** 允许无作用域的顶层选择器：键为「相对路径::选择器」，值为理由。 */
const ALLOWLIST: Record<string, string> = {
  // 全屏时必须锁住宿主 body 的滚动，这是该组件对页面级的唯一合法副作用
  "components/layout/layout/layout.css::body:has(.yd-layout--fullscreen)": "全屏锁 body 滚动",
};

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

/** 剥注释：注释里的示例选择器会干扰解析，用等量换行保留行号。 */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, (m) => "\n".repeat(m.split("\n").length - 1));
}

/**
 * 提取全部规则块的前导选择器。
 * 跳过 at-rule 前导本体，以及 `@keyframes` 内部的 `from`/`to`/百分比步进
 * （它们是步进点不是选择器，且 `0%` 之类必然不带作用域）。
 */
function selectors(source: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  const atStack: string[] = [];
  let start = 0;
  let inString: string | null = null;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]!;
    if (inString) {
      if (ch === "\\") i++;
      else if (ch === inString) inString = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = ch;
      continue;
    }
    if (ch === "{") {
      const prelude = source.slice(start, i).trim();
      const line = source.slice(0, i).split("\n").length - prelude.split("\n").length + 1;
      if (prelude.startsWith("@")) atStack.push(prelude);
      else if (!atStack.some((a) => a.startsWith("@keyframes"))) out.push({ line, text: prelude });
      start = i + 1;
      continue;
    }
    if (ch === "}") {
      start = i + 1;
      continue;
    }
    if (ch === ";" && atStack.length === 0) start = i + 1;
  }
  return out;
}

/** 按顶层逗号切分选择器列表（忽略括号 / 方括号内的逗号）。 */
function splitSelectors(prelude: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let pd = 0;
  for (const ch of prelude) {
    if (ch === "(" || ch === "[") pd++;
    else if (ch === ")" || ch === "]") pd--;
    if (ch === "," && pd === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  return parts.map((s) => s.trim()).filter(Boolean);
}

/**
 * 选择器是否带组件作用域。
 * 判据是「选择器里**任意**一段复合选择器带命名空间」—— `table .yd-table__summary-row`
 * 这类以裸元素作后代限定的写法是安全的（真正的约束在 `.yd-table__summary-row` 上）。
 */
function isScoped(selector: string): boolean {
  return (
    /\.yd-/.test(selector) ||
    /\[data-theme[=\]]/.test(selector) ||
    /\[class\*=["']?yd-/.test(selector)
  );
}

function cssSources(): { path: string; text: string }[] {
  return walk(SRC)
    .filter((f) => extname(f) === ".css" && !f.replace(/\\/g, "/").includes("/styles/tokens/"))
    .map((f) => ({ path: f, text: readFileSync(f, "utf8") }));
}

describe("组件 CSS 作用域", () => {
  test("顶层选择器必须带 .yd- 作用域（否则泄漏到宿主页面）", () => {
    const violations: string[] = [];
    for (const { path, text } of cssSources()) {
      const rel = relative(SRC, path).replace(/\\/g, "/");
      for (const { line, text: prelude } of selectors(stripComments(text))) {
        // @keyframes 的 from/to/百分比步进是步进点，不是选择器
        if (/^(from|to|\d+(?:\.\d+)?%)$/.test(prelude.trim())) continue;
        for (const sel of splitSelectors(prelude)) {
          if (isScoped(sel)) continue;
          if (ALLOWLIST[`${rel}::${sel}`]) continue;
          violations.push(`${rel}:${line}  ${sel}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test("守卫把 table-body.css 的 input 规则视为已收敛（正向对照）", () => {
    const text = readFileSync(join(SRC, "components/data-display/table/table-body.css"), "utf8");
    const flat = text.replace(/\s+/g, " ");
    // 作用域限定存在，且不再有任何裸 input[...] 顶层规则
    expect(flat).toContain('.yd-table-wrapper input[type="checkbox"]');
    expect(flat).toContain('.yd-table__td input[type="radio"]');
    expect(text).not.toMatch(/^input\[type=/m);
  });

  test("ALLLOWLIST 的条目仍然存在（避免豁免永久免检）", () => {
    const texts = new Map(
      cssSources().map((c) => [relative(SRC, c.path).replace(/\\/g, "/"), c.text]),
    );
    for (const key of Object.keys(ALLOWLIST)) {
      const [rel, sel] = key.split("::") as [string, string];
      const text = texts.get(rel);
      expect(text, `豁免项指向的文件不存在：${rel}`).toBeTruthy();
      const flat = text!.replace(/\s+/g, " ").replace(/\s*([>+~,])\s*/g, "$1");
      expect(flat, `豁免项已失效，应删除：${key}`).toContain(
        sel.replace(/\s+/g, " ").replace(/\s*([>+~,])\s*/g, "$1"),
      );
    }
  });
});
