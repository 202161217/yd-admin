/**
 * `tab-bar` 的激活项滚动不得裸用 `CSS.escape`（审计第 220 轮）。
 *
 * 缺陷形态：`scrollToActive()` 经 `watch(modelValue)` 的 `nextTick` 调度，
 * 且同一文件里还有 `setTimeout` 路径。当宿主没有 `CSS` 全局（小程序 WebView、
 * 旧浏览器；实测全量跑用例时由 `Timeout._onTimeout` 抛 `ReferenceError: CSS
 * is not defined`）时，裸调用直接把整条滚动链路打断。
 *
 * ⚠️ 这条异常**不会让用例天然变红**：它在 `nextTick` 里抛出，脱离断言作用域，
 * vitest 记为 Unhandled Rejection —— 用例本身照常 passed，只有进程退出码为 1。
 * 因此必须显式收集 `unhandledRejection` 再断言为空，否则本文件在缺陷版上也是绿的
 * （首版用例正是这样假绿的）。
 *
 * 同族正确写法在 `chat-page.vue`：`typeof CSS !== "undefined" && CSS.escape
 * ? CSS.escape(id) : id`。本用例锁住 tab-bar 与之同口径。
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";

const TABS = [
  { key: "a", label: "A" },
  { key: "b", label: "B" },
  { key: "c", label: "C" },
];

let originalCss: unknown;
let rejections: unknown[] = [];
const collect = (reason: unknown) => rejections.push(reason);

beforeEach(() => {
  originalCss = (globalThis as { CSS?: unknown }).CSS;
  rejections = [];
  process.on("unhandledRejection", collect);
});

afterEach(() => {
  process.off("unhandledRejection", collect);
  (globalThis as { CSS?: unknown }).CSS = originalCss;
  vi.restoreAllMocks();
});

/** 卸载 globalThis.CSS，模拟无 CSS 全局的宿主 */
function removeCssGlobal() {
  delete (globalThis as { CSS?: unknown }).CSS;
}

/** 让 nextTick 与其后的微任务队列都排空 */
async function settle() {
  await flushPromises();
  await new Promise((r) => setTimeout(r, 0));
  await flushPromises();
}

describe("tab-bar：缺少 CSS 全局时滚动激活项不得抛错", () => {
  test("无 CSS 全局时切换激活项不产生未捕获异常", async () => {
    removeCssGlobal();
    expect(typeof (globalThis as { CSS?: unknown }).CSS).toBe("undefined");

    const wrapper = mount(YdTabBar, {
      props: { tabs: TABS, modelValue: "a" },
      attachTo: document.body,
    });
    await settle();

    await wrapper.setProps({ modelValue: "c" });
    await settle();

    expect(rejections).toEqual([]);
    expect(wrapper.findAll('[role="tab"]').length).toBeGreaterThan(0);
    wrapper.unmount();
  });

  test("有 CSS 全局时正常转义并保持原有滚动行为（正向对照）", async () => {
    // 正向对照：不删除 CSS，验证修复没有把正常路径改坏。
    // 这里只断言渲染与激活态，不断言滚动像素（happy-dom 不做布局）。
    const wrapper = mount(YdTabBar, {
      props: { tabs: TABS, modelValue: "a" },
      attachTo: document.body,
    });
    await settle();

    await wrapper.setProps({ modelValue: "b" });
    await settle();

    const active = wrapper.find('[role="tab"][aria-selected="true"]');
    expect(active.exists()).toBe(true);
    expect(active.attributes("data-key")).toBe("b");
    expect(rejections).toEqual([]);
    wrapper.unmount();
  });
});
