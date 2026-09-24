import { ref, watch, type Ref, type ComputedRef } from "vue";
import type { FlowNode } from "./types";

export interface SearchOptions {
  onScrollToNode: (node: FlowNode) => void;
  onSelectNode: (id: string) => void;
}

export interface SearchReturn {
  searchQuery: Ref<string>;
  searchMatchIndex: Ref<number>;
  searchMatchIds: Ref<string[]>;
  handleSearchQueryUpdate: (query: string) => void;
  handleSearchNext: () => void;
  handleSearchPrev: () => void;
}

export function useSearch(
  nodesRef: ComputedRef<FlowNode[]> | Ref<FlowNode[]>,
  options: SearchOptions,
): SearchReturn {
  const searchQuery = ref("");
  const searchMatchIndex = ref(-1);
  const searchMatchIds = ref<string[]>([]);

  function handleSearchQueryUpdate(query: string) {
    searchQuery.value = query;
    searchMatchIndex.value = -1;
    if (!query) {
      searchMatchIds.value = [];
      return;
    }
    const lower = query.toLowerCase();
    searchMatchIds.value = nodesRef.value
      .filter((node) => node.label?.toLowerCase().includes(lower))
      .map((node) => node.id);
    if (searchMatchIds.value.length > 0) {
      searchMatchIndex.value = 0;
    }
  }

  function handleSearchNext() {
    if (searchMatchIds.value.length === 0) return;
    searchMatchIndex.value = (searchMatchIndex.value + 1) % searchMatchIds.value.length;
  }

  function handleSearchPrev() {
    if (searchMatchIds.value.length === 0) return;
    searchMatchIndex.value =
      (searchMatchIndex.value - 1 + searchMatchIds.value.length) % searchMatchIds.value.length;
  }

  // Auto-scroll when match index changes
  watch(searchMatchIndex, (idx) => {
    if (idx < 0 || idx >= searchMatchIds.value.length) return;
    const id = searchMatchIds.value[idx]!;
    const node = nodesRef.value.find((n) => n.id === id);
    if (node) {
      options.onScrollToNode(node);
      options.onSelectNode(id);
    }
  });

  return {
    searchQuery,
    searchMatchIndex,
    searchMatchIds,
    handleSearchQueryUpdate,
    handleSearchNext,
    handleSearchPrev,
  };
}
