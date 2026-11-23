/**
 * flow-chart 主题 token 防回归守卫（C3 / A1-U1-U3）。
 *
 * 组件采用「--yd-flow-chart-* 组件层 → --yd-color-* 语义层 → themes.css 亮/暗双值」
 * 的单源 token 架构，组件自身不写 [data-theme="dark"] 特例。单测环境不加载真实
 * 样式表（computed style 不可断言），故对 CSS 源做静态守卫：
 * 1. 组件 token 必须映射到全局语义 token（暗色随 themes.css 自动生效）；
 * 2. themes.css 必须在暗色下为被依赖的语义 token 提供覆盖；
 * 3. 组件样式不得回退到硬编码主题色（var() 回退值除外）。
 *
 * ⚠️ 2026-11-23（第 35 轮）补上 `.vue`：模板里的 SVG `fill="var(--yd-…)"` 不经过
 * 任何样式表，此前完全在守卫之外。实测 `flow-minimap.vue` / `stencil-panel.vue`
 * 引用了 13 个全库未定义的 token，fallback 是硬编码浅色 → 暗色主题下 minimap
 * 背景恒为 #f7f8fa，与画布 #111827 形成强反差。只校验 **var() 的 token 名**，
 * 不校验模板里的裸 hex（`<input type="color">` 的初始值与 placeholder 是控件
 * 取值域，不是主题着色）。
 */
import { describe, test, expect } from "vite-plus/test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const FC_DIR = join(process.cwd(), "src/components/data-display/flow-chart");

function cssFiles(): string[] {
  return [
    "flow-chart.css",
    ...readdirSync(join(FC_DIR, "components"))
      .filter((f) => f.endsWith(".css"))
      .map((f) => join("components", f)),
  ];
}

function vueFiles(): string[] {
  return [
    "flow-chart.vue",
    ...readdirSync(join(FC_DIR, "components"))
      .filter((f) => f.endsWith(".vue"))
      .map((f) => join("components", f)),
  ];
}

function readComponentCss(): string {
  return cssFiles()
    .map((f) => readFileSync(join(FC_DIR, f), "utf8"))
    .join("\n");
}

/** 收集全库 `--yd-x:` 定义（含 .vue / .ts 的内联注入点） */
function collectDefinedTokens(): Set<string> {
  const defined = new Set<string>();
  const walk = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== "node_modules") walk(p);
      } else if (/\.(css|vue|ts)$/.test(e.name)) {
        const text = readFileSync(p, "utf8");
        for (const m of text.matchAll(/(--yd-[a-z0-9-]+)["']?\s*:/g)) defined.add(m[1]!);
      }
    }
  };
  walk(join(process.cwd(), "src"));
  return defined;
}

describe("flow-chart theme token guard (dark-mode safety)", () => {
  const css = readComponentCss();

  test("component tokens are declared on .yd-flow-chart root", () => {
    expect(css).toMatch(/\.yd-flow-chart\s*\{[^}]*--yd-flow-chart-bg:/);
    expect(css).toMatch(/\.yd-flow-chart\s*\{[^}]*--yd-flow-chart-primary:/);
  });

  test("component tokens map to global semantic tokens (single source)", () => {
    expect(css).toContain("--yd-flow-chart-bg: var(--yd-color-bg-elevated)");
    expect(css).toContain("--yd-flow-chart-primary: var(--yd-color-primary-500)");
    expect(css).toContain("--yd-flow-chart-color-danger: var(--yd-color-danger-500)");
  });

  test("themes.css provides dark values for depended-on semantic tokens", () => {
    const themesCss = readFileSync(join(process.cwd(), "src/styles/tokens/themes.css"), "utf8");
    // [data-theme="dark"] 块必须覆盖组件依赖的核心语义 token
    const darkIdx = themesCss.indexOf('[data-theme="dark"]');
    expect(darkIdx).toBeGreaterThan(-1);
    const darkBlock = themesCss.slice(darkIdx);
    for (const token of [
      "--yd-color-bg:",
      "--yd-color-bg-elevated:",
      "--yd-color-fg:",
      "--yd-color-border:",
    ]) {
      expect(darkBlock).toContain(token);
    }
  });

  test("no un-themed hardcoded colors in component CSS (var() fallbacks allowed)", () => {
    // 剥掉注释与 var() 调用（含嵌套：回退值里的 rgba 属于回退语义），剩余内容不得再出现主题色
    let stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
    let prev = "";
    while (prev !== stripped) {
      prev = stripped;
      stripped = stripped.replace(/var\([^{}]*\)/g, "VAR");
    }
    const violations = [...stripped.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d+/g)].map(
      (m) => m[0],
    );
    // on-signal 是刻意的恒白 token（彩色信号底上的前景），单源定义于 flow-chart.css
    const allowed = violations.filter((v) => v === "#ffffff");
    expect(violations.length - allowed.length).toBe(0);
  });

  test("component CSS declares no dark-theme special cases (single-source via themes.css)", () => {
    const noComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(noComments).not.toContain("data-theme");
    expect(noComments).not.toContain("prefers-color-scheme");
  });

  test("模板中 var(--yd-*) 引用的 token 必须真实存在（.vue 不在样式表守卫范围内）", () => {
    const defined = collectDefinedTokens();
    const dangling: string[] = [];
    for (const rel of vueFiles()) {
      const text = readFileSync(join(FC_DIR, rel), "utf8");
      for (const m of text.matchAll(/var\(\s*(--yd-[a-z0-9-]+[^\s,)]*)\s*(,)?/g)) {
        const name = m[1]!;
        if (defined.has(name)) continue;
        // 本文件内自建的局部变量也合法
        if (new RegExp(`${name}\\s*:`).test(text)) continue;
        dangling.push(`${rel}: ${name}${m[2] ? "" : "（裸用，无 fallback）"}`);
      }
    }
    expect(dangling).toEqual([]);
  });
});
