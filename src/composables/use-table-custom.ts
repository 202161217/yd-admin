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

  /** Get visible columns */
  function getVisibleColumns(cols: Column[]): Column[] {
    return cols.filter((col) => {
      // Always show special columns (seq, checkbox, radio)
      if (col.type) return true;
      // If has children, filter children first
      if (col.children?.length) {
        const visibleChildren = getVisibleColumns(col.children);
        return visibleChildren.length > 0;
      }
      return visibility.value[col.key] !== false;
    });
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
    const leafKeys = getLeafKeys(columns.value);
    const currentState = { ...visibility.value };
    let changed = false;
    for (const key of leafKeys) {
      if (!(key in currentState)) {
        currentState[key] = true;
        changed = true;
      }
    }
    if (changed) {
      visibility.value = currentState;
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
