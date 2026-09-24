/**
 * use-group 测试 — 分组创建/移除/折叠/移动/边界重算与可见节点过滤。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useGroup } from "../src/components/data-display/flow-chart/use-group";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

function makeHarness(padding?: number) {
  const nodes = ref<FlowNode[]>([
    { id: "n1", label: "N1", type: "rect", x: 100, y: 100 },
    { id: "n2", label: "N2", type: "rect", x: 300, y: 100 },
    { id: "n3", label: "N3", type: "rect", x: 0, y: 0 },
  ]);
  const connections = ref<FlowConnection[]>([
    { id: "c1", from: "n1", to: "n2" },
    { id: "c2", from: "n3", to: "n1" },
  ]);
  const onGroupsChange = vi.fn();
  const api = useGroup(nodes, connections, {
    onGroupsChange,
    ...(padding != null ? { groupPadding: padding } : {}),
  });
  return { nodes, connections, onGroupsChange, api };
}

describe("useGroup", () => {
  test("createGroup computes padded bounds and notifies", () => {
    const h = makeHarness();
    const group = h.api.createGroup(["n1", "n2"]);
    expect(group).not.toBeNull();
    expect(group!.id).toMatch(/^group-\d+-[a-z0-9]{6}$/);
    expect(group!.x).toBe(80);
    expect(group!.y).toBe(80);
    expect(group!.width).toBe(360);
    expect(group!.height).toBe(100);
    expect(group!.nodeIds).toEqual(["n1", "n2"]);
    expect(h.api.groups.value).toHaveLength(1);
    expect(h.onGroupsChange).toHaveBeenCalledTimes(1);
  });

  test("createGroup rejects empty or unknown node ids", () => {
    const h = makeHarness();
    expect(h.api.createGroup([])).toBeNull();
    expect(h.api.createGroup(["ghost"])).toBeNull();
    expect(h.onGroupsChange).not.toHaveBeenCalled();
  });

  test("createGroup accepts a custom label", () => {
    const h = makeHarness();
    const group = h.api.createGroup(["n1"], "Team");
    expect(group!.label).toBe("Team");
  });

  test("removeGroup clears active id when removing the active group", () => {
    const h = makeHarness();
    const group = h.api.createGroup(["n1", "n2"]);
    h.api.setActiveGroup(group!.id);
    h.api.removeGroup(group!.id);
    expect(h.api.groups.value).toHaveLength(0);
    expect(h.api.activeGroupId.value).toBeNull();
    expect(h.onGroupsChange).toHaveBeenCalledTimes(2);

    h.api.removeGroup("missing");
    expect(h.onGroupsChange).toHaveBeenCalledTimes(2);
  });

  test("ungroupAll flattens groups", () => {
    const h = makeHarness();
    h.api.createGroup(["n1", "n2"]);
    h.api.setActiveGroup("x");
    h.api.ungroupAll();
    expect(h.api.groups.value).toEqual([]);
    expect(h.api.activeGroupId.value).toBeNull();
    expect(h.onGroupsChange).toHaveBeenLastCalledWith([]);
  });

  test("toggleCollapse flips collapsed state", () => {
    const h = makeHarness();
    const group = h.api.createGroup(["n1", "n2"]);
    h.api.toggleCollapse(group!.id);
    expect(h.api.groups.value[0]!.collapsed).toBe(true);
    h.api.toggleCollapse(group!.id);
    expect(h.api.groups.value[0]!.collapsed).toBe(false);

    h.api.toggleCollapse("missing");
    expect(h.onGroupsChange).toHaveBeenCalledTimes(3);
  });

  test("moveGroup moves bounds and member nodes", () => {
    const h = makeHarness();
    const group = h.api.createGroup(["n1", "n2"]);
    h.api.moveGroup(group!.id, 10, -5);
    expect(h.api.groups.value[0]!.x).toBe(90);
    expect(h.api.groups.value[0]!.y).toBe(75);
    expect(h.nodes.value[0]!.x).toBe(110);
    expect(h.nodes.value[0]!.y).toBe(95);
    expect(h.nodes.value[2]!.x).toBe(0);

    h.api.moveGroup("missing", 1, 1);
    expect(h.onGroupsChange).toHaveBeenCalledTimes(2);
  });

  test("recalculateBounds updates from current node positions", () => {
    const h = makeHarness();
    const group = h.api.createGroup(["n1", "n2"]);
    h.nodes.value[0]!.x = 200;
    h.api.recalculateBounds(group!.id);
    const g = h.api.groups.value[0]!;
    expect(g.x).toBe(180);
    expect(g.width).toBe(260);

    h.api.recalculateBounds("missing");

    const emptyGroup = h.api.createGroup(["ghost"]);
    expect(emptyGroup).toBeNull();
  });

  test("collapsed groups hide nodes and connections", () => {
    const h = makeHarness();
    const group = h.api.createGroup(["n1", "n2"]);
    h.api.toggleCollapse(group!.id);

    expect(h.api.visibleNodes.value.map((n) => n.id)).toEqual(["n3"]);
    expect(h.api.visibleConnections.value).toEqual([]);
    expect(h.api.getCollapsedNodeIds()).toEqual(new Set(["n1", "n2"]));
    expect(h.api.collapsedNodeIds.value).toEqual(new Set(["n1", "n2"]));
  });

  test("no collapsed groups returns all nodes and connections", () => {
    const h = makeHarness();
    h.api.createGroup(["n1", "n2"]);
    expect(h.api.visibleNodes.value).toHaveLength(3);
    expect(h.api.visibleConnections.value).toHaveLength(2);
  });

  test("groupedNodeIds aggregates all members", () => {
    const h = makeHarness();
    h.api.createGroup(["n1"]);
    h.api.createGroup(["n2", "n3"]);
    expect(h.api.groupedNodeIds.value).toEqual(new Set(["n1", "n2", "n3"]));
  });

  test("getGroupForNode returns the containing group", () => {
    const h = makeHarness();
    const group = h.api.createGroup(["n1", "n2"]);
    expect(h.api.getGroupForNode("n2")).toEqual(group);
    expect(h.api.getGroupForNode("n3")).toBeUndefined();
  });

  test("setActiveGroup and setGroups", () => {
    const h = makeHarness();
    h.api.setActiveGroup("g1");
    expect(h.api.activeGroupId.value).toBe("g1");

    const next = [
      {
        id: "gx",
        label: "X",
        nodeIds: ["n1"],
        x: 0,
        y: 0,
        width: 10,
        height: 10,
        collapsed: false,
        padding: 20,
      },
    ];
    h.api.setGroups(next);
    expect(h.api.groups.value).toEqual(next);
    expect(h.onGroupsChange).toHaveBeenCalledWith(next);
  });

  test("state computed reflects groups", () => {
    const h = makeHarness();
    const group = h.api.createGroup(["n1"]);
    h.api.setActiveGroup(group!.id);
    expect(h.api.state.value.groups).toHaveLength(1);
    expect(h.api.state.value.activeGroupId).toBe(group!.id);
    expect(h.api.state.value.groupedNodeIds).toEqual(new Set(["n1"]));
  });
});
