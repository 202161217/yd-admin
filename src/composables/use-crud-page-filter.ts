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

  // 从 props.filters 初始化 enabledFilters
  function initEnabledFilters() {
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
   */
  function getActiveFilterValues(): Record<string, unknown> {
    const active: Record<string, unknown> = {};
    for (const key of Object.keys(filterValues)) {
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
    const pageSize = props.pageSize ?? 20;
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

    Object.keys(filterValues).forEach((key) => {
      filterValues[key] = undefined;
    });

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

  watch(
    () => props.modelValue,
    (newVal) => {
      Object.assign(filterValues, newVal ?? {});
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
