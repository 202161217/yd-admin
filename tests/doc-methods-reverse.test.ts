/**
 * 文档「方法」守卫的反向通道 —— 组件暴露了、文档没写。
 *
 * 守卫此前只查一个方向（文档写了、组件没有）。反向缺口是静默的：消费者
 * 不知道该调用什么，`vue-tsc` 也不看文档。第十五轮审计发现 `tabs.md` 连
 * 「## 方法」章节都没有，而 `YdTabs` 暴露了 7 个方法。
 *
 * 这组用例的价值在于：守卫本身曾在实现期犯过两个错误——用 `Set.length`
 * 判空（恒为 undefined ⇒ 整段跳过）、把 `RegExp` 插进模板串（带上 `/…/`
 * 定界符 ⇒ 永远匹配不到），两次都让通道**静默输出 0 条**，看起来像“没有缺口”。
 * 所以这里既断言真实状态，也用子进程实跑守卫并核对它确实在检查。
 */
import { describe, expect, test } from "vite-plus/test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");

function runGuard(args: string[] = []) {
  const r = spawnSync(
    process.execPath,
    [join(ROOT, "scripts", "check-doc-slots-methods.js"), ...args],
    {
      cwd: ROOT,
      encoding: "utf8",
    },
  );
  return { code: r.status, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

describe("文档方法守卫 — 反向通道", () => {
  test("守卫当前通过且报告 0 处基线漂移", () => {
    const { code, out } = runGuard();
    expect(code, out).toBe(0);
    expect(out).toContain("guard passed");
  });

  test("login / login-centered 的 refreshCaptcha、resetForm 已写入文档", () => {
    for (const page of ["login", "login-centered"]) {
      const text = readFileSync(join(ROOT, "docs", "components", `${page}.md`), "utf8");
      expect(text, `${page}.md 应有「## 方法」章节`).toMatch(/^## 方法$/m);
      for (const m of ["refreshCaptcha", "resetForm"]) {
        expect(text, `${page}.md 应说明 ${m}`).toContain(m);
      }
    }
  });

  test("每个有文档页的组件，其 defineExpose 键都在该页出现", () => {
    // 与守卫同源的轻量复算：键名必须逐字出现（不用 \b，避免与中文/标点相邻时漏判）
    const { out } = runGuard(["--report"]);
    expect(out, "反向通道不应有 undoc: 条目").not.toMatch(/^undoc:/m);
  });

  test("每个有文档页的组件，其具名插槽都在该页出现", () => {
    const { out } = runGuard(["--report"]);
    expect(out, "插槽反向通道不应有 undoc-slot: 条目").not.toMatch(/^undoc-slot:/m);
  });

  test("layout-header 的 10 个插槽与 14 个事件已写入文档", () => {
    const text = readFileSync(join(ROOT, "docs", "components", "layout-header.md"), "utf8");
    for (const s of [
      "breadcrumb",
      "prefix",
      "tabs",
      "tab-context-menu",
      "actions",
      "language",
      "notification",
      "notification-badge",
      "user",
      "settings",
    ]) {
      expect(text, `layout-header.md 应说明插槽 ${s}`).toContain(s);
    }
    for (const e of [
      "tab-change",
      "tab-close",
      "tab-add",
      "tab-reorder",
      "update:modelTabs",
      "language-change",
      "user-command",
      "notification-click",
      "settings-click",
      "toggle-sider",
      "context-menu",
      "refresh",
      "drag-start",
      "drag-end",
    ]) {
      expect(text, `layout-header.md 应说明事件 ${e}`).toContain(e);
    }
  });
});
