<template>
  <div :class="ns.b()" v-bind="$attrs">
    <!-- Toolbar: Left slot + Right query/reset buttons -->
    <div v-if="hasToolbar" :class="e('toolbar')">
      <div :class="e('toolbar-left')">
        <slot name="toolbar-left" />
      </div>
      <div :class="e('toolbar-right')">
        <slot name="toolbar-actions">
          <YdButton
            :variant="resolvedQueryButton.variant"
            :size="resolvedQueryButton.size"
            :loading="loading"
            @click="handleQuery"
          >
            {{ resolvedQueryButton.text }}
          </YdButton>
          <YdButton
            v-if="showReset"
            :variant="resolvedResetButton.variant"
            :size="resolvedResetButton.size"
            @click="handleReset"
          >
            {{ resolvedResetButton.text }}
          </YdButton>
        </slot>
      </div>
    </div>

    <!-- Filter Fields -->
    <div v-if="hasFilters" :class="e('filters')">
      <template v-for="(filter, index) in resolvedFilters" :key="filter.field || index">
        <!-- Custom Filter Slot -->
        <div v-if="filter.type === 'custom'" :class="e('filter-item')">
          <slot
            :name="`filter-${filter.field}`"
            :filter="filter"
            :value="localValues[filter.field]"
          />
        </div>
        <!-- Dynamic Filter Component (input/select/checkbox/radio/date/daterange) -->
        <div v-else :class="e('filter-item')">
          <component
            :is="filterComponentMap[filter.type as FilterType]"
            :model-value="localValues[filter.field]"
            v-bind="getFilterBindings(filter)"
            @update:model-value="
              (v: unknown) => {
                localValues[filter.field] = v;
              }
            "
          />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./filter-criteria.css";
import { computed, markRaw, reactive, watch, type Component } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales/index.js";
import type { ComponentSize, ComponentVariant } from "../../../types";
import type { CrudPageFilter } from "../../layout/crud-page/types";
import {
  YdButton,
  YdInput,
  YdSelect,
  YdCheckboxGroup,
  YdRadioGroup,
  YdDatePicker,
  YdDateRangePicker,
} from "../../base";

/** Supported filter types for dynamic component mapping */
type FilterType = "input" | "select" | "checkbox" | "radio" | "date" | "daterange";

/** Map filter type strings to their corresponding components (markRaw avoids reactivity wrapping) */
const filterComponentMap: Record<FilterType, Component> = {
  input: markRaw(YdInput),
  select: markRaw(YdSelect),
  checkbox: markRaw(YdCheckboxGroup),
  radio: markRaw(YdRadioGroup),
  date: markRaw(YdDatePicker),
  daterange: markRaw(YdDateRangePicker),
};

defineOptions({
  name: "YdFilterCriteria",
  inheritAttrs: false,
});

export interface FilterCriteriaButtonConfig {
  text?: string;
  /** 按钮变体（标准名） */
  variant?: ComponentVariant;
  size?: ComponentSize;
}

interface Props {
  /** 筛选条件配置 */
  filters?: CrudPageFilter[];
  /** 筛选值（v-model） */
  modelValue?: Record<string, unknown>;
  /** 是否显示查询按钮 */
  showQuery?: boolean;
  /** 是否显示重置按钮 */
  showReset?: boolean;
  /** 是否加载中 */
  loading?: boolean;
  /** 组件尺寸 */
  size?: ComponentSize;
  /** 查询按钮配置 */
  queryButton?: FilterCriteriaButtonConfig;
  /** 重置按钮配置 */
  resetButton?: FilterCriteriaButtonConfig;
  /** 是否隐藏工具栏（按钮区域） */
  hideToolbar?: boolean;
}

interface Emits {
  (e: "update:modelValue", value: Record<string, unknown>): void;
  (e: "query", params: Record<string, unknown>): void;
  (e: "reset"): void;
}

const props = withDefaults(defineProps<Props>(), {
  filters: () => [],
  modelValue: () => ({}),
  showQuery: true,
  showReset: true,
  loading: false,
  size: undefined,
  queryButton: () => ({ text: t("common.query"), variant: "primary" }),
  resetButton: () => ({ text: t("common.reset"), variant: "outline" }),
  hideToolbar: false,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const filters = computed<CrudPageFilter[]>(() => props.filters ?? []);
const queryButton = computed<FilterCriteriaButtonConfig>(() => props.queryButton ?? {});
const resetButton = computed<FilterCriteriaButtonConfig>(() => props.resetButton ?? {});

const emit = defineEmits<Emits>();

const ns = useNamespace("yd-filter-criteria");
const { e } = ns;

// ===========================================================================
// Internal State
// ===========================================================================

const localValues = reactive<Record<string, unknown>>({ ...props.modelValue });

// ===========================================================================
// Computed
// ===========================================================================

const hasFilters = computed(() => filters.value.length > 0);

const hasToolbar = computed(() => !props.hideToolbar && (props.showQuery || props.showReset));

const resolvedFilters = computed(() => {
  return filters.value.map((f) => ({
    ...f,
    label: f.label || f.field,
    clearable: f.clearable !== false,
  }));
});

const resolvedQueryButton = computed(() => {
  const cfg = queryButton.value;
  return {
    text: cfg.text ?? t("common.query"),
    variant: cfg.variant ?? "primary",
    size: cfg.size ?? props.size,
  };
});

const resolvedResetButton = computed(() => {
  const cfg = resetButton.value;
  return {
    text: cfg.text ?? t("common.reset"),
    variant: cfg.variant ?? "outline",
    size: cfg.size ?? props.size,
  };
});

// ===========================================================================
// Filter Props Helpers
// ===========================================================================

/** Resolve type-specific bindings for a filter (called in template via v-bind) */
function getFilterBindings(filter: CrudPageFilter): Record<string, unknown> {
  const bindings: Record<string, unknown> = { ...filter.props };
  if (filter.type === "input" || filter.type === "select") {
    bindings.clearable = filter.clearable !== false;
  }
  switch (filter.type) {
    case "input":
      bindings.placeholder = filter.placeholder || t("form.input", { label: filter.label });
      bindings.size = props.size;
      break;
    case "select":
      bindings.options = filter.options;
      bindings.placeholder = filter.placeholder || t("form.select", { label: filter.label });
      bindings.size = props.size;
      break;
    case "checkbox":
      bindings.options = filter.options;
      bindings.label = filter.label;
      break;
    case "radio":
      bindings.options = filter.options;
      bindings.label = filter.label;
      break;
    case "date":
      bindings.placeholder = filter.placeholder || t("form.select", { label: filter.label });
      bindings.size = props.size;
      break;
    case "daterange":
      bindings.placeholder = filter.placeholder || [
        t("common.startDate", { label: filter.label }),
        t("common.endDate", { label: filter.label }),
      ];
      bindings.size = props.size;
      break;
  }
  return bindings;
}

// ===========================================================================
// Methods
// ===========================================================================

function handleQuery() {
  const params = { ...localValues };
  emit("update:modelValue", { ...localValues });
  emit("query", params);
}

function handleReset() {
  // 清空所有已知 key 并同步到父组件
  const empty: Record<string, unknown> = {};
  Object.keys(localValues).forEach((key) => {
    empty[key] = undefined;
  });
  Object.assign(localValues, empty);
  emit("update:modelValue", { ...empty });
  emit("reset");
}

// ===========================================================================
// Watch
// ===========================================================================

watch(
  () => props.modelValue,
  (newVal) => {
    // 同步父组件新增的 key
    Object.assign(localValues, newVal);
    // 删除父组件已移除的 key
    for (const key of Object.keys(localValues)) {
      if (!(key in newVal)) {
        delete localValues[key];
      }
    }
  },
  { deep: true },
);
</script>
