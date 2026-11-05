<template>
  <div :class="ns.b()">
    <!-- ================================================================ -->
    <!-- Layer 1: Actions Button Group (整体右对齐, 支持动态扩展)          -->
    <!-- ================================================================ -->
    <div v-if="showActionsBar" :class="e('actions')">
      <!-- 左侧插槽 -->
      <slot name="toolbar-left" />
      <slot name="actions-left" />
      <div :class="e('actions-right')">
        <!-- 自定义操作按钮 -->
        <template v-for="action in resolvedActions" :key="action.text">
          <slot :name="`action-${action.text}`" :action="action">
            <YdButton
              :variant="action.variant"
              :size="action.size || size"
              v-bind="action.props"
              :disabled="resolveActionDisabled(action)"
              @click="action.onClick?.(selectedKeys, selectedRows)"
            >
              {{ action.text }}
            </YdButton>
          </slot>
        </template>
        <!-- 查询/重置按钮 -->
        <slot name="query">
          <YdButton
            v-if="showQueryButton"
            :variant="queryButtonProps.variant"
            :size="queryButtonProps.size || size"
            @click="handleQuery"
          >
            {{ queryButtonProps.text }}
          </YdButton>
          <YdButton
            v-if="showResetButton"
            :variant="resetButtonProps.variant"
            :size="resetButtonProps.size || size"
            @click="handleReset"
          >
            {{ resetButtonProps.text }}
          </YdButton>
        </slot>
        <!-- 筛选条件折叠/展开按钮（文本+图标，最右侧） -->
        <YdButton
          v-if="hasFilters && showFilterToggle"
          variant="text"
          :size="size"
          :aria-label="filtersCollapsed ? t('common.showSearchPanel') : t('common.hideSearchPanel')"
          :aria-expanded="!filtersCollapsed"
          @click="toggleFiltersCollapsed"
        >
          <template #default>
            <YdIcon :name="filtersCollapsed ? 'chevronDown' : 'chevronUp'" :size="16" />
            {{ filtersCollapsed ? t("common.showSearchPanel") : t("common.hideSearchPanel") }}
          </template>
        </YdButton>
      </div>
      <!-- 右侧插槽 -->
      <slot name="actions-right" />
    </div>

    <!-- ================================================================ -->
    <!-- Layer 2: Filter Conditions (checkbox toggle + dynamic components) -->
    <!-- ================================================================ -->
    <div v-if="hasFilters && !filtersCollapsed" :class="e('filters')">
      <slot name="filters">
        <template v-for="(filter, index) in resolvedFilters" :key="filter.field || index">
          <!-- Custom filter via named slot -->
          <div v-if="filter.type === 'custom'" :class="e('filter-item')">
            <span v-if="filter.showCheckbox" :class="e('filter-checkbox')">
              <YdCheckbox
                :model-value="enabledFilters[filter.field] !== false"
                :size="checkboxSize"
                hide-box
                @update:model-value="(v: boolean) => handleFilterToggle(filter.field, v)"
              />
            </span>
            <slot
              :name="`filter-${filter.field}`"
              :filter="filter"
              :value="filterValues[filter.field]"
              :enabled="enabledFilters[filter.field] !== false"
            />
          </div>
          <!-- Dynamic filter component: checkbox + label + actual input -->
          <div v-else :class="e('filter-item')">
            <span v-if="filter.showCheckbox" :class="e('filter-checkbox')">
              <YdCheckbox
                :model-value="enabledFilters[filter.field] !== false"
                :size="checkboxSize"
                hide-box
                @update:model-value="(v: boolean) => handleFilterToggle(filter.field, v)"
              />
            </span>
            <label v-if="filter.label" :class="e('filter-label')">{{ filter.label }}：</label>
            <div :class="e('filter-control')" :style="filterControlStyle(filter)">
              <component
                :is="filterComponentMap[filter.type]"
                :model-value="filterValues[filter.field]"
                v-bind="getFilterBindings(filter)"
                :disabled="filter.showCheckbox && enabledFilters[filter.field] === false"
                @update:model-value="(v: unknown) => handleFilterChange(filter.field, v)"
              />
            </div>
          </div>
        </template>
      </slot>
    </div>

    <!-- ================================================================ -->
    <!-- Layer 3: Table Display (with configurable pagination)            -->
    <!-- ================================================================ -->
    <div :class="e('content')">
      <div :class="e('table-wrapper')">
        <slot name="table">
          <YdTable
            :columns="columns"
            :data="data"
            :loading="loading"
            :stripe="stripe"
            :bordered="bordered"
            :size="size"
            :row-key="rowKey"
            :selected-keys="selectedKeys"
            :checkbox-config="checkboxConfig"
            :show-selection="showSelection"
            v-bind="tableProps"
            @selection-change="handleSelectionChange"
          >
            <template v-for="name in forwardedTableSlots" :key="name" #[name]="slotData">
              <slot :name="name" v-bind="slotData" />
            </template>
          </YdTable>
        </slot>
      </div>

      <!-- Pagination (configurable via showPagination prop) -->
      <div v-if="showPagination" :class="e('pagination')">
        <slot name="pagination">
          <YdPagination
            :current-page="internalPage"
            :page-size="internalPageSize"
            :total="total"
            :page-sizes="pageSizes"
            :show-total="paginationShowTotal"
            :show-size-changer="paginationShowSizeChanger"
            :show-quick-jumper="paginationShowQuickJumper"
            @page-change="(page: number, pageSize: number) => handlePageChange(page, pageSize)"
            @size-change="(pageSize: number) => handlePageSizeChange(pageSize)"
          />
        </slot>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./crud-page.css";
import { computed, markRaw, ref } from "vue";
import type { Component } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useCrudPagePagination } from "../../../composables/use-crud-page-pagination";
import { useCrudPageFilter } from "../../../composables/use-crud-page-filter";
import { t } from "../../../locales/index.js";
import type { ComponentSize, TableRow } from "../../../types";
import type { Column } from "../../data-display/table/types";
import type { CrudPageFilter, CrudPageButtonConfig, CrudPageAction } from "./types.js";
import {
  YdButton,
  YdInput,
  YdSelect,
  YdCheckbox,
  YdCheckboxGroup,
  YdRadioGroup,
  YdDatePicker,
  YdDateRangePicker,
  YdTimePicker,
  YdIcon,
} from "../../base";
import { YdTable } from "../../data-display";
import { YdPagination } from "../../navigation";

defineOptions({
  name: "YdCrudPage",
  inheritAttrs: false,
});

// ===========================================================================
// Type Definitions
// ===========================================================================

interface Props {
  columns?: Column[];
  data?: TableRow[];
  total?: number;
  page?: number;
  pageSize?: number;
  loading?: boolean;
  stripe?: boolean;
  bordered?: boolean;
  size?: ComponentSize;
  rowKey?: string;
  /** Filter configurations */
  filters?: CrudPageFilter[];
  /** Filter form values (v-model) */
  modelValue?: Record<string, unknown>;
  /** Query button configuration */
  queryButton?: CrudPageButtonConfig;
  /** Reset button configuration */
  resetButton?: CrudPageButtonConfig;
  /** Whether to show the query button */
  showQueryButton?: boolean;
  /** Whether to show the reset button */
  showResetButton?: boolean;
  /** Custom action buttons for the right-aligned toolbar */
  actions?: CrudPageAction[];
  /** Whether to show pagination */
  showPagination?: boolean;
  /** Page size options */
  pageSizes?: number[];
  /** Whether to show total count in pagination */
  paginationShowTotal?: boolean;
  /** Whether to show page size changer in pagination */
  paginationShowSizeChanger?: boolean;
  /** Whether to show quick jumper in pagination */
  paginationShowQuickJumper?: boolean;
  /** Additional props passed to YdTable */
  tableProps?: Record<string, unknown>;
  /** Whether to show filter toggle button */
  showFilterToggle?: boolean;
  /** Whether filters are collapsed by default */
  defaultFiltersCollapsed?: boolean;
  /** 受控折叠状态（v-model:filters-collapsed）；不传则组件内部自管理 */
  filtersCollapsed?: boolean;
  /** 查询防抖延时（毫秒），默认 300ms。设为 0 则禁用防抖 */
  queryDebounceMs?: number;
  /** 是否显示行多选框列（默认 false） */
  showSelection?: boolean;
  /** 多选框列配置，透传给 YdTable checkboxConfig */
  selectionConfig?: Record<string, unknown>;
}

interface Emits {
  (e: "update:modelValue", value: Record<string, unknown>): void;
  (e: "update:page", value: number): void;
  (e: "update:pageSize", value: number): void;
  (e: "query", params: Record<string, unknown>): void;
  (e: "reset"): void;
  (e: "change", params: { page: number; pageSize: number }): void;
  (e: "update:filtersCollapsed", value: boolean): void;
  (e: "filter-change", params: { field: string; value: unknown }): void;
  (e: "filter-toggle", params: { field: string; enabled: boolean }): void;
  (e: "selection-change", keys: (string | number)[], rows: Record<string, unknown>[]): void;
}

// ===========================================================================
// Props & Emits
// ===========================================================================

const ns = useNamespace("yd-crud-page");
const { e } = ns;

const props = withDefaults(defineProps<Props>(), {
  columns: () => [],
  data: () => [],
  total: 0,
  page: 1,
  pageSize: 20,
  loading: false,
  stripe: true,
  bordered: true,
  size: undefined,
  rowKey: "id",
  filters: () => [],
  modelValue: () => ({}),
  queryButton: undefined,
  resetButton: undefined,
  showQueryButton: true,
  showResetButton: true,
  actions: () => [],
  showPagination: true,
  pageSizes: () => [10, 20, 50, 100],
  paginationShowTotal: true,
  paginationShowSizeChanger: true,
  paginationShowQuickJumper: true,
  tableProps: () => ({}),
  showFilterToggle: true,
  defaultFiltersCollapsed: false,
  // 显式 undefined：阻止 Vue 对 Boolean prop 的缺席转 false，保证"未传 = 非受控"语义
  filtersCollapsed: undefined,
  showSelection: false,
  selectionConfig: undefined,
});

const emit = defineEmits<Emits>();

// ===========================================================================
// Pagination
// ===========================================================================

const { internalPage, internalPageSize, handlePageChange, handlePageSizeChange } =
  useCrudPagePagination(props, emit as (event: string, ...args: unknown[]) => void);

// ===========================================================================
// Filter
// ===========================================================================

const {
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
} = useCrudPageFilter(props, emit as (event: string, ...args: unknown[]) => void, internalPage);

function handleFilterToggle(field: string, value: boolean) {
  toggleFilter(field, value);
  emit("filter-toggle", { field, enabled: value });
}

function handleFilterChange(field: string, value: unknown) {
  filterValues[field] = value;
  emit("filter-change", { field, value });
}

// ===========================================================================
// Filter Collapse State
// ===========================================================================

const internalFiltersCollapsed = ref(props.defaultFiltersCollapsed);
/** 受控模式（外部传入 filtersCollapsed）优先；非受控模式使用内部状态 */
const filtersCollapsed = computed({
  get: () =>
    props.filtersCollapsed !== undefined ? props.filtersCollapsed : internalFiltersCollapsed.value,
  set: (value) => {
    internalFiltersCollapsed.value = value;
    emit("update:filtersCollapsed", value);
  },
});

function toggleFiltersCollapsed() {
  filtersCollapsed.value = !filtersCollapsed.value;
}

// ===========================================================================
// Selection (多选行)
// ===========================================================================

const selectedKeys = ref<(string | number)[]>([]);
const selectedRows = ref<Record<string, unknown>[]>([]);

const checkboxConfig = computed(() => ({
  ...props.selectionConfig,
  showAll: props.selectionConfig?.showAll !== false,
}));

function handleSelectionChange(keys: (string | number)[]) {
  selectedKeys.value = keys;
  // 从当前 data 中重建 selectedRows
  selectedRows.value = props.data.filter((row) =>
    keys.includes((row as Record<string, unknown>)[props.rowKey] as string | number),
  );
  emit("selection-change", keys, selectedRows.value);
}

// ===========================================================================
// Actions (Layer 1)
// ===========================================================================

/**
 * Resolve visible custom actions, filtering by the `show` property
 * and normalizing the button variant.
 */
/** §9.9.5 显式插槽白名单：固定插槽 + 由列配置派生的透传范围，禁止全量透传 */
const forwardedTableSlots = computed(() => {
  const names = new Set<string>(["toolbar", "empty", "footer", "default", "custom-cell"]);
  for (const col of props.columns ?? []) {
    names.add(col.slots?.default ?? String(col.key));
    if (col.slots?.header) names.add(col.slots.header);
    names.add(`header-${col.key}`);
    if (col.slots?.edit) names.add(col.slots.edit);
    names.add(`edit-${col.key}`);
  }
  return [...names];
});

const resolvedActions = computed(() => {
  return props.actions
    .filter((action) => {
      if (action.show === undefined) return true;
      if (typeof action.show === "function") return action.show();
      return action.show;
    })
    .map((action) => ({
      ...action,
      variant: action.variant,
    }));
});

/**
 * Resolve the disabled state of an action.
 */
function resolveActionDisabled(action: CrudPageAction): boolean {
  if (action.disabled === undefined) return false;
  if (typeof action.disabled === "function")
    return action.disabled(selectedKeys.value, selectedRows.value);
  return action.disabled;
}

/**
 * Whether to show the actions bar.
 * Visible when there are visible custom actions or query/reset buttons.
 */
const showActionsBar = computed(() => {
  return resolvedActions.value.length > 0 || showQueryBar.value;
});

// ===========================================================================
// Filter Component Map (Layer 2)
// ===========================================================================

/**
 * Filter 类型到组件的映射（markRaw 避免不必要的响应式包装）
 */
const filterComponentMap: Record<string, Component> = {
  input: markRaw(YdInput),
  select: markRaw(YdSelect),
  checkbox: markRaw(YdCheckboxGroup),
  radio: markRaw(YdRadioGroup),
  date: markRaw(YdDatePicker),
  daterange: markRaw(YdDateRangePicker),
  time: markRaw(YdTimePicker),
  timerange: markRaw(YdDateRangePicker),
};

/**
 * Checkbox size for filter toggles, derived from component size prop.
 * 选择 medium 以匹配输入框高度，保持视觉协调
 */
const checkboxSize = computed(() => {
  if (props.size === "small" || props.size === "mini") return "small";
  return "medium";
});

/**
 * Compute the wrapper style for a filter control element.
 * Uses filter.width if set, or falls back to 200px default.
 * Ensures the component maintains a minimum width even when disabled/unchecked.
 */
function filterControlStyle(filter: CrudPageFilter): Record<string, string> {
  const raw = filter.width ?? 200;
  const px = typeof raw === "number" ? `${raw}px` : raw;
  return {
    minWidth: px,
    width: px,
  };
}
</script>
