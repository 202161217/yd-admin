/**
 * emits 守卫的第三条通道 —— 组件 emit 了、文档没写。
 *
 * `audit-emits.mjs` 原本只有两个方向：死事件（声明了从不 emit）与幻影事件
 * （文档写了组件不 emit）。反向 —— 组件真的 emit 了、文档事件表里没有 ——
 * 属可发现性缺陷，消费者不知道能监听什么。第十六轮实测 `YdLayoutHeader`
 * 13 个事件全缺，当时只手工补了文档。
 */
import { describe, expect, test } from "vite-plus/test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");

function runAudit() {
  const r = spawnSync(process.execPath, [join(ROOT, "scripts", "audit-emits.mjs"), "--check"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  return { code: r.status, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

describe("emits 守卫 — 未文档化事件反向通道", () => {
  test("守卫当前通过且未文档化事件为 0", () => {
    const { code, out } = runAudit();
    expect(code, out).toBe(0);
    expect(out).toContain("未文档化事件 0 项");
  });

  test("layout-header 的 14 个事件都在文档事件表里", () => {
    const text = readFileSync(join(ROOT, "docs", "components", "layout-header.md"), "utf8");
    const section = text.slice(text.indexOf("## 事件"));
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
      expect(section, `应说明事件 ${e}`).toContain(e);
    }
  });

  test("聚合页不会把演示用组件的事件算成自己的", () => {
    // layout-footer.md 为演示完整布局同时 import 了 layout-header，
    // 不能因此要求它在自己的事件表里列出 header 的 14 个事件
    const { out } = runAudit();
    expect(out, "不应把 layout-header 的事件记到 layout-footer 页").not.toContain(
      "layout-footer::tab-change",
    );
  });
});
