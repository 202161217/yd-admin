/**
 * 设计令牌三层同源：CSS 令牌 / tokens / cssVar（/ Z_INDEX）
 *
 * 2026-11-22 第十四轮实测两类漂移：
 *   ① CSS 有 `--yd-z-index-affix: 1000`（`back-top.css` 在用），
 *      `tokens.zIndex` / `cssVar.zIndex` / `Z_INDEX` 三处 JS 面都没有 `affix`；
 *   ② CSS 有 `--yd-radius-xs` / `--yd-radius-xl`，`cssVar.radius` 缺两者；
 *      且 `tokens.radius.sm` 是 `3px` 而 CSS 在 2026-11-06 已收敛为 `4px`。
 * 消费者按 JS 面写代码会拿到 TS 错误（缺键）或错误的 px 值（值漂移），
 * 而旧的 `check-tokens` 只查「CSS 引用 → 是否已定义」这一向。
 */
import { describe, expect, test } from "vite-plus/test";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tokens, cssVar, Z_INDEX } from "../src/styles/tokens.ts";

const ROOT = resolve(import.meta.dirname, "..");
const TOKENS_DIR = resolve(ROOT, "src/styles/tokens");
const spacingCss = readFileSync(join(TOKENS_DIR, "spacing.css"), "utf8");
/** 全部令牌 CSS（cssVar 的引用可能落在任意分卷） */
const allTokensCss = readdirSync(TOKENS_DIR)
  .filter((f) => f.endsWith(".css"))
  .map((f) => readFileSync(join(TOKENS_DIR, f), "utf8"))
  .join("\n");

const cssKeys = (prefix: string) =>
  [
    ...new Set(
      [...spacingCss.matchAll(new RegExp(`--yd-${prefix}-([a-z-]+)\\s*:`, "g"))].map((m) =>
        m[1].replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()),
      ),
    ),
  ].sort();

describe("设计令牌同源", () => {
  test("z-index：CSS 与 tokens / cssVar / Z_INDEX 键集合严格相等", () => {
    const css = cssKeys("z-index");
    expect(css.length).toBe(11);
    expect(Object.keys(tokens.zIndex).sort()).toEqual(css);
    expect(Object.keys(cssVar.zIndex).sort()).toEqual(css);
    // Z_INDEX 是 UPPER_SNAKE 版：把 css 的 camelCase 转过来比较
    const upper = css.map((k) => k.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toUpperCase()).sort();
    expect(Object.keys(Z_INDEX).sort()).toEqual(upper);
  });

  test("radius：CSS 与 tokens / cssVar 键集合严格相等", () => {
    const css = cssKeys("radius");
    expect(css.length).toBeGreaterThanOrEqual(7);
    expect(Object.keys(tokens.radius).sort()).toEqual(css);
    expect(Object.keys(cssVar.radius).sort()).toEqual(css);
  });

  test("tokens.radius 的字面量值与 CSS 定义一致（sm 曾 3px vs 4px）", () => {
    const valueOf = (name: string) => {
      const m = spacingCss.match(new RegExp(`--yd-radius-${name}\\s*:\\s*([^;]+);`));
      return m?.[1].trim();
    };
    for (const [key, value] of Object.entries(tokens.radius)) {
      const cssValue = valueOf(key.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase());
      if (!cssValue || cssValue.startsWith("var(")) continue; // alias 无独立值
      expect(value, `tokens.radius.${key} 与 CSS 不一致`).toBe(cssValue);
    }
  });

  test("cssVar 的每个键都指向真实存在的 CSS 令牌", () => {
    const missing: string[] = [];
    const walk = (path: string, node: unknown) => {
      if (typeof node === "string") {
        const m = node.match(/^var\((--yd-[\w-]+)[,\s)]/);
        if (!m) return;
        const allCss = allTokensCss;
        if (!allCss.includes(`${m[1]}:`)) missing.push(`${path} → ${m[1]}`);
        return;
      }
      if (node && typeof node === "object") {
        for (const [k, v] of Object.entries(node)) walk(path ? `${path}.${k}` : k, v);
      }
    };
    walk("", cssVar);
    expect(missing, `指向未定义令牌：\n${missing.join("\n")}`).toEqual([]);
  });

  test("affix 令牌在四处都存在（曾只有 CSS 一处）", () => {
    expect(spacingCss).toContain("--yd-z-index-affix:");
    expect(tokens.zIndex.affix).toBe(1000);
    expect(cssVar.zIndex.affix).toBe("var(--yd-z-index-affix)");
    expect(Z_INDEX.AFFIX).toBe(1000);
  });
});
