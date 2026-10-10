/**
 * useTreeVirtual — Virtual scroll, flat node list, and chunked rendering for YdTree.
 *
 * Extracted from tree.vue to keep the component focused on template + event wiring.
 */
import { computed, ref, shallowRef, watch, type Ref } from "vue";
import type { TreeNodeType } from "./tree-node";
import { flattenTree } from "../../../utils/tree-utils";

/**
 * requestIdleCallback polyfill for Safari/iOS compatibility.
 */
// oxlint-disable typescript/no-unnecessary-type-assertion -- @types/node types setTimeout as returning Timeout (not number); the `as unknown as number` cast is required for tsc under Node typings and is harmless in the browser (oxlint's DOM env).
const _requestIdleCallback =
  typeof requestIdleCallback !== "undefined"
    ? requestIdleCallback
    : (cb: IdleRequestCallback, opts?: IdleRequestOptions) =>
        setTimeout(() => {
          cb({
            didTimeout: false,
            timeRemaining: () => 16,
          });
        }, opts?.timeout ?? 16) as unknown as number;
// oxlint-enable typescript/no-unnecessary-type-assertion

export interface FlatNode extends TreeNodeType {
  level: number;
}

export interface TreeVirtualOptions {
  data: () => TreeNodeType[];
  expandedKeySet: () => Set<string>;
  virtualConfig: () =>
    | {
        enabled?: boolean;
        height?: string | number;
        rowHeight?: number;
        overscan?: number;
        chunkSize?: number;
      }
    | undefined;
  nodeMap: () => Map<string, TreeNodeType>;
  scrollContainer: Ref<HTMLElement | undefined>;
}

export function useTreeVirtual(options: TreeVirtualOptions) {
  const { data, expandedKeySet, virtualConfig, scrollContainer } = options;

  const scrollTop = ref(0);

  // --- Flat node list (DFS) ---

  const _flatNodesCache = shallowRef<FlatNode[]>([]);
  let _lastData: TreeNodeType[] | null = null;
  let _lastExpandedKeys = new Set<string>();

  function _collectDescendants(
    children: TreeNodeType[],
    level: number,
    expanded: Set<string>,
    result: FlatNode[],
  ): void {
    for (const child of children) {
      const flatChild: FlatNode = { ...child, level };
      result.push(flatChild);
      if (child.children && child.children.length > 0 && expanded.has(child.key)) {
        _collectDescendants(child.children, level + 1, expanded, result);
      }
    }
  }

  function _patchFlatNodes(
    addedKeys: string[],
    removedKeys: string[],
    expanded: Set<string>,
  ): void {
    const oldList = _flatNodesCache.value;
    const newList: FlatNode[] = [];
    const addedSet = new Set(addedKeys);
    const removedSet = new Set(removedKeys);

    const keyIndexMap = new Map<string, number>();
    for (let idx = 0; idx < oldList.length; idx++) {
      const n = oldList[idx]!;
      if (!keyIndexMap.has(n.key)) {
        keyIndexMap.set(n.key, idx);
      }
    }

    let i = 0;
    while (i < oldList.length) {
      const node = oldList[i]!;

      if (removedSet.has(node.key)) {
        newList.push(node);
        i++;
        const nodeLevel = node.level;
        while (i < oldList.length && oldList[i]!.level > nodeLevel) {
          i++;
        }
        continue;
      }

      newList.push(node);

      if (addedSet.has(node.key) && node.children && node.children.length > 0) {
        const childLevel = node.level + 1;
        for (const child of node.children) {
          const flatChild: FlatNode = { ...child, level: childLevel };
          newList.push(flatChild);
          if (expanded.has(child.key)) {
            const existingDescStart = keyIndexMap.get(child.key);
            if (existingDescStart !== undefined) {
              let j = existingDescStart + 1;
              while (j < oldList.length && oldList[j]!.level > childLevel) {
                newList.push(oldList[j]!);
                j++;
              }
            } else if (child.children && child.children.length > 0) {
              _collectDescendants(child.children, childLevel + 1, expanded, newList);
            }
          }
        }
      }

      i++;
    }

    _flatNodesCache.value = newList;
  }

  const flatNodes = computed(() => {
    const d = data();
    const expanded = expandedKeySet();

    if (_lastData === d && _lastExpandedKeys.size > 0) {
      const addedKeys: string[] = [];
      const removedKeys: string[] = [];

      for (const k of expanded) {
        if (!_lastExpandedKeys.has(k)) addedKeys.push(k);
      }
      for (const k of _lastExpandedKeys) {
        if (!expanded.has(k)) removedKeys.push(k);
      }

      if (addedKeys.length + removedKeys.length <= 2 && _flatNodesCache.value.length > 0) {
        _patchFlatNodes(addedKeys, removedKeys, expanded);
        _lastExpandedKeys = expanded;
        return _flatNodesCache.value;
      }
    }

    const result = flattenTree(d, expanded, 0) as FlatNode[];
    _flatNodesCache.value = result;
    _lastData = d;
    _lastExpandedKeys = new Set(expanded);
    return result;
  });

  // --- Virtual scroll parameters ---

  const rowHeight = computed(() => virtualConfig()?.rowHeight ?? 32);
  const overscan = computed(() => virtualConfig()?.overscan ?? 5);
  const totalHeight = computed(() => flatNodes.value.length * rowHeight.value);

  const virtualScrollContainerHeight = computed(() => {
    const h = virtualConfig()?.height;
    if (typeof h === "number") return h;
    if (typeof h === "string" && /^\d+$/.test(h)) return Number(h);
    return 400;
  });

  const startIndex = computed(() => {
    if (!virtualConfig()?.enabled) return 0;
    return Math.max(0, Math.floor(scrollTop.value / rowHeight.value) - overscan.value);
  });

  const visibleCount = computed(() => {
    if (!virtualConfig()?.enabled) return flatNodes.value.length;
    const containerH = scrollContainer.value?.clientHeight || virtualScrollContainerHeight.value;
    return Math.ceil(containerH / rowHeight.value) + overscan.value * 2;
  });

  // --- Chunked rendering ---

  const chunkSize = computed(() => virtualConfig()?.chunkSize ?? 80);
  const chunkRenderLimit = ref(0);
  let _chunkRafId: number | null = null;

  function _scheduleChunkRender() {
    if (_chunkRafId !== null) return;
    const total = flatNodes.value.length;
    if (chunkRenderLimit.value >= total) return;

    _chunkRafId = _requestIdleCallback(
      () => {
        _chunkRafId = null;
        const next = Math.min(chunkRenderLimit.value + chunkSize.value, total);
        chunkRenderLimit.value = next;
        if (next < total) _scheduleChunkRender();
      },
      { timeout: 16 },
    );
  }

  // --- Visible nodes (virtual or chunked) ---

  const _visibleNodesCache = {
    limit: -1,
    flatLength: -1,
    dataRef: null as TreeNodeType[] | null,
    flatNodesRef: null as FlatNode[] | null,
    result: null as FlatNode[] | null,
  };

  const visibleNodes = computed(() => {
    if (!virtualConfig()?.enabled) {
      const limit = chunkRenderLimit.value;
      if (limit <= 0) return flatNodes.value;
      const flatLen = flatNodes.value.length;
      const d = data();
      const flatRef = flatNodes.value;
      if (
        _visibleNodesCache.limit === limit &&
        _visibleNodesCache.flatLength === flatLen &&
        _visibleNodesCache.dataRef === d &&
        _visibleNodesCache.flatNodesRef === flatRef &&
        _visibleNodesCache.result
      ) {
        return _visibleNodesCache.result;
      }
      const sliced = flatRef.slice(0, limit);
      _visibleNodesCache.limit = limit;
      _visibleNodesCache.flatLength = flatLen;
      _visibleNodesCache.dataRef = d;
      _visibleNodesCache.flatNodesRef = flatRef;
      _visibleNodesCache.result = sliced;
      return sliced;
    }
    return flatNodes.value.slice(startIndex.value, startIndex.value + visibleCount.value);
  });

  // --- Flat node index map (for O(1) key→index lookup) ---

  const flatNodeIndexMap = computed(() => {
    const map = new Map<string, number>();
    const list = flatNodes.value;
    for (let i = 0; i < list.length; i++) {
      map.set(list[i]!.key, i);
    }
    return map;
  });

  // --- Scroll handling ---

  let scrollRafId: number | null = null;

  function handleScroll() {
    if (scrollRafId !== null) return;
    scrollRafId = requestAnimationFrame(() => {
      scrollRafId = null;
      if (scrollContainer.value) {
        scrollTop.value = scrollContainer.value.scrollTop;
      }
    });
  }

  // --- Chunk render watchers ---

  watch(
    () => flatNodes.value.length,
    (newLen, oldLen) => {
      if (newLen > oldLen) {
        _scheduleChunkRender();
      } else {
        chunkRenderLimit.value = 0;
      }
    },
  );

  watch(
    () => virtualConfig()?.enabled,
    (enabled) => {
      if (!enabled && flatNodes.value.length > 0) {
        chunkRenderLimit.value = Math.min(chunkSize.value, flatNodes.value.length);
        _scheduleChunkRender();
      }
    },
    { immediate: true },
  );

  function cleanup() {
    if (_chunkRafId !== null) {
      cancelAnimationFrame(_chunkRafId);
      _chunkRafId = null;
    }
    if (scrollRafId !== null) {
      cancelAnimationFrame(scrollRafId);
      scrollRafId = null;
    }
  }

  return {
    flatNodes,
    visibleNodes,
    flatNodeIndexMap,
    scrollTop,
    totalHeight,
    rowHeight,
    startIndex,
    visibleCount,
    virtualScrollContainerHeight,
    chunkRenderLimit,
    handleScroll,
    cleanup,
  };
}
