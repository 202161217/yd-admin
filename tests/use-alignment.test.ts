/**
 * use-alignment 测试 — 六个方向的对齐计算与事件派发。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { computed, ref } from "vue";
import { useAlignment } from "../src/components/data-display/flow-chart/use-alignment";
import type { FlowNode } from "../src/components/data-display/flow-chart/types";

const N1: FlowNode = { id: "n1", label: "N1", type: "rect", x: 100, y: 100 };
const N2: FlowNode = { id: "n2", label: "N2", type: "rect", x: 300, y: 200 };

function makeHarness() {
  const nodes = ref<FlowNode[]>([{ ...N1 }, { ...N2 }]);
  const displayNodes = computed(() => nodes.value);
  const selectedNodeIds = ref<Set<string>>(new Set());
  const pushState = vi.fn();
  const emit = vi.fn();
  const api = useAlignment(displayNodes, selectedNodeIds, { pushState, emit });
  return { nodes, displayNodes, selectedNodeIds, pushState, emit, api };
}

describe("useAlignment", () => {
  test("does nothing with fewer than two selected", () => {
    const h = makeHarness();
    h.selectedNodeIds.value = new Set(["n1"]);
    h.api.alignSelectedNodes("left");
    expect(h.pushState).not.toHaveBeenCalled();
    expect(h.emit).not.toHaveBeenCalled();
  });

  test("aligns to left edge", () => {
    const h = makeHarness();
    h.selectedNodeIds.value = new Set(["n1", "n2"]);
    h.api.alignSelectedNodes("left");
    expect(h.pushState).toHaveBeenCalledTimes(1);
    expect(h.emit).toHaveBeenCalledWith("position-change", "n1", 100, 100);
    expect(h.emit).toHaveBeenCalledWith("position-change", "n2", 100, 200);
  });

  test("aligns to right edge", () => {
    const h = makeHarness();
    h.selectedNodeIds.value = new Set(["n1", "n2"]);
    h.api.alignSelectedNodes("right");
    expect(h.emit).toHaveBeenCalledWith("position-change", "n1", 300, 100);
    expect(h.emit).toHaveBeenCalledWith("position-change", "n2", 300, 200);
  });

  test("aligns to horizontal center", () => {
    const h = makeHarness();
    h.selectedNodeIds.value = new Set(["n1", "n2"]);
    h.api.alignSelectedNodes("centerH");
    expect(h.emit).toHaveBeenCalledWith("position-change", "n1", 200, 100);
    expect(h.emit).toHaveBeenCalledWith("position-change", "n2", 200, 200);
  });

  test("aligns to top edge", () => {
    const h = makeHarness();
    h.selectedNodeIds.value = new Set(["n1", "n2"]);
    h.api.alignSelectedNodes("top");
    expect(h.emit).toHaveBeenCalledWith("position-change", "n1", 100, 100);
    expect(h.emit).toHaveBeenCalledWith("position-change", "n2", 300, 100);
  });

  test("aligns to bottom edge", () => {
    const h = makeHarness();
    h.selectedNodeIds.value = new Set(["n1", "n2"]);
    h.api.alignSelectedNodes("bottom");
    expect(h.emit).toHaveBeenCalledWith("position-change", "n1", 100, 200);
    expect(h.emit).toHaveBeenCalledWith("position-change", "n2", 300, 200);
  });

  test("aligns to vertical center", () => {
    const h = makeHarness();
    h.selectedNodeIds.value = new Set(["n1", "n2"]);
    h.api.alignSelectedNodes("centerV");
    expect(h.emit).toHaveBeenCalledWith("position-change", "n1", 100, 150);
    expect(h.emit).toHaveBeenCalledWith("position-change", "n2", 300, 150);
  });

  test("pushes history but skips when selected nodes resolve to <2", () => {
    const h = makeHarness();
    h.selectedNodeIds.value = new Set(["n1", "ghost"]);
    h.api.alignSelectedNodes("left");
    expect(h.pushState).toHaveBeenCalledTimes(1);
    expect(h.emit).not.toHaveBeenCalled();
  });
});
