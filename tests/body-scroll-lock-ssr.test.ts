/**
 * useBodyScrollLock 的 SSR 安全性。
 *
 * 原实现直接读写 `document.body.style.overflow`。`useBodyScrollLock` 用
 * `immediate: true` 挂 watch，因此**首帧就为 true** 的受控 prop（`YdSourcePanel`
 * 的 `visible`、`YdMarkdown` 的 `fullscreen`）会在服务端 setup 阶段直接抛
 * `ReferenceError: document is not defined`——整页服务端渲染挂掉，而不是少一个浮层。
 *
 * 契约：无 `document` 时不计数、不抛错；客户端水合后同一段 setup 重新执行，
 * 那时才真正上锁。
 *
 * ⚠️ 必须在 node 环境跑：happy-dom 的全局 `document` 会让「服务端」也真的上锁，
 * 于是这个文件无法复现真实的 SSR 条件。
 */
// @vitest-environment node
import { describe, test, expect } from "vite-plus/test";
import { createSSRApp, h, defineComponent, ref } from "vue";
import { renderToString } from "vue/server-renderer";
import {
  lockBodyScroll,
  unlockBodyScroll,
  useBodyScrollLock,
} from "../src/composables/use-body-scroll-lock";

describe("useBodyScrollLock · SSR", () => {
  test("环境确实无 document", () => {
    expect(typeof document).toBe("undefined");
  });

  test("lockBodyScroll 不抛错且不计数", () => {
    expect(() => lockBodyScroll()).not.toThrow();
    expect(() => lockBodyScroll()).not.toThrow();
    expect(() => unlockBodyScroll()).not.toThrow();

    // 反证 lockCount 仍为 0：补一个 document 桩后再锁一次，
    // 若 SSR 那两次调用计了数，lockCount 已是 2，这把锁一解 overflow 就会变回 auto。
    const stub = { body: { style: { overflow: "auto" as string } } };
    // @ts-expect-error 服务端环境本就没有 document
    globalThis.document = stub;
    try {
      lockBodyScroll();
      expect(stub.body.style.overflow).toBe("hidden");
      unlockBodyScroll();
      expect(stub.body.style.overflow).toBe("auto");
    } finally {
      // @ts-expect-error 还原服务端环境
      delete globalThis.document;
    }
    expect(typeof document).toBe("undefined");
  });

  test("首帧 active=true 的组件可完成服务端渲染", async () => {
    const Panel = defineComponent({
      setup() {
        useBodyScrollLock(ref(true));
        return () => h("div", { class: "panel" }, "panel");
      },
    });
    const html = await renderToString(createSSRApp({ render: () => h(Panel) }));
    expect(html).toContain("panel");
  });
});
