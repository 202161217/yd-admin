/**
 * 首帧即打开的弹层在 SSR 下不得崩。
 *
 * 弹层组件用 `watch(..., { immediate: true })` 记录「打开前的焦点」以便关闭后归还。
 * `immediate` 在 **setup 阶段同步执行**，而 `renderToString` 无 `document` —— 裸读
 * `document.activeElement` 直接抛 `TypeError: Cannot read properties of undefined
 * (reading 'activeElement')`，整页 SSR 失败。
 *
 * 三个受影响的组件全部是「打开态来自 props」的覆盖层：
 * `YdTour`（`modelValue`）、`YdSourcePanel`（`visible`）、
 * `YdShortcutHelpOverlay`（`visible`）。`YdCopilot` 一并纳入对照。
 *
 * ⚠️ 两个会让用例变成假绿的坑：
 * ① happy-dom 环境下全局 `document` 存在，直接 `renderToString` 测不出这条 ——
 *    必须显式 `stubGlobal("document", undefined)`；
 * ② `YdShortcutHelpOverlay` 的 watcher 回调是 `async`，抛出的异常**不会**让
 *    `renderToString` 拒绝（它已成为异步回调里的未处理拒绝），只断言「不抛」会
 *    永远通过。必须挂 `app.config.errorHandler` 同时捕获两类错误。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import YdTour from "../src/components/feedback/tour/tour.vue";
import YdSourcePanel from "../src/components/base/source-panel/source-panel.vue";
import YdCopilot from "../src/components/base/copilot/copilot.vue";
import YdShortcutHelpOverlay from "../src/components/data-display/flow-chart/components/shortcut-help-overlay.vue";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** 无 `document` 环境渲染，返回 [html, 渲染期间捕获的错误] */
async function renderWithoutDocument(node: () => unknown): Promise<[string, unknown[]]> {
  const errors: unknown[] = [];
  vi.stubGlobal("document", undefined);
  const app = createSSRApp({ render: () => h(node as never) });
  app.config.errorHandler = (err) => {
    errors.push(err);
  };
  const html = await renderToString(app);
  // async watcher 回调的拒绝在微任务里落地，等它跑完再读 errors
  await new Promise((resolve) => setTimeout(resolve, 0));
  return [html, errors];
}

describe("首帧打开 + SSR 无 document", () => {
  test("YdTour modelValue=true 不抛", async () => {
    const [html, errors] = await renderWithoutDocument(() =>
      h(YdTour, {
        modelValue: true,
        steps: [{ target: "#a", title: "标题", description: "描述" }],
      }),
    );
    expect(errors).toEqual([]);
    expect(typeof html).toBe("string");
  });

  test("YdSourcePanel visible=true 不抛且渲染可见态", async () => {
    const [html, errors] = await renderWithoutDocument(() =>
      h(YdSourcePanel, { visible: true, sources: [{ title: "A", url: "https://a.example" }] }),
    );
    expect(errors).toEqual([]);
    expect(html).toContain("yd-source-panel--visible");
  });

  test("YdShortcutHelpOverlay visible=true 不抛", async () => {
    const [, errors] = await renderWithoutDocument(() =>
      h(YdShortcutHelpOverlay, { visible: true }),
    );
    expect(errors).toEqual([]);
  });

  test("YdCopilot modelValue=true 不抛（对照）", async () => {
    const [html, errors] = await renderWithoutDocument(() =>
      h(YdCopilot, { modelValue: true, showTrigger: false }),
    );
    expect(errors).toEqual([]);
    expect(html).toContain("yd-copilot");
  });
});
