import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { ref } from "vue";
import { useTreeDrag } from "../src/components/data-display/tree/use-tree-drag";

const node = (key: string) => ({ key, title: key, children: [] });

function makeHarness(virtualEnabled = () => true) {
  const onDragStart = vi.fn();
  const onDragOver = vi.fn();
  const onDragEnd = vi.fn();
  const onDrop = vi.fn();
  const scrollContainer = ref<HTMLElement>();
  const api = useTreeDrag({
    virtualEnabled,
    onDragStart,
    onDragOver,
    onDragEnd,
    onDrop,
    scrollContainer,
  });
  return { api, onDragStart, onDragOver, onDragEnd, onDrop, scrollContainer };
}

function fakeContainer(scrollTop = 50): HTMLElement {
  const el = document.createElement("div");
  el.scrollTop = scrollTop;
  el.getBoundingClientRect = () =>
    ({
      top: 0,
      bottom: 200,
      left: 0,
      right: 200,
      width: 200,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  return el;
}

beforeEach(() => {
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("useTreeDrag — 拖拽状态", () => {
  test("handleDragStart records the node and notifies", () => {
    const h = makeHarness();
    h.api.handleDragStart(node("a"));
    expect(h.api.dragNode.value?.key).toBe("a");
    expect(h.onDragStart).toHaveBeenCalledWith(expect.objectContaining({ key: "a" }));
  });

  test("handleDragOver records the target node", () => {
    const h = makeHarness();
    h.api.handleDragOver(node("b"));
    expect(h.api.dragOverNode.value?.key).toBe("b");
    expect(h.onDragOver).toHaveBeenCalledWith(expect.objectContaining({ key: "b" }));
  });

  test("handleDragEnd notifies only when something was being dragged", () => {
    const h = makeHarness();
    h.api.handleDragEnd();
    expect(h.onDragEnd).not.toHaveBeenCalled();

    h.api.handleDragStart(node("a"));
    h.api.handleDragEnd();
    expect(h.onDragEnd).toHaveBeenCalledWith(expect.objectContaining({ key: "a" }));
    expect(h.api.dragNode.value).toBeNull();
    expect(h.api.dragOverNode.value).toBeNull();
  });

  test("handleDrop calls onDrop with the position for different nodes", () => {
    const h = makeHarness();
    h.api.handleDragStart(node("a"));
    h.api.handleDrop(node("b"), "after");
    expect(h.onDrop).toHaveBeenCalledWith(
      expect.objectContaining({ key: "a" }),
      expect.objectContaining({ key: "b" }),
      "after",
    );
    expect(h.api.dragNode.value).toBeNull();
  });

  test("handleDrop defaults to the inner position", () => {
    const h = makeHarness();
    h.api.handleDragStart(node("a"));
    h.api.handleDrop(node("b"));
    expect(h.onDrop).toHaveBeenCalledWith(expect.anything(), expect.anything(), "inner");
  });

  test("handleDrop ignores dropping onto the dragged node itself", () => {
    const h = makeHarness();
    h.api.handleDragStart(node("a"));
    h.api.handleDrop(node("a"));
    expect(h.onDrop).not.toHaveBeenCalled();
  });

  test("handleDrop without a dragged node does nothing", () => {
    const h = makeHarness();
    h.api.handleDrop(node("b"));
    expect(h.onDrop).not.toHaveBeenCalled();
  });
});

describe("useTreeDrag — 自动滚动", () => {
  test("auto scrolls up near the top edge", () => {
    let raf: (() => void) | null = null;
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
      raf = cb;
      return 1;
    });
    const h = makeHarness();
    const container = fakeContainer(50);
    h.scrollContainer.value = container;
    h.api.handleDragStart(node("a"));
    h.api.handleContainerDragOver({ clientY: 10 } as DragEvent);
    expect(container.scrollTop).toBe(42);
    expect(raf).not.toBeNull();
    raf!();
    expect(container.scrollTop).toBe(34);
  });

  test("auto scrolls down near the bottom edge", () => {
    let raf: (() => void) | null = null;
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
      raf = cb;
      return 1;
    });
    const h = makeHarness();
    const container = fakeContainer(50);
    h.scrollContainer.value = container;
    h.api.handleDragStart(node("a"));
    h.api.handleContainerDragOver({ clientY: 190 } as DragEvent);
    expect(container.scrollTop).toBe(58);
    expect(raf).not.toBeNull();
  });

  test("stops auto scroll in the middle zone", () => {
    const raf = vi.fn();
    vi.stubGlobal("requestAnimationFrame", raf);
    const h = makeHarness();
    const container = fakeContainer(50);
    h.scrollContainer.value = container;
    h.api.handleDragStart(node("a"));
    h.api.handleContainerDragOver({ clientY: 100 } as DragEvent);
    expect(container.scrollTop).toBe(50);
    expect(raf).not.toHaveBeenCalled();
  });

  test("does nothing without a dragged node", () => {
    let raf = vi.fn();
    vi.stubGlobal("requestAnimationFrame", raf);
    const h = makeHarness();
    const container = fakeContainer(50);
    h.scrollContainer.value = container;
    h.api.handleContainerDragOver({ clientY: 10 } as DragEvent);
    expect(container.scrollTop).toBe(50);
    expect(raf).not.toHaveBeenCalled();
  });

  test("requires an attached scroll container", () => {
    let raf = vi.fn();
    vi.stubGlobal("requestAnimationFrame", raf);
    const h = makeHarness();
    h.api.handleDragStart(node("a"));
    h.api.handleContainerDragOver({ clientY: 10 } as DragEvent);
    expect(raf).not.toHaveBeenCalled();
  });

  test("requires virtual mode", () => {
    let raf = vi.fn();
    vi.stubGlobal("requestAnimationFrame", raf);
    const h = makeHarness(() => false);
    const container = fakeContainer(50);
    h.scrollContainer.value = container;
    h.api.handleDragStart(node("a"));
    h.api.handleContainerDragOver({ clientY: 10 } as DragEvent);
    expect(container.scrollTop).toBe(50);
    expect(raf).not.toHaveBeenCalled();
  });

  test("cleanup cancels any pending scroll raf", () => {
    vi.stubGlobal("requestAnimationFrame", () => 1);
    const cancelSpy = vi.mocked(cancelAnimationFrame);
    const h = makeHarness();
    const container = fakeContainer(50);
    h.scrollContainer.value = container;
    h.api.handleDragStart(node("a"));
    h.api.handleContainerDragOver({ clientY: 10 } as DragEvent);
    h.api.cleanup();
    expect(cancelSpy).toHaveBeenCalled();
  });
});
