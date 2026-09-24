import { ref, computed, type Ref } from "vue";
import type { FlowNode, FlowConnection } from "./types";

export interface UseSelectionOptions {
  /** Called when delete is requested */
  onDelete?: (nodeIds: string[], connectionIds: string[]) => void;
}

export function useSelection(
  nodes: Ref<FlowNode[]>,
  connections: Ref<FlowConnection[]>,
  options?: UseSelectionOptions,
) {
  const selectedNodeIds = ref<Set<string>>(new Set());
  const selectedConnectionIds = ref<Set<string>>(new Set());

  const hasSelection = computed(
    () => selectedNodeIds.value.size > 0 || selectedConnectionIds.value.size > 0,
  );

  function selectNode(id: string, ctrlKey = false) {
    if (ctrlKey) {
      const s = new Set(selectedNodeIds.value);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      selectedNodeIds.value = s;
      selectedConnectionIds.value = new Set();
    } else {
      selectedNodeIds.value = new Set([id]);
      selectedConnectionIds.value = new Set();
    }
  }

  function selectConnection(id: string, ctrlKey = false) {
    if (ctrlKey) {
      const s = new Set(selectedConnectionIds.value);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      selectedConnectionIds.value = s;
      selectedNodeIds.value = new Set();
    } else {
      selectedConnectionIds.value = new Set([id]);
      selectedNodeIds.value = new Set();
    }
  }

  function clearSelection() {
    selectedNodeIds.value = new Set();
    selectedConnectionIds.value = new Set();
  }

  function isNodeSelected(id: string) {
    return selectedNodeIds.value.has(id);
  }

  function isConnectionSelected(id: string) {
    return selectedConnectionIds.value.has(id);
  }

  function deleteSelected() {
    const nodeIds = [...selectedNodeIds.value];
    const connIds = [...selectedConnectionIds.value];
    options?.onDelete?.(nodeIds, connIds);
    clearSelection();
    return { nodeIds, connectionIds: connIds };
  }

  /** Select multiple nodes at once (used by rubber band selection) */
  function selectNodes(ids: string[], ctrlKey = false) {
    if (ctrlKey) {
      const s = new Set(selectedNodeIds.value);
      for (const id of ids) {
        if (s.has(id)) s.delete(id);
        else s.add(id);
      }
      selectedNodeIds.value = s;
    } else {
      selectedNodeIds.value = new Set(ids);
    }
    selectedConnectionIds.value = new Set();
  }

  return {
    selectedNodeIds,
    selectedConnectionIds,
    hasSelection,
    selectNode,
    selectNodes,
    selectConnection,
    clearSelection,
    isNodeSelected,
    isConnectionSelected,
    deleteSelected,
  };
}
