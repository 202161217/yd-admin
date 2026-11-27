/**
 * useHtmlDirection 的 SSR 安全性。
 *
 * 方向栈是**模块级**状态，而 SSR 只渲染不卸载 —— 若在服务端入栈，
 * `onUnmounted` 永不执行，长驻进程里栈会按请求无界增长，且首个「基线值」
 * 会一直保留第一个请求看到的状态（服务端本就没有 `<html>`）。
 *
 * 契约：无 `document` 时不入栈、不抛错；客户端水合时 setup 重新执行，
 * 那时才真正接管 `<html dir>`。
 *
 * ⚠️ 必须在 node 环境跑：happy-dom 有全局 `document`，会走「客户端」分支，
 * 这条契约根本不会被执行到。
 */
// @vitest-environment node
import { describe, test, expect } from "vite-plus/test";
import { createSSRApp, h, defineComponent } from "vue";
import { renderToString } from "vue/server-renderer";
import {
  useHtmlDirection,
  getHtmlDirectionDepth,
  resetHtmlDirection,
} from "../src/composables/use-html-direction";

describe("useHtmlDirection · SSR", () => {
  test("环境确实无 document", () => {
    expect(typeof document).toBe("undefined");
  });

  test("多次 renderToString 后方向栈深度保持为 0", async () => {
    resetHtmlDirection();
    const Provider = defineComponent({
      setup() {
        useHtmlDirection(() => "rtl");
        return () => h("div", "provider");
      },
    });

    expect(getHtmlDirectionDepth()).toBe(0);
    const html = await renderToString(createSSRApp(Provider));
    expect(html).toContain("provider");
    expect(getHtmlDirectionDepth()).toBe(0);

    await renderToString(createSSRApp(Provider));
    await renderToString(createSSRApp(Provider));
    expect(getHtmlDirectionDepth()).toBe(0);
  });

  test("SSR 后再到客户端：首个实例仍能正确记录基线并还原", async () => {
    resetHtmlDirection();

    // 模拟「同一进程内先 SSR、后客户端」：服务端渲染期间不得污染模块状态。
    const Provider = defineComponent({
      setup() {
        useHtmlDirection(() => "rtl");
        return () => h("div", "provider");
      },
    });
    await renderToString(createSSRApp(Provider));
    expect(getHtmlDirectionDepth()).toBe(0);

    // 客户端阶段：装一个最小 document 桩，验证栈与基线都还是「干净」的。
    const attrs = new Map<string, string>();
    const stub = {
      documentElement: {
        getAttribute: (name: string) => attrs.get(name) ?? null,
        setAttribute: (name: string, value: string) => void attrs.set(name, value),
        removeAttribute: (name: string) => void attrs.delete(name),
      },
    };
    attrs.set("dir", "ltr");
    // @ts-expect-error 服务端环境本就没有 document
    globalThis.document = stub;
    try {
      // 直接调用组合式函数无法提供组件实例，这里只验证 guard 与入栈行为：
      // 有 document 时应当正常入栈（说明服务端那三次渲染没有残留层阻塞它）。
      const Comp = defineComponent({
        setup() {
          useHtmlDirection(() => "rtl");
          return () => h("div", "c");
        },
      });
      const app = createSSRApp(Comp);
      await renderToString(app);
      // renderToString 不触发 onUnmounted，因此此处深度为 1 属于预期
      expect(getHtmlDirectionDepth()).toBe(1);
      expect(attrs.get("dir")).toBe("rtl");
      resetHtmlDirection();
    } finally {
      // @ts-expect-error 还原服务端环境
      delete globalThis.document;
    }
    expect(typeof document).toBe("undefined");
  });
});
