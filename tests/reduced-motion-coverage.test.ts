/**
 * 无限循环动画必须尊重 `prefers-reduced-motion`（第一百九十二轮）。
 *
 * 前庭功能障碍 / 偏头痛用户开启「减少动态」后，旋转与 shimmer 仍在持续播放，
 * 属于 WCAG 2.1 SC 2.3.3 的失败。这类缺陷在 DOM 与类型上完全合法 ——
 * `vue-tsc`、35 条既有守卫、所有既有测试都看不见 CSS 里少了一个 @media 块。
 *
 * 判据是「含 `animation: … infinite` 的样式文件里必须有 prefers-reduced-motion」，
 * 且扫描范围覆盖 `.css` 与 `.vue` 的 `<style>` 块（`login.vue` 就只写在 SFC 里）。
 */
import { describe, test, expect } from "vite-plus/test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const SRC = join(ROOT, "src");

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(SRC);

/** 逐个样式载体返回 { file, css }，`.vue` 只取 `<style>` 块 */
function styleSources() {
  const out = [];
  for (const file of files) {
    if (file.endsWith(".css")) {
      out.push({ file, css: readFileSync(file, "utf8") });
    } else if (file.endsWith(".vue")) {
      const text = readFileSync(file, "utf8");
      const blocks = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
      if (blocks.length) out.push({ file, css: blocks.join("\n") });
    }
  }
  return out;
}

const sources = styleSources();
const infiniteAnim = sources.filter(({ css }) => /animation:[^;]*infinite/.test(css));

describe("持续动画尊重 prefers-reduced-motion", () => {
  test("扫描确实覆盖到预期的规模（防止选择器/读取失效造成的空验证）", () => {
    expect(sources.length).toBeGreaterThan(100);
    // 2026-11-25 实测 28 个载体；门槛留余量，只防「读取整个失效」
    expect(infiniteAnim.length).toBeGreaterThan(25);
  });

  test("每个含 infinite 动画的样式载体都有 prefers-reduced-motion 兜底", () => {
    const missing = infiniteAnim
      .filter(({ css }) => !/prefers-reduced-motion:\s*reduce/.test(css))
      .map(({ file }) => relative(ROOT, file).replace(/\\/g, "/"));
    expect(missing).toEqual([]);
  });

  test("本轮补的 10 个 CSS 站点都在名单内且规则生效", () => {
    const patched = [
      "src/components/feedback/spin/spin.css",
      "src/components/feedback/skeleton/skeleton.css",
      "src/components/data-display/list/list.css",
      "src/components/data-display/table/table.css",
      "src/components/data-display/tree/tree.css",
      "src/components/data-display/knowledge-graph/knowledge-graph.css",
      "src/components/data-display/flow-chart/components/flow-connection.css",
      "src/components/base/ai-dots-loading.css",
      "src/components/base/icon/icon.css",
      "src/components/base/button/button.css",
    ];
    for (const rel of patched) {
      const css = readFileSync(join(ROOT, rel), "utf8");
      expect(css, `${rel} 缺 reduced-motion`).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
      expect(css, `${rel} 的兜底块必须 animation: none`).toMatch(/animation:\s*none/);
    }
  });

  test("SFC 的 <style> 块同样计入（login.vue 的提交按钮旋转）", () => {
    const css = readFileSync(join(ROOT, "src/components/base/login/login.vue"), "utf8");
    expect(css).toMatch(/animation:\s*yd-spin[^;]*infinite/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.yd-login__spinner/);
  });
});
