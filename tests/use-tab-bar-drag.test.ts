/**
 * useTabBarDrag 测试 — 拖拽排序、placeholder 计算、插入指示器、touch 拖拽与事件发射。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { computed, defineComponent, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useTabBarDrag } from "../src/composables/use-tab-bar-drag";

type Tab = { key: string; title: string };

let currentWrapper: ReturnType<typeof mount> | null = null;

function setup() {
  const header = document.createElement("div");
  const nav = document.createElement("div");
  const tabEls: HTMLElement[] = [];
  for (let i = 0; i < 3; i++) {
    const el = document.createElement("div");
    el.dataset.key = `t${i}`;
    el.dataset.index = String(i);
    Object.defineProperty(el, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ left: i * 100, right: i * 100 + 80, top: 0, height: 40, width: 80 }),
    });
    nav.appendChild(el);
    tabEls.push(el);
  }

  const tabs: Tab[] = [
    { key: "t0", title: "Tab 0" },
    { key: "t1", title: "Tab 1" },
    { key: "t2", title: "Tab 2" },
  ];
  const mergedTabs = computed(() => tabs);
  const events: unknown[][] = [];
  const emit = (e: string, ...args: unknown[]) => events.push([e, ...args]);

  const Comp = defineComponent({
    setup() {
      const api = useTabBarDrag(
        ref<HTMLElement | undefined>(header),
        ref<HTMLElement | undefined>(nav),
        mergedTabs,
        emit as never,
      );
      return { ...api };
    },
    template: `<div>tabs</div>`,
  });
  const wrapper = mount(Comp);
  currentWrapper = wrapper;
  return { wrapper, vm: wrapper.vm, header, nav, tabEls, events, tabs };
}

function dragEvent(clientX = 0): DragEvent {
  const dt = { effectAllowed: "", setData: () => {} };
  return {
    dataTransfer: dt,
    clientX,
    target: document.createElement("div"),
  } as unknown as DragEvent;
}

function touchEvent(clientX: number, clientY = 0): TouchEvent {
  return {
    touches: [{ clientX, clientY }],
  } as unknown as TouchEvent;
}

afterEach(() => {
  currentWrapper?.unmount();
  currentWrapper = null;
});

describe("useTabBarDrag — mouse drag & drop", () => {
  test("handleDragStart sets dragIndex and emits drag-start", () => {
    const { vm, events } = setup();
    vm.handleDragStart(1, dragEvent(50));
    expect(vm.dragIndex).toBe(1);
    expect(events[0]).toEqual(["drag-start", 1, { key: "t1", title: "Tab 1" }]);
  });

  test("handleDragOver computes placeholder when moving right", () => {
    const { vm } = setup();
    vm.handleDragStart(1, dragEvent());
    vm.handleDragOver(dragEvent(), 2);
    expect(vm.dragOverIndex).toBe(2);
    expect(vm.placeholderIndex).toBe(1);
    expect(vm.showInsertIndicator).toBe(true);
  });

  test("handleDragOver hides indicator without an active drag", () => {
    const { vm } = setup();
    vm.handleDragOver(dragEvent(), 2);
    expect(vm.showInsertIndicator).toBe(false);
  });

  test("handleDrop reorders tabs and emits reorder + successful drag-end", () => {
    const { vm, events, tabs } = setup();
    vm.handleDragStart(1, dragEvent());
    vm.handleDrop(2);
    expect(events).toContainEqual([
      "reorder",
      { from: 1, to: 2, tabs: [tabs[0], tabs[2], tabs[1]], tab: tabs[1] },
    ]);
    expect(events).toContainEqual(["drag-end", { from: 1, to: 2, success: true }]);
    expect(vm.dragIndex).toBe(null);
  });

  test("handleDrop on same index emits a failed drag-end without reorder", () => {
    const { vm, events } = setup();
    vm.handleDragStart(1, dragEvent());
    vm.handleDrop(1);
    expect(events).toContainEqual(["drag-end", { from: -1, to: -1, success: false }]);
    expect(events.some((e) => e[0] === "reorder")).toBe(false);
  });

  test("一次成功 drop 只发一条 drag-end（原生 dragend 不补发）", () => {
    const { vm, events } = setup();
    vm.handleDragStart(0, dragEvent());
    vm.handleDrop(2);
    // 浏览器在 drop 之后**必然**再触发一次 dragend
    vm.handleDragEnd();

    const ends = events.filter((e) => e[0] === "drag-end");
    // 修复前：true → false（原生 dragend 再来一条共 3 条）
    expect(ends).toHaveLength(1);
    expect(ends[0]![1]).toEqual({ from: 0, to: 2, success: true });
  });

  test("原地 drop 后原生 dragend 同样不补发第二条", () => {
    const { vm, events } = setup();
    vm.handleDragStart(1, dragEvent());
    vm.handleDrop(1);
    vm.handleDragEnd();

    const ends = events.filter((e) => e[0] === "drag-end");
    expect(ends).toHaveLength(1);
    expect(ends[0]![1]).toEqual({ from: -1, to: -1, success: false });
  });

  test("handleDragEnd resets all drag state", () => {
    const { vm, events } = setup();
    vm.handleDragStart(1, dragEvent());
    vm.handleDragOver(dragEvent(), 2);
    vm.handleDragEnd();
    expect(vm.dragIndex).toBe(null);
    expect(vm.dragOverIndex).toBe(null);
    expect(vm.placeholderIndex).toBe(null);
    expect(vm.showInsertIndicator).toBe(false);
    expect(events).toContainEqual(["drag-end", { from: -1, to: -1, success: false }]);
  });
});

describe("useTabBarDrag — touch drag", () => {
  test("handleTouchStart activates touch drag and emits drag-start", () => {
    const { vm, events } = setup();
    vm.handleTouchStart(touchEvent(100), 0);
    expect(vm.touchDragState.isDragging).toBe(true);
    expect(vm.touchDragState.startIndex).toBe(0);
    expect(events).toContainEqual(["drag-start", 0, { key: "t0", title: "Tab 0" }]);
  });

  test("handleTouchEnd on same index cancels without reorder", () => {
    const { vm, events } = setup();
    vm.handleTouchStart(touchEvent(100), 0);
    vm.handleTouchEnd(touchEvent(100));
    expect(vm.touchDragState.isDragging).toBe(false);
    expect(vm.dragIndex).toBe(null);
    expect(events).toContainEqual(["drag-end", { from: -1, to: -1, success: false }]);
    expect(events.some((e) => e[0] === "reorder")).toBe(false);
  });

  test("touch move to another index and end reorders the tabs", () => {
    const { vm, events, tabs } = setup();
    vm.handleTouchStart(touchEvent(100), 0);
    // 拖到第 3 个 tab 区域（rect.left=200）
    vm.handleTouchMove(touchEvent(240), 0);
    expect(vm.touchDragState.currentIndex).toBe(2);
    expect(vm.placeholderIndex).toBe(2);
    vm.handleTouchEnd(touchEvent(240));
    expect(events).toContainEqual([
      "reorder",
      { from: 0, to: 2, tabs: [tabs[1], tabs[2], tabs[0]], tab: tabs[0] },
    ]);
    expect(events).toContainEqual(["drag-end", { from: 0, to: 2, success: true }]);
  });

  test("touch move below the horizontal threshold keeps the index", () => {
    const { vm } = setup();
    vm.handleTouchStart(touchEvent(100), 0);
    vm.handleTouchMove(touchEvent(105), 0);
    expect(vm.touchDragState.currentIndex).toBe(0);
  });
});
