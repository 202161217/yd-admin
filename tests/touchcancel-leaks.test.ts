/**
 * 手势被打断（`touchcancel`）时的资源与状态泄漏。
 *
 * 浏览器只在**正常结束**时派发 `touchend`；来电、系统手势、浏览器接管滚动
 * 等打断场景**只派发 `touchcancel`**。只监听 `touchend` 的组件在打断时
 * 永远等不到收尾 —— 状态、监听器、定时器全部残留。
 *
 * 本文件锁住两处实测缺陷：
 *
 * | 组件            | 打断后残留                                                          | 用户可见后果                          |
 * | --------------- | ------------------------------------------------------------------- | ------------------------------------- |
 * | `YdSplit`       | `isDragging` / `body.userSelect:"none"` / document 上的 touchmove   | **整页触摸滚动被永久锁死**（见下）    |
 * | `YdTabs`(拖动)  | 16ms 无限循环的 `autoScrollTimer`                                   | 手指已离开，标签栏**自行持续滑动**    |
 *
 * `YdSplit` 之所以最严重：挂在 `document` 上的 `touchmove` 是 `{passive:false}`
 * 且内部 `e.preventDefault()`，于是打断后**页面上任何地方的触摸滚动都不再生效**，
 * 只有卸载组件（或刷新页面）才恢复。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import Split from "../src/components/layout/split/split.vue";
import TabBar from "../src/components/navigation/tabs/tab-bar.vue";

function touchEvent(
  type: string,
  touches: Array<{ clientX: number; clientY: number }>,
): TouchEvent {
  return new TouchEvent(type, {
    touches: touches as unknown as Touch[],
    bubbles: true,
    cancelable: true,
  });
}

/** 派发一次可取消的 document 级 touchmove，返回它是否被 preventDefault */
function dispatchDocumentTouchMove(): boolean {
  const ev = new TouchEvent("touchmove", {
    touches: [{ clientX: 260, clientY: 50 }] as unknown as Touch[],
    bubbles: true,
    cancelable: true,
  });
  document.dispatchEvent(ev);
  return ev.defaultPrevented;
}

describe("YdSplit — touchcancel 必须与 touchend 同等收尾", () => {
  beforeEach(() => {
    document.body.style.userSelect = "";
  });

  test("touchcancel 后拖拽状态全部复位（正对照：touchend 也能复位）", async () => {
    const w = mount(Split, { props: { defaultSplit: 50 } });
    const divider = w.find(".yd-split__divider");
    expect(divider.exists()).toBe(true);

    divider.element.dispatchEvent(touchEvent("touchstart", [{ clientX: 200, clientY: 50 }]));
    await nextTick();
    // 正对照：touchstart 确实进入了拖拽态
    expect(w.find(".yd-split").classes()).toContain("yd-split--dragging");
    expect(document.body.style.userSelect).toBe("none");

    document.dispatchEvent(new Event("touchcancel"));
    await nextTick();

    expect(w.find(".yd-split").classes()).not.toContain("yd-split--dragging");
    expect(document.body.style.userSelect).toBe("");
    w.unmount();
  });

  test("touchcancel 后 document 上的 touchmove 不再 preventDefault（整页滚动恢复）", async () => {
    const w = mount(Split, { props: { defaultSplit: 50 } });
    const divider = w.find(".yd-split__divider");

    divider.element.dispatchEvent(touchEvent("touchstart", [{ clientX: 200, clientY: 50 }]));
    await nextTick();
    // 拖拽期间必须拦截（这是拖拽本身的正确行为，作为对照）
    expect(dispatchDocumentTouchMove()).toBe(true);

    document.dispatchEvent(new Event("touchcancel"));
    await nextTick();
    // 修复前恒为 true ⇒ 整页触摸滚动被永久锁死
    expect(dispatchDocumentTouchMove()).toBe(false);

    w.unmount();
  });

  test("touchcancel 后 emit 了 drag-end / move-end", async () => {
    const w = mount(Split, { props: { defaultSplit: 50 } });
    w.find(".yd-split__divider").element.dispatchEvent(
      touchEvent("touchstart", [{ clientX: 200, clientY: 50 }]),
    );
    await nextTick();

    document.dispatchEvent(new Event("touchcancel"));
    await nextTick();

    expect(w.emitted("drag-start")).toHaveLength(1);
    expect(w.emitted("drag-end")).toHaveLength(1);
    expect(w.emitted("move-end")).toHaveLength(1);
    w.unmount();
  });

  test("正对照：touchend 路径行为不变", async () => {
    const w = mount(Split, { props: { defaultSplit: 50 } });
    w.find(".yd-split__divider").element.dispatchEvent(
      touchEvent("touchstart", [{ clientX: 200, clientY: 50 }]),
    );
    await nextTick();

    document.dispatchEvent(new Event("touchend"));
    await nextTick();

    expect(w.find(".yd-split").classes()).not.toContain("yd-split--dragging");
    expect(document.body.style.userSelect).toBe("");
    expect(dispatchDocumentTouchMove()).toBe(false);
    w.unmount();
  });

  test("无拖拽时收到 touchcancel 不抛错、不发 drag-end", async () => {
    const w = mount(Split, { props: { defaultSplit: 50 } });
    document.dispatchEvent(new Event("touchcancel"));
    await nextTick();
    // 监听器只在拖拽期间挂载，此时根本收不到；断言的是「无副作用」
    expect(w.emitted("drag-end")).toBeUndefined();
    w.unmount();
  });
});

describe("YdTabs — touchcancel 必须停止自动滚动", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** 让 header 有确定几何，并把手指移到右边缘触发 16ms 自动滚动 */
  async function startAutoScroll(w: Awaited<ReturnType<typeof mountTabBar>>) {
    const header = w.find(".yd-tabs__header").element as HTMLElement;
    header.getBoundingClientRect = () =>
      ({ left: 0, right: 200, top: 0, bottom: 40, width: 200, height: 40, x: 0, y: 0 }) as DOMRect;
    header.scrollLeft = 100;

    const tab = w.find(".yd-tabs__tab").element;
    tab.dispatchEvent(touchEvent("touchstart", [{ clientX: 100, clientY: 20 }]));
    await nextTick();
    // handleTouchMove 要求 |deltaX| > 10 才进入 checkTouchAutoScroll
    tab.dispatchEvent(touchEvent("touchmove", [{ clientX: 195, clientY: 20 }]));
    await nextTick();
    return header;
  }

  function mountTabBar() {
    return mount(TabBar, {
      props: {
        tabs: [
          { key: "a", label: "A" },
          { key: "b", label: "B" },
          { key: "c", label: "C" },
        ],
      },
      attachTo: document.body,
    });
  }

  test("touchcancel 后 autoScrollTimer 停止（正对照：cancel 前确实在滚）", async () => {
    const w = await mountTabBar();
    const header = await startAutoScroll(w);

    // 正对照：定时器确实在工作
    const before = header.scrollLeft;
    vi.advanceTimersByTime(160);
    expect(header.scrollLeft).toBeGreaterThan(before);

    // tab 元素上的 touchcancel（真实浏览器的派发目标）
    w.find(".yd-tabs__tab").element.dispatchEvent(new Event("touchcancel"));
    await nextTick();

    const atCancel = header.scrollLeft;
    vi.advanceTimersByTime(320);
    // 修复前这里会继续增长（实测 180 → 340）
    expect(header.scrollLeft).toBe(atCancel);

    w.unmount();
  });

  test("touchcancel 清空拖拽态并发出 success:false 的 drag-end", async () => {
    const w = await mountTabBar();
    await startAutoScroll(w);

    expect(w.findAll(".yd-tabs__tab--touch-dragging")).toHaveLength(3);

    w.find(".yd-tabs__tab").element.dispatchEvent(new Event("touchcancel"));
    await nextTick();

    expect(w.findAll(".yd-tabs__tab--touch-dragging")).toHaveLength(0);
    const ends = w.emitted("drag-end") ?? [];
    expect(ends).toHaveLength(1);
    expect(ends[0]![0]).toEqual({ from: -1, to: -1, success: false });
    // 取消不得触发重排
    expect(w.emitted("reorder")).toBeUndefined();

    w.unmount();
  });

  test("跨位置 touchend 后 --touch-dragging 必须清空（曾经永久残留）", async () => {
    const w = await mountTabBar();
    const header = await startAutoScroll(w);
    expect(w.findAll(".yd-tabs__tab--touch-dragging")).toHaveLength(3);

    // 模拟手指落到另一位置：直接改 currentIndex 不可行，改走真实事件。
    // getBoundingClientRect 默认全 0，calculateTouchTargetIndex 会落到「小于首个 left ⇒ 0」，
    // 而 startIndex 也是 0，故需要先让某 tab 占据 150~175 区间。
    const tabEls = w.findAll(".yd-tabs__tab").map((t) => t.element as HTMLElement);
    tabEls.forEach((el, i) => {
      el.getBoundingClientRect = () =>
        ({
          left: 150 + i * 50,
          right: 200 + i * 50,
          top: 0,
          bottom: 40,
          width: 50,
          height: 40,
          x: 150 + i * 50,
          y: 0,
        }) as DOMRect;
    });

    tabEls[0]!.dispatchEvent(touchEvent("touchmove", [{ clientX: 260, clientY: 20 }]));
    await nextTick();
    tabEls[0]!.dispatchEvent(new Event("touchend"));
    await nextTick();

    // 修复前：跨位置分支走 handleDrop，touchDragState 从未复位 ⇒ 3 个残留
    expect(w.findAll(".yd-tabs__tab--touch-dragging")).toHaveLength(0);
    // 跨位置落下应真的重排
    expect(w.emitted("reorder") ?? []).toHaveLength(1);
    const ends = w.emitted("drag-end") ?? [];
    expect(ends).toHaveLength(1);
    expect((ends[0]![0] as { success: boolean }).success).toBe(true);
    // 自动滚动同样要停
    const atEnd = header.scrollLeft;
    vi.advanceTimersByTime(320);
    expect(header.scrollLeft).toBe(atEnd);
    w.unmount();
  });

  test("正对照：touchend 路径不受 touchcancel 改动影响", async () => {
    const w = await mountTabBar();
    const header = await startAutoScroll(w);

    w.find(".yd-tabs__tab").element.dispatchEvent(new Event("touchend"));
    await nextTick();

    // touchend 只有一条 drag-end
    expect(w.emitted("drag-end") ?? []).toHaveLength(1);
    expect(w.findAll(".yd-tabs__tab--touch-dragging")).toHaveLength(0);
    // 自动滚动必须已停止（touchend 原有行为，回归保护）
    const atEnd = header.scrollLeft;
    vi.advanceTimersByTime(320);
    expect(header.scrollLeft).toBe(atEnd);
    w.unmount();
  });
});
