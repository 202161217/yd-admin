<template>
  <div :class="ns.b()" v-bind="$attrs">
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
              :icon="action.icon"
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
              :set-value="(v: unknown) => handleFilterChange(filter.field, v)"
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
            :checkbox-column="showSelection"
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
            :size="size"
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
import { computed, markRaw, ref, useSlots, watch } from "vue";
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
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一；useCrudPageFilter 直接读 props.filters，因此把归一后的值一并传下去。
const safeFilters = computed<CrudPageFilter[]>(() => props.filters ?? []);
const actions = computed<CrudPageAction[]>(() => props.actions ?? []);

const emit = defineEmits<Emits>();
const slots = useSlots();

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
} = useCrudPageFilter(
  // ⚠️ 不能用 `{ ...props }`：展开成**普通对象**后，composable 内部所有
  // `watch(() => props.X)` 的源都不再是响应式的 —— 实测把 `queryDebounceMs`
  // 从 500 改成 0 后点击查询，1ms 内 query 仍是 0 次（仍按 500ms 防抖），
  // `showQueryButton` / `size` / `filters` 的运行期变化同理被冻结在挂载时的快照。
  // 传 getter 对象，与 `useTableSelection` 的 `checkboxConfig` 同一写法。
  {
    get filters() {
      return safeFilters.value;
    },
    get modelValue() {
      return props.modelValue;
    },
    get queryButton() {
      return props.queryButton;
    },
    get resetButton() {
      return props.resetButton;
    },
    get showQueryButton() {
      return props.showQueryButton;
    },
    get showResetButton() {
      return props.showResetButton;
    },
    get size() {
      return props.size;
    },
    get pageSize() {
      return props.pageSize;
    },
    get queryDebounceMs() {
      return props.queryDebounceMs;
    },
  },
  emit as (event: string, ...args: unknown[]) => void,
  internalPage,
);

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
  // 从当前 data 中重建 selectedRows。`props.data` 显式传 null 时（接口未就绪的常态），
  // 这里会抛 TypeError 让整条 selection-change 静默丢失 —— 归一后再 filter。
  selectedRows.value = (props.data ?? []).filter((row) =>
    keys.includes((row as Record<string, unknown>)[props.rowKey] as string | number),
  );
  emit("selection-change", keys, selectedRows.value);
}

/**
 * 页码 / 每页条数变化后清空选中（跨页保留由 `selectionConfig.reserve` 决定）。
 *
 * 选中 key 属于上一批数据：不清空时批量操作会把旧 key 发给后端
 * （实测：翻到第 2 页后 `action.onClick` 仍收到第 1 页的 key）。
 * 不监听 `data` 引用 —— 排序、行内编辑回写都会换引用，那时清空选中是错的；
 * 与 `YdTable` 自身的清空时机（`currentPage` / `pageSize` 变化）保持一致。
 */
watch([internalPage, internalPageSize], () => {
  if (props.selectionConfig?.reserve === true) return;
  if (!selectedKeys.value.length) return;
  selectedKeys.value = [];
  selectedRows.value = [];
});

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
  return actions.value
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
 * Visible when there are visible custom actions, query/reset buttons,
 * or any of the toolbar slots is provided.
 */
const showActionsBar = computed(() => {
  return (
    resolvedActions.value.length > 0 ||
    showQueryBar.value ||
    Boolean(slots["toolbar-left"] || slots["actions-left"] || slots["actions-right"] || slots.query)
  );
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
 *
 * 数值分支必须归一：`NaN` / `Infinity` / 负数拼出的 `NaNpx` / `Infinitypx` / `-100px`
 * 都是非法 CSS 值，浏览器丢弃整条声明（实测 `minWidth` 被丢弃、`width` 变空串），
 * 文档承诺的 200px 兜底随之失效 —— 而 `?? 200` 只兜 `null` / `undefined`，兜不住 `NaN`。
 * `0` 同样回落到默认值：本函数的契约是「保证最小宽度」，宽度 0 的筛选控件不可见，
 * 属于误传而非有意义的配置。
 */
function filterControlStyle(filter: CrudPageFilter): Record<string, string> {
  const raw = filter.width ?? 200;
  const px =
    typeof raw === "number"
      ? Number.isFinite(raw) && raw > 0
        ? `${raw}px`
        : "200px"
      : raw || "200px";
  return {
    minWidth: px,
    width: px,
  };
}
</script>
