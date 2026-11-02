/**
 * Layout 全屏 / direction-right 的 **CSS 选择器接线**回归测试。
 *
 * 背景（2026-11 优化审计）：
 * 1. `.yd-layout--fullscreen .yd-layout__sidebar` 是**死选择器** —— 侧边栏根类名是
 *    `yd-layout-sidebar`（独立 BEM block，layout-sidebar.vue 手写类名、未走 useNamespace），
 *    全屏时侧边栏只是被 main 的 fixed + z-index「巧合」盖住，规则本身从不命中。
 * 2. 同一块里无条件的 `.yd-layout--fullscreen .yd-tabs { display: none !important }`
 *    是**全局泄漏** —— header 内的 tabs 已随 `.yd-layout-header` 一起隐藏，
 *    这条规则唯一能命中的是**内容区里消费者自己的 YdTabs**（全屏时被误杀）。
 * 3. `direction="right"` 只写了 `flex-direction: row-reverse`，但侧边栏是
 *    position: absolute（脱离 flex 流）—— 必须显式锚到 inline-end，否则侧边栏
 *    仍钉在左侧、只有 main 的 margin 在右侧生效。
 *
 * ⚠️ happy-dom 不解析外部 CSS、也不做布局，无法断言计算样式（与
 * markdown-block-css.test.ts 同一约束）——这里断言「选择器文本本身」，
 * 抓「类名/结构改了但 CSS 没跟着改」与「修掉的选择器被改回去」。
 * 真正的视觉核验走 browser-verify 脚本与手动真机核对。
 */
import { describe, expect, test } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

function css(rel: string): string {
  return readFileSync(resolve(root, rel), "utf8");
}

/** 剥掉注释，避免注释里的示例选择器/说明文字干扰断言 */
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** 归一化空白：格式化器会把长选择器按组合子换行，直接 toContain 会假红 */
function normalize(text: string): string {
  return stripComments(text).replace(/\s+/g, " ");
}

const layoutCss = () => normalize(css("src/components/layout/layout/layout.css"));

describe("layout fullscreen CSS wiring", () => {
  test("fullscreen hides the sidebar via its REAL root class", () => {
    // 回归锚点：旧写法 `.yd-layout--fullscreen .yd-layout__sidebar` 永不命中
    expect(layoutCss()).toContain(".yd-layout--fullscreen .yd-layout-sidebar {");
    expect(layoutCss()).not.toContain(".yd-layout__sidebar");
  });

  test("fullscreen does NOT leak display:none onto consumer YdTabs", () => {
    // header 内的 tabs 随 .yd-layout-header 一起隐藏；
    // 无条件隐藏 .yd-tabs 会误杀内容区里消费者自己的 YdTabs
    expect(layoutCss()).not.toContain(".yd-layout--fullscreen .yd-tabs");
  });
});

describe("layout direction-right CSS wiring", () => {
  test("sidebar is anchored to inline-end under direction-right", () => {
    // row-reverse 对 absolute 定位的侧边栏无效，必须显式覆盖 inset 逻辑属性
    const cssText = layoutCss();
    expect(cssText).toContain(".yd-layout--direction-right .yd-layout-sidebar {");
    expect(cssText).toMatch(
      /\.yd-layout--direction-right \.yd-layout-sidebar \{[^}]*inset-inline-start: auto[^}]*inset-inline-end: 0/,
    );
  });
});
