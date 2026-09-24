import { computed, ref, type Ref } from "vue";
import type { FlowNode, FlowConnection, FlowGroup } from "./types";
import { getNodeBounds } from "./utils";
import { useI18nSafe } from "../../../composables/use-i18n.js";

export interface GroupState {
  /** All groups */
  groups: FlowGroup[];
  /** Currently selected/active group ID */
  activeGroupId: string | null;
  /** IDs of nodes that are in any group */
  groupedNodeIds: Set<string>;
}

export interface UseGroupOptions {
  /** Called when groups change */
  onGroupsChange?: (groups: FlowGroup[]) => void;
  /** Padding inside group bounds (default: 20) */
  groupPadding?: number;
}

/**
 * Node grouping composable — manages logical groups of nodes.
 *
 * Features:
 * - Create groups from selected nodes
 * - Ungroup
 * - Fold/unfold groups (hide member nodes)
 * - Move group (moves all members)
 * - Calculate group bounding box from members
 *
 * @param nodes - Ref to full node array
 * @param connections - Ref to connection array (for group-level connections)
 * @param options - Configuration options
 */
export function useGroup(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  options?: UseGroupOptions,
) {
  const groupPadding = options?.groupPadding ?? 20;
  const { t } = useI18nSafe();

  // ─── State ───
  const groups = ref<FlowGroup[]>([]);
  const activeGroupId = ref<string | null>(null);

  /** Set of all node IDs that belong to any group */
  const groupedNodeIds = computed(() => {
    const set = new Set<string>();
    for (const g of groups.value) {
      for (const id of g.nodeIds) {
        set.add(id);
      }
    }
    return set;
  });

  // ─── Group Operations ───

  /**
   * Create a new group from the given node IDs.
   * Auto-calculates bounding box from member nodes.
   */
  function createGroup(nodeIds: string[], label?: string): FlowGroup | null {
    if (nodeIds.length === 0) return null;

    // Calculate bounding box from member nodes
    const memberNodes = nodes.value.filter((n) => nodeIds.includes(n.id));
    if (memberNodes.length === 0) return null;

    let minX = Infinity,
      minY = Infinity;
    let maxX = -Infinity,
      maxY = -Infinity;

    for (const node of memberNodes) {
      const bounds = getNodeBounds(node);
      minX = Math.min(minX, bounds.x);
      minY = Math.min(minY, bounds.y);
      maxX = Math.max(maxX, bounds.x + bounds.width);
      maxY = Math.max(maxY, bounds.y + bounds.height);
    }

    const group: FlowGroup = {
      id: `group-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      label: label || `${t("flowChart.defaultGroup")} ${groups.value.length + 1}`,
      nodeIds: [...nodeIds],
      x: minX - groupPadding,
      y: minY - groupPadding,
      width: maxX - minX + groupPadding * 2,
      height: maxY - minY + groupPadding * 2,
      collapsed: false,
      padding: groupPadding,
    };

    groups.value.push(group);
    options?.onGroupsChange?.(groups.value);
    return group;
  }

  /**
   * Remove a group by ID (does NOT delete member nodes, just ungroups them).
   */
  function removeGroup(groupId: string): void {
    const idx = groups.value.findIndex((g) => g.id === groupId);
    if (idx >= 0) {
      groups.value.splice(idx, 1);
      if (activeGroupId.value === groupId) {
        activeGroupId.value = null;
      }
      options?.onGroupsChange?.(groups.value);
    }
  }

  /**
   * Ungroup all groups (flatten).
   */
  function ungroupAll(): void {
    groups.value = [];
    activeGroupId.value = null;
    options?.onGroupsChange?.([]);
  }

  /**
   * Toggle collapsed state of a group.
   * When collapsed, member nodes should be hidden by the rendering layer.
   */
  function toggleCollapse(groupId: string): void {
    const group = groups.value.find((g) => g.id === groupId);
    if (group) {
      group.collapsed = !group.collapsed;
      options?.onGroupsChange?.(groups.value);
    }
  }

  /**
   * Move a group and all its member nodes by delta.
   */
  function moveGroup(groupId: string, dx: number, dy: number): void {
    const group = groups.value.find((g) => g.id === groupId);
    if (!group) return;

    // Update group bounds
    if (group.x != null) group.x += dx;
    if (group.y != null) group.y += dy;

    // Move member nodes directly
    for (const nodeId of group.nodeIds) {
      const node = nodes.value.find((n) => n.id === nodeId);
      if (node) {
        node.x += dx;
        node.y += dy;
      }
    }

    options?.onGroupsChange?.(groups.value);
  }

  /**
   * Recalculate group bounding box from current member node positions.
   */
  function recalculateBounds(groupId: string): void {
    const group = groups.value.find((g) => g.id === groupId);
    if (!group) return;

    const memberNodes = nodes.value.filter((n) => group.nodeIds.includes(n.id));
    if (memberNodes.length === 0) return;

    let minX = Infinity,
      minY = Infinity;
    let maxX = -Infinity,
      maxY = -Infinity;

    for (const node of memberNodes) {
      const bounds = getNodeBounds(node);
      minX = Math.min(minX, bounds.x);
      minY = Math.min(minY, bounds.y);
      maxX = Math.max(maxX, bounds.x + bounds.width);
      maxY = Math.max(maxY, bounds.y + bounds.height);
    }

    group.x = minX - groupPadding;
    group.y = minY - groupPadding;
    group.width = maxX - minX + groupPadding * 2;
    group.height = maxY - minY + groupPadding * 2;
  }

  /**
   * IDs of nodes hidden by collapsed groups — shared computed to avoid
   * creating a new Set in both visibleNodes and visibleConnections.
   */
  const collapsedNodeIds = computed(() => {
    const hidden = new Set<string>();
    for (const g of groups.value) {
      if (g.collapsed) {
        for (const id of g.nodeIds) {
          hidden.add(id);
        }
      }
    }
    return hidden;
  });

  /** Backward-compatible wrapper — delegates to the computed */
  function getCollapsedNodeIds(): Set<string> {
    return collapsedNodeIds.value;
  }

  /**
   * Get the group that contains a given node (if any).
   */
  function getGroupForNode(nodeId: string): FlowGroup | undefined {
    return groups.value.find((g) => g.nodeIds.includes(nodeId));
  }

  /**
   * Get visible nodes (excluding nodes hidden by collapsed groups).
   */
  const visibleNodes = computed(() => {
    const hidden = collapsedNodeIds.value;
    if (hidden.size === 0) return nodes.value;
    return nodes.value.filter((n) => !hidden.has(n.id));
  });

  /**
   * Get visible connections (excluding connections to/from hidden nodes).
   */
  const visibleConnections = computed(() => {
    const hidden = collapsedNodeIds.value;
    if (hidden.size === 0) return connections.value;
    return connections.value.filter((c) => !hidden.has(c.from) && !hidden.has(c.to));
  });

  /**
   * Set active group for UI highlighting.
   */
  function setActiveGroup(groupId: string | null) {
    activeGroupId.value = groupId;
  }

  /**
   * Update groups from serialized data (for JSON import).
   */
  function setGroups(newGroups: FlowGroup[]) {
    groups.value = newGroups;
    options?.onGroupsChange?.(groups.value);
  }

  return {
    state: computed<GroupState>(() => ({
      groups: groups.value,
      activeGroupId: activeGroupId.value,
      groupedNodeIds: groupedNodeIds.value,
    })),
    groups,
    activeGroupId,
    groupedNodeIds,
    collapsedNodeIds,
    visibleNodes,
    visibleConnections,
    createGroup,
    removeGroup,
    ungroupAll,
    toggleCollapse,
    moveGroup,
    recalculateBounds,
    getCollapsedNodeIds,
    getGroupForNode,
    setActiveGroup,
    setGroups,
  };
}
