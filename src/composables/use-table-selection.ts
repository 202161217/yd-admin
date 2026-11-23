import { computed, ref, toValue, triggerRef } from "vue";
import type { ComputedRef, MaybeRefOrGetter, Ref } from "vue";
import type { CheckboxConfig, RadioConfig } from "../components/data-display/table/types";
import type { TableRow } from "../types";

export interface TableSelectionEmit {
  (e: "selection-change", keys: (string | number)[]): void;
  (e: "radio-change", key: string | number | null): void;
  (e: "select-all", checked: boolean): void;
}

export interface TableSelectionOptions {
  /** 行数据获取器 */
  getData: () => TableRow[];
  /** 行唯一标识字段名（未传 getRowKey 时的取值字段） */
  rowKey: string;
  /**
   * 行 key 解析器（推荐）。
   *
   * ⚠️ 直接读 `row[rowKey]` 在默认 `__key`（业务数据不存在）下会让所有行拿到
   * 同一个 `undefined` 键 —— 勾一行等于勾全表。传入与渲染层同源的解析器
   * （`resolveRowKey`）可走下标兜底，保证行与行键不串。
   */
  getRowKey?: (row: TableRow) => string | number;
  /**
   * 复选框列配置。
   *
   * ⚠️ 必须接受 **getter / ref**，不能只收裸对象：调用方传的是 `() => props.checkboxConfig`。
   * 裸对象在 setup 里被解构后就是一个**快照** —— 父组件之后换掉 `disabled` / `beforeCheck`
   * 函数时，本 composable 永远看不到新值（`isRowDisabled` 会一直用旧函数）。
   */
  checkboxConfig?: MaybeRefOrGetter<CheckboxConfig | undefined>;
  /** 单选框列配置。理由同上（同样接受 getter / ref）。 */
  radioConfig?: MaybeRefOrGetter<RadioConfig | undefined>;
}

export interface UseTableSelectionReturn {
  selectedKeys: Ref<Set<string | number>>;
  checkableKeys: ComputedRef<(string | number)[]>;
  isAllChecked: ComputedRef<boolean>;
  isIndeterminate: ComputedRef<boolean>;
  toggleRowSelection: (row: TableRow) => void;
  toggleAllSelection: () => void;
  clearSelection: () => void;
  setSelection: (keys: (string | number)[]) => void;
  getSelectedRows: () => TableRow[];
  isRowSelected: (row: TableRow) => boolean;
  radioValue: Ref<string | number | null>;
  toggleRadio: (row: TableRow) => void;
  clearRadio: () => void;
  setRadioValue: (key: string | number | null) => void;
  isRowRadioSelected: (row: TableRow) => boolean;
  isRowDisabled: (row: TableRow) => boolean;
  isRowRadioDisabled: (row: TableRow) => boolean;
}

export function useTableSelection(
  options: TableSelectionOptions,
  emit: TableSelectionEmit,
): UseTableSelectionReturn {
  const { getData, rowKey, getRowKey } = options;
  // 每次读取时才求值，保证父组件改配置能被感知（见 TableSelectionOptions 的注释）
  const checkboxConfig = () => toValue(options.checkboxConfig);
  const radioConfig = () => toValue(options.radioConfig);

  /** 行 key 统一出口：优先解析器，退回直读字段（兼容旧调用方） */
  const keyOf = (row: TableRow): string | number =>
    getRowKey ? getRowKey(row) : (row[rowKey] as string | number);

  /**
   * 行 → 下标 的 O(1) 索引。
   *
   * 原先四处都用 `getData().indexOf(row)`；而 `isRowDisabled` / `isRowRadioDisabled`
   * 会在模板里**逐行调用**（每行一次线性扫描）→ 全表 O(n²)。
   * 改为一次性建索引：WeakMap 不持有行对象的强引用，也不污染用户数据。
   * 语义与 `Array.prototype.indexOf` 对齐 —— 同一行对象重复出现时取**首次**下标。
   */
  const rowIndexMap = computed(() => {
    const map = new WeakMap<TableRow, number>();
    const data = getData();
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      if (row !== undefined && !map.has(row)) map.set(row, i);
    }
    return map;
  });

  /** 等价于 `getData().indexOf(row)`（未命中返回 -1） */
  function indexOfRow(row: TableRow): number {
    return rowIndexMap.value.get(row) ?? -1;
  }

  // ==================== Checkbox (multi-select) ====================

  /** 已选中的行 key 集合 */
  const selectedKeys = ref<Set<string | number>>(new Set());

  /** 当前页面所有可选行的 key 列表 */
  const checkableKeys = computed(() => {
    return getData()
      .filter((row, index) => {
        const cfg = checkboxConfig();
        if (cfg?.disabled) {
          return !cfg.disabled(row, index);
        }
        return true;
      })
      .map((row) => keyOf(row));
  });

  /** 是否全选（当前页面） + 是否半选 — 单次 O(n) 遍历 */
  const selectState = computed(() => {
    const keys = checkableKeys.value;
    if (keys.length === 0) return { isAllChecked: false, isIndeterminate: false };
    const sel = selectedKeys.value;
    let checkedCount = 0;
    for (let i = 0; i < keys.length; i++) {
      if (sel.has(keys[i]!)) checkedCount++;
    }
    return {
      isAllChecked: checkedCount === keys.length,
      isIndeterminate: checkedCount > 0 && checkedCount < keys.length,
    };
  });

  const isAllChecked = computed(() => selectState.value.isAllChecked);
  const isIndeterminate = computed(() => selectState.value.isIndeterminate);

  /** 切换单行选中 */
  function toggleRowSelection(row: TableRow) {
    const key = keyOf(row);
    const index = indexOfRow(row);

    // 检查是否禁用
    const cbCfg = checkboxConfig();
    if (cbCfg?.disabled?.(row, index)) return;

    // beforeCheck 拦截
    if (cbCfg?.beforeCheck && !cbCfg.beforeCheck(row, index)) return;

    const cur = selectedKeys.value;
    if (cur.has(key)) {
      cur.delete(key);
    } else {
      cur.add(key);
    }
    triggerRef(selectedKeys);
    emit("selection-change", Array.from(cur));
  }

  /** 切换全选/取消全选 */
  function toggleAllSelection() {
    const cur = selectedKeys.value;
    const keys = checkableKeys.value;
    // 在变更前捕获状态，selectedKeys 是响应式 Set，变更会立即重算 isAllChecked
    const wasAllChecked = isAllChecked.value;
    if (isAllChecked.value) {
      // 取消全选
      for (let i = 0; i < keys.length; i++) {
        cur.delete(keys[i]!);
      }
    } else {
      // 全选
      for (let i = 0; i < keys.length; i++) {
        cur.add(keys[i]!);
      }
    }
    triggerRef(selectedKeys);
    emit("selection-change", Array.from(cur));
    emit("select-all", !wasAllChecked);
  }

  /** 清空所有选中 */
  function clearSelection() {
    selectedKeys.value = new Set();
    emit("selection-change", []);
  }

  /**
   * 设置选中行（受控模式）。
   *
   * ⚠️ 与 clear/toggle 同口径：**写状态必发事件**。曾经的实现只改状态不通知，
   *    受控方（`v-model:selected-keys` / `@selection-change`）拿不到变化 →
   *    UI 与父组件状态静默分叉。
   *
   * ⚠️ 幂等早退：集合内容相同则什么都不做。table.vue 的受控 props watcher
   *    会调本方法，若不早退，「emit → 父组件写回 props（新数组引用）→ watcher
   *    → setSelection → 再 emit」会形成无限回写循环。
   */
  function setSelection(keys: (string | number)[]) {
    const cur = selectedKeys.value;
    if (cur.size === keys.length && keys.every((k) => cur.has(k))) return;
    selectedKeys.value = new Set(keys);
    emit("selection-change", Array.from(selectedKeys.value));
  }

  /** 获取当前选中的行数据 */
  function getSelectedRows(): TableRow[] {
    const data = getData();
    return data.filter((row) => selectedKeys.value.has(keyOf(row)));
  }

  /** 判断行是否被选中 */
  function isRowSelected(row: TableRow): boolean {
    return selectedKeys.value.has(keyOf(row));
  }

  // ==================== Radio (single-select) ====================

  /** 当前选中的单选行 key */
  const radioValue = ref<string | number | null>(null);

  /** 切换单选选中 */
  function toggleRadio(row: TableRow) {
    const key = keyOf(row);
    const index = indexOfRow(row);

    // 检查是否禁用
    if (radioConfig()?.disabled?.(row, index)) return;

    radioValue.value = key;
    emit("radio-change", key);
  }

  /** 清空单选 */
  function clearRadio() {
    radioValue.value = null;
    emit("radio-change", null);
  }

  /** 设置单选值（受控模式）—— 同上：写状态必发事件 + 幂等早退 */
  function setRadioValue(key: string | number | null) {
    if (radioValue.value === key) return;
    radioValue.value = key;
    emit("radio-change", key);
  }

  /** 判断行是否被单选选中 */
  function isRowRadioSelected(row: TableRow): boolean {
    return radioValue.value === keyOf(row);
  }

  // ==================== Helper functions ====================

  /** 判断行是否被禁用选择（checkbox） */
  function isRowDisabled(row: TableRow): boolean {
    const cfg = checkboxConfig();
    if (!cfg?.disabled) return false;
    const index = indexOfRow(row);
    return cfg.disabled(row, index);
  }

  /** 判断行是否被禁用单选（radio） */
  function isRowRadioDisabled(row: TableRow): boolean {
    const cfg = radioConfig();
    if (!cfg?.disabled) return false;
    const index = indexOfRow(row);
    return cfg.disabled(row, index);
  }

  return {
    // Checkbox
    selectedKeys,
    checkableKeys,
    isAllChecked,
    isIndeterminate,
    toggleRowSelection,
    toggleAllSelection,
    clearSelection,
    setSelection,
    getSelectedRows,
    isRowSelected,
    // Radio
    radioValue,
    toggleRadio,
    clearRadio,
    setRadioValue,
    isRowRadioSelected,
    // Helpers
    isRowDisabled,
    isRowRadioDisabled,
  };
}
