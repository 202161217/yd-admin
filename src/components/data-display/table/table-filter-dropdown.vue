<template>
  <div :class="e('filter-dropdown')" @click.stop>
    <template v-if="resolvedFilterType === 'text'">
      <div :class="e('filter-dropdown-header')">
        <span :class="e('filter-dropdown-title')">{{ column.title }}</span>
      </div>
      <div :class="e('filter-dropdown-body')">
        <select
          :class="e('filter-select')"
          :value="filterState?.operator || 'contains'"
          @change="$emit('update-operator', ($event.target as HTMLSelectElement).value)"
        >
          <option value="contains">{{ t("table.filterContains") }}</option>
          <option value="equals">{{ t("table.filterEquals") }}</option>
          <option value="startsWith">{{ t("table.filterStartsWith") }}</option>
          <option value="endsWith">{{ t("table.filterEndsWith") }}</option>
        </select>
        <input
          :class="e('filter-input')"
          type="text"
          :placeholder="t('table.filterPlaceholder')"
          :value="filterState?.value || ''"
          @input="$emit('update-value', ($event.target as HTMLInputElement).value)"
          @keydown.enter="handleFilterEnter"
        />
      </div>
    </template>
    <template v-else-if="resolvedFilterType === 'number'">
      <div :class="e('filter-dropdown-header')">
        <span :class="e('filter-dropdown-title')">{{ column.title }}</span>
      </div>
      <div :class="e('filter-dropdown-body')">
        <div :class="e('filter-range')">
          <input
            :class="e('filter-input')"
            type="number"
            :placeholder="t('table.filterMinPlaceholder')"
            :value="filterState?.min ?? ''"
            @input="$emit('update-min', ($event.target as HTMLInputElement).value)"
          />
          <span :class="e('filter-range-separator')">~</span>
          <input
            :class="e('filter-input')"
            type="number"
            :placeholder="t('table.filterMaxPlaceholder')"
            :value="filterState?.max ?? ''"
            @input="$emit('update-max', ($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>
    </template>
    <template v-else-if="resolvedFilterType === 'select'">
      <div :class="e('filter-dropdown-header')">
        <span :class="e('filter-dropdown-title')">{{ column.title }}</span>
      </div>
      <div :class="e('filter-dropdown-actions')">
        <button type="button" :class="e('filter-action-btn')" @click="$emit('select-all')">
          {{ t("table.filterSelectAll") }}
        </button>
        <button type="button" :class="e('filter-action-btn')" @click="$emit('clear-select')">
          {{ t("table.filterClear") }}
        </button>
      </div>
      <div v-if="(options?.length ?? 0) > 0" :class="e('filter-dropdown-body')">
        <div
          v-for="opt in options"
          :key="String(opt.value)"
          :class="e('filter-checkbox-item')"
          @click="$emit('toggle-select', opt.value)"
        >
          <input
            type="checkbox"
            :checked="selectedValuesSet.has(opt.value)"
            @click.stop="$emit('toggle-select', opt.value)"
          />
          <span>{{ opt.label }}</span>
        </div>
      </div>
    </template>
    <template v-else-if="resolvedFilterType === 'date'">
      <div :class="e('filter-dropdown-header')">
        <span :class="e('filter-dropdown-title')">{{ column.title }}</span>
      </div>
      <div :class="e('filter-dropdown-body')">
        <!-- 日期筛选是**区间**：只填一端即只约束该端；两端同一天即「精确到该天」 -->
        <div :class="e('filter-range')">
          <input
            :class="e('filter-input')"
            type="date"
            :aria-label="t('table.filterDateStart')"
            :value="filterState?.dateRange?.start || ''"
            @input="$emit('update-date-start', ($event.target as HTMLInputElement).value)"
          />
          <span :class="e('filter-range-separator')">~</span>
          <input
            :class="e('filter-input')"
            type="date"
            :aria-label="t('table.filterDateEnd')"
            :value="filterState?.dateRange?.end || ''"
            @input="$emit('update-date-end', ($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>
    </template>
    <div :class="e('filter-dropdown-footer')">
      <!-- 仅在列声明了 `filterDefault` 时出现：否则「重置」与「清除」等价，摆两个按钮只会误导 -->
      <button
        type="button"
        v-if="column.filterDefault"
        :class="e('filter-reset-btn')"
        @click="$emit('reset')"
      >
        {{ t("table.filterReset") }}
      </button>
      <button type="button" :class="e('filter-clear-btn')" @click="$emit('clear')">
        {{ t("table.filterClear") }}
      </button>
      <button type="button" :class="e('filter-apply-btn')" @click="$emit('apply')">
        {{ t("table.filterConfirm") }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { t } from "../../../locales/index";
import { useNamespace } from "../../../composables/use-namespace";
import type { ColumnFilterType, FilterState } from "./types.js";

defineOptions({ name: "YdTableFilterDropdown" });

const { e } = useNamespace("yd-table");

interface FilterOption {
  label: string;
  value: unknown;
}

interface Props {
  /** 只声明本组件用得到的字段，避免与 `Column` 重复维护（`filterDefault` 仅用于决定是否显示「重置」） */
  column: { key: string; title: string; filterType?: ColumnFilterType; filterDefault?: unknown };
  filterState?: FilterState;
  options?: FilterOption[];
}

const props = defineProps<Props>();

/**
 * 归一后的筛选类型。
 *
 * ⚠️ 未知取值（JS 调用方绕过类型直接传字符串，如 `"boolean"`）**必须回落 text**：
 *    直接 `v-if/v-else-if` 链会让任何未命中分支渲染出「只有底部按钮」的空面板，
 *    用户看不到任何输入控件，也得不到任何提示。
 *
 * 与 `use-table-filter` 的 `buildResetState`（`column.filterType ?? "text"`）同源 ——
 * 「缺省即 text」在重置路径和渲染路径上必须一致。
 */
const resolvedFilterType = computed<ColumnFilterType>(() => {
  const type = props.column.filterType;
  return type === "number" || type === "select" || type === "date" ? type : "text";
});

const selectedValuesSet = computed(() => {
  const values = props.filterState?.selectedValues;
  return values ? new Set(values) : new Set();
});

const emit = defineEmits<{
  (e: "update-operator", value: string): void;
  (e: "update-value", value: string): void;
  (e: "update-min", value: string): void;
  (e: "update-max", value: string): void;
  (e: "update-date-start", value: string): void;
  (e: "update-date-end", value: string): void;
  (e: "select-all"): void;
  (e: "clear-select"): void;
  (e: "toggle-select", value: unknown): void;
  (e: "clear"): void;
  (e: "reset"): void;
  (e: "apply"): void;
}>();

/**
 * ⚠️ 筛选框是真实 `<input>`：中文/日文/韩文输入法用 Enter 确认候选词时，
 * 浏览器派发的 keydown 依然带 `key === "Enter"`。旧写法直接 `$emit("apply")`，
 * 结果是「输入 `zhong`，按 Enter 选词 → 筛选条件被带着半截拼音提交、下拉关闭」。
 * `isComposing` 是标准判定；`keyCode === 229` 兜底个别旧版 IME / 浏览器。
 */
function handleFilterEnter(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) return;
  emit("apply");
}
</script>
