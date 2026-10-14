<template>
  <!-- Normal mode: <thead> -->
  <thead v-if="!virtualScroll" :class="{ [e('thead--sticky')]: stickyHeader }">
    <!-- Multi-level headers -->
    <template v-if="maxHeaderDepth > 1">
      <tr v-for="(row, rowIndex) in headerRows" :key="rowIndex">
        <!-- Special columns (only in first row, spanning all rows) -->
        <th
          v-if="rowIndex === 0 && seqColumn"
          :class="[e('th'), e('th--center')]"
          :style="thStyle({ width: '60px' })"
          :rowspan="maxHeaderDepth"
        >
          <span :class="e('th-content')">
            <span :class="e('th-label')">#</span>
          </span>
        </th>
        <th
          v-if="rowIndex === 0 && checkboxColumn"
          :class="[e('th'), e('th--center')]"
          :style="thStyle({ width: '50px' })"
          :rowspan="maxHeaderDepth"
        >
          <div :class="e('th-content')">
            <input
              v-if="showAllCheckbox"
              type="checkbox"
              :checked="isAllChecked"
              :indeterminate="isIndeterminate"
              :class="e('select-all-checkbox')"
              @change="$emit('toggle-select-all')"
            />
          </div>
        </th>
        <th
          v-if="rowIndex === 0 && radioColumn"
          :class="[e('th'), e('th--center')]"
          :style="thStyle({ width: '50px' })"
          :rowspan="maxHeaderDepth"
        >
          <div :class="e('th-content')">
            <span :class="e('th-label')"></span>
          </div>
        </th>
        <th
          v-if="rowIndex === 0 && expandable"
          :class="[e('th'), e('th--center')]"
          :style="thStyle({ width: '40px' })"
          :rowspan="maxHeaderDepth"
        >
          <span
            :class="e('expand-all')"
            role="button"
            tabindex="0"
            @click="$emit('toggle-expand-all')"
            @keydown.enter="$emit('toggle-expand-all')"
            @keydown.space.prevent="$emit('toggle-expand-all')"
          >
            <YdIcon :name="allExpanded ? 'expand-down' : 'expand-right'" :size="14" />
          </span>
        </th>
        <!-- Data column cells for this row -->
        <th
          v-for="cell in row"
          :key="cell.col.key"
          :class="[
            e('th'),
            (cell.col.headerAlign || cell.col.align) &&
              e(`th--${cell.col.headerAlign || cell.col.align}`),
            cell.col.fixed && e(`th--fixed-${cell.col.fixed}`),
            cell.isLeaf && cell.col.resizable && e('th--resizable'),
            cell.isLeaf && cell.col.draggable && e('th--draggable'),
            cell.isLeaf &&
              draggedColIndex !== null &&
              getLeafIndex(cell.col) === draggedColIndex &&
              e('th--dragging'),
            cell.isLeaf &&
              draggedOverColIndex !== null &&
              getLeafIndex(cell.col) === draggedOverColIndex &&
              e('th--drag-over'),
            props.headerClassName && props.headerClassName(cell.col),
          ]"
          :colspan="cell.colspan > 1 ? cell.colspan : undefined"
          :rowspan="cell.rowspan > 1 ? cell.rowspan : undefined"
          :aria-sort="cell.isLeaf && cell.col.sortable ? ariaSortFor(cell.col.key) : undefined"
          :style="
            thStyle({
              ...(columnWidthStyle(cell.col) ?? {}),
              ...(props.headerStyle ? props.headerStyle(cell.col) : {}),
              ...(cell.col.fixed ? getHeaderFixedStyle(cell.col) : {}),
            })
          "
          :draggable="cell.isLeaf && cell.col.draggable"
          @dragstart="cell.isLeaf ? onDragStart($event, getLeafIndex(cell.col)) : undefined"
          @dragover="cell.isLeaf ? onDragOver($event, getLeafIndex(cell.col)) : undefined"
          @dragleave="$emit('column-drag-leave')"
          @drop="cell.isLeaf ? onDrop($event, getLeafIndex(cell.col)) : undefined"
          @dragend="$emit('column-drag-end')"
        >
          <div :class="e('th-content')">
            <slot :name="cell.col.slots?.header || `header-${cell.col.key}`" :column="cell.col">
              <HeaderRenderer
                v-if="typeof cell.col.renderHeader === 'function'"
                :render-fn="cell.col.renderHeader"
                :col="cell.col"
              />
              <span v-else :class="e('th-label')">{{ cell.col.title }}</span>
            </slot>
            <template v-if="cell.isLeaf && cell.col.sortable">
              <button
                :class="e('sort-btn')"
                :aria-label="`Sort by ${cell.col.title}`"
                @click="$emit('sort', cell.col.key, $event)"
              >
                <YdIcon
                  v-if="sortedKeySet.has(cell.col.key)"
                  :name="sortOrders[cell.col.key] === 'asc' ? 'sort-up' : 'sort-down'"
                  :size="14"
                  :class="[e('sort-icon'), e('sort-icon--active')]"
                />
                <YdIcon v-else name="sort" :size="14" :class="e('sort-icon')" />
                <span
                  v-if="sortPriorities[cell.col.key] && sortStatesLength > 1"
                  :class="e('sort-priority')"
                  >{{ sortPriorities[cell.col.key] }}</span
                >
              </button>
            </template>
            <template v-if="cell.isLeaf && cell.col.filterable">
              <button
                :class="[
                  e('filter-btn'),
                  { [e('filter-btn--active')]: filteredKeySet.has(cell.col.key) },
                ]"
                :aria-label="`Filter ${cell.col.title}`"
                :aria-expanded="activeFilterKey === cell.col.key"
                @click.stop="$emit('toggle-filter', cell.col.key)"
              >
                <YdIcon
                  :name="filteredKeySet.has(cell.col.key) ? 'filter-filled' : 'filter'"
                  :size="14"
                  :class="[
                    e('filter-icon'),
                    { [e('filter-icon--active')]: filteredKeySet.has(cell.col.key) },
                  ]"
                />
              </button>
            </template>
          </div>
          <!-- Filter dropdown (only on leaf columns) -->
          <template v-if="cell.isLeaf && cell.col.filterable && activeFilterKey === cell.col.key">
            <YdTableFilterDropdown
              :column="cell.col"
              :filter-state="filterStates[cell.col.key]"
              :options="filterOptions[cell.col.key] || []"
              @update-operator="$emit('update-filter-operator', cell.col.key, $event)"
              @update-value="$emit('update-filter-value', cell.col.key, $event)"
              @update-min="$emit('update-filter-min', cell.col.key, $event)"
              @update-max="$emit('update-filter-max', cell.col.key, $event)"
              @update-date-start="$emit('update-filter-date-start', cell.col.key, $event)"
              @update-date-end="$emit('update-filter-date-end', cell.col.key, $event)"
              @select-all="$emit('select-all', cell.col.key)"
              @clear-select="$emit('clear-select', cell.col.key)"
              @toggle-select="$emit('toggle-select', cell.col.key, $event)"
              @clear="$emit('clear-filter', cell.col.key)"
              @reset="$emit('reset-filter', cell.col.key)"
              @apply="$emit('apply-filter')"
            />
          </template>
          <!-- Resize handle -->
          <template v-if="cell.isLeaf && cell.col.resizable">
            <div
              :class="e('resize-handle')"
              @mousedown.stop="$emit('start-resize', $event, cell.col.key)"
            />
          </template>
        </th>
      </tr>
    </template>

    <!-- Single-level headers (original behavior) -->
    <template v-else>
      <tr>
        <th
          v-if="seqColumn"
          :class="[e('th'), e('th--center')]"
          :style="thStyle({ width: '60px' })"
        >
          <span :class="e('th-content')">
            <span :class="e('th-label')">#</span>
          </span>
        </th>
        <th
          v-if="checkboxColumn"
          :class="[e('th'), e('th--center')]"
          :style="thStyle({ width: '50px' })"
        >
          <div :class="e('th-content')">
            <input
              v-if="showAllCheckbox"
              type="checkbox"
              :checked="isAllChecked"
              :indeterminate="isIndeterminate"
              :class="e('select-all-checkbox')"
              @change="$emit('toggle-select-all')"
            />
          </div>
        </th>
        <th
          v-if="radioColumn"
          :class="[e('th'), e('th--center')]"
          :style="thStyle({ width: '50px' })"
        >
          <div :class="e('th-content')">
            <span :class="e('th-label')"></span>
          </div>
        </th>
        <th
          v-if="expandable"
          :class="[e('th'), e('th--center')]"
          :style="thStyle({ width: '40px' })"
        >
          <span
            :class="e('expand-all')"
            role="button"
            tabindex="0"
            @click="$emit('toggle-expand-all')"
            @keydown.enter="$emit('toggle-expand-all')"
            @keydown.space.prevent="$emit('toggle-expand-all')"
          >
            <YdIcon :name="allExpanded ? 'expand-down' : 'expand-right'" :size="14" />
          </span>
        </th>
        <th
          v-for="(col, colIndex) in columns"
          :key="col.key"
          :data-col-key="col.key"
          :class="[
            e('th'),
            (col.headerAlign || col.align) && e(`th--${col.headerAlign || col.align}`),
            col.fixed && e(`th--fixed-${col.fixed}`),
            col.resizable && e('th--resizable'),
            col.draggable && e('th--draggable'),
            draggedColIndex === colIndex && e('th--dragging'),
            draggedOverColIndex === colIndex && e('th--drag-over'),
            props.headerClassName && props.headerClassName(col),
          ]"
          :draggable="col.draggable"
          :aria-sort="col.sortable ? ariaSortFor(col.key) : undefined"
          :style="
            thStyle({
              ...(columnWidthStyle(col) ?? {}),
              ...(props.headerStyle ? props.headerStyle(col) : {}),
              ...(col.fixed ? getHeaderFixedStyle(col) : {}),
            })
          "
          @dragstart="onDragStart($event, colIndex)"
          @dragover="onDragOver($event, colIndex)"
          @dragleave="$emit('column-drag-leave')"
          @drop="onDrop($event, colIndex)"
          @dragend="$emit('column-drag-end')"
        >
          <div :class="e('th-content')">
            <slot :name="col.slots?.header || `header-${col.key}`" :column="col">
              <HeaderRenderer
                v-if="typeof col.renderHeader === 'function'"
                :render-fn="col.renderHeader"
                :col="col"
              />
              <span v-else :class="e('th-label')">{{ col.title }}</span>
            </slot>
            <template v-if="col.sortable">
              <button
                :class="e('sort-btn')"
                :aria-label="`Sort by ${col.title}`"
                @click="$emit('sort', col.key, $event)"
              >
                <YdIcon
                  v-if="sortedKeySet.has(col.key)"
                  :name="sortOrders[col.key] === 'asc' ? 'sort-up' : 'sort-down'"
                  :size="14"
                  :class="[e('sort-icon'), e('sort-icon--active')]"
                />
                <YdIcon v-else name="sort" :size="14" :class="e('sort-icon')" />
                <span
                  v-if="sortPriorities[col.key] && sortStatesLength > 1"
                  :class="e('sort-priority')"
                  >{{ sortPriorities[col.key] }}</span
                >
              </button>
            </template>
            <template v-if="col.filterable">
              <button
                :class="[
                  e('filter-btn'),
                  { [e('filter-btn--active')]: filteredKeySet.has(col.key) },
                ]"
                :aria-expanded="activeFilterKey === col.key"
                @click.stop="$emit('toggle-filter', col.key)"
              >
                <YdIcon
                  :name="filteredKeySet.has(col.key) ? 'filter-filled' : 'filter'"
                  :size="14"
                  :class="[
                    e('filter-icon'),
                    { [e('filter-icon--active')]: filteredKeySet.has(col.key) },
                  ]"
                />
              </button>
            </template>
          </div>
          <!-- Filter dropdown -->
          <template v-if="col.filterable && activeFilterKey === col.key">
            <YdTableFilterDropdown
              :column="col"
              :filter-state="filterStates[col.key]"
              :options="filterOptions[col.key] || []"
              @update-operator="$emit('update-filter-operator', col.key, $event)"
              @update-value="$emit('update-filter-value', col.key, $event)"
              @update-min="$emit('update-filter-min', col.key, $event)"
              @update-max="$emit('update-filter-max', col.key, $event)"
              @update-date-start="$emit('update-filter-date-start', col.key, $event)"
              @update-date-end="$emit('update-filter-date-end', col.key, $event)"
              @select-all="$emit('select-all', col.key)"
              @clear-select="$emit('clear-select', col.key)"
              @toggle-select="$emit('toggle-select', col.key, $event)"
              @clear="$emit('clear-filter', col.key)"
              @reset="$emit('reset-filter', col.key)"
              @apply="$emit('apply-filter')"
            />
          </template>
          <!-- Resize handle -->
          <template v-if="col.resizable">
            <div
              :class="e('resize-handle')"
              @mousedown.stop="$emit('start-resize', $event, col.key)"
            />
          </template>
        </th>
      </tr>
    </template>
  </thead>

  <!-- Virtual mode: sticky header row (always single-level, uses leaf columns) -->
  <div v-else :class="e('virtual-header')" role="row">
    <div
      v-if="seqColumn"
      role="columnheader"
      :class="e('th')"
      :style="{
        width: '60px',
        flexShrink: 0,
        justifyContent: 'center',
        ...headerHeightStyle,
      }"
    >
      <span :class="e('th-content')">
        <span :class="e('th-label')">#</span>
      </span>
    </div>
    <div
      v-if="checkboxColumn"
      role="columnheader"
      :class="e('th')"
      :style="{ width: '50px', flexShrink: 0, justifyContent: 'center', ...headerHeightStyle }"
    >
      <div :class="e('th-content')">
        <input
          v-if="showAllCheckbox"
          type="checkbox"
          :checked="isAllChecked"
          :indeterminate="isIndeterminate"
          :class="e('select-all-checkbox')"
          :aria-label="t('transfer.selectAllRows')"
          @change="$emit('toggle-select-all')"
        />
      </div>
    </div>
    <div
      v-if="radioColumn"
      role="columnheader"
      :class="e('th')"
      :style="{ width: '50px', flexShrink: 0, justifyContent: 'center', ...headerHeightStyle }"
    >
      <div :class="e('th-content')">
        <span :class="e('th-label')"></span>
      </div>
    </div>
    <div
      v-if="expandable"
      role="columnheader"
      :class="e('th')"
      :style="{ width: '40px', justifyContent: 'center', ...headerHeightStyle }"
    >
      <span
        :class="e('expand-all')"
        role="button"
        tabindex="0"
        @click="$emit('toggle-expand-all')"
        @keydown.enter="$emit('toggle-expand-all')"
        @keydown.space.prevent="$emit('toggle-expand-all')"
      >
        <YdIcon :name="allExpanded ? 'expand-down' : 'expand-right'" :size="14" />
      </span>
    </div>
    <template v-for="col in columns" :key="col.key">
      <!-- 横向虚拟滚动的占位列：只占宽度，不渲染内容 -->
      <div
        v-if="isVirtualXSpacer(col)"
        :class="[e('th'), e('th--vx-spacer')]"
        :style="{ width: spacerWidth(col), flexShrink: 0, ...headerHeightStyle }"
        aria-hidden="true"
      />
      <div
        v-else
        role="columnheader"
        :data-col-key="col.key"
        :class="[
          e('th'),
          (col.headerAlign || col.align) && e(`th--${col.headerAlign || col.align}`),
          col.fixed && e(`th--fixed-${col.fixed}`),
          col.resizable && e('th--resizable'),
          col.draggable && e('th--draggable'),
          // ⚠️ 用「全量列里的下标」而不是 `v-for` 下标：横向虚拟滚动会切片，
          //    切片下标与 `draggedColIndex`（来自全量列）不在同一坐标系。
          draggedColIndex === getLeafIndex(col) && e('th--dragging'),
          draggedOverColIndex === getLeafIndex(col) && e('th--drag-over'),
          props.headerClassName && props.headerClassName(col),
        ]"
        :draggable="col.draggable"
        :aria-sort="col.sortable ? ariaSortFor(col.key) : undefined"
        :style="{
          ...virtualHeaderWidthStyle(col),
          ...(props.headerStyle ? props.headerStyle(col) : {}),
          ...(col.fixed ? getHeaderFixedStyle(col) : {}),
          ...headerHeightStyle,
        }"
        @dragstart="onDragStart($event, getLeafIndex(col))"
        @dragover="onDragOver($event, getLeafIndex(col))"
        @dragleave="$emit('column-drag-leave')"
        @drop="onDrop($event, getLeafIndex(col))"
        @dragend="$emit('column-drag-end')"
      >
        <div :class="e('th-content')">
          <slot :name="col.slots?.header || `header-${col.key}`" :column="col">
            <HeaderRenderer
              v-if="typeof col.renderHeader === 'function'"
              :render-fn="col.renderHeader"
              :col="col"
            />
            <span v-else :class="e('th-label')">{{ col.title }}</span>
          </slot>
          <template v-if="col.sortable">
            <button
              :class="e('sort-btn')"
              :aria-label="`Sort by ${col.title}`"
              @click="$emit('sort', col.key, $event)"
            >
              <YdIcon
                v-if="sortedKeySet.has(col.key)"
                :name="sortOrders[col.key] === 'asc' ? 'sort-up' : 'sort-down'"
                :size="14"
                :class="[e('sort-icon'), e('sort-icon--active')]"
              />
              <YdIcon v-else name="sort" :size="14" :class="e('sort-icon')" />
              <span
                v-if="sortPriorities[col.key] && sortStatesLength > 1"
                :class="e('sort-priority')"
                >{{ sortPriorities[col.key] }}</span
              >
            </button>
          </template>
          <template v-if="col.filterable">
            <button
              :class="[e('filter-btn'), { [e('filter-btn--active')]: filteredKeySet.has(col.key) }]"
              :aria-expanded="activeFilterKey === col.key"
              @click.stop="$emit('toggle-filter', col.key)"
            >
              <YdIcon
                :name="filteredKeySet.has(col.key) ? 'filter-filled' : 'filter'"
                :size="14"
                :class="[
                  e('filter-icon'),
                  { [e('filter-icon--active')]: filteredKeySet.has(col.key) },
                ]"
              />
            </button>
          </template>
        </div>
        <!-- Resize handle -->
        <template v-if="col.resizable">
          <div
            :class="e('resize-handle')"
            @mousedown.stop="$emit('start-resize', $event, col.key)"
          />
        </template>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import "./table-header.css";
import { computed, defineComponent, type VNode } from "vue";
import { getLeafColumns } from "./types";
import type { CheckboxConfig, Column, FilterState } from "./types.js";
import YdIcon from "../../base/icon/icon.vue";
import YdTableFilterDropdown from "./table-filter-dropdown.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { columnWidthStyle, computeFixedOffsets } from "../../../composables/table-column-width";
import { isVirtualXSpacer } from "../../../composables/use-table-virtual-x";
import { t } from "../../../locales";

defineOptions({ name: "YdTableHeader" });

/**
 * 列头 render 函数宿主（`Column.renderHeader`，D10 声明式列的 `#header` 落点）。
 *
 * 与 `table-body.vue` 的 `CellRenderer` 同一套路：用一个极小的函数式组件包住
 * `renderFn`，让模板里不必写 `v-html` / 手搓 `h()`。差别只在签名 ——
 * 列头只吃 `column`（没有行上下文）。
 */
const HeaderRenderer = defineComponent({
  props: {
    renderFn: { type: Function, required: true },
    col: { type: Object, required: true },
  },
  setup(p) {
    return () => (p.renderFn as (col: Column) => VNode | null)(p.col as Column);
  },
});

// ---------------------------------------------------------------------------
// Multi-level header helpers
// ---------------------------------------------------------------------------

/** A cell in the computed header grid */
interface HeaderCell {
  col: Column;
  colspan: number;
  rowspan: number;
  isLeaf: boolean;
}

/** Compute the max depth of the column tree */
function getMaxDepth(columns: Column[]): number {
  let max = 1;
  for (const col of columns) {
    if (col.children?.length) {
      max = Math.max(max, 1 + getMaxDepth(col.children));
    }
  }
  return max;
}

/** Count the number of leaf descendants of a column */
function countLeaves(col: Column): number {
  if (!col.children?.length) return 1;
  return col.children.reduce((sum, child) => sum + countLeaves(child), 0);
}

/**
 * Build a 2D grid of header cells from a (possibly nested) column tree.
 * Each row corresponds to a `<tr>`. Parent columns get colspan = leaf count,
 * leaf columns get rowspan = remaining depth.
 */
function buildHeaderRows(columns: Column[], maxDepth: number): HeaderCell[][] {
  const rows: HeaderCell[][] = Array.from({ length: maxDepth }, () => []);

  function process(col: Column, level: number) {
    if (!col.children?.length) {
      // Leaf → span remaining rows
      rows[level]!.push({ col, colspan: 1, rowspan: maxDepth - level, isLeaf: true });
    } else {
      // Parent → span horizontally across its leaves
      rows[level]!.push({ col, colspan: countLeaves(col), rowspan: 1, isLeaf: false });
      for (const child of col.children) {
        process(child, level + 1);
      }
    }
  }

  for (const col of columns) {
    process(col, 0);
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

const props = defineProps<{
  columns: Column[];
  /**
   * **全量**有效列树。
   *
   * 横向虚拟滚动会把 `columns` 换成「切片后的列」，而下标类信息（拖拽索引、
   * 固定列偏移）必须回到全量列上算 —— 否则切片一滚动，下标就与表体 / 拖拽状态错位。
   * 未提供时回落到 `columns`（= 未切片，行为不变）。
   */
  allColumns?: Column[];
  virtualScroll: boolean;
  stickyHeader: boolean;
  expandable: boolean;
  allExpanded: boolean;
  sortedKeys: string[];
  sortOrders: Record<string, string>;
  sortPriorities: Record<string, number>;
  sortStatesLength: number;
  filteredKeys: string[];
  activeFilterKey: string | null;
  filterStates: Record<string, FilterState>;
  filterOptions: Record<string, Array<{ label: string; value: unknown }>>;
  draggedColIndex: number | null;
  draggedOverColIndex: number | null;
  seqColumn?: boolean;
  checkboxColumn?: boolean;
  radioColumn?: boolean;
  /** 复选框列配置（表级）—— 只有 `showAll` 参与表头渲染 */
  checkboxConfig?: CheckboxConfig;
  isAllChecked?: boolean;
  isIndeterminate?: boolean;
  radioValue?: string | number | null;
  headerClassName?: (
    column: Column,
  ) => string | Record<string, boolean> | Array<string | Record<string, boolean>>;
  headerStyle?: (column: Column) => Record<string, string> | undefined;
  headerHeight?: number | string;
  cellHeight?: number | string;
}>();

const emit = defineEmits<{
  (e: "toggle-expand-all"): void;
  (e: "sort", key: string, event: MouseEvent): void;
  (e: "toggle-filter", key: string): void;
  (e: "apply-filter"): void;
  (e: "clear-filter", key: string): void;
  (e: "reset-filter", key: string): void;
  (e: "select-all", key: string): void;
  (e: "clear-select", key: string): void;
  (e: "toggle-select", key: string, value: unknown): void;
  (e: "update-filter-operator", key: string, operator: string): void;
  (e: "update-filter-value", key: string, value: string): void;
  (e: "update-filter-min", key: string, value: string): void;
  (e: "update-filter-max", key: string, value: string): void;
  (e: "update-filter-date-start", key: string, value: string): void;
  (e: "update-filter-date-end", key: string, value: string): void;
  (e: "start-resize", event: MouseEvent, key: string): void;
  (e: "column-drag-start", index: number): void;
  (e: "column-drag-over", index: number): void;
  (e: "column-drag-leave"): void;
  (e: "column-drop", fromIndex: number, toIndex: number): void;
  (e: "column-drag-end"): void;
  (e: "toggle-select-all"): void;
}>();

const ns = useNamespace("yd-table");
const { e } = ns;

// ---------------------------------------------------------------------------
// Header height style
// ---------------------------------------------------------------------------

const headerHeightStyle = computed(() => {
  // headerHeight takes priority; fallback to cellHeight so header is never shorter than rows
  const raw = props.headerHeight ?? props.cellHeight;
  if (raw == null) return undefined;
  const h = typeof raw === "number" ? `${raw}px` : raw;
  return { height: h, minHeight: h } as Record<string, string>;
});

/** Merge headerHeightStyle into an optional existing style object */
function thStyle(
  existing?: Record<string, string | number | undefined>,
): Record<string, string | number | undefined> | undefined {
  if (!headerHeightStyle.value && !existing) return undefined;
  return { ...existing, ...headerHeightStyle.value };
}

// ---------------------------------------------------------------------------
// Multi-level header computeds
// ---------------------------------------------------------------------------

const leafColumns = computed(() => getLeafColumns(props.allColumns ?? props.columns));
const maxHeaderDepth = computed(() => getMaxDepth(props.columns));
const headerRows = computed(() => buildHeaderRows(props.columns, maxHeaderDepth.value));
const sortedKeySet = computed(() => new Set(props.sortedKeys));
const filteredKeySet = computed(() => new Set(props.filteredKeys));

/**
 * 某列的 `aria-sort` 取值。
 *
 * ⚠️ 必须挂在**列头单元格**（`<th>` / `role="columnheader"` 的 div）上：
 *    WAI-ARIA 只允许 `aria-sort` 出现在 columnheader / rowheader 上，写在排序
 *    `<button>` 内会被辅助技术直接忽略 —— 属性看着在、读屏永远不播排序状态。
 *    `"none"` = 可排序但当前未排序（比不写更明确：读屏会念「未排序」）。
 */
function ariaSortFor(key: string): "ascending" | "descending" | "none" | undefined {
  if (!sortedKeySet.value.has(key)) return "none";
  return props.sortOrders[key] === "asc" ? "ascending" : "descending";
}

/**
 * 是否渲染「全选」复选框。
 *
 * 判定用 `!== false` 而不是真值判断：`showAll` 的默认语义是**开**（历史行为就是恒渲染），
 * 只有显式写 `false` 才关 —— 这样既有调用方不会因为本配置的接线而改变渲染结果。
 */
const showAllCheckbox = computed(() => props.checkboxConfig?.showAll !== false);

// Compute fixed column sticky offsets for <th> elements
//
// ⚠️ 必须与表体（`use-table-fixed.ts`）**共用** `computeFixedOffsets`，且传**叶子列**。
// 历史缺陷：这里曾自带一套 `parseFloat(width.replace("px",""))` 的解析，
// 而表体用 `parseColumnWidthToPx` —— 同一个 `"50%"` 固定列在表头按 50px、
// 在表体按 100px 累加，表头与表体错位 50px（且只有表体打印了回落告警）。
const headerFixedLeftOffsets = computed(() => computeFixedOffsets(leafColumns.value, "left"));

const headerFixedRightOffsets = computed(() => computeFixedOffsets(leafColumns.value, "right"));

function getHeaderFixedStyle(col: Column): Record<string, string> | undefined {
  if (col.fixed === "left") {
    return { left: `${headerFixedLeftOffsets.value[col.key] ?? 0}px` };
  }
  if (col.fixed === "right") {
    return { right: `${headerFixedRightOffsets.value[col.key] ?? 0}px` };
  }
  return undefined;
}

/**
 * 虚拟模式表头宽度样式：声明了宽度 → 定宽且不收缩；未声明 → 均分剩余空间。
 *
 * ⚠️ 模板里不写多行三元表达式（Vue 模板表达式解析器会报 `Unexpected token`）。
 */
function virtualHeaderWidthStyle(col: Column): Record<string, string> {
  const widthStyle = columnWidthStyle(col);
  return widthStyle ? { ...widthStyle, flexShrink: "0" } : { flex: "1" };
}

/** Get the index of a leaf column in the flat leaf-columns list (for drag/drop) */
function getLeafIndex(col: Column): number {
  return leafColumns.value.findIndex((c) => c.key === col.key);
}

/**
 * 横向虚拟滚动的**占位列**：只占宽度、不渲染内容（把被折叠掉的列宽补回来，
 * 从而保持表头 / 表体的总宽与滚动条长度不变）。
 */
function spacerWidth(col: Column): string {
  return `${typeof col.width === "number" ? col.width : Number.parseFloat(String(col.width)) || 0}px`;
}

// ---------------------------------------------------------------------------
// Drag & drop
// ---------------------------------------------------------------------------

function onDragStart(event: DragEvent, index: number) {
  if (!leafColumns.value[index]?.draggable) return;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
  }
  emit("column-drag-start", index);
}

function onDragOver(event: DragEvent, index: number) {
  event.preventDefault();
  if (props.draggedColIndex !== null && props.draggedColIndex !== index) {
    emit("column-drag-over", index);
  }
}

function onDrop(event: DragEvent, toIndex: number) {
  event.preventDefault();
  const fromIndex = props.draggedColIndex;
  if (fromIndex !== null && fromIndex !== toIndex) {
    emit("column-drop", fromIndex, toIndex);
  }
  emit("column-drag-end");
}
</script>
