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
 *
 * ⚠️ 返回值来自 `requestIdleCallback`，**不是** rAF 句柄：两者是**不同的 ID 空间**，
 * 只能由 `cancelIdleCallback` 取消。此前 `cleanup()` 用 `cancelAnimationFrame` 取消，
 * 在真机上取消不掉（Chrome 的 idle 回调 id 与 rAF id 都在小整数区间，传错会取消一个
 * **别的**帧回调，或者什么都不做），只有走到 polyfill 分支（`setTimeout` id）时才碰巧生效。
 *
 * ⚠️ 请求与取消必须由**同一次**能力探测决定。写成「request 在模块加载时探测、
 * cancel 在调用时再探测一次」会在两者结论不同的环境里配错（例如测试里先删掉
 * `requestIdleCallback` 让 request 走 polyfill，之后某个用例把它恢复回来，
 * cancel 就会用 `cancelIdleCallback` 去取消一个 `setTimeout` id）。下面用
 * `hasIdleCallback` 一个常量同时决定两侧，结构上不可能漂移。
 */
// oxlint-disable typescript/no-unnecessary-type-assertion -- @types/node types setTimeout as returning Timeout (not number); the `as unknown as number` cast is required for tsc under Node typings and is harmless in the browser (oxlint's DOM env).
const hasIdleCallback = typeof requestIdleCallback !== "undefined";

const _requestIdleCallback: (cb: IdleRequestCallback, opts?: IdleRequestOptions) => number =
  hasIdleCallback
    ? requestIdleCallback
    : (cb: IdleRequestCallback, opts?: IdleRequestOptions) =>
        setTimeout(() => {
          cb({
            didTimeout: false,
            timeRemaining: () => 16,
          });
        }, opts?.timeout ?? 16) as unknown as number;
// oxlint-enable typescript/no-unnecessary-type-assertion

/** 与 {@link _requestIdleCallback} 配对：按**同一个** `hasIdleCallback` 选对应的取消 */
function _cancelIdleCallback(id: number): void {
  if (hasIdleCallback) {
    cancelIdleCallback(id);
  } else {
    clearTimeout(id);
  }
}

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
  /** 扁平渲染是否激活（`renderMode === 'flat'`）。为 `false` 时跳过深层侦听。 */
  flatModeActive?: () => boolean;
}

export function useTreeVirtual(options: TreeVirtualOptions) {
  const { data, expandedKeySet, virtualConfig, scrollContainer } = options;

  const scrollTop = ref(0);

  // --- Flat node list (DFS) ---

  const _flatNodesCache = shallowRef<FlatNode[]>([]);
  let _lastData: TreeNodeType[] | null = null;
  let _lastExpandedKeys = new Set<string>();
  let _lastDataVersion = 0;

  /**
   * 深层数据版本号：`data` 内任何对象被原地修改（改标题、push 子节点）时递增。
   *
   * ⚠️ 快速补丁路径（`_patchFlatNodes`）只处理「展开集合变化」，它输出的行对象是
   * `{...node}` 展开的**普通对象**，不含响应式依赖。没有这个版本号时，
   * 原地深层修改既不触发重算、也命中不了正确的数据 —— 实测扁平模式下
   * 子节点标题改了、或向已展开节点 push 新子节点，DOM 完全不变，
   * 而同一份数据在递归模式下会立即更新。两种渲染模式对同一 prop 行为必须一致，
   * 所以深层变更一律作废快速路径、回落完整扁平化。
   *
   * ⚠️ 侦听 condition 里带 `flatModeActive`：递归模式不渲染 `flatNodes`，
   * 让它去深遍历整棵树纯属空转（实测 1000 节点 / 4000 实例下单次 mutate
   * 从 8.8ms 涨到 76.9ms）。非扁平模式下 getter 直接返回 `null`、不读 `data()`，
   * 不会建立任何深层依赖。省略该选项时按「可能扁平」处理，保持安全默认。
   */
  const _dataVersion = ref(0);
  watch(
    () => (options.flatModeActive?.() === false ? null : data()),
    () => {
      _dataVersion.value++;
    },
    { deep: true },
  );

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
    const version = _dataVersion.value;

    if (_lastData === d && _lastDataVersion === version && _lastExpandedKeys.size > 0) {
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
    _lastDataVersion = version;
    _lastExpandedKeys = new Set(expanded);
    return result;
  });

  // --- Virtual scroll parameters ---
  // ⚠️ `virtualConfig` 是**消费者传入的对象**，`rowHeight` / `overscan` / `chunkSize`
  // 三个数值都直接参与除法、乘法或切片，没有任何一处被别的门禁拦过
  //（`vue-tsc` 只保证是 `number`，而 `NaN` / `Infinity` / 负数都是合法 `number`）。
  // 实测（2 节点、`enabled: true`）：
  //   rowHeight=0    → totalHeight 0、startIndex NaN、visibleCount Infinity → **渲染 0 行**
  //   rowHeight=-20  → totalHeight -40、visibleCount -10 → **渲染 0 行**，spacer 负高
  //   rowHeight=NaN  → 三个派生子全是 NaN → **渲染 0 行**
  //   rowHeight=∞    → totalHeight ∞、spacer 高度 `Infinitypx`（非法，浏览器忽略）
  //   overscan=NaN   → visibleCount NaN → **渲染 0 行**
  //   overscan=-1    → startIndex 1、visibleCount 11：**首行被永久跳过**（最隐蔽的一档，
  //                    树看起来正常、只是顶部少了一条，滚动后才补回来又跳走）
  //   height=NaN     → visibleCount NaN → **渲染 0 行**；height=0 反倒落到 || 的兜底 400
  //   chunkSize=0/负数 → `_scheduleChunkRender` 里 `next = min(limit + chunkSize, total)`
  //                     **恒为 0 < total** → 每一批醒来都重新调度自己，**永不终止**的 idle 忙循环
  //   chunkSize=NaN  → chunkRenderLimit NaN → `slice(0, NaN)` 空数组 → **渲染 0 行**
  // 归一规则与 list / tree-select / table 三处同族组件一致：有限数 + 正下界；
  // `overscan` 的 `0` 是合法的「关闭预渲染」，故下界取 0。
  const rowHeight = computed(() => {
    const v = virtualConfig()?.rowHeight;
    return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 32;
  });
  const overscan = computed(() => {
    const v = virtualConfig()?.overscan;
    return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 5;
  });
  const totalHeight = computed(() => flatNodes.value.length * rowHeight.value);

  const virtualScrollContainerHeight = computed(() => {
    const h = virtualConfig()?.height;
    if (typeof h === "number") return Number.isFinite(h) && h > 0 ? h : 400;
    if (typeof h === "string" && /^\d+$/.test(h)) {
      const n = Number(h);
      return n > 0 ? n : 400;
    }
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
  // `chunkSize` 同属「直接参与算术」的一类：`0` / 负数让 `next` 永远等于当前 limit，
  // `_scheduleChunkRender` 的 `next < total` 恒真 → 每 16ms 醒来一次的无限重调度
  //（实测 120ms 内触发 6 次，240ms 内 10 次，且 `cleanup()` 之后仍在增长）。
  const chunkSize = computed(() => {
    const v = virtualConfig()?.chunkSize;
    return typeof v === "number" && Number.isFinite(v) && v >= 1 ? Math.floor(v) : 80;
  });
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
      _cancelIdleCallback(_chunkRafId);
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
