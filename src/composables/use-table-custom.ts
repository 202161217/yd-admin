import { ref, computed, type Ref, type ComputedRef, watch } from "vue";
import { getSafeStorage } from "../utils/safe-storage.js";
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

  /**
   * ⚠️ `storageKey` **没有默认值**：未配置即不持久化（与文档默认值 `-` 一致）。
   *
   * 旧实现用 `"default"` 兜底，导致**所有未配置的表格共用一个 localStorage 键**
   *（`yd-table-custom-default`）。实测后果：同页表格 A 隐藏一列后，表格 B
   *（可能压根没传 `customConfig`、也没有工具栏入口）挂载时会读回这份存档，
   * 把同名 key 的列静默隐藏，用户无从恢复。`saveToStorage` 里本就写着
   * `if (!cfg.storageKey) return` —— 兜底值让它成了死代码。
   *
   * `enabled` / `showToolbarButton` 不在此解析：它们只决定工具栏入口是否渲染，
   * 由调用方（`table.vue`）读原始 prop 判定，本 composable 不读。
   */
  const resolvedConfig = computed<CustomConfig>(() => ({
    defaultHidden: [],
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
    // 未配置 `storageKey` ⇒ 不持久化，既不读也不写（否则会拼出
    // `yd-table-custom-undefined` 这个跨实例共享的伪键，与 `"default"` 同一个病）。
    let savedState: ColumnVisibleState | null = null;
    const storageKey = cfg.storageKey ? `${STORAGE_PREFIX}${cfg.storageKey}` : "";

    // SSR 兼容：无 localStorage 环境（服务端渲染）跳过持久化读取。
    // ⚠️ 必须走 `getSafeStorage`：`typeof localStorage` 会触发 window 上的 getter，
    // 在存储被禁用的上下文（sandbox iframe / 屏蔽第三方 Cookie）里**探针自身抛
    // SecurityError**，组件挂载即崩（第九十三轮）。
    const storage = storageKey ? getSafeStorage("local") : null;
    if (storage) {
      try {
        const stored = storage.getItem(storageKey);
        if (stored) {
          // `as ColumnVisibleState` 只是类型断言、不做运行时校验：localStorage 里可能是
          // 用户手改/历史版本遗留的任意合法 JSON。`JSON.parse` 对 `"str"` / `123` 不抛错，
          // 而下游 `key in savedState` 对非对象**抛 TypeError** —— 且它在 try 之外，
          // 整个组件挂载失败。必须在这里校验形状，不合法一律当「无存档」。
          const parsed: unknown = JSON.parse(stored);
          if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
            savedState = parsed as ColumnVisibleState;
          }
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
      // 取存储也要在 try 内：getter 抛错与 setItem 抛错是两条独立通道
      getSafeStorage("local")?.setItem(storageKey, JSON.stringify(visibility.value));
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
    const defaultHidden = new Set(resolvedConfig.value.defaultHidden || []);
    const current = visibility.value;
    const nextState: ColumnVisibleState = {};
    let changed = false;
    for (const key of leafKeys) {
      if (key in current) {
        // `?? true`：索引签名在 noUncheckedIndexedAccess 下是 `boolean | undefined`
        nextState[key] = current[key] ?? true;
      } else {
        // ⚠️ 新列同样要尊重 `defaultHidden`（第九十四轮）。此前这里恒写 `true`，
        // 而 `initVisibility` / `resetColumns` 都用 `!defaultHidden.has(key)` ——
        // 同一份配置在三处口径不一致：首屏隐藏的列，一旦列定义被重新赋值
        //（`v-for` 重建列、按权限动态追加列、`Column` 数组 computed 重算）
        // 就会**自己冒出来**，用户看到的「默认隐藏」失效且无法解释。
        nextState[key] = !defaultHidden.has(key);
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
