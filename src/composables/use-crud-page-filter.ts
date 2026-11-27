/**
 * useCrudPageFilter - CRUD 页面筛选逻辑 Composable
 *
 * 从 YdCrudPage 组件中提取筛选条件相关状态和方法，
 * 提供 filterValues 响应式状态、Query/重置等方法。
 * 支持每个 filter 的 checkbox 启用/禁用切换。
 */
import { computed, onUnmounted, reactive, ref, watch, type ComputedRef, type Ref } from "vue";
import type { CrudPageFilter, CrudPageButtonConfig } from "../components/layout/crud-page/types.js";
import type { ComponentSize, ComponentVariant } from "../types";
import { debounce } from "../utils/core";
import { t } from "../locales/index.js";

/**
 * 筛选 composable 所需的 props 接口
 */
export interface UseCrudPageFilterProps {
  filters: CrudPageFilter[];
  modelValue: Record<string, unknown>;
  queryButton?: CrudPageButtonConfig;
  resetButton?: CrudPageButtonConfig;
  showQueryButton?: boolean;
  showResetButton?: boolean;
  size?: ComponentSize;
  pageSize: number;
  /** 查询防抖延时（毫秒），默认 300ms。设为 0 则禁用防抖 */
  queryDebounceMs?: number;
}

/**
 * 传给 YdButton 的归一化 props
 */
export interface CrudPageButtonProps {
  text: string;
  /** 按钮变体（标准名，可直接绑给 YdButton 的 variant） */
  variant: ComponentVariant;
  size: ComponentSize | undefined;
}

/**
 * 筛选 composable 返回值接口
 */
export interface UseCrudPageFilterReturn {
  filterValues: Record<string, unknown>;
  enabledFilters: Record<string, boolean>;
  hasFilters: ComputedRef<boolean>;
  showQueryBar: ComputedRef<boolean>;
  resolvedFilters: ComputedRef<Array<CrudPageFilter & { clearable: boolean; label: string }>>;
  queryButtonProps: ComputedRef<CrudPageButtonProps>;
  resetButtonProps: ComputedRef<CrudPageButtonProps>;
  getFilterBindings: (filter: CrudPageFilter) => Record<string, unknown>;
  toggleFilter: (field: string, value: boolean) => void;
  handleQuery: () => void;
  handleReset: () => void;
}

/**
 * CRUD 页面筛选逻辑
 *
 * @param props   - 组件 props（需包含 filters, modelValue, pageSize 等）
 * @param emit    - emit 函数，触发 update:modelValue / query / reset / change
 * @param internalPage - 内部页码 ref（由分页 composable 提供），查询时重置为第 1 页
 */
export function useCrudPageFilter(
  props: UseCrudPageFilterProps,
  emit: (event: string, ...args: unknown[]) => void,
  internalPage: Ref<number>,
): UseCrudPageFilterReturn {
  // ===========================================================================
  // Reactive State
  // ===========================================================================

  const filterValues = reactive<Record<string, unknown>>({ ...props.modelValue });

  // 每个 filter 的启用/禁用状态，默认启用
  const enabledFilters = reactive<Record<string, boolean>>({});

  // 从 props.filters 初始化 enabledFilters，并清掉已删除筛选项的残留状态
  function initEnabledFilters() {
    const fields = new Set(props.filters.map((f) => f.field).filter(Boolean));
    for (const key of Object.keys(enabledFilters)) {
      if (!fields.has(key)) delete enabledFilters[key];
    }
    props.filters.forEach((f) => {
      if (f.field && enabledFilters[f.field] === undefined) {
        enabledFilters[f.field] = f.enabled !== false;
      }
    });
  }
  initEnabledFilters();

  // ===========================================================================
  // Computed
  // ===========================================================================

  const hasFilters = computed(() => props.filters.length > 0);

  const showQueryBar = computed(
    () => props.showQueryButton !== false || props.showResetButton !== false,
  );

  const resolvedFilters = computed(() => {
    return props.filters.map((f) => ({
      ...f,
      label: f.label || f.field,
      clearable: f.clearable !== false,
    }));
  });

  function resolveButtonProps(
    defaultText: string,
    defaultVariant: ComponentVariant,
    override?: CrudPageButtonConfig,
  ): CrudPageButtonProps {
    const variant = override?.variant ?? defaultVariant;
    return {
      text: override?.text ?? defaultText,
      variant,
      size: override?.size ?? props.size,
    };
  }

  const queryButtonProps = computed(() =>
    resolveButtonProps(t("common.query"), "primary", props.queryButton),
  );

  const resetButtonProps = computed(() =>
    resolveButtonProps(t("common.reset"), "outline", props.resetButton),
  );

  // ===========================================================================
  // Methods
  // ===========================================================================

  /**
   * 切换 filter 的启用/禁用状态
   */
  function toggleFilter(field: string, value: boolean) {
    enabledFilters[field] = value;
  }

  function getFilterBindings(filter: CrudPageFilter): Record<string, unknown> {
    const defaults = { variant: "bordered", size: "mini" } as Record<string, unknown>;
    switch (filter.type) {
      case "input":
        return {
          placeholder: filter.placeholder || t("form.input", { label: filter.label ?? "" }),
          clearable: filter.clearable !== false,
          ...defaults,
          ...filter.props,
        };
      case "select":
        return {
          options: filter.options,
          placeholder: filter.placeholder || t("form.select", { label: filter.label ?? "" }),
          clearable: filter.clearable !== false,
          ...defaults,
          ...filter.props,
        };
      case "checkbox":
        return { options: filter.options, label: filter.label, ...filter.props };
      case "radio":
        return { options: filter.options, label: filter.label, ...filter.props };
      case "date":
        return {
          placeholder: filter.placeholder || t("form.select", { label: filter.label ?? "" }),
          ...defaults,
          ...filter.props,
        };
      case "daterange":
        return {
          placeholder: filter.placeholder || [
            t("common.startDate", { label: filter.label ?? "" }),
            t("common.endDate", { label: filter.label ?? "" }),
          ],
          ...defaults,
          ...filter.props,
        };
      case "time":
        return {
          placeholder: filter.placeholder || t("form.select", { label: filter.label ?? "" }),
          ...defaults,
          ...filter.props,
        };
      case "timerange":
        return {
          placeholder: filter.placeholder || [
            t("common.startDate", { label: filter.label ?? "" }),
            t("common.endDate", { label: filter.label ?? "" }),
          ],
          ...defaults,
          ...filter.props,
        };
      default:
        return { ...filter.props };
    }
  }

  /**
   * 获取已启用的 filter values（排除被 checkbox 禁用的）
   *
   * 只保留当前 `filters` 里仍存在的字段：筛选项被动态移除后，`filterValues`
   * 里会残留旧值（它是 v-model 的快照），不过滤就会把已删条件继续发给后端。
   */
  function getActiveFilterValues(): Record<string, unknown> {
    const active: Record<string, unknown> = {};
    const declared = new Set(props.filters.map((f) => f.field));
    for (const key of Object.keys(filterValues)) {
      if (!declared.has(key)) continue;
      const filterDef = props.filters.find((f) => f.field === key);
      // 如果 filter 有 showCheckbox 且被禁用，则排除该值
      if (filterDef?.showCheckbox && enabledFilters[key] === false) {
        continue;
      }
      if (filterValues[key] !== undefined && filterValues[key] !== "") {
        active[key] = filterValues[key];
      }
    }
    return active;
  }

  // ===========================================================================
  // Debounced Query
  // ===========================================================================

  function executeQuery() {
    // ⚠️ `pageSize` 是 `number` prop：`0` / `NaN` / 负数全部合法，`??` 只兜
    //    `null` / `undefined`，坏值会原样进 `query` 事件载荷（消费方直接拿它
    //    请求后端 → 全量返回或 500）。与 `useCrudPage.buildParams`、
    //    `use-table-data-pipeline.effectivePageSize` 同口径钳制到 ≥1 的整数。
    const rawPageSize = props.pageSize ?? 20;
    const pageSize =
      Number.isFinite(rawPageSize) && rawPageSize >= 1 ? Math.floor(rawPageSize) : 20;
    const activeFilterValues = getActiveFilterValues();
    const params = { page: 1, pageSize, ...activeFilterValues };

    emit("update:modelValue", { ...filterValues });
    emit("query", params);
    emit("change", { page: 1, pageSize });
    internalPage.value = 1;
  }

  // 防抖函数实例，queryDebounceMs 变化时重建
  const debouncedQueryFn = ref<
    ((...args: unknown[]) => void) & { cancel?: () => void; flush?: () => void }
  >(executeQuery);

  function rebuildDebouncedQuery() {
    const ms = props.queryDebounceMs ?? 300;
    const current = debouncedQueryFn.value;
    if (current !== executeQuery) {
      current.cancel?.();
    }
    debouncedQueryFn.value = ms <= 0 ? executeQuery : debounce(executeQuery, ms);
  }

  rebuildDebouncedQuery();

  watch(
    () => props.queryDebounceMs,
    () => {
      rebuildDebouncedQuery();
    },
  );

  function handleQuery() {
    debouncedQueryFn.value();
  }

  function handleReset() {
    // 取消防抖，避免重置后仍触发上一次查询
    const current = debouncedQueryFn.value;
    if (current !== executeQuery) {
      current.cancel?.();
    }

    // 以已声明的筛选字段为准重建，保证「从未赋过值」的字段也出现在快照里；
    // 只遍历 filterValues 的旧键会漏掉它们，消费方拿到 {} 时无法区分「清空」与「无关」。
    const declaredFields = new Set(props.filters.map((f) => f.field).filter(Boolean));
    for (const key of declaredFields) filterValues[key] = undefined;
    for (const key of Object.keys(filterValues)) {
      if (!declaredFields.has(key)) filterValues[key] = undefined;
    }

    // 重置启用状态为默认值
    props.filters.forEach((f) => {
      if (f.field) {
        enabledFilters[f.field] = f.enabled !== false;
      }
    });

    emit("update:modelValue", { ...filterValues });
    emit("reset");
    executeQuery();
  }

  // 组件卸载时取消防抖
  onUnmounted(() => {
    const current = debouncedQueryFn.value;
    if (current !== executeQuery) {
      current.cancel?.();
    }
  });

  // ===========================================================================
  // Watchers
  // ===========================================================================

  /**
   * 外部改写 v-model 时同步内部状态。
   *
   * 必须**替换而非合并**：`Object.assign` 只能新增/覆盖键，外部清空成 `{}` 或删掉
   * 某个字段时旧值会残留，表单看起来没被重置（清空父级 v-model 无效）。
   */
  watch(
    () => props.modelValue,
    (newVal) => {
      const next = newVal ?? {};
      for (const key of Object.keys(filterValues)) {
        if (!(key in next)) delete filterValues[key];
      }
      Object.assign(filterValues, next);
    },
    { deep: true },
  );

  watch(
    () => props.filters,
    () => {
      initEnabledFilters();
    },
    { deep: true },
  );

  return {
    filterValues,
    enabledFilters,
    hasFilters,
    showQueryBar,
    resolvedFilters,
    queryButtonProps,
    resetButtonProps,
    getFilterBindings,
    toggleFilter,
    handleQuery,
    handleReset,
  };
}
