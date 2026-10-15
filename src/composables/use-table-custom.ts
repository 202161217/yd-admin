import { ref, computed, type Ref, type ComputedRef, watch } from "vue";
import type {
  CustomConfig,
  ColumnVisibleState,
  Column,
} from "../components/data-display/table/types";

export interface UseTableCustomReturn {
  visibility: Ref<ColumnVisibleState>;
  isColumnVisible: (columnKey: string) => boolean;
  hiddenCount: ComputedRef<number>;
  toggleColumn: (columnKey: string) => void;
  showColumn: (columnKey: string) => void;
  hideColumn: (columnKey: string) => void;
  showAllColumns: () => void;
  resetColumns: () => void;
  getVisibleColumns: (cols: Column[]) => Column[];
  initVisibility: () => void;
}

export function useTableCustom(
  columns: Ref<Column[]>,
  customConfig: Ref<CustomConfig | undefined>,
): UseTableCustomReturn {
  const STORAGE_PREFIX = "yd-table-custom-";

  const resolvedConfig = computed<CustomConfig>(() => ({
    enabled: true,
    storageKey: "default",
    defaultHidden: [],
    showToolbarButton: true,
    ...customConfig.value,
  }));

  /** Visibility state: columnKey → visible */
  const visibility = ref<ColumnVisibleState>({});

  /** Get leaf column keys from column definitions */
  function getLeafKeys(cols: Column[]): string[] {
    const keys: string[] = [];
    for (const col of cols) {
      if (col.children?.length) {
        keys.push(...getLeafKeys(col.children));
      } else {
        keys.push(col.key);
      }
    }
    return keys;
  }

  /** Initialize visibility from config + localStorage */
  function initVisibility() {
    const cfg = resolvedConfig.value;
    const leafKeys = getLeafKeys(columns.value);

    // Try loading from localStorage first
    const storageKey = `${STORAGE_PREFIX}${cfg.storageKey}`;
    let savedState: ColumnVisibleState | null = null;

    // SSR 兼容：无 localStorage 环境（服务端渲染）跳过持久化读取
    if (typeof localStorage !== "undefined") {
      try {
        const stored = localStorage.getItem(storageKey);
        if (stored) {
          savedState = JSON.parse(stored) as ColumnVisibleState;
        }
      } catch {
        // Ignore parse errors
      }
    }

    if (savedState) {
      // Merge saved state with current columns (handles new columns added)
      const state: ColumnVisibleState = {};
      for (const key of leafKeys) {
        state[key] = key in savedState ? (savedState[key] ?? true) : true;
      }
      visibility.value = state;
    } else {
      // Initialize: all visible except defaultHidden
      const defaultHidden = new Set(cfg.defaultHidden || []);
      const state: ColumnVisibleState = {};
      for (const key of leafKeys) {
        state[key] = !defaultHidden.has(key);
      }
      visibility.value = state;
    }
  }

  /** Toggle a column's visibility */
  function toggleColumn(columnKey: string) {
    visibility.value[columnKey] = !visibility.value[columnKey];
    saveToStorage();
  }

  /** Show a column */
  function showColumn(columnKey: string) {
    visibility.value[columnKey] = true;
    saveToStorage();
  }

  /** Hide a column */
  function hideColumn(columnKey: string) {
    visibility.value[columnKey] = false;
    saveToStorage();
  }

  /** Show all columns */
  function showAllColumns() {
    for (const key of Object.keys(visibility.value)) {
      visibility.value[key] = true;
    }
    saveToStorage();
  }

  /** Reset to default visibility */
  function resetColumns() {
    const cfg = resolvedConfig.value;
    const defaultHidden = new Set(cfg.defaultHidden || []);
    for (const key of Object.keys(visibility.value)) {
      visibility.value[key] = !defaultHidden.has(key);
    }
    saveToStorage();
  }

  /** Save to localStorage */
  function saveToStorage() {
    const cfg = resolvedConfig.value;
    if (!cfg.storageKey) return;
    try {
      const storageKey = `${STORAGE_PREFIX}${cfg.storageKey}`;
      localStorage.setItem(storageKey, JSON.stringify(visibility.value));
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * 按可见性**剪枝列树** —— 「可见列树」的唯一实现。
   *
   * - 叶子列：`visibility[key] !== false`；
   * - 分组列：先递归剪枝 `children`，**全隐藏则整枝丢弃**（组头一并消失）；
   *   有可见子列时用**剪枝后的** `children` 替换 —— 否则组头 `colspan`
   *   仍按原叶子数算，与表体列数不符（表头 / 表体错列）；
   * - `type` 列（`seq` / `checkbox` / `radio` 这类特殊列）：**恒可见**，
   *   它们由表级 props（`seqColumn` 等）单独控制，不参与列自定义。
   *
   * ⚠️ 返回值**尽量保持对象引用**：无可见性变化时，分组列返回**原对象**
   * （`children` 长度未变 ⇒ 剪枝未删任何子列），避免下游 `computed` 全部打脏。
   *
   * ⚠️⚠️ 调用方必须是**渲染链路**（表头 / 表尾 / 汇总 / 骨架屏 / 固定列偏移）。
   *    表体（`table-body.vue`）自己按 `isColumnVisible` 过滤扁平叶子列，两者等价；
   *    而拖拽 / 键盘 / 剪贴板等**按列下标**工作的消费者必须继续用**全量**列。
   */
  function getVisibleColumns(cols: Column[]): Column[] {
    const out: Column[] = [];
    for (const col of cols) {
      // 特殊列恒可见
      if (col.type) {
        out.push(col);
        continue;
      }
      if (col.children?.length) {
        const visibleChildren = getVisibleColumns(col.children);
        if (visibleChildren.length === 0) continue;
        out.push(
          visibleChildren.length === col.children.length
            ? col
            : { ...col, children: visibleChildren },
        );
        continue;
      }
      if (visibility.value[col.key] !== false) out.push(col);
    }
    return out;
  }

  /** Check if a column is visible */
  function isColumnVisible(columnKey: string): boolean {
    return visibility.value[columnKey] !== false;
  }

  /** Get count of hidden columns */
  const hiddenCount = computed(() => {
    return Object.values(visibility.value).filter((v) => !v).length;
  });

  // Initialize on mount
  initVisibility();

  // Re-initialize if columns change
  watch(columns, () => {
    // 与 initVisibility 同一口径：visibility 的键集 = 当前 leafKeys。
    // 只补新列会让已删列的残留条目（尤其 false）永久留在 state 与 localStorage 里
    // —— hiddenCount 虚高、存储无界膨胀。故此处按当前 leafKeys 整体重建。
    const leafKeys = getLeafKeys(columns.value);
    const current = visibility.value;
    const nextState: ColumnVisibleState = {};
    let changed = false;
    for (const key of leafKeys) {
      if (key in current) {
        // `?? true`：索引签名在 noUncheckedIndexedAccess 下是 `boolean | undefined`
        nextState[key] = current[key] ?? true;
      } else {
        nextState[key] = true;
        changed = true;
      }
    }
    // 键数不等 = 有残留条目被剔除
    if (Object.keys(current).length !== Object.keys(nextState).length) {
      changed = true;
    }
    if (changed) {
      visibility.value = nextState;
      saveToStorage();
    }
  });

  return {
    visibility,
    isColumnVisible,
    hiddenCount,
    toggleColumn,
    showColumn,
    hideColumn,
    showAllColumns,
    resetColumns,
    getVisibleColumns,
    initVisibility,
  };
}
