/**
 * 模块级状态在 SSR 下的累积（第五十二轮）。
 *
 * 两者的共同点：注册发生在**组件 setup**（`onEvent` 直接在 setup 顶层调用、
 * `useEscapeLayer` 的 watch 是 `immediate: true`），而 SSR 只渲染不卸载 ——
 * `onUnmounted` 里的清理永远不执行，于是模块级容器按请求无界增长。
 *
 * ⚠️ 必须在 node 环境跑：happy-dom 有全局 document，会走「客户端」分支，
 * 这条缺陷根本不会出现（与 body-scroll-lock 的 SSR 用例同一个理由）。
 */
// @vitest-environment node
import { describe, test, expect } from "vite-plus/test";
import { createSSRApp, h, defineComponent, ref } from "vue";
import { renderToString } from "vue/server-renderer";
import { onEvent, getSubscriptionCounts } from "../src/utils/event-registry";
import { useEscapeLayer, getEscapeLayerDepth } from "../src/composables/use-escape-layer";

const WithEvent = defineComponent({
  setup() {
    const n = ref(0);
    onEvent("click", () => {
      n.value++;
    });
    return () => h("div", String(n.value));
  },
});

const WithLayer = defineComponent({
  setup() {
    // 首帧即打开：YdSourcePanel.visible / YdMarkdown.fullscreen 都是这种形态
    const open = ref(true);
    useEscapeLayer(() => open.value);
    return () => h("div", "panel");
  },
});

describe("event-registry · SSR 不累积订阅", () => {
  test("多次 renderToString 后订阅数保持为 0", async () => {
    expect(getSubscriptionCounts().click ?? 0).toBe(0);
    await renderToString(createSSRApp(WithEvent));
    expect(getSubscriptionCounts().click ?? 0).toBe(0);
    await renderToString(createSSRApp(WithEvent));
    expect(getSubscriptionCounts().click ?? 0).toBe(0);
    await renderToString(createSSRApp(WithEvent));
    expect(getSubscriptionCounts().click ?? 0).toBe(0);
  });

  test("onEvent 在无 document 时返回可安全调用的 unsubscribe", () => {
    const unsub = onEvent("resize", () => {});
    expect(typeof unsub).toBe("function");
    expect(() => unsub()).not.toThrow();
    expect(getSubscriptionCounts().resize ?? 0).toBe(0);
  });
});

describe("useEscapeLayer · SSR 不入栈", () => {
  test("多次 renderToString 后栈深保持为 0", async () => {
    expect(getEscapeLayerDepth()).toBe(0);
    await renderToString(createSSRApp(WithLayer));
    expect(getEscapeLayerDepth()).toBe(0);
    await renderToString(createSSRApp(WithLayer));
    expect(getEscapeLayerDepth()).toBe(0);
    await renderToString(createSSRApp(WithLayer));
    expect(getEscapeLayerDepth()).toBe(0);
  });
});
