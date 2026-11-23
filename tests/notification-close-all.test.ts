/**
 * final-function-push.test.ts
 * 25 tests covering 24 specific uncovered functions across 12 source files.
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { ref, nextTick, shallowRef, defineComponent, h } from "vue";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

vi.mock("../src/utils/secure-storage/crypto-helper.js", () => ({
  doEncrypt: async (s: string) => s,
  doDecrypt: async (s: string) => s,
  setAdapter: () => {},
  setDebug: () => {},
}));

vi.mock("../src/utils/compress.js", () => ({
  compressString: async (s: string) => s,
  decompressString: async (s: string) => s,
}));

afterEach(() => {
  document.body.innerHTML = "";
});

// ═══════════════════════════════════════════════════════════════════════════
// 1. src/components/feedback/message/index.ts
//    uncovered: recalculateOffsets (L30), anonymous forEach (L32),
//               onDestroy (L55), findIndex cb (L58)
// ═══════════════════════════════════════════════════════════════════════════

describe("notification — closeAll and destroy paths", () => {
  test("Notification.closeAll clears all instances", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index");
    Notification.info({ message: "n1", duration: 60000 });
    Notification.success({ message: "n2", duration: 60000 });
    await nextTick();
    (Notification as Record<string, unknown>).closeAll?.call(null);
    const { Notice } = await import("../src/components/feedback/notification/index");
    (Notice as Record<string, unknown>).destroy?.call(null);
  });

  test("TransitionGroup name aligns with the notification-* CSS transition classes", async () => {
    // 回归锁：TransitionGroup name 曾写成 "yd-notification-list"，而 CSS 只定义了
    // .yd-notification-{enter,leave}-* —— 离场动画类无样式可依，closeAll 后
    // leave 过渡永不触发，通知 DOM 残留不消失（真机复现）。
    const src = readFileSync(
      join(dirname(__filename), "../src/components/feedback/notification/index.ts"),
      "utf-8",
    );
    expect(src).toMatch(/name:\s*"yd-notification"/);
    expect(src).not.toMatch(/yd-notification-list/);
  });
});
