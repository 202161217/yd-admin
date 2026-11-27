/**
 * 「减少动态偏好」必须作用到**JS 发起的滚动**上。
 *
 * `tokens/animation.css` 已在 `prefers-reduced-motion: reduce` 下把 `scroll-behavior`
 * 强制为 `auto !important`，但按 CSSOM View，`behavior: "smooth"` 是**无条件**平滑，
 * 只有 `"auto"`/省略才去读那个 CSS 属性。因此写死 `{ behavior: "smooth" }` 的
 * `scrollIntoView` / `scrollTo`、以及手写 rAF 缓动（`YdBackTop`）都完全绕过那份契约：
 * 系统开关打开后这些滚动照旧全速动画（WCAG 2.1 SC 2.3.3）。
 *
 * 每条用例都成对：reduce 时必须 `"auto"`，**默认（不 reduce）时必须仍是 `"smooth"`**
 * —— 缺了后半句，「压根没滚动」也会让前半句通过。
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import YdAgentWorkflow from "../src/components/base/agent-workflow/agent-workflow.vue";
import YdAnchor from "../src/components/navigation/anchor/anchor.vue";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import YdInput from "../src/components/base/input/input.vue";
import YdBackTop from "../src/components/navigation/back-top/back-top.vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";
import { useFormSchema } from "../src/components/form/useFormSchema";
import { prefersReducedMotion, scrollBehavior } from "../src/utils/prefers-reduced-motion";

/** 打桩系统偏好；`reduce: null` 表示移除 matchMedia（模拟老宿主 / SSR 分支） */
function stubReducedMotion(reduce: boolean | null) {
  if (reduce === null) {
    vi.stubGlobal("matchMedia", undefined);
    return;
  }
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("prefers-reduced-motion") ? reduce : false,
      media: query,
    })),
  );
}

function captureScrollIntoView(el: Element) {
  const spy = vi.fn();
  (el as unknown as { scrollIntoView: typeof spy }).scrollIntoView = spy;
  return spy;
}

beforeEach(() => {
  stubReducedMotion(false);
});
afterEach(() => {
  // 断言失败会跳过用例内的清理语句，残留的同 id 节点会让下一条用例的
  // `getElementById` 命中旧元素（spy 打在另一个节点上 → 恒 0 次调用）
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("prefers-reduced-motion 工具", () => {
  test("reduce 时 scrollBehavior 为 auto，默认时为 smooth", () => {
    stubReducedMotion(true);
    expect(prefersReducedMotion()).toBe(true);
    expect(scrollBehavior()).toBe("auto");

    stubReducedMotion(false);
    expect(prefersReducedMotion()).toBe(false);
    expect(scrollBehavior()).toBe("smooth");
  });

  test("matchMedia 缺失（SSR / 老宿主）时按「不减少」处理，不抛错", () => {
    stubReducedMotion(null);
    expect(() => scrollBehavior()).not.toThrow();
    expect(scrollBehavior()).toBe("smooth");
  });

  test("matchMedia 抛错时回落「不减少」", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => {
        throw new Error("boom");
      }),
    );
    expect(prefersReducedMotion()).toBe(false);
  });
});

describe("YdAgentWorkflow 时间线跳步", () => {
  const steps = [
    { id: "s1", title: "一" },
    { id: "s2", title: "二" },
  ];

  async function clickTimeline(reduce: boolean) {
    stubReducedMotion(reduce);
    // showTimeline 默认 false，不开就渲染不出时间线（断言会变成「元素不存在」）
    const w = mount(YdAgentWorkflow, { props: { steps, showTimeline: true } });
    await nextTick();
    // 时间线是**导航控件**，滚动的目标却是上面的步骤卡片（[data-step-index]）
    const timelineSteps = w.findAll(".yd-agent-workflow__timeline-step");
    expect(timelineSteps.length).toBe(2);
    const cards = w.findAll("[data-step-index]");
    expect(cards.length).toBe(2);
    const spy = captureScrollIntoView(cards[0]!.element);
    await timelineSteps[0]!.trigger("click");
    expect(spy).toHaveBeenCalledTimes(1);
    const arg = spy.mock.calls[0]![0] as { behavior: string; block: string };
    w.unmount();
    return arg;
  }

  test("reduce 时瞬时定位（behavior=auto），block 不变", async () => {
    const arg = await clickTimeline(true);
    expect(arg).toEqual({ behavior: "auto", block: "center" });
  });

  test("默认时仍走平滑动画", async () => {
    const arg = await clickTimeline(false);
    expect(arg).toEqual({ behavior: "smooth", block: "center" });
  });
});

describe("YdAnchor 点击跳转", () => {
  const items = [{ title: "一", href: "#rm-intro" }];

  function mountWithTarget(reduce: boolean) {
    stubReducedMotion(reduce);
    const el = document.createElement("div");
    el.id = "rm-intro";
    document.body.appendChild(el);
    const spy = captureScrollIntoView(el);
    const w = mount(YdAnchor, { props: { items }, attachTo: document.body });
    return { w, spy, el };
  }

  test("reduce 时瞬时定位（behavior=auto）", async () => {
    const { w, spy, el } = mountWithTarget(true);
    await w.find("a").trigger("click");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]![0]).toEqual({ behavior: "auto", block: "start" });
    w.unmount();
    el.remove();
  });

  test("默认时仍走平滑动画", async () => {
    const { w, spy, el } = mountWithTarget(false);
    await w.find("a").trigger("click");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]![0]).toEqual({ behavior: "smooth", block: "start" });
    w.unmount();
    el.remove();
  });
});

describe("useFormSchema.scrollToField（公开方法）", () => {
  function setup(reduce: boolean) {
    stubReducedMotion(reduce);
    const container = document.createElement("div");
    const target = document.createElement("div");
    target.dataset.field = "name";
    // happy-dom 的属性选择器可用，这里直接用真实查询
    container.appendChild(target);
    const spy = captureScrollIntoView(target);
    const { actions } = useFormSchema([]);
    actions.scrollToField("name", container);
    return spy;
  }

  test("reduce 时瞬时定位（behavior=auto）", () => {
    const spy = setup(true);
    expect(spy).toHaveBeenCalledWith({ behavior: "auto", block: "center" });
  });

  test("默认时仍走平滑动画", () => {
    const spy = setup(false);
    expect(spy).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
  });
});

describe("YdForm scrollToFirstError", () => {
  /**
   * 必须挂真实 FormItem —— 没有注册项时 `validate()` 对空注册表恒返回
   * `{ valid: true }`，`scrollToFirstError` 分支根本走不到（探针会假绿）。
   */
  async function submitAndCapture(reduce: boolean, scrollToFirstError: boolean | "smooth") {
    stubReducedMotion(reduce);
    const w = mount(
      {
        components: { YdForm, YdFormItem, YdInput },
        data: () => ({ model: {}, rules: { name: [{ required: true, message: "必填" }] } }),
        template: `
          <YdForm :model-value="model" :rules="rules" :scroll-to-first-error="sfe">
            <YdFormItem prop="name" label="名称"><YdInput v-model="model.name" /></YdFormItem>
          </YdForm>`,
        computed: { sfe: () => scrollToFirstError },
      },
      { attachTo: document.body },
    );
    await nextTick();
    const item = w.find('[data-prop="name"]');
    expect(item.exists()).toBe(true);
    const spy = captureScrollIntoView(item.element);
    await w.find("form").trigger("submit");
    await flushPromises();
    await nextTick();
    return { w, spy };
  }

  test("布尔 true + reduce 时瞬时定位（behavior=auto）", async () => {
    const { w, spy } = await submitAndCapture(true, true);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]![0]).toEqual({ behavior: "auto", block: "center" });
    w.unmount();
  });

  test("布尔 true + 默认时仍走平滑动画", async () => {
    const { w, spy } = await submitAndCapture(false, true);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]![0]).toEqual({ behavior: "smooth", block: "center" });
    w.unmount();
  });

  test('显式字符串 "smooth" 是消费者意图，reduce 下也不改写', async () => {
    const { w, spy } = await submitAndCapture(true, "smooth");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]![0]).toEqual({ behavior: "smooth", block: "center" });
    w.unmount();
  });
});

describe("YdTree.scrollToNode（公开方法）", () => {
  async function scrollAndCapture(reduce: boolean) {
    stubReducedMotion(reduce);
    const w = mount(YdTree, {
      props: {
        data: [
          { key: "n1", label: "一" },
          { key: "n2", label: "二" },
        ],
      },
      attachTo: document.body,
    });
    await flushPromises();
    const nodeEl = w.find('[data-node-key="n2"]');
    expect(nodeEl.exists()).toBe(true);
    const spy = captureScrollIntoView(nodeEl.element);
    await (w.vm as unknown as { scrollToNode: (k: string) => Promise<void> }).scrollToNode("n2");
    await flushPromises();
    expect(spy).toHaveBeenCalledTimes(1);
    const arg = spy.mock.calls[0]![0] as { behavior: string; block: string };
    w.unmount();
    return arg;
  }

  test("reduce 时瞬时定位（behavior=auto），block 不变", async () => {
    expect(await scrollAndCapture(true)).toEqual({ behavior: "auto", block: "nearest" });
  });

  test("默认时仍走平滑动画", async () => {
    expect(await scrollAndCapture(false)).toEqual({ behavior: "smooth", block: "nearest" });
  });
});

describe("YdMarkdown TOC 跳转", () => {
  async function clickToc(reduce: boolean) {
    stubReducedMotion(reduce);
    const w = mount(YdMarkdown, {
      props: { showToc: true, editable: false, modelValue: "# Alpha\n\n正文\n\n## Beta\n\n正文\n" },
    });
    // marked 是动态 import + 150ms 防抖，只推 nextTick 动不了 import 链
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline && !w.find(".yd-markdown__toc-item").exists()) {
      await new Promise((r) => setTimeout(r, 20));
      await nextTick();
    }
    const items = w.findAll(".yd-markdown__toc-item");
    expect(items.length).toBeGreaterThan(0);
    const content = w.find(".yd-markdown__content").element as HTMLElement;
    const scrollTo = vi.fn();
    (content as unknown as { scrollTo: typeof scrollTo }).scrollTo = scrollTo;
    await items[0]!.trigger("click");
    await nextTick();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    const arg = scrollTo.mock.calls[0]![0] as { behavior: string };
    w.unmount();
    return arg;
  }

  test("reduce 时瞬时定位（behavior=auto）", async () => {
    expect((await clickToc(true)).behavior).toBe("auto");
  });

  test("默认时仍走平滑动画", async () => {
    expect((await clickToc(false)).behavior).toBe("smooth");
  });
});

describe("YdBackTop 手写 rAF 缓动", () => {
  let rafQueue: Array<(ts: number) => void> = [];
  function installRafStub() {
    rafQueue = [];
    vi.stubGlobal("requestAnimationFrame", (cb: (ts: number) => void) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {
      rafQueue = [];
    });
  }
  function flushRaf(ts: number) {
    const q = rafQueue;
    rafQueue = [];
    q.forEach((cb) => cb(ts));
  }
  function setWindowScroll(value: number) {
    document.documentElement.scrollTop = value;
    document.body.scrollTop = value;
    window.dispatchEvent(new Event("scroll"));
  }

  beforeEach(() => {
    installRafStub();
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  });

  test("reduce 时不排帧，点击即瞬时回顶", async () => {
    stubReducedMotion(true);
    const w = mount(YdBackTop, { props: { height: 100, duration: 500 } });
    await flushPromises();
    setWindowScroll(500);
    await nextTick();

    await w.find(".yd-back-top").trigger("click");
    // 没有排任何帧
    expect(rafQueue.length).toBe(0);
    // 且已经回到顶部
    expect(document.documentElement.scrollTop).toBe(0);
    w.unmount();
  });

  test("默认时排帧并逐帧推进（正对照）", async () => {
    stubReducedMotion(false);
    const w = mount(YdBackTop, { props: { height: 100, duration: 500 } });
    await flushPromises();
    setWindowScroll(500);
    await nextTick();

    await w.find(".yd-back-top").trigger("click");
    expect(rafQueue.length).toBe(1);
    // 第一帧建立起点（elapsed=0，位置仍为 from）
    flushRaf(1000);
    expect(document.documentElement.scrollTop).toBe(500);
    // 过半后应位于中间位置
    flushRaf(1250);
    const mid = document.documentElement.scrollTop;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(500);
    w.unmount();
  });
});
