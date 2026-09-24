import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useSelection } from "../src/components/data-display/flow-chart/use-selection";

function setup(onDelete?: (nodeIds: string[], connectionIds: string[]) => void) {
  const nodes = ref([{ id: "n1" }, { id: "n2" }]);
  const connections = ref([{ id: "c1" }]);
  return useSelection(nodes, connections, onDelete ? { onDelete } : undefined);
}

describe("useSelection — 节点选择", () => {
  test("selectNode selects a single node", () => {
    const api = setup();
    api.selectNode("n1");
    expect(api.isNodeSelected("n1")).toBe(true);
    expect(api.isNodeSelected("n2")).toBe(false);
    expect([...api.selectedNodeIds.value]).toEqual(["n1"]);
  });

  test("plain selectNode clears connection selection", () => {
    const api = setup();
    api.selectConnection("c1");
    api.selectNode("n1");
    expect(api.selectedConnectionIds.value.size).toBe(0);
  });

  test("ctrl selectNode toggles membership", () => {
    const api = setup();
    api.selectNode("n1");
    api.selectNode("n2", true);
    expect([...api.selectedNodeIds.value].sort()).toEqual(["n1", "n2"]);
    api.selectNode("n2", true);
    expect([...api.selectedNodeIds.value]).toEqual(["n1"]);
  });

  test("selectNodes replaces selection by default", () => {
    const api = setup();
    api.selectNode("n1");
    api.selectNodes(["n2"]);
    expect(api.isNodeSelected("n2")).toBe(true);
    expect(api.isNodeSelected("n1")).toBe(false);
  });

  test("selectNodes with ctrl toggles each id and clears connections", () => {
    const api = setup();
    api.selectConnection("c1");
    api.selectNodes(["n1", "n2"]);
    expect(api.selectedConnectionIds.value.size).toBe(0);
    api.selectNodes(["n1", "n2"], true);
    expect(api.selectedNodeIds.value.size).toBe(0);
  });
});

describe("useSelection — 连线选择", () => {
  test("selectConnection selects a single connection", () => {
    const api = setup();
    api.selectConnection("c1");
    expect(api.isConnectionSelected("c1")).toBe(true);
  });

  test("selectConnection clears node selection", () => {
    const api = setup();
    api.selectNode("n1");
    api.selectConnection("c1");
    expect(api.selectedNodeIds.value.size).toBe(0);
  });

  test("ctrl selectConnection toggles", () => {
    const api = setup();
    api.selectConnection("c1");
    api.selectConnection("c1", true);
    expect(api.isConnectionSelected("c1")).toBe(false);
  });
});

describe("useSelection — 聚合状态", () => {
  test("hasSelection reflects any selection", () => {
    const api = setup();
    expect(api.hasSelection.value).toBe(false);
    api.selectNode("n1");
    expect(api.hasSelection.value).toBe(true);
    api.clearSelection();
    expect(api.hasSelection.value).toBe(false);
  });

  test("clearSelection resets both sets", () => {
    const api = setup();
    api.selectNode("n1");
    api.selectConnection("c1");
    api.clearSelection();
    expect(api.isNodeSelected("n1")).toBe(false);
    expect(api.isConnectionSelected("c1")).toBe(false);
  });

  test("deleteSelected calls onDelete and returns the ids", () => {
    const onDelete = vi.fn();
    const api = setup(onDelete);
    api.selectNode("n1");
    const result = api.deleteSelected();
    expect(onDelete).toHaveBeenCalledWith(["n1"], []);
    expect(result).toEqual({ nodeIds: ["n1"], connectionIds: [] });
    expect(api.hasSelection.value).toBe(false);
  });

  test("deleteSelected without a callback still clears", () => {
    const api = setup();
    api.selectNode("n1");
    const result = api.deleteSelected();
    expect(result).toEqual({ nodeIds: ["n1"], connectionIds: [] });
    expect(api.hasSelection.value).toBe(false);
  });
});
