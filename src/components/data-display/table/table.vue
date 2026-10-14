<template>
  <div
    ref="tableRootRef"
    :class="tableClasses"
    role="table"
    :tabindex="keyboardEnabled ? 0 : undefined"
    :aria-busy="loading ? 'true' : undefined"
    :aria-label="ariaLabel || t('table.ariaLabel')"
    @keydown="handleTableKeydown"
  >
    <!-- State priority: skeleton > loading > empty > data -->
    <!-- Loading overlay (shows only when skeleton is not displayed) -->
    <div v-if="combinedLoading && !skeleton" :class="e('loading')">
      <slot name="loading">
        <YdSpin :size="32" :tip="loadingText || t('table.loading')" />
      </slot>
    </div>

    <!-- Skeleton loading (highest priority state) -->
    <div
      v-if="skeleton"
      :class="e('skeleton-wrapper')"
      :style="{
        maxHeight: heightValue || maxHeightValue,
        overflow: height || maxHeight ? 'auto' : undefined,
      }"
    >
      <table :class="e('skeleton-table')">
        <thead v-if="stickyHeader || leafColumns.length > 0">
          <tr :class="e('skeleton-header-row')">
            <th
              v-for="(col, index) in leafColumns"
              :key="index"
              :class="[e('skeleton-cell'), col.fixed && e(`skeleton-cell--fixed-${col.fixed}`)]"
              :style="[columnWidthStyle(col), getFixedStyle(col)]"
            >
              <div :class="e('skeleton-title')" />
            </th>
          </tr>
        </thead>
        <tbody>
          <!-- `??` 而非 `||`：`skeletonRows: 0` 是合法取值（不渲染骨架行），
               `||` 会把它回落成 5 行。props 默认值已由 withDefaults 给 5 -->
          <tr
            v-for="rowIndex in skeletonRows ?? 5"
            :key="rowIndex"
            :class="[
              e('skeleton-row'),
              { [e('skeleton-row--stripe')]: resolvedStripe && rowIndex % 2 === 1 },
            ]"
          >
            <td
              v-for="(col, colIndex) in leafColumns"
              :key="colIndex"
              :class="[e('skeleton-cell'), col.fixed && e(`skeleton-cell--fixed-${col.fixed}`)]"
              :style="getFixedStyle(col)"
            >
              <div :class="e('skeleton-content')" :style="{ width: getSkeletonWidth(colIndex) }" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div
      v-else
      ref="scrollContainer"
      :class="e('wrapper')"
      :style="{
        ...(shouldUseVirtualScroll
          ? { height: heightValue || maxHeightValue }
          : props.fillContainer
            ? { height: '100%' }
            : { maxHeight: heightValue || maxHeightValue }),
        minHeight: preserveHeightDuringLoading ? `${preserveHeightDuringLoading}px` : undefined,
      }"
      @scroll="handleScroll"
      @paste="handleTablePaste"
    >
      <!-- Virtual scroll mode -->
      <template v-if="shouldUseVirtualScroll">
        <div :class="e('virtual-container')" :style="{ height: `${totalHeight}px` }">
          <YdTableHeader
            v-bind="headerProps"
            @sort="handleSort"
            @toggle-expand-all="toggleExpandAll"
            @toggle-filter="toggleFilterDropdown"
            @apply-filter="handleApplyFilter"
            @clear-filter="handleClearFilter"
            @reset-filter="handleResetFilter"
            @select-all="selectAllValues"
            @clear-select="clearSelectValues"
            @toggle-select="toggleSelectValue"
            @update-filter-operator="handleUpdateFilterOperator"
            @update-filter-value="handleUpdateFilterValue"
            @update-filter-min="handleUpdateFilterMin"
            @update-filter-max="handleUpdateFilterMax"
            @update-filter-date-start="handleUpdateFilterDateStart"
            @update-filter-date-end="handleUpdateFilterDateEnd"
            @start-resize="startResize"
            @column-drag-start="handleColumnDragStart"
            @column-drag-over="handleColumnDragOver"
            @column-drag-leave="handleColumnDragLeave"
            @column-drop="handleColumnDrop"
            @column-drag-end="handleColumnDragEnd"
            @toggle-select-all="handleSelectAll"
          >
            <template v-for="name in forwardedColumnSlots" :key="name" #[name]="slotData">
              <slot :name="name" v-bind="slotData || {}" />
            </template>
          </YdTableHeader>
          <YdTableBody
            ref="tableBodyRef"
            v-bind="bodyProps"
            @row-click="handleRowClick"
            @cell-click="handleCellClickWithFocus"
            @cell-dblclick="handleCellDblClick"
            @toggle-expand="toggleExpand"
            @cell-enter="showCellTooltip"
            @cell-leave="hideCellTooltip"
            @toggle-row-selection="handleToggleRowSelection"
            @toggle-radio="handleRadioChange"
            @context-menu="handleContextMenu"
            @edit-save="handleEditSave"
            @edit-cancel="handleEditCancel"
            @row-drag-end="handleRowDragEnd"
          >
            <template v-for="name in forwardedColumnSlots" :key="name" #[name]="slotData">
              <slot :name="name" v-bind="slotData || {}" />
            </template>
            <!-- §9.9.5 固定插槽透传：`expand` / `row-drag-handle` 由 table-body 直接消费，
                 不属于「按列派生」的 forwardedColumnSlots 域，必须显式转发。
                 （曾经的 bug：白名单漏了这两个名字 → 默认（非虚拟）模式下展开行
                   根本没有渲染代码、虚拟模式下插槽内容为空、拖拽把手只剩兜底图标） -->
            <template #expand="slotData">
              <slot name="expand" v-bind="slotData || {}" />
            </template>
            <template #row-drag-handle="slotData">
              <slot name="row-drag-handle" v-bind="slotData || {}" />
            </template>
          </YdTableBody>
          <!-- Virtual mode summary row (fixed, outside virtual scroll)
               ⚠️ 不写 `aria-rowindex`：WAI-ARIA 要求它是 ≥1 的整数，且只对
               `role="row"` / table/grid/treegrid 结构有意义。本行既没有 row role、
               虚拟数据行也没有用它做行编号，写任何值都只会给读屏播报垃圾。 -->
          <div v-if="showSummary && summaryCells.length" :class="e('summary-row')">
            <div
              v-for="(col, idx) in leafColumns"
              :key="col.key"
              :class="[e('summary-cell'), col.fixed && e(`summary-cell--fixed-${col.fixed}`)]"
              :style="[
                columnWidthStyle(col),
                col.align ? { textAlign: col.align } : {},
                getFixedStyle(col),
              ]"
            >
              {{ summaryCells[idx] }}
            </div>
          </div>
          <!-- Virtual mode footer -->
          <div v-if="footerData" :class="e('footer')">
            <slot name="footer" :footer-data="footerData">
              <div v-for="(row, fIndex) in footerData" :key="fIndex" :class="e('footer-row')">
                <div
                  v-if="seqColumn"
                  :class="e('footer-cell')"
                  style="width: 60px; flex-shrink: 0; text-align: center"
                />
                <div
                  v-if="checkboxColumn"
                  :class="e('footer-cell')"
                  style="width: 50px; flex-shrink: 0; text-align: center"
                />
                <div
                  v-if="radioColumn"
                  :class="e('footer-cell')"
                  style="width: 50px; flex-shrink: 0; text-align: center"
                />
                <div
                  v-if="expandable"
                  :class="e('footer-cell')"
                  style="width: 40px; flex-shrink: 0; text-align: center"
                />
                <!--
                  A30 表尾合并：`v-for` 挂在 `<template>` 上、`v-if` 挂在内层 div ——
                  同一元素上写 `v-if` + `v-for` 时 `v-if` 先求值、拿不到 `col` / `fIndex`。
                  （`<template>` 不产生真实元素，flex 行布局不受影响。）
                -->
                <template v-for="col in leafColumns" :key="col.key">
                  <div
                    v-if="!isFooterCellCovered(fIndex, col)"
                    :class="[
                      e('footer-cell'),
                      col.align && e(`footer-cell--${col.align}`),
                      col.fixed && e(`footer-cell--fixed-${col.fixed}`),
                    ]"
                    :style="[
                      footerCellStyle(col, footerCellSpan(fIndex, col).colspan),
                      getFixedStyle(col),
                    ]"
                  >
                    {{ row[col.key] }}
                  </div>
                </template>
              </div>
            </slot>
          </div>
        </div>
      </template>
      <!-- Normal mode: table-based layout -->
      <template v-else>
        <table :class="e('table')">
          <YdTableHeader
            v-bind="headerProps"
            @sort="handleSort"
            @toggle-expand-all="toggleExpandAll"
            @toggle-filter="toggleFilterDropdown"
            @apply-filter="handleApplyFilter"
            @clear-filter="handleClearFilter"
            @reset-filter="handleResetFilter"
            @select-all="selectAllValues"
            @clear-select="clearSelectValues"
            @toggle-select="toggleSelectValue"
            @update-filter-operator="handleUpdateFilterOperator"
            @update-filter-value="handleUpdateFilterValue"
            @update-filter-min="handleUpdateFilterMin"
            @update-filter-max="handleUpdateFilterMax"
            @update-filter-date-start="handleUpdateFilterDateStart"
            @update-filter-date-end="handleUpdateFilterDateEnd"
            @start-resize="startResize"
            @column-drag-start="handleColumnDragStart"
            @column-drag-over="handleColumnDragOver"
            @column-drag-leave="handleColumnDragLeave"
            @column-drop="handleColumnDrop"
            @column-drag-end="handleColumnDragEnd"
            @toggle-select-all="handleSelectAll"
          >
            <template v-for="name in forwardedColumnSlots" :key="name" #[name]="slotData">
              <slot :name="name" v-bind="slotData || {}" />
            </template>
          </YdTableHeader>
          <YdTableBody
            ref="tableBodyRef"
            v-bind="bodyProps"
            @row-click="handleRowClick"
            @cell-click="handleCellClickWithFocus"
            @cell-dblclick="handleCellDblClick"
            @toggle-expand="toggleExpand"
            @cell-enter="showCellTooltip"
            @cell-leave="hideCellTooltip"
            @toggle-row-selection="handleToggleRowSelection"
            @toggle-radio="handleRadioChange"
            @context-menu="handleContextMenu"
            @edit-save="handleEditSave"
            @edit-cancel="handleEditCancel"
            @row-drag-end="handleRowDragEnd"
          >
            <template v-for="name in forwardedColumnSlots" :key="name" #[name]="slotData">
              <slot :name="name" v-bind="slotData || {}" />
            </template>
            <!-- §9.9.5 固定插槽透传：`expand` / `row-drag-handle` 由 table-body 直接消费，
                 不属于「按列派生」的 forwardedColumnSlots 域，必须显式转发。
                 （曾经的 bug：白名单漏了这两个名字 → 默认（非虚拟）模式下展开行
                   根本没有渲染代码、虚拟模式下插槽内容为空、拖拽把手只剩兜底图标） -->
            <template #expand="slotData">
              <slot name="expand" v-bind="slotData || {}" />
            </template>
            <template #row-drag-handle="slotData">
              <slot name="row-drag-handle" v-bind="slotData || {}" />
            </template>
          </YdTableBody>
          <!-- Normal mode summary row -->
          <tfoot v-if="showSummary && summaryCells.length" :class="e('summary-row')">
            <tr>
              <td
                v-for="(col, idx) in leafColumns"
                :key="col.key"
                :class="[e('summary-cell'), col.fixed && e(`summary-cell--fixed-${col.fixed}`)]"
                :style="[
                  columnWidthStyle(col),
                  col.align ? { textAlign: col.align } : {},
                  getFixedStyle(col),
                ]"
              >
                {{ summaryCells[idx] }}
              </td>
            </tr>
          </tfoot>
          <!-- Normal mode footer -->
          <tfoot v-if="footerData" :class="e('footer')">
            <slot name="footer" :footer-data="footerData">
              <tr v-for="(row, fIndex) in footerData" :key="fIndex" :class="e('footer-row')">
                <td
                  v-if="seqColumn"
                  :class="e('footer-cell')"
                  style="width: 60px; text-align: center"
                />
                <td
                  v-if="checkboxColumn"
                  :class="e('footer-cell')"
                  style="width: 50px; text-align: center"
                />
                <td
                  v-if="radioColumn"
                  :class="e('footer-cell')"
                  style="width: 50px; text-align: center"
                />
                <td
                  v-if="expandable"
                  :class="e('footer-cell')"
                  style="width: 40px; text-align: center"
                />
                <!-- A30 表尾合并：`v-if` 与 `v-for` 分挂两层（同元素上 `v-if` 先求值、拿不到 `col`） -->
                <template v-for="col in leafColumns" :key="col.key">
                  <td
                    v-if="!isFooterCellCovered(fIndex, col)"
                    :class="[
                      e('footer-cell'),
                      col.align && e(`footer-cell--${col.align}`),
                      col.fixed && e(`footer-cell--fixed-${col.fixed}`),
                    ]"
                    :colspan="footerCellSpan(fIndex, col).colspan || undefined"
                    :style="[
                      footerCellStyle(col, footerCellSpan(fIndex, col).colspan),
                      getFixedStyle(col),
                    ]"
                  >
                    {{ row[col.key] }}
                  </td>
                </template>
              </tr>
            </slot>
          </tfoot>
        </table>
      </template>

      <!-- Empty state: centered outside table/virtual-container -->
      <div v-if="displayData.length === 0 && !loading" :class="e('empty')">
        <slot name="empty">
          <YdEmpty :description="resolvedEmptyText || t('table.empty')" />
        </slot>
      </div>
    </div>

    <!-- Filter toolbar -->
    <slot name="toolbar">
      <!-- Configurable toolbar (refresh/export/custom/zoom/buttons) -->
      <div v-if="toolbarConfig" :class="e('toolbar')">
        <div :class="e('toolbar-left')">
          <!-- Refresh button -->
          <button
            v-if="toolbarConfig.refresh"
            :class="e('toolbar-btn')"
            :aria-label="t('table.refresh')"
            @click="proxyLoadData()"
          >
            <YdIcon name="refresh-cw" :size="14" />
          </button>
          <!-- Custom buttons -->
          <button
            v-for="(btn, idx) in toolbarConfig.buttons"
            :key="idx"
            :class="[e('toolbar-btn'), toolbarButtonClass(btn)]"
            @click="btn.onClick?.()"
          >
            <YdIcon v-if="btn.icon" :name="btn.icon" :size="14" />
            {{ btn.text }}
          </button>
        </div>
        <div :class="e('toolbar-right')">
          <!-- Export buttons -->
          <template v-if="toolbarConfig.export">
            <button
              v-if="toolbarConfig.export === true || toolbarConfig.export.csv !== false"
              :class="e('toolbar-btn')"
              @click="exportToCSV()"
            >
              <YdIcon name="file-text" :size="14" /> CSV
            </button>
            <button
              v-if="toolbarConfig.export === true || toolbarConfig.export.excel !== false"
              :class="e('toolbar-btn')"
              @click="exportToExcel()"
            >
              <YdIcon name="bar-chart" :size="14" /> Excel
            </button>
            <button
              v-if="toolbarConfig.export === true || toolbarConfig.export.json !== false"
              :class="e('toolbar-btn')"
              @click="exportToJSON()"
            >
              <YdIcon name="clipboard" :size="14" /> JSON
            </button>
          </template>
          <!-- Zoom button -->
          <button v-if="toolbarConfig.zoom" :class="e('toolbar-btn')" @click="toggleZoom">
            <YdIcon :name="isZoomed ? 'minimize-2' : 'maximize-2'" :size="14" />
          </button>
        </div>
      </div>

      <div v-if="activeFilterCount > 0" :class="e('filter-toolbar')">
        <span :class="e('filter-toolbar-text')">{{
          t("table.filterActive", { count: activeFilterCount })
        }}</span>
        <button :class="e('filter-clear-all-btn')" @click="clearAllFilters">
          {{ t("table.filterClearAll") }}
        </button>
      </div>

      <!-- Legacy export toolbar (when toolbarConfig is not set) -->
      <div v-if="exportable && !toolbarConfig" :class="e('export-toolbar')">
        <button :class="e('export-btn')" @click="exportToCSV()">
          <YdIcon name="file-text" :size="14" /> CSV
        </button>
        <button :class="e('export-btn')" @click="exportToExcel()">
          <YdIcon name="bar-chart" :size="14" /> Excel
        </button>
        <button :class="e('export-btn')" @click="exportToJSON()">
          <YdIcon name="clipboard" :size="14" /> JSON
        </button>
      </div>
    </slot>

    <!-- Pagination -->
    <YdTablePagination
      :total="dataTotal"
      :current-page="dataCurrentPage"
      :page-size="localPageSize"
      :pagination="pagination"
      :show-size-changer="showSizeChanger"
      :page-size-options="pageSizeOptions"
      @update:currentPage="handlePageChange"
      @update:pageSize="handlePageSizeChange"
    />

    <!-- Cell overflow tooltip -->
    <Transition name="yd-tooltip">
      <div v-if="tooltipVisible" :class="e('cell-tooltip')" :style="tooltipStyle">
        {{ tooltipContent }}
      </div>
    </Transition>

    <!-- Context menu -->
    <Teleport to="body">
      <Transition name="yd-context-menu">
        <div
          v-if="contextMenuState.visible && menuConfig"
          :class="[e('context-menu'), resolvedSize && e(`context-menu--${resolvedSize}`)]"
          :style="{ left: `${contextMenuState.x}px`, top: `${contextMenuState.y}px` }"
        >
          <template v-for="item in resolvedMenuItems" :key="item.key">
            <div v-if="item.divider" :class="e('context-menu-divider')" />
            <div
              v-else
              :class="[e('context-menu-item'), item.disabled && e('context-menu-item--disabled')]"
              @click="item.disabled ? undefined : handleContextMenuItemClick(item)"
            >
              <YdIcon v-if="item.icon" :name="item.icon" :size="14" />
              <span>{{ item.label }}</span>
            </div>
          </template>
        </div>
      </Transition>
    </Teleport>

    <!--
      D10 声明式列：**专供** `<YdTableColumn>` 的登记入口。
      ⚠️ 不能用默认插槽 —— 表格的 `default` 插槽是**单元格内容**插槽，会经
      `forwardedColumnSlots` 透传进 `YdTableBody` 的每一个单元格；把列定义放进去
      会被当成单元格内容渲染（每个格子一份 → 列数无限增长）。
    -->
    <slot name="columns" />
  </div>
</template>

<script setup lang="ts">
import "./table.css";
import {
  computed,
  ref,
  shallowRef,
  watch,
  toRaw,
  getCurrentInstance,
  onMounted,
  onUpdated,
  onUnmounted,
  provide,
} from "vue";
import { cn } from "../../../utils";
import { TABLE_COLUMN_REGISTRY_KEY, type ColumnRegistry } from "../../../constants/injection-keys";
import { t } from "../../../locales";
import { useConfig } from "../../../composables/use-config";
import { deepCloneRows } from "./clone-rows";
import { onEvent } from "../../../utils/event-registry";
import { useTableFilter } from "../../../composables/use-table-filter";
import { useTableSort } from "../../../composables/use-table-sort";
import { useTableVirtual } from "../../../composables/use-table-virtual";
import { useTableVirtualX } from "../../../composables/use-table-virtual-x";
import type { RenderOptimizeBlockReason } from "../../../composables/use-table-virtual-x";
import type { FilterState } from "../../../composables/use-table-filter";
import { useTableTooltip } from "../../../composables/use-table-tooltip";
import { useTableColumnResize } from "../../../composables/use-table-column-resize";
import {
  applyColumnWidthOverrides,
  columnWidthStyle,
  isNonPixelColumnWidth,
  parseColumnWidthToPx,
} from "../../../composables/table-column-width";
import { isAutoColumnWidth } from "../../../composables/table-column-auto-width";
import { useTableAutoWidth } from "../../../composables/use-table-auto-width";
import { useTableFixed } from "../../../composables/use-table-fixed";
import { useTableExport } from "../../../composables/use-table-export";
import { useTableSelection } from "../../../composables/use-table-selection";
import { useTableTree } from "../../../composables/use-table-tree";
import { findTreePath, getAtPath, replaceAtPath } from "../../../composables/table-tree-path";
import { useTableValidation } from "../../../composables/use-table-validation";
import { useTableCustom } from "../../../composables/use-table-custom";
import { useTableImport } from "../../../composables/use-table-import";
import { useTableKeyboard } from "../../../composables/use-table-keyboard";
import { useTableClipboard } from "../../../composables/use-table-clipboard";
import { useTableContextMenu } from "../../../composables/use-table-context-menu";
import { useTableDataPipeline } from "../../../composables/use-table-data-pipeline";
import { resolveRowKey, useTableCellEditing } from "../../../composables/use-table-cell-editing";
import { useTableExpand } from "../../../composables/use-table-expand";
import { useTableFilterHandlers } from "../../../composables/use-table-filter-handlers";
import { useTableRowHandlers } from "../../../composables/use-table-row-handlers";
import { useTableSelectionHandlers } from "../../../composables/use-table-selection-handlers";
import { useTableSubComponentProps } from "../../../composables/use-table-sub-component-props";
import { useTableProxy } from "../../../composables/use-table-proxy";
import { getLeafColumns, type ToolbarButton } from "./types";
import { useTableSummary } from "./use-table-summary";
import { buildMergeSpanMap, buildMergedCovered, NO_MERGE, type MergeSpan } from "./merge-layout.js";
import type {
  Column,
  SortState,
  FormatterFunction,
  RowClassNameFunction,
  CellClassNameFunction,
  TableSize,
  FooterData,
  EditConfig,
  MenuConfig,
  ContextMenuItem,
  DefaultSort,
  SortConfig,
  SortMethod,
  SpanMethodFunction,
  MergeCell,
  MergeFooterItem,
  TreeConfig,
  TreeExpandChangeParams,
  VirtualXConfig,
  EditRules,
  CustomConfig,
  ImportOptions,
  KeyboardConfig,
  HeaderClassNameFunction,
  RowStyleFunction,
  HeaderStyleFunction,
  RowDragConfig,
  CheckboxConfig,
  RadioConfig,
  FilterMethod,
  ProxyConfig,
  ToolbarConfig,
  ModifiedRecord,
  TableEditRecords,
} from "./types.js";
import type { TableRow } from "../../../types";
import YdSpin from "../../feedback/spin/spin.vue";
import YdEmpty from "../empty/empty.vue";
import YdIcon from "../../base/icon/icon.vue";
import { useNamespace } from "../../../composables/use-namespace";
import YdTableHeader from "./table-header.vue";
import YdTableBody from "./table-body.vue";
import YdTablePagination from "./table-pagination.vue";
const { e } = useNamespace("yd-table");

// Event registry unsubscribe functions
let unsubscribeFilterOutside: (() => void) | null = null;
let unsubscribeContextMenu: (() => void) | null = null;
let unsubscribeContextKeydown: (() => void) | null = null;

defineOptions({ name: "YdTable" });

interface Props {
  /** Table data rows */
  data?: TableRow[];
  /** @deprecated Use `data` instead */
  dataSource?: TableRow[];
  columns?: Column[];
  loading?: boolean;
  loadingText?: string;
  /** ARIA label for accessibility */
  ariaLabel?: string;
  /** Show skeleton placeholder while loading */
  skeleton?: boolean;
  /** Number of skeleton rows to display */
  skeletonRows?: number;
  pagination?: boolean;
  pageSize?: number;
  hover?: boolean;
  stripe?: boolean;
  bordered?: boolean;
  /** 是否显示汇总行（表尾固定，不随虚拟滚动移动） */
  showSummary?: boolean;
  /** 汇总方法：按列顺序返回每列汇总值；缺省时对数值列求和，非数值列显示空 */
  summaryMethod?: (options: { columns: Column[]; data: TableRow[] }) => (string | number | null)[];
  emptyText?: string;
  height?: string | number;
  /** Maximum height for non-virtual scroll mode (supports number or CSS string) */
  maxHeight?: string | number;
  /** Force table to fill container height (non-virtual scroll mode only) */
  fillContainer?: boolean;
  stickyHeader?: boolean;
  expandable?: boolean;
  /**
   * 虚拟滚动：`true` 强制开 / `false` 强制关 / `null`（默认）**自动**。
   *
   * 自动启用的四个前提见 `shouldUseVirtualScroll`：数据量 > `virtualScrollThreshold`、
   * 已配置 `height`/`maxHeight`、非 `fillContainer`、非 `expandable`。
   * 想在没有高度容器时也强制开启，显式传 `:virtual-scroll="true"`。
   */
  virtualScroll?: boolean | null;
  /** 虚拟滚动自动启用阈值（仅 `virtualScroll` 为 `null` 时生效，默认 100） */
  virtualScrollThreshold?: number;
  /**
   * 横向虚拟滚动（列虚拟化，对齐 vxe-table 的 `virtualXConfig`）。
   *
   * 宽表时只渲染横向可视区内的列，两侧用占位宽度撑住 —— 列位置与滚动条长度
   * 与「全量渲染」完全一致。**仅在虚拟滚动模式下生效**（见 `VirtualXConfig`）。
   */
  virtualXConfig?: VirtualXConfig;
  rowHeight?: number;
  /**
   * **变高行**：按内容**实测**行高（仅虚拟滚动模式生效）。
   *
   * 默认 `false` —— 行高恒为 `rowHeight`，行为与本 prop 出现前**完全一致**。
   * 开启后 `rowHeight` 变成**最小行高**（与 vxe 的 `getRowMaxHeight()` 同语义）：
   * 内容换行 / 富文本行会自动变高，矮内容行不会低于 `rowHeight`。
   */
  autoRowHeight?: boolean;
  overscan?: number;
  /** Global: show ellipsis with tooltip for all cells */
  showOverflowTooltip?: boolean;
  /** Enable export toolbar */
  exportable?: boolean;
  /** Export filename prefix */
  exportFilename?: string;
  /** Enable remote mode for server-side pagination/sorting */
  remote?: boolean;
  /** Total number of records (used in remote mode) */
  total?: number;
  /** Trigger load more when scroll reaches end (remote mode with virtual scroll) */
  loadMore?: boolean;
  /** Unique row key field name for expand/selection state management */
  rowKey?: string;
  /** Show page size selector */
  showSizeChanger?: boolean;
  /** Page size options for the size changer */
  pageSizeOptions?: number[];
  /** 序号列配置 */
  seqColumn?: boolean;
  /** 复选框列配置 */
  checkboxColumn?: boolean;
  /** 单选框列配置 */
  radioColumn?: boolean;
  /**
   * 复选框列配置（配合 `checkboxColumn`）。
   *
   * ⚠️ 这是**表级** prop，不是 `Column` 上的字段 —— 复选框/单选框列由
   * `checkboxColumn` / `radioColumn` 布尔 prop 开关，**不存在于 `columns` 数组里**，
   * 所以配置也必须在表级给。
   * @remarks 2026-10-09 之前本 prop 并不存在（`useTableSelection` 收到的是字面
   * `undefined`），导致 `disabled` / `beforeCheck` / `showAll` 三个配置全部静默失效。
   */
  checkboxConfig?: CheckboxConfig;
  /** 单选框列配置（配合 `radioColumn`）。理由同 `checkboxConfig`。 */
  radioConfig?: RadioConfig;
  /** 受控模式：已选中的行 key 列表 */
  selectedKeys?: (string | number)[];
  /** 受控模式：单选框选中的行 key */
  radioValue?: string | number | null;
  /**
   * 表级自定义筛选匹配方法 —— 列级 `Column.filterMethod` 的**兜底**。
   *
   * 解析顺序：列的 `filterMethod` → 本 prop → 内置匹配（text/number/date/select）。
   * 某列一旦解析到 `filterMethod`，该列的内置匹配被整体短路（见 `FilterMethod`）。
   *
   * ⚠️ 请传**稳定引用**（组件外定义），不要写内联箭头函数 —— 函数身份是筛选结果
   * 缓存键的一部分，每次渲染新建引用会让缓存反复失效。
   */
  filterMethod?: FilterMethod;
  /** 全局列格式化函数（可被列定义中的 formatter 覆盖） */
  formatter?: FormatterFunction;
  /** 行样式类名函数 */
  rowClassName?: RowClassNameFunction;
  /** 单元格样式类名函数 */
  cellClassName?: CellClassNameFunction;
  /** 表格尺寸 */
  size?: TableSize;
  /** 尾部汇总数据 */
  footerData?: FooterData;
  /** 单元格合并方法 */
  spanMethod?: SpanMethodFunction;
  /** 声明式单元格合并（`spanMethod` 存在时以 `spanMethod` 为准） */
  mergeCells?: MergeCell[];
  /**
   * 声明式**表尾**合并（A30）—— `mergeCells` 的表尾版，两套配置相互独立。
   *
   * 每条给出 `footerData` 里一个合并区的左上角锚点（`row` 表尾行下标 + `col` 列 key）
   * 与**横向**跨度 `colspan`；组件自动隐藏被覆盖的表尾单元格。
   *
   * ⚠️ 只支持 `colspan`（横向跨列），**没有** `rowspan` —— 虚拟滚动模式下表尾是
   * `display: flex` 的 div 行，结构上无法表达跨行单元格。需要跨行表尾请用 `#footer` 插槽。
   * 类型里不提供该字段，写上去会被 TS 拦下（不是静默失效）。
   */
  mergeFooterItems?: MergeFooterItem[];
  /** 单元格编辑配置 */
  editConfig?: EditConfig;
  /** 右键菜单配置 */
  menuConfig?: MenuConfig;
  /** 默认排序配置 */
  defaultSort?: DefaultSort;
  /**
   * 排序配置 —— 点击表头时的排序行为。
   *
   * 不传时行为与历史版本一致：单列排序（多列需按 Shift），循环 `asc → desc → 取消`。
   * 含 `multiple`（免 Shift 多列）、`orders`（循环顺序）、`remote`（只派发事件不本地排序）。
   */
  sortConfig?: SortConfig;
  /**
   * 表级自定义排序比较方法 —— 列级 `Column.sortMethod` 的**兜底**。
   *
   * 解析顺序：列的 `sortMethod` → 本 prop → 内置比较（`localeCompare` + 数值感知）。
   * 与表级 `filterMethod` 完全对称：列级一旦声明即短路到内置比较之外。
   *
   * ⚠️ 请传**稳定引用**（组件外定义），不要写内联箭头函数 —— 函数身份会参与
   * 「每个排序列只解析一次」的预解析，内联箭头会让预解析每次重建。
   */
  sortMethod?: SortMethod;
  /** 树形表格配置 */
  treeConfig?: TreeConfig;
  /** 编辑验证规则 */
  editRules?: EditRules;
  /** 列自定义配置 */
  customConfig?: CustomConfig;
  /** 导入配置 */
  importOptions?: ImportOptions;
  /** 键盘导航配置 */
  keyboardConfig?: KeyboardConfig;
  /** 行拖拽配置 */
  rowDrag?: RowDragConfig;
  /** 列头样式类名函数 */
  headerClassName?: HeaderClassNameFunction;
  /** 行样式函数 */
  rowStyle?: RowStyleFunction;
  /** 列头样式函数 */
  headerStyle?: HeaderStyleFunction;
  /** 表头单元格高度（支持数字或 CSS 字符串，如 48 或 '48px'） */
  headerHeight?: number | string;
  /** 内容区单元格高度（支持数字或 CSS 字符串，如 48 或 '48px'） */
  cellHeight?: number | string;
  /** 受控模式：当前页码（1-indexed） */
  currentPage?: number;
  /** 受控模式：每页条数 */
  currentPageSize?: number;
  /** 服务端代理配置 — 自动处理分页/排序/筛选的 AJAX 生命周期 */
  proxyConfig?: ProxyConfig;
  /** 工具栏配置 — 刷新/导出/列自定义/全屏/自定义按钮 */
  toolbarConfig?: ToolbarConfig;
  /**
   * 数据隔离级别 —— 决定组件内部副本与父组件 `data` 之间的引用关系。
   *
   * - `"shared"`（默认）：只浅拷贝顶层行对象。**嵌套对象 / 数组与父组件共享引用**，
   *   这是主流组件库（antd / vxe-table / PrimeVue）的通行契约 —— 父组件请用
   *   **不可变更新**（`rows[i] = { ...row, nested: { ...row.nested, x } }`），
   *   而不是就地修改（`row.nested.x = 1`）。就地修改会静默穿透进组件内部，而内部
   *   是浅层响应式，表格不会重渲染，于是出现「数据变了但界面没变」。
   * - `"deep"`：递归深拷贝，两侧完全隔离，就地修改嵌套字段互不影响。
   *   代价：派生与回抛各多一次全量遍历（实测 1 万行 × 20 字段约 2 倍耗时）；
   *   且按 `structuredClone` 语义复制 —— `Date` / `Map` / `Set` / 循环引用都能正确
   *   还原，但函数、DOM 节点、类私有字段无法复制，遇到时该项退化为共享引用并给出
   *   开发期警告。
   *
   * @default "shared"
   */
  dataIsolation?: "shared" | "deep";
}

const props = withDefaults(defineProps<Props>(), {
  data: undefined,
  dataSource: undefined,
  columns: () => [],
  showSummary: false,
  loading: false,
  loadingText: "",
  skeleton: false,
  skeletonRows: 5,
  pagination: false,
  pageSize: 10,
  hover: true,
  stripe: false,
  bordered: false,
  emptyText: undefined,
  height: undefined,
  maxHeight: undefined,
  fillContainer: false,
  stickyHeader: false,
  expandable: false,
  virtualScroll: null,
  virtualScrollThreshold: 100,
  rowHeight: 48,
  autoRowHeight: false,
  overscan: 5,
  showOverflowTooltip: false,
  exportable: false,
  exportFilename: "table-data",
  remote: false,
  total: 0,
  loadMore: false,
  rowKey: "__key",
  showSizeChanger: false,
  pageSizeOptions: () => [10, 20, 50, 100],
  seqColumn: false,
  checkboxColumn: false,
  radioColumn: false,
  checkboxConfig: undefined,
  radioConfig: undefined,
  selectedKeys: undefined,
  radioValue: undefined,
  filterMethod: undefined,
  formatter: undefined,
  rowClassName: undefined,
  cellClassName: undefined,
  size: "medium",
  footerData: undefined,
  spanMethod: undefined,
  mergeCells: undefined,
  mergeFooterItems: undefined,
  editConfig: undefined,
  dataIsolation: "shared",
  menuConfig: undefined,
  defaultSort: undefined,
  sortConfig: undefined,
  sortMethod: undefined,
  treeConfig: undefined,
  editRules: undefined,
  customConfig: undefined,
  importOptions: undefined,
  keyboardConfig: undefined,
  headerClassName: undefined,
  rowStyle: undefined,
  headerStyle: undefined,
  headerHeight: undefined,
  cellHeight: undefined,
  rowDrag: undefined,
  currentPage: undefined,
  currentPageSize: undefined,
  proxyConfig: undefined,
  toolbarConfig: undefined,
});

interface Emits {
  (e: "sort", key: string, order: string): void;
  (e: "sort-change", sortStates: SortState[]): void;
  (e: "row-click", row: TableRow): void;
  (e: "cell-click", row: TableRow, column: Column, index: number): void;
  (e: "cell-dblclick", row: TableRow, column: Column, index: number): void;
  (e: "expand", row: TableRow, index: number): void;
  /**
   * 树形展开状态变更（用户点击展开图标，或调用 `expandAll()` / `collapseAll()`）。
   * 受控模式（`treeConfig.expandRowKeys` 有值）下必须监听本事件并回写该 prop。
   */
  (e: "tree-expand-change", params: TreeExpandChangeParams): void;
  (e: "scroll-end"): void;
  (e: "column-resize", key: string, width: string): void;
  (e: "column-reorder", fromIndex: number, toIndex: number): void;
  (e: "filter-change", filterStates: Record<string, FilterState>): void;
  (e: "selection-change", keys: (string | number)[]): void;
  (e: "radio-change", key: string | number | null): void;
  (e: "select-all", checked: boolean): void;
  (e: "edit", row: TableRow, column: Column, value: unknown, oldValue: unknown): void;
  (e: "edit-start", row: TableRow, column: Column): void;
  (e: "edit-end", row: TableRow, column: Column): void;
  (
    e: "context-menu",
    params: { item: ContextMenuItem; row: TableRow; column?: Column; rowIndex: number },
  ): void;
  (e: "cell-validate", rowIndex: number, columnKey: string, valid: boolean): void;
  (e: "import", data: Record<string, unknown>[]): void;
  (e: "cell-focus", rowIndex: number, columnKey: string): void;
  (
    e: "row-drag-end",
    params: { dragRow: TableRow; dropRow: TableRow; newIndex: number; oldIndex: number },
  ): void;
  (e: "update:currentPage", page: number): void;
  (e: "update:currentPageSize", size: number): void;
  (e: "proxy-data-load", data: Record<string, unknown>[], total: number): void;
  /**
   * 内部数据变更后回抛最新数据。绑定 `v-model:data`（或监听本事件）即开启双向，
   * 不绑定则不会触发，也不产生拷贝开销。
   */
  (e: "update:data", data: TableRow[]): void;
}

const emit = defineEmits<Emits>();

// Height preservation during loading to prevent collapse
const previousContentHeight = ref<number | null>(null);
const preserveHeightDuringLoading = computed(() => {
  if (!props.loading) return undefined;
  if (!scrollContainer.value) return undefined;
  return previousContentHeight.value ?? undefined;
});

// Resolved height value: converts number to px string, passes through CSS strings
const heightValue = computed(() =>
  props.height
    ? typeof props.height === "number"
      ? `${props.height}px`
      : props.height
    : undefined,
);

// Resolved max-height value: converts number to px string, passes through CSS strings
const maxHeightValue = computed(() =>
  props.maxHeight
    ? typeof props.maxHeight === "number"
      ? `${props.maxHeight}px`
      : props.maxHeight
    : undefined,
);

if (import.meta.env.DEV && props.dataSource !== undefined) {
  console.warn("[YdTable] `dataSource` is deprecated, use `data` instead.");
}

const resolvedData = computed(() => props.data ?? props.dataSource ?? []);

// Store data in shallowRef to avoid deep proxy overhead on large datasets
const internalData = shallowRef<TableRow[]>([]);

// 最近一次「由 props.data 派生」的数组引用。
// 用于区分「数据变更来自外部 props」与「来自内部编辑」——前者不能回抛，
// 否则 v-model:data 会形成 props → 内部 → emit → props 的回环。
let propDerivedData: TableRow[] | null = null;

/** 深拷贝降级（遇到函数 / DOM 节点）的开发期提示，模块级只提示一次 */
let warnedDegradedIsolation = false;

/**
 * 按 `dataIsolation` 派生一份行数组：
 * - `shared`（默认）→ 顶层浅拷贝，嵌套对象与父组件共享引用（主流契约）
 * - `deep` → 全量深拷贝，两侧完全隔离
 */
function deriveRows(rows: readonly TableRow[]): TableRow[] {
  if (props.dataIsolation !== "deep") {
    return rows.map((row) => Object.assign({}, toRaw(row)));
  }
  const { rows: cloned, degraded } = deepCloneRows(rows);
  if (import.meta.env.DEV && degraded && !warnedDegradedIsolation) {
    warnedDegradedIsolation = true;
    console.warn(
      '[YdTable] `dataIsolation="deep"` 遇到无法深拷贝的值（函数 / DOM 节点 / 类私有字段），' +
        "这些值退化为与源数据共享引用。",
    );
  }
  return cloned;
}

watch(
  resolvedData,
  (val) => {
    const next = deriveRows(val || []);
    propDerivedData = next;
    internalData.value = next;
  },
  { immediate: true, deep: false },
);

// ⚠️ 必须在 setup 顶层取实例：`getCurrentInstance()` 依赖 setup 执行期的全局游标，
// 在 watch 回调（异步）里调用会返回 null。
const instance = getCurrentInstance();

/**
 * 父组件是否绑定了 `update:data`（`v-model:data` 或 `@update:data`）。
 *
 * Vue 把 `v-model:data` 编译成 `data` prop + `onUpdate:data` 回调，所以
 * 「绑了就是双向、不绑就是单向」是 Vue 的原生语义，**不需要额外的开关 prop**
 * （对齐 Vue 官方 `v-model:xxx` ↔ `update:xxx` 约定，也是 antd / Element 的做法）。
 * 这里提前判断纯粹是为了**跳过无谓的拷贝**：`emit` 本身很便宜，全量拷贝不是。
 */
function hasUpdateDataListener(): boolean {
  return instance?.vnode.props?.["onUpdate:data"] != null;
}

// ── 全局默认配置（ConfigProvider 的 `table` 域）三层合并 ──────────────────────
// 优先级：props（**显式传入**）> ConfigProvider 全局 > 内置默认。
const { table: globalTableConfig } = useConfig();
const tableDefaults = computed(() => globalTableConfig?.value ?? {});

/**
 * 某个 prop 是否被父组件**显式传入**（含显式传 `false` / `undefined`）。
 *
 * ⚠️ `withDefaults` 之后 `props.x` 永远有值，无法区分「显式传了内置默认值」
 * 与「压根没传」—— 而全局配置必须只在「没传」时生效，否则用户无法用
 * `:stripe="false"` 关掉全局的 `stripe: true`。
 * 唯一可靠判定 = `instance.vnode.props` 的 `hasOwnProperty`（在 setup 顶层取实例）。
 * ⚠️ 用户可能写 kebab-case（`row-height`），故两种键形都要查。
 */
function isProvided(name: string): boolean {
  const raw = instance?.vnode.props;
  if (!raw) return false;
  if (Object.prototype.hasOwnProperty.call(raw, name)) return true;
  const kebab = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  return Object.prototype.hasOwnProperty.call(raw, kebab);
}

// 逐个显式声明（不用泛型助手）：既保证返回类型不掺 `undefined`，
// 也让每个字段的读取点对 `check-config-consumers` 守卫可见。
const resolvedSize = computed(() =>
  isProvided("size") ? props.size : (tableDefaults.value.size ?? "medium"),
);
const resolvedStripe = computed(() =>
  isProvided("stripe") ? props.stripe : (tableDefaults.value.stripe ?? false),
);
const resolvedBordered = computed(() =>
  isProvided("bordered") ? props.bordered : (tableDefaults.value.bordered ?? false),
);
const resolvedRowHeight = computed(() =>
  isProvided("rowHeight") ? props.rowHeight : (tableDefaults.value.rowHeight ?? 48),
);
const resolvedAutoRowHeight = computed(() =>
  isProvided("autoRowHeight") ? props.autoRowHeight : (tableDefaults.value.autoRowHeight ?? false),
);
const resolvedOverscan = computed(() =>
  isProvided("overscan") ? props.overscan : (tableDefaults.value.overscan ?? 5),
);
const resolvedVirtualScrollThreshold = computed(() =>
  isProvided("virtualScrollThreshold")
    ? props.virtualScrollThreshold
    : (tableDefaults.value.virtualScrollThreshold ?? 100),
);
const resolvedEmptyText = computed(() =>
  isProvided("emptyText") ? props.emptyText : tableDefaults.value.emptyText,
);
const resolvedShowOverflowTooltip = computed(() =>
  isProvided("showOverflowTooltip")
    ? props.showOverflowTooltip
    : (tableDefaults.value.showOverflowTooltip ?? false),
);

/**
 * 内部数据变更 → 回抛 `update:data`（仅在父组件绑定了该事件时）。
 *
 * 载荷同样经 `deriveRows` 处理：`shared` 下是浅拷贝（顶层行对象独立、嵌套共享），
 * `deep` 下是全量深拷贝 —— 保证父组件就地改载荷不会反过来穿透内部。
 */
watch(internalData, (rows) => {
  if (rows === propDerivedData) return; // 来自 props 的派生，不是内部变更
  if (!hasUpdateDataListener()) return;
  emit("update:data", deriveRows(rows));
});

/**
 * 内部数据写回的推荐出口（编辑、拖拽、代理加载、`setData()` 都走这里）。
 *
 * 注意：回抛是靠上面 `watch(internalData)` 兜住的，**不依赖**调用方是否走本函数 ——
 * 所以这里不做「所有写回都必须走此函数」的强约束，直接给 `internalData.value`
 * 赋值同样会被回抛。
 */
function setInternalData(rows: TableRow[]) {
  internalData.value = rows;
}

/**
 * 当前挂载的表格体实例。
 * 两个分支（虚拟滚动 / 普通）互斥渲染，共用同一个 ref 名即可指向生效的那个。
 * 用途：在清除编辑态之前，把编辑器中「已输入但未提交」的草稿落库。
 */
const tableBodyRef = ref<{ commitPendingEdit?: () => void } | null>(null);

// ── 声明式列（D10 · `<YdTableColumn>`）───────────────────────────────────────
//
// `columns` prop 与模板里的 `<YdTableColumn>` 是同一件事的两种写法，**合并成
// 一个列源**，下游（表头 / 表体 / 筛选 / 排序 / 导出 / 列自定义 / 固定列偏移 /
// 横向虚拟滚动）只认 `mergedColumns`，不再各自去读 `props.columns`。
// 少改一处就是一个「有读取点但看不见声明式列」的静默缺陷。
//
// 顺序：**`props.columns` 在前，声明式列追加在后**。两者混用属于边角用法，
// 但语义必须确定且可断言（不能靠「谁先谁后无所谓」糊过去）。
//
// ⚠️ 登记表是 `shallowRef` **快照**：`<YdTableColumn>` 原地改写自己的列对象
//    （见该组件的文件头），改完调 `touch()` 换一次引用，这里才会重算。

const declaredColumnEntries = new Map<number, Column>();
let declaredColumnSeq = 0;
const declaredColumns = shallowRef<Column[]>([]);

/** 把登记表刷成**新数组** —— 引用不变时下游 `computed` 不会重算 */
function syncDeclaredColumns(): void {
  declaredColumns.value = [...declaredColumnEntries.values()];
}

provide<ColumnRegistry>(TABLE_COLUMN_REGISTRY_KEY, {
  add(column) {
    const id = ++declaredColumnSeq;
    declaredColumnEntries.set(id, column);
    syncDeclaredColumns();
    return () => {
      declaredColumnEntries.delete(id);
      syncDeclaredColumns();
    };
  },
  touch: syncDeclaredColumns,
});

const mergedColumns = computed<Column[]>(() => {
  const declared = declaredColumns.value;
  // 没有声明式列时**返回 `props.columns` 本身**（不复制）：绝大多数用法下
  // 下游拿到的仍是原来的引用，行为与引入本特性之前逐字节一致。
  if (declared.length === 0) return props.columns ?? [];
  return [...(props.columns ?? []), ...declared];
});

/**
 * 渲染用的**有效宽度**（宽度解析的单一入口）。
 *
 * 优先级：**拖拽覆盖 > `auto` 实测 > 列自身声明**。
 *
 * ⚠️ `auto` 的实测值来自 `autoWidthCtx`（声明在下方）—— 这里是**惰性引用**：
 * `computed` 首次渲染才求值，届时 `autoWidthCtx` 已就绪。判据 =「这段引用会在
 * setup 期间被求值吗？」（会 → TDZ；不会 → 安全）。
 */
function resolveRenderWidth(col: Column): string | number | undefined {
  const declared = getColumnWidth(col);
  if (!isAutoColumnWidth(declared)) return declared;
  return autoWidthCtx.getAutoWidth(col) ?? declared;
}

/**
 * 拖拽调宽后的「有效列」——**所有宽度消费者的单一入口**。
 *
 * 拖拽是非受控的：结果记在 `useTableColumnResize` 的覆盖表里，这里把它落到 `width` 上，
 * 于是下游读 `col.width` 的地方（表头 th / 表体 td / 骨架屏 / 汇总行 / 表尾 /
 * 固定列偏移）全部自动生效。
 *
 * ⚠️ 这正是此前缺陷的根因：拖拽结果只喂给了固定列偏移的累加，**没进渲染链路**，
 * 所以「拖了没反应」、而固定列还会表头表体错位。
 *
 * ⚠️ 惰性引用：`getColumnWidth` 由 `useTableColumnResize` 提供（声明在下方），
 * `computed` 首次渲染才求值，故声明顺序无影响。
 */
const effectiveColumns = computed<Column[]>(() =>
  applyColumnWidthOverrides(mergedColumns.value, resolveRenderWidth),
);

const leafColumns = computed(() => getLeafColumns(effectiveColumns.value));

// ── 表尾声明式合并（A30 · `mergeFooterItems`）────────────────────────────────
//
// 与表体 `mergeCells`（A29）**同一套算法**（`merge-layout.ts`），差别只在行下标口径：
// `mergeCells.row` = 数据行下标（排序/筛选/分页后），`mergeFooterItems.row` = `footerData` 下标。
//
// ⚠️ 列源必须是 `leafColumns` —— 与下方两个表尾分支的 `v-for` **同源**。改用
//    `virtualXSourceColumns`（表体/表头用的可见列）会让「覆盖集」与表尾实际渲染的列
//    对不上：覆盖集按**列 key** 判定，列集合不一致时被覆盖的格子仍会渲染出来。
const footerMergeSpanMap = computed(() => buildMergeSpanMap(props.mergeFooterItems));

const footerMergedCovered = computed(() =>
  buildMergedCovered(props.mergeFooterItems, leafColumns.value),
);

/** 表尾单元格跨度；未命中 → {@link NO_MERGE}（不合并） */
function footerCellSpan(rowIndex: number, col: Column): MergeSpan {
  return footerMergeSpanMap.value.get(`${String(rowIndex)}:${col.key}`) ?? NO_MERGE;
}

/** 该表尾单元格是否被**别的**合并区覆盖 → 不渲染（与表体 `isCellHidden` 同一判据） */
function isFooterCellCovered(rowIndex: number, col: Column): boolean {
  return footerMergedCovered.value.has(`${String(rowIndex)}:${col.key}`);
}

/**
 * 表尾单元格宽度样式。
 *
 * - 不合并 → 与单格完全一致（`columnWidthStyle`，表尾的**唯一**列宽实现）；
 * - 合并 → **虚拟模式**的表尾是 flex 的 `div` 行，**没有 `colspan` 可用**，
 *   宽度只能由各跨列宽度**求和**得出。求和用 `parseColumnWidthToPx(getColumnWidth(col))`
 *   —— 与固定列偏移、横向切片**同一像素解析**（`%` / `rem` / `auto` 按默认列宽回落，
 *   同一套 DEV 告警），而不是另起一套近似。因此合并格的宽度口径与既有的
 *   「非像素列宽」近似**完全一致**，不会更差。
 */
function footerCellStyle(col: Column, colspan: number): Record<string, string> | undefined {
  if (colspan <= 1) return columnWidthStyle(col);
  const cols = leafColumns.value;
  const start = cols.findIndex((c) => c.key === col.key);
  if (start < 0) return columnWidthStyle(col);
  let total = 0;
  for (let i = start; i < start + colspan; i++) {
    const c = cols[i];
    if (!c) break;
    total += parseColumnWidthToPx(getColumnWidth(c));
  }
  return total > 0 ? { width: `${total}px`, minWidth: `${total}px` } : columnWidthStyle(col);
}

// 汇总行装配外移 use-table-summary.ts（P3.6）
const { summaryCells } = useTableSummary({
  showSummary: () => props.showSummary,
  columns: leafColumns,
  data: () => props.data ?? [],
  summaryMethod: () => props.summaryMethod,
});

/** 工具栏自定义按钮变体类名（legacy `type` 含 `danger` 归一化为 `error`，§9.11） */
function toolbarButtonClass(btn: ToolbarButton): string {
  const v = btn.variant;
  return v ? e(`toolbar-btn--${v}`) : "";
}

/** §9.9.5 显式插槽白名单：固定插槽（default/custom-cell 回退链）+ 由列配置派生的透传范围（单元格 / 列头 / 编辑器），禁止全量透传 */
const forwardedColumnSlots = computed(() => {
  const names = new Set<string>(["default", "custom-cell"]);
  // ⚠️ 列源用 `mergedColumns`（不是 `props.columns`）：声明式列同样要参与插槽白名单，
  //    否则 `header-<key>` / `edit-<key>` 这类透传名会漏掉声明式列。
  for (const col of mergedColumns.value) {
    names.add(col.slots?.default ?? String(col.key));
    if (col.slots?.header) names.add(col.slots.header);
    names.add(`header-${col.key}`);
    if (col.slots?.edit) names.add(col.slots.edit);
    names.add(`edit-${col.key}`);
  }
  // ⚠️ 必须在集合**填完之后**再删：上面的 `String(col.key)` 会把 key 为 "columns"
  //    的列重新加回来。"columns" 是**列定义**入口（D10），一旦被透传进
  //    `YdTableBody` / `YdTableHeader`，就会被当成某个列的单元格内容渲染 ——
  //    每格一份新的 `<YdTableColumn>` 实例、各自再登记一次，列数无限增长（实测死循环）。
  names.delete("columns");
  return [...names];
});

// Use table filter composable
const {
  filterStates,
  activeFilterColumn,
  toggleFilterDropdown,
  isColumnFiltered,
  getUniqueValues,
  applyFilter,
  clearFilter,
  clearAllFilters: _clearAllFilters,
  resetFilter,
  recoverFilter,
  toggleSelectValue,
  selectAllValues,
  clearSelectValues,
  activeFilterCount,
  getActiveFilterCount,
} = useTableFilter(
  {
    columns: computed(
      () =>
        leafColumns.value as import("../../../composables/use-table-filter").UseTableFilterColumn[],
    ),
    dataSource: computed(() => internalData.value),
    remote: computed(() => props.remote),
    getCurrentPage: () => dataCurrentPage,
    e,
  },
  emit,
);

// ===========================================================================
// Filter event handlers
// ===========================================================================

const filterHandlersCtx = useTableFilterHandlers({
  filterStates,
  activeFilterColumn,
  activeFilterCount,
  applyFilter,
  clearFilter,
  clearAllFilters: _clearAllFilters,
  resetFilter,
  e,
});

const {
  handleClearAllFilters: clearAllFilters,
  handleApplyFilter,
  handleClearFilter,
  handleResetFilter,
  handleUpdateFilterOperator,
  handleUpdateFilterValue,
  handleUpdateFilterMin,
  handleUpdateFilterMax,
  handleUpdateFilterDateStart,
  handleUpdateFilterDateEnd,
  handleFilterOutsideClick,
} = filterHandlersCtx;

onMounted(() => {
  // Use shared event registry instead of direct document.addEventListener
  unsubscribeFilterOutside = onEvent("mousedown", handleFilterOutsideClick as EventListener);
  unsubscribeContextMenu = onEvent("click", closeContextMenu as EventListener);
  unsubscribeContextKeydown = onEvent("keydown", handleContextMenuKeydown as EventListener);
});

// ===========================================================================
// Composable initializations
// ===========================================================================

const { tooltipContent, tooltipVisible, tooltipStyle, showCellTooltip, hideCellTooltip } =
  useTableTooltip(resolvedShowOverflowTooltip.value);

const {
  draggedColumnIndex,
  draggedOverColumnIndex,
  startResize,
  getColumnWidth,
  handleColumnDragStart,
  handleColumnDragOver,
  handleColumnDragLeave,
  handleColumnDrop,
  handleColumnDragEnd,
} = useTableColumnResize(() => mergedColumns.value, emit);

const { exportToCSV, exportToExcel, exportToJSON } = useTableExport({
  columns: () => mergedColumns.value,
  data: () => displayData.value,
  // getter（非快照）：导出方法在**调用时**读 `filename`，快照会用到挂载时的旧值
  get filename() {
    return props.exportFilename;
  },
});

const { getFixedStyle, getVirtualCellStyle, getNormalCellStyle } = useTableFixed(
  // ⚠️⚠️ 固定列偏移有**两个各自独立**的列源，必须同时对齐 `effectiveColumns`：
  //    - 表头 ← `use-table-sub-component-props.ts:197` 的 `allColumns`
  //      （实参 = 本文件的 `getAllColumns()` → `effectiveColumns`），
  //      再由 `table-header.vue:669` 取叶子列；
  //    - 表体 ← 这里传的 `getLeafColumns()`（实参 = `leafColumns`，
  //      即 `getLeafColumns(effectiveColumns)`；**必须是叶子列** —— 偏移要按列序累加）。
  //    二者最终都落在「`effectiveColumns` 的叶子列」上才同源 —— `computeFixedOffsets`
  //    只是共用的**算法**，它管不了**列源**。实测只改其中一个（表体退回原始声明）：
  //    表头 `left` 仍是 500px、表体变成 180px，**错位 320px**；且 jsdom 测不出来
  //    （`auto` 的实测宽在没有布局引擎的环境里恒为 `undefined`，两边一起退回同一个值
  //    → 看着还是「一致」）。→ **改这两个 getter 中的任何一个，必须同时改另一个。**
  () => leafColumns.value,
  // 有效宽度已经落在 `col.width` 上，故取值器就是恒等 —— 偏移与单元格样式同源。
  (col) => col.width,
);

const sortCtx = useTableSort(
  () => internalData.value,
  () => props.remote,
  emit as import("../../../composables/use-table-sort").TableSortEmit,
  () => mergedColumns.value,
  // ⚠️ 传 getter 而不是 `props.sortConfig`：composable 在 setup 里解构，
  //    裸值会固化成一个快照，父组件之后换 `orders` / `multiple` 就看不到了。
  () => props.sortConfig,
  // 表级 `sortMethod`：列级未声明时的兜底（与表级 `filterMethod` 对称）。
  // 同样传 getter —— 父组件运行时换函数要能立刻生效。
  () => props.sortMethod,
);

const { handleSort } = sortCtx;

/**
 * 是否启用虚拟滚动（`virtualScroll` 三态解析结果）。
 *
 * - `true` / `false`：显式强制，直接返回（不受任何前提约束）。
 * - `null`（默认）：**自动**，需同时满足下列四个前提。
 *
 * ⚠️ 四个前提都是有实测依据的，不是防御性冗余：
 * 1. **已配置 `height` / `maxHeight`** —— 虚拟模式的外层容器高度取自
 *    `heightValue || maxHeightValue`；两者都没配时容器高度为 auto，而内层
 *    `virtual-container` 仍被撑到 `totalHeight`（全部行高之和）。结果是
 *    「只渲染首批可见行 + 巨量空白」，且外层不可滚动 → 完全不可用。
 * 2. **非 `fillContainer`** —— 它靠 `height: 100%` 撑满，与虚拟模式的
 *    `height: <具体值>` 写法冲突。
 * 3. **非 `expandable`** —— 虚拟模式把展开行绝对定位在 `(i+1) * rowHeight`，
 *    但 `totalHeight` 只按 `行数 × rowHeight` 计算，未计入展开行高度 →
 *    展开后会与下一行**重叠**。这是既有限制，自动启用不能把它变成默认行为。
 * 4. **数据量 > `virtualScrollThreshold`** —— 短列表全量渲染更省。
 */
const shouldUseVirtualScroll = computed(() => {
  if (props.virtualScroll != null) return props.virtualScroll;
  if (props.fillContainer) return false;
  if (props.expandable) return false;
  if (!heightValue.value && !maxHeightValue.value) return false;
  return displayData.value.length > resolvedVirtualScrollThreshold.value;
});

const virtualCtx = useTableVirtual(
  () => shouldUseVirtualScroll.value,
  () => resolvedRowHeight.value,
  () => resolvedOverscan.value,
  () => displayData.value,
  () => props.remote,
  () => props.loadMore,
  emit,
  undefined,
  () => resolvedAutoRowHeight.value,
);

const { scrollContainer, handleScroll, totalHeight } = virtualCtx;

// Capture content height before loading starts to prevent collapse
watch(
  () => props.loading,
  (isLoading, wasLoading) => {
    if (isLoading && !wasLoading && scrollContainer.value) {
      previousContentHeight.value = scrollContainer.value.clientHeight;
    }
    if (!isLoading) {
      previousContentHeight.value = null;
    }
  },
);

const selectionCtx = useTableSelection(
  {
    getData: () => displayData.value,
    rowKey: props.rowKey || "__key",
    // ⚠️ 必须传 getter 而不是 `props.checkboxConfig`：composable 在 setup 里解构，
    //    裸值会被固化成一个快照，父组件之后换 `disabled` / `beforeCheck` 就看不到了。
    // ⚠️ 这里曾经硬编码 `checkboxConfig: undefined` + 注释「Will be passed via column config」
    //    —— 那个 TODO 从未实现，于是「禁用行选择」等文档功能一直是空壳（2026-10-09 修复）。
    checkboxConfig: () => props.checkboxConfig,
    radioConfig: () => props.radioConfig,
  },
  emit,
);

// Watch for controlled mode props
watch(
  () => props.selectedKeys,
  (keys) => {
    if (keys !== undefined) {
      selectionCtx.setSelection(keys);
    }
  },
  { immediate: true },
);

watch(
  () => props.radioValue,
  (key) => {
    if (key !== undefined) {
      selectionCtx.setRadioValue(key);
    }
  },
  { immediate: true },
);

// ===========================================================================
// Phase 3 composables
// ===========================================================================

const treeConfigRef = computed(() => props.treeConfig);
const editRulesRef = computed(() => props.editRules);
const customConfigRef = computed(() => props.customConfig);
const importOptionsRef = computed(() => props.importOptions);
const keyboardConfigRef = computed(() => props.keyboardConfig);

// Tree table
//
// ⚠️ 数据源必须是 pipeline 的**上游**（filteredData），不能是 displayData：
// 树形模式下 displayData 本身就等于 treeCtx.flatData，直接引用会构成
// displayData ⇄ flatData 循环依赖 —— Vue 的 computed 在重入时会返回初始
// `undefined`，于是 flatData 里的 `data.value.length` 抛 TypeError，组件挂载即失败。
// filteredData 是 computed，这里只是惰性引用（真正求值发生在首次渲染时），
// 所以声明顺序上的前后无影响。
/**
 * 懒加载取到子节点后的写回（`treeConfig.loadMethod`）。
 *
 * - **嵌套模式**：按 `rowField` 递归定位 + 沿路径不可变重建（与单元格编辑写回同一套实现）；
 * - **`transform` 扁平模式**：树是运行时构建的，直接把子行追加进数据（父字段缺失时补上）。
 *
 * 走 `setInternalData` 替换数组引用（`internalData` 是 `shallowRef`，就地改属性不触发更新），
 * 于是筛选/排序/树扁平化会自然重算，`v-model:data` 也会收到 `update:data`。
 */
function injectTreeChildren(parent: TableRow, children: TableRow[]) {
  const cfg = props.treeConfig;
  if (!cfg) return;
  const childrenField = cfg.childrenField ?? "children";
  const rowField = cfg.rowField ?? "id";
  const key = parent[rowField] as string | number;
  const data = internalData.value;

  if (cfg.transform === true) {
    const parentField = cfg.parentField ?? "parentId";
    const appended = children.map((child) =>
      child[parentField] === undefined ? { ...child, [parentField]: key } : child,
    );
    setInternalData([...data, ...appended]);
    return;
  }

  const path = findTreePath(data, key, childrenField, rowField);
  if (!path) return;
  const node = getAtPath(data, path, childrenField);
  if (!node) return;
  setInternalData(replaceAtPath(data, path, { ...node, [childrenField]: children }, childrenField));
}

const treeCtx = useTableTree(
  computed(() => filteredData.value),
  treeConfigRef,
  emit as (e: "tree-expand-change", params: TreeExpandChangeParams) => void,
  injectTreeChildren,
);

// Validation
const validationCtx = useTableValidation(
  computed(() => displayData.value),
  editRulesRef,
  {
    onCellValidated: (rowIndex, columnKey, valid) =>
      emit("cell-validate", rowIndex, columnKey, valid),
    // 错误跟着行走：排序/筛选/翻页后不再错位高亮（内部键 = 行稳定键 + 列键）
    getRowKey: (row) => String(getRowKey(row)),
  },
);

// Column custom visibility
const customCtx = useTableCustom(
  computed(() => mergedColumns.value),
  customConfigRef,
);

/**
 * 行首「特殊列」（序号 / 勾选 / 单选 / 展开）的总宽度。
 *
 * ⚠️ 这四个宽度在 `table-header.vue` / `table-body.vue` 的模板里是**字面量**
 * （`60px` / `50px` / `50px` / `40px`），改那边必须同步改这里 ——
 * 横向虚拟滚动靠它把「可视区间」换算到列坐标系；不同步会让切片整体偏移，
 * 表现为「滚动后左侧多出一条空白 / 少渲染一列」。
 */
const SPECIAL_COLUMN_WIDTHS = { seq: 60, checkbox: 50, radio: 50, expand: 40 } as const;

/**
 * 行首「特殊列」（序号 / 勾选 / 单选 / 展开）的总宽度。
 *
 * 两处消费者必须同源：① 横向虚拟滚动的可视区间换算；② `auto` 列宽的「可用宽」
 * （它们占掉容器宽度，必须扣掉）。历史上只有 ①，`auto` 若各算一份必然漂移。
 */
const specialColumnsWidth = computed(
  () =>
    (props.seqColumn ? SPECIAL_COLUMN_WIDTHS.seq : 0) +
    (props.checkboxColumn ? SPECIAL_COLUMN_WIDTHS.checkbox : 0) +
    (props.radioColumn ? SPECIAL_COLUMN_WIDTHS.radio : 0) +
    (props.expandable ? SPECIAL_COLUMN_WIDTHS.expand : 0),
);

/**
 * 横向虚拟滚动的输入列：**与表体渲染的列完全同源**
 * （叶子列 + 可见性过滤），否则切片后表头与表体会错列。
 */
const virtualXSourceColumns = computed(() =>
  leafColumns.value.filter((col) => customCtx.isColumnVisible(col.key)),
);

/**
 * **渲染优化（条件降级）安全判定**（B8）—— 折叠在这些场景下会产出错误布局，
 * 故自动降级为**全量渲染**（降级只损失性能，不损失正确性）。
 *
 * 两个条件各对应一条已验证的失败形态（详见 `docs/components/table.md` 的「横向虚拟滚动」）：
 *
 * ① `merged-cells` —— 合并格可能跨越被折叠的列，渲染出的 `colspan` 会大于实际
 *    渲染的列数；
 * ② `non-pixel-width` —— 非像素列宽（`%` / `rem` / `calc()`）在累加时回落默认列宽，
 *    占位列宽度与实际不符 → 总宽漂移、滚动条长度变化。
 *
 * ⚠️ **分组表头不构成降级理由**：虚拟模式的表头本就是单层（把分组拍平、只认叶子列），
 * 折叠与否都与表体同源对齐。原先想按 vxe 的「无分组表头」条件照搬，实测发现
 * 那会把表头从叶子列换成列树、反而制造 3 vs 15 的错位 —— 已在
 * `use-table-sub-component-props.ts` 的 `headerProps.columns` 里按渲染路径修好。
 * ⚠️ `auto` 列宽也**不算**不安全：它由 `useTableAutoWidth` 实测后回填像素值。实测在
 * `onMounted` 里同步跑、容器尺寸要等 `ResizeObserver` 异步回调 ⇒ 正常路径下实测先完成。
 * 唯一例外（数据晚于容器尺寸到位）只影响**一帧**的占位列宽，补测后自愈，**不降级** ——
 * 因为无法区分「还没测」与「测不出来（容器零尺寸 / 无布局引擎）」，据此降级会让后一种
 * 情形**永久**关掉横向虚拟滚动。
 */
const renderOptimizeBlockedBy = computed<RenderOptimizeBlockReason | null>(() => {
  // ① 任何合并（表体 `spanMethod` / `mergeCells`、表尾 `mergeFooterItems`）——
  //    合并格可能跨越被折叠的列，渲染出的 `colspan` 会大于实际渲染的列数；
  //    表尾合并格同理（虚拟模式下它按「跨列宽度之和」定宽，折叠掉跨列中的任何一列
  //    都会让这个和不成立）。
  if (
    props.spanMethod != null ||
    (props.mergeCells?.length ?? 0) > 0 ||
    (props.mergeFooterItems?.length ?? 0) > 0
  ) {
    return "merged-cells";
  }
  // ② 只看**可见**列的**有效**宽度（拖拽覆盖优先）—— 不可见列不参与切片，不影响总宽
  if (virtualXSourceColumns.value.some((col) => isNonPixelColumnWidth(getColumnWidth(col)))) {
    return "non-pixel-width";
  }
  return null;
});

const virtualXCtx = useTableVirtualX({
  getColumns: () => virtualXSourceColumns.value,
  // 与固定列偏移同源的像素解析（拖拽覆盖优先）——`%` / `auto` 按默认列宽回落
  getWidth: (col) => parseColumnWidthToPx(getColumnWidth(col)),
  getScrollLeft: () => virtualCtx.scrollLeft.value,
  getContainerWidth: () => virtualCtx.containerWidth.value,
  getVirtualScroll: () => shouldUseVirtualScroll.value,
  getConfig: () => props.virtualXConfig,
  getLeadingOffset: () => specialColumnsWidth.value,
  getRenderOptimizeBlockedBy: () => renderOptimizeBlockedBy.value,
});

// ── 列宽 `auto` 自适应（B7）──────────────────────────────────────────────────
//
// 普通（真实 `<table>`）模式由 `table-layout: auto` **原生**承担「按内容排 + 撑满容器」；
// 虚拟模式是 `display: flex` 的 div 行，没有这个算法 —— 每个单元格按**自己那一行**的
// 内容定宽 → 同列跨行错位、整行不撑满容器。这里在虚拟模式下**全局实测一次**，
// 把结果落到 `effectiveColumns` 的 `width` 上（于是表头 / 表体 / 固定列偏移 /
// 横向虚拟滚动切片全部自动同源）。
//
// ⚠️ 实测必须基于**声明值**为 `auto` 的列：`effectiveColumns` 上的 `width` 已经是
// 上一轮算出的像素值，再判 `isAutoColumnWidth` 会得到 `false` → 第二帧起能力静默失效。

/** 声明为 `auto` 且当前**可见**的叶子列（取**声明值**，即 `mergedColumns`） */
const declaredAutoColumns = computed<Column[]>(() => {
  const visibleKeys = new Set(virtualXSourceColumns.value.map((col) => col.key));
  return getLeafColumns(mergedColumns.value).filter(
    (col) => visibleKeys.has(col.key) && isAutoColumnWidth(col.width),
  );
});

/**
 * 真正按 `auto` 渲染的列 —— 被**拖拽调过宽**的列退出 `auto`（用户显式意图优先），
 * 此后它按普通定宽列参与「可用宽」的扣减。
 */
const autoWidthColumns = computed<Column[]>(() =>
  declaredAutoColumns.value.filter((col) => isAutoColumnWidth(getColumnWidth(col))),
);

/** 可分配给 `auto` 列的像素宽 = 容器可视宽 − 非 auto 列宽 − 行首特殊列宽 */
const autoWidthAvailable = computed(() => {
  const containerWidth = virtualCtx.containerWidth.value;
  if (!(containerWidth > 0)) return 0;
  const autoKeys = new Set(autoWidthColumns.value.map((col) => col.key));
  let used = specialColumnsWidth.value;
  for (const col of virtualXSourceColumns.value) {
    if (autoKeys.has(col.key)) continue;
    used += parseColumnWidthToPx(getColumnWidth(col));
  }
  return containerWidth - used;
});

const autoWidthCtx = useTableAutoWidth({
  getEnabled: () => shouldUseVirtualScroll.value,
  getContainerEl: () => scrollContainer.value,
  getAutoColumns: () => autoWidthColumns.value,
  getAvailable: () => autoWidthAvailable.value,
  getDataRef: () => displayData.value,
});

// 测量时机：`onMounted` / `onUpdated` 都在「本次 DOM 更新完成且已接入文档」之后
// （与变高行的测量同一道理 —— `ref` 回调里祖先还没接入文档，量出来恒为 0）。
// 容器宽变化不一定伴随组件更新，故另补一条 post-flush 的 watch。
onMounted(() => autoWidthCtx.scheduleMeasure());
onUpdated(() => autoWidthCtx.scheduleMeasure());
watch(
  () => virtualCtx.containerWidth.value,
  () => autoWidthCtx.scheduleMeasure(),
  { flush: "post" },
);

// Import
const importCtx = useTableImport(importOptionsRef, {
  onImported: (data) => emit("import", data),
});

// Cell editing
const editCtx = useTableCellEditing(
  {
    getInternalData: () => internalData.value,
    setInternalData: (rows) => setInternalData(rows as import("../../../types").TableRow[]),
    // getter（非快照）：`rowKey` / `editConfig` 在编辑回调里被读取，快照会用到旧值
    get rowKey() {
      return props.rowKey || "__key";
    },
    getDisplayData: () => displayData.value,
    getLeafColumns: () => leafColumns.value,
    getTreeConfig: () => props.treeConfig,
    get editConfig() {
      return props.editConfig;
    },
  },
  emit as {
    (
      e: "edit",
      row: import("../../../types").TableRow,
      column: Column,
      value: unknown,
      oldValue: unknown,
    ): void;
    (e: "edit-start", row: import("../../../types").TableRow, column: Column): void;
    (e: "edit-end", row: import("../../../types").TableRow, column: Column): void;
  },
);

const {
  editingCell,
  editingRow,
  modifiedCells,
  modifiedRecords,
  insertedRows,
  handleEditSave,
  handleEditCancel,
  clearModifiedCells,
  startRowEdit,
  cancelRowEdit,
  saveRowEdit,
  markInserted,
} = editCtx;

// Keyboard navigation
const keyboardCtx = useTableKeyboard(
  keyboardConfigRef,
  () => leafColumns.value,
  () => displayData.value,
  {
    onCellEdit: (rowIndex, columnKey) => {
      editingCell.value = { rowIndex, columnKey };
    },
    onCellCancel: () => {
      editingCell.value = null;
    },
    onCellFocus: (rowIndex, columnKey) => emit("cell-focus", rowIndex, columnKey),
    isCellEditable: (rowIndex, columnKey) => {
      const col = leafColumns.value.find((c) => c.key === columnKey);
      return col?.editable === true;
    },
  },
);

// ===========================================================================
// Clipboard paste
// ===========================================================================

const { handleTablePaste } = useTableClipboard({
  editingCell,
  leafColumns,
  displayData: computed(() => displayData.value),
  handleEditSave,
});

// ===========================================================================
// Context menu state
// ===========================================================================

const menuConfigRef = computed(() => props.menuConfig);

const {
  contextMenuState,
  handleContextMenu,
  handleContextMenuItemClick,
  closeContextMenu,
  handleContextMenuKeydown,
  resolvedMenuItems,
} = useTableContextMenu({
  menuConfig: menuConfigRef,
  emit: emit as (event: string, ...args: unknown[]) => void,
});

// ===========================================================================
// Zoom state (for toolbarConfig.zoom)
// ===========================================================================

const isZoomed = ref(false);
const previousHeight = ref<string | number | undefined>(undefined);

function toggleZoom() {
  if (!scrollContainer.value) return;
  if (isZoomed.value) {
    // Exit zoom: restore previous height
    isZoomed.value = false;
    if (previousHeight.value !== undefined) {
      (scrollContainer.value.parentElement as HTMLElement)?.style.removeProperty("position");
      (scrollContainer.value.parentElement as HTMLElement)?.style.removeProperty("inset");
      (scrollContainer.value.parentElement as HTMLElement)?.style.removeProperty("z-index");
      (scrollContainer.value.parentElement as HTMLElement)?.style.removeProperty("background");
    }
  } else {
    // Enter zoom: expand to fill viewport
    previousHeight.value = props.height;
    isZoomed.value = true;
    const wrapper = scrollContainer.value.parentElement as HTMLElement;
    if (wrapper) {
      wrapper.style.position = "fixed";
      wrapper.style.inset = "0";
      wrapper.style.zIndex = "9999";
      wrapper.style.background = "var(--yd-color-bg)";
    }
  }
}

// ===========================================================================
// Default sort
// ===========================================================================

onMounted(() => {
  if (props.defaultSort) {
    sortCtx.sortBy(props.defaultSort.key, props.defaultSort.order);
  }
  // Initialize tree expand state
  treeCtx.initExpandState();
});

onUnmounted(() => {
  // Clean up zoom state if table unmounts while in zoom mode
  if (isZoomed.value && scrollContainer.value) {
    const wrapper = scrollContainer.value.parentElement as HTMLElement;
    if (wrapper) {
      wrapper.style.removeProperty("position");
      wrapper.style.removeProperty("inset");
      wrapper.style.removeProperty("z-index");
      wrapper.style.removeProperty("background");
    }
  }
  unsubscribeFilterOutside?.();
  unsubscribeContextMenu?.();
  unsubscribeContextKeydown?.();
});

// Generate varied widths for skeleton content to look natural
function getSkeletonWidth(colIndex: number): string {
  const widths = ["100%", "90%", "80%", "70%", "85%", "75%", "60%", "95%"];
  return widths[colIndex % widths.length]!;
}

/**
 * 行在 UI 上的 key（`:key` / 高亮 / 拖拽 / 展开共用）。
 *
 * ⚠️ 必须与 `useTableCellEditing` 里的标记 key 共用同一个实现
 * （`resolveRowKey`），否则「写入时的标记 key」与「渲染时的查找 key」会漂移，
 * 已修改单元格的高亮会静默失效。
 */
function getRowKey(row: TableRow): string | number {
  return resolveRowKey(row, props.rowKey, props.treeConfig, internalData.value);
}

// 编辑相关能力依赖「行唯一标识」，而默认 rowKey `__key` 通常并不存在于业务数据里。
// 这种情况下行与行之间无法区分：写回会退化为按对象引用定位（结果仍正确），
// 但标记去重、拖拽排序、插入高亮等按 key 的功能都会不可靠。开发期直接点名（只提示一次）。
/** 已提示过的 rowKey 字段名（模块级：同一字段只提示一次，避免多实例刷屏） */
const warnedRowKeyFields = new Set<string>();

if (import.meta.env.DEV) {
  watch(
    () => internalData.value,
    (rows) => {
      const field = props.rowKey;
      if (warnedRowKeyFields.has(field) || rows.length === 0) return;
      const editingEnabled =
        !!props.editConfig || mergedColumns.value.some((col) => col.editor || col.editable);
      if (!editingEnabled) return;
      const missing = rows.some((row) => {
        const value = row[field];
        return value === undefined || value === null || value === "";
      });
      if (missing) {
        warnedRowKeyFields.add(field);
        console.warn(
          `[YdTable] 启用了单元格编辑，但 rowKey 字段 "${field}" 在数据中不存在。` +
            `请显式传入指向唯一字段的 rowKey（例如 :row-key="'id'"），` +
            `否则标记去重、拖拽排序与插入高亮将不可靠。`,
        );
      }
    },
    { immediate: true },
  );
}

const tableClasses = computed(() =>
  cn(
    "yd-table-wrapper",
    resolvedBordered.value && "yd-table-wrapper--bordered",
    resolvedSize.value && `yd-table-wrapper--${resolvedSize.value}`,
  ),
);

// ===========================================================================
// Data computation (sort → filter → pagination pipeline)
// ===========================================================================

// Proxy mode: proxyConfig implies remote mode
const isRemote = computed(() => props.remote || !!props.proxyConfig);
// Proxy-managed total (used when proxyConfig is set)
const proxyTotal = ref(0);
const effectiveRemoteTotal = computed(() => (props.proxyConfig ? proxyTotal.value : props.total));

/**
 * 解析某列的自定义筛选方法：**列级 `Column.filterMethod` 优先，表级 prop 兜底**。
 *
 * ⚠️ 返回值必须是稳定引用 —— `useTableDataPipeline` 用函数身份做筛选结果缓存键。
 * 列级方法取自 `leafColumns`（`columns` prop / 声明式列持有的**列对象**，函数原样透传
 * 故引用稳定），表级取自 props，两者都稳定。
 *
 * ⚠️ `<YdTableColumn>` 的 `#default` 等插槽**不**走这里 —— 插槽会被包成 render 函数，
 *    与筛选缓存无关（筛选只看 `filterMethod`）。
 */
const resolveFilterMethod = (key: string): FilterMethod | undefined => {
  const col = leafColumns.value.find((c) => c.key === key);
  return col?.filterMethod ?? props.filterMethod;
};

const dataCtx = useTableDataPipeline(
  {
    internalData,
    remote: isRemote,
    pagination: computed(() => props.pagination),
    pageSize: props.currentPageSize ?? props.pageSize,
    treeConfig: computed(() => props.treeConfig),
    treeFlatData: computed(() => treeCtx.flatData.value),
    sortedData: sortCtx.sortedData,
    filterStates: computed(() => filterStates.value),
    getFilterMethod: resolveFilterMethod,
    // ⚠️ 传 `effectiveRemoteTotal` **引用本身**（不能 `.value` 解包）：
    //    pipeline 的 `remoteTotal` 是 `Ref<number>`，远程请求返回后 props.total /
    //    proxyTotal 变化必须能穿透到这里（快照化 = 分页总数冻结）。
    remoteTotal: effectiveRemoteTotal,
    externalCurrentPage:
      props.currentPage !== undefined ? computed(() => props.currentPage!) : undefined,
    externalPageSize:
      props.currentPageSize !== undefined ? computed(() => props.currentPageSize!) : undefined,
  },
  emit as (e: "update:currentPage", page: number) => void,
  emit as (e: "update:currentPageSize", size: number) => void,
);

const {
  filteredData,
  total: dataTotal,
  totalPages: _totalPages,
  displayData,
  currentPage: dataCurrentPage,
  localPageSize,
  handlePageChange,
  handlePageSizeChange,
} = dataCtx;

/**
 * 树形数据的异步到达 / 筛选变化后，再尝试应用 `TreeConfig.defaultExpandAll`。
 *
 * ⚠️ 必须放在 `useTableDataPipeline` **之后**：`watch` 会在创建时**立即求值**数据源，
 * 若放在 `useTableTree` 附近会撞上「`filteredData` 尚未初始化」的循环依赖（见上方注释）。
 *
 * ⚠️ 监听 `filteredData`（而非 `internalData`）：数据已到达但被筛选临时清空时，
 * 清除筛选后 `internalData` 不再变化，只有 `filteredData` 会变 —— 此时仍需展开。
 *
 * 只负责「首次拿到非空数据」这一次，之后由用户手动展开/折叠接管
 * （`initExpandState` 内部有一次性落定标志）。
 */
watch(filteredData, () => treeCtx.initExpandState());

/**
 * 翻页 / 改每页条数时按 `checkboxConfig.reserve` 决定是否清空选中。
 *
 * - `reserve: false`（**默认**，对齐 vxe-table / Element Plus）：翻页即清空；
 * - `reserve: true`：跨页保留。
 *
 * ⚠️ 只在**确实有选中**时才清空 —— 否则每翻一页都会派发一次无意义的
 * `selection-change: []`，父组件会收到大量噪音事件。
 * ⚠️ 不监听 `displayData`：排序 / 数据刷新也会换数组引用，那时清空选中是错的。
 */
watch([dataCurrentPage, localPageSize], () => {
  if (props.checkboxConfig?.reserve === true) return;
  if (selectionCtx.selectedKeys.value.size === 0) return;
  selectionCtx.clearSelection();
});

// ===========================================================================
// Proxy mode (server-side data fetching)
// ===========================================================================

const proxyConfigRef = computed(() => props.proxyConfig);

const {
  proxyLoading,
  proxyTotal: _proxyTotal,
  loadData: proxyLoadData,
} = useTableProxy({
  proxyConfig: proxyConfigRef,
  currentPage: dataCurrentPage,
  localPageSize,
  sortStates: sortCtx.sortStates,
  filterStates: computed(() => filterStates.value),
  setData: (rows) => {
    setInternalData(rows);
  },
  setTotal: (newTotal) => {
    proxyTotal.value = newTotal;
  },
  onLoaded: (data, total) => emit("proxy-data-load", data, total),
});

// Sync proxy total back to the data pipeline (remote mode uses this)
watch(_proxyTotal, (val) => {
  proxyTotal.value = val;
});

// Combine loading states: user-provided loading + proxy loading
const combinedLoading = computed(() => props.loading || proxyLoading.value);

// ===========================================================================
// Expand state
// ===========================================================================

const expandCtx = useTableExpand(
  {
    getDisplayData: () => displayData.value,
    getRowKey,
    // getter（非快照）：`expandable` 在 `isAllExpanded` computed 里被读取
    get expandable() {
      return props.expandable;
    },
  },
  emit as (e: "expand", row: TableRow, index: number) => void,
);

const { expandedRows, isAllExpanded, toggleExpand, toggleExpandAll } = expandCtx;

// ===========================================================================
// Row/cell event handlers
// ===========================================================================

const rowHandlersCtx = useTableRowHandlers(
  {
    getDisplayData: () => displayData.value,
    getLeafColumns: () => leafColumns.value,
    getInternalData: () => internalData.value,
    setInternalData: (rows) => setInternalData(rows as import("../../../types").TableRow[]),
    editingCell,
    // getter（非快照）：在事件回调里被读取，快照会用到旧值
    get editConfig() {
      return props.editConfig;
    },
    get rowDrag() {
      return props.rowDrag;
    },
    handleEditSave,
    commitPendingEdit: () => tableBodyRef.value?.commitPendingEdit?.(),
  },
  emit as {
    (e: "row-click", row: TableRow): void;
    (e: "cell-click", row: TableRow, column: Column, index: number): void;
    (e: "cell-dblclick", row: TableRow, column: Column, index: number): void;
    (e: "edit-start", row: TableRow, column: Column): void;
    (
      e: "row-drag-end",
      params: { dragRow: TableRow; dropRow: TableRow; newIndex: number; oldIndex: number },
    ): void;
  },
);

const { handleRowClick, handleCellClick, handleCellDblClick, handleRowDragEnd } = rowHandlersCtx;

// ---------------------------------------------------------------------------
// Keyboard navigation (opt-in: `keyboardConfig.enabled === true`)
// ---------------------------------------------------------------------------

/** 表格根元素 —— 键盘导航时由它承载焦点（单元格是普通 div，本身不可聚焦） */
const tableRootRef = ref<HTMLElement | null>(null);

/** 是否启用键盘导航。与 `useTableKeyboard.isEnabled()` 同源，模板据此决定 `tabindex` */
const keyboardEnabled = computed(() => keyboardCtx.isEnabled());

/**
 * 根元素上的 keydown。
 *
 * ⚠️ 必须在这里再挡一层「正在编辑」：`useTableKeyboard` 只知道自己 `startEdit()`
 *    打开的编辑态，而点击/双击触发的内联编辑走的是本组件的 `editingCell`，
 *    两者**不同源** —— 不挡的话，点击打开的输入框里按方向键会被当成单元格导航。
 */
function handleTableKeydown(event: KeyboardEvent) {
  if (editingCell.value) return;
  keyboardCtx.handleKeydown(event);
}

/**
 * 单元格点击 → 同时设置键盘焦点。
 *
 * ⚠️ 单元格是普通 `<div>`，点击**不会**把焦点移到表格上。若不显式 `focus()`，
 *    之后按方向键时事件目标是 `body`，根本冒泡不到根元素上的监听器 ——
 *    键盘导航就等于没接线（这正是 0.4.9 之前「整组配置不可达」的一半原因）。
 *    若本次点击会打开内联编辑器，则焦点归编辑器，不抢。
 */
function handleCellClickWithFocus(row: TableRow, column: Column, index: number) {
  handleCellClick(row, column, index);
  if (!keyboardEnabled.value) return;
  keyboardCtx.focusCell(index, column.key);
  if (editingCell.value) return;
  tableRootRef.value?.focus();
}

// Selection event handlers
//
// ⚠️ 这里**不再传 emit**：`useTableSelection` 内部已经发射 `selection-change` /
//    `radio-change` / `select-all`，本层再发一遍会让一次交互收到 2 条重复事件，
//    且被 `disabled` / `beforeCheck` 拦下的点击也会照发一条「没变化」的事件。
const selectionHandlersCtx = useTableSelectionHandlers({ selectionCtx });

const { handleSelectAll, handleToggleRowSelection, handleRadioChange } = selectionHandlersCtx;

// ===========================================================================
// Sub-component computed props
// ===========================================================================

const filteredKeys = computed(() =>
  Object.keys(filterStates.value).filter((k) => isColumnFiltered(k)),
);

function getUniqueFilterOptions(col: Column): Array<{ label: string; value: unknown }> {
  return getUniqueValues(col.key).map((v: unknown) => ({ label: String(v), value: v }));
}
const filterOptions = computed(() => {
  const map: Record<string, Array<{ label: string; value: unknown }>> = {};
  for (const col of leafColumns.value) {
    if (col.filterable && col.filterType === "select") {
      map[col.key] = col.filterOptions?.length
        ? (col.filterOptions as Array<{ label: string; value: unknown }>)
        : getUniqueFilterOptions(col);
    }
  }
  return map;
});

const subPropsCtx = useTableSubComponentProps({
  // ⚠️ 这些一律写成 **getter 属性**，而不是 `x: props.x` 的**取值快照**。
  //    `headerProps` / `bodyProps` 是 computed，**读取 `options.x` 时才惰性求值** →
  //    getter 体内的 `props.x`（或 computed `.value`）会被该 computed 追踪依赖。
  //    若写成快照，computed 对这些 prop 没有依赖 → **运行期改 prop 子组件不更新**
  //    （`stripe` / `rowHeight` / `spanMethod` / `mergeCells` … 全部受影响，属静默缺陷）。
  // ⚠️⚠️ 表头侧的固定列偏移**只认这两个**（`allColumns` 优先，见 `use-table-sub-component-props.ts:197`）；
  //    表体侧走 `useTableFixed` 的列源（= `leafColumns`）—— 见 `useTableFixed(...)` 处的注释。
  //    **改这里必须同步改那里**，否则表头 / 表体偏移错位（实测 320px，jsdom 测不出来）。
  getEffectiveColumns: () => effectiveColumns.value,
  getVirtualXActive: () => virtualXCtx.active.value,
  getVirtualXColumns: () => virtualXCtx.columns.value,
  getAllColumns: () => effectiveColumns.value,
  getVirtualScroll: () => shouldUseVirtualScroll.value,
  // 变高行：表体要据此决定「用 min-height（内容定高）还是固定 height」
  getAutoRowHeight: () => virtualCtx.autoRowHeight.value,
  // 表体负责**测量**（它才持有行元素、才判得准时机），这里只做转发
  measureRow: (index, height) => virtualCtx.measureRow(index, height),
  get stickyHeader() {
    return props.stickyHeader;
  },
  get expandable() {
    return props.expandable;
  },
  get hover() {
    return props.hover;
  },
  get stripe() {
    return resolvedStripe.value;
  },
  get rowHeight() {
    return resolvedRowHeight.value;
  },
  get showOverflowTooltip() {
    return resolvedShowOverflowTooltip.value;
  },
  get globalFormatter() {
    return props.formatter;
  },
  get rowClassName() {
    return props.rowClassName;
  },
  get cellClassName() {
    return props.cellClassName;
  },
  get rowStyle() {
    return props.rowStyle;
  },
  get headerClassName() {
    return props.headerClassName;
  },
  get headerStyle() {
    return props.headerStyle;
  },
  get headerHeight() {
    return props.headerHeight;
  },
  get cellHeight() {
    return props.cellHeight;
  },
  get seqColumn() {
    return props.seqColumn;
  },
  get checkboxColumn() {
    return props.checkboxColumn;
  },
  get radioColumn() {
    return props.radioColumn;
  },
  get checkboxConfig() {
    return props.checkboxConfig;
  },
  get footerData() {
    return props.footerData;
  },
  get spanMethod() {
    return props.spanMethod;
  },
  get mergeCells() {
    return props.mergeCells;
  },
  get editConfig() {
    return props.editConfig;
  },
  get editRules() {
    return props.editRules;
  },
  get treeConfig() {
    return props.treeConfig;
  },
  get customConfig() {
    return props.customConfig;
  },
  get keyboardConfig() {
    return props.keyboardConfig;
  },
  get rowDrag() {
    return props.rowDrag;
  },
  get size() {
    return resolvedSize.value;
  },
  // Computed/ref values (getters for reactivity tracking)
  getLeafColumns: () => leafColumns.value,
  getDisplayData: () => displayData.value,
  getExpandedRows: () => expandedRows.value,
  getIsAllExpanded: () => isAllExpanded.value,
  getInsertedRows: () => insertedRows.value,
  // Sort
  getSortedKeys: () => sortCtx.sortedKeys.value,
  getSortOrders: () => sortCtx.sortOrders.value,
  getSortPriorities: () => sortCtx.sortPriorities.value,
  getSortStatesLength: () => sortCtx.sortStates.value.length,
  // Filter
  getFilterStates: () => filterStates.value,
  getActiveFilterColumn: () => activeFilterColumn.value,
  getFilteredKeys: () => filteredKeys.value,
  getFilterOptions: () => filterOptions.value,
  // Resize
  getDraggedColumnIndex: () => draggedColumnIndex.value,
  getDraggedOverColumnIndex: () => draggedOverColumnIndex.value,
  // Selection
  getIsAllChecked: () => selectionCtx.isAllChecked.value,
  getIsIndeterminate: () => selectionCtx.isIndeterminate.value,
  getRadioValue: () => selectionCtx.radioValue.value,
  isRowSelected: selectionCtx.isRowSelected,
  isRowRadioSelected: selectionCtx.isRowRadioSelected,
  isRowDisabled: selectionCtx.isRowDisabled,
  isRowRadioDisabled: selectionCtx.isRowRadioDisabled,
  // Virtual
  getStartIndex: () => virtualCtx.startIndex.value,
  getTotalHeight: () => virtualCtx.totalHeight.value,
  getVisibleRows: () => virtualCtx.visibleRows.value,
  // Tree
  treeToggleExpand: treeCtx.toggleExpand,
  // Validation
  getCellErrors: validationCtx.getCellErrors,
  hasCellError: validationCtx.hasCellError,
  getCellErrorMessage: validationCtx.getCellErrorMessage,
  // Custom
  isColumnVisible: customCtx.isColumnVisible,
  // Keyboard
  getFocusedCell: () => keyboardCtx.focusedCell.value,
  getEditingCellState: () => editingCell.value,
  // Edit
  handleEditSave,
  getModifiedCells: () => modifiedCells.value,
  getEditingRow: () => editingRow.value,
  // Drag
  handleRowDragEnd,
  // Cell style
  getVirtualCellStyle,
  getNormalCellStyle,
  // Row key
  getRowKey,
});

const { headerProps, bodyProps } = subPropsCtx;

/**
 * 编辑状态快照。
 * @returns 当前编辑中的单元格/行、已修改单元格明细、已标记新增的行 key
 */
function getEditRecords(): TableEditRecords {
  return {
    editingCell: editingCell.value,
    editingRow: editingRow.value,
    modified: [...modifiedRecords.value.values()],
    inserted: [...insertedRows.value],
  };
}

/**
 * 取最新完整数据（内部数据源的副本）。
 *
 * 与 `getDisplayData()` 的区别：本方法返回**未经排序/筛选/分页/树扁平化**的全量数据，
 * 适合「保存」这类需要完整数据集的场景。
 *
 * ⚠️ 返回的行对象与组件内部不是同一引用，直接改返回值不会影响表格；
 * 如需写回请用 `setData()`。拷贝深度跟随 `dataIsolation`：
 * `shared`（默认）只复制顶层行对象，嵌套对象仍与内部共享引用；
 * `deep` 则全量深拷贝。
 */
function getData(): TableRow[] {
  return deriveRows(internalData.value);
}

/** 取当前显示数据（排序 + 筛选 + 分页 + 树扁平化之后的顺序，行对象为内部引用） */
function getDisplayData(): TableRow[] {
  return displayData.value;
}

/** 取已修改单元格明细（按 `rowKey:columnKey` 去重，后一次覆盖前一次） */
function getModifiedRecords(): ModifiedRecord[] {
  return [...modifiedRecords.value.values()];
}

/** 取已通过 `markInserted` 标记为新增的行 key */
function getInsertedRows(): (string | number)[] {
  return [...insertedRows.value];
}

/**
 * 用新数据覆盖内部数据源（不会改动 `data` prop）。
 * 若父组件绑定了 `v-model:data`（或 `@update:data`），会同时回抛 `update:data`。
 */
function setData(rows: TableRow[]) {
  setInternalData(deriveRows(rows || []));
}

/**
 * Scroll to a specific row by key or index.
 * @param keyOrIndex - Row key (string/number) or row index (number)
 */
function scrollToRow(keyOrIndex: string | number) {
  if (!scrollContainer.value) return;
  const data = displayData.value;
  if (!data.length) return;

  let rowIndex: number;
  if (typeof keyOrIndex === "number" && !Number.isNaN(keyOrIndex)) {
    // Direct index
    rowIndex = keyOrIndex;
  } else {
    // Find by row key
    rowIndex = data.findIndex((row) => getRowKey(row) === keyOrIndex);
    if (rowIndex < 0) return;
  }

  // Bounds check
  if (rowIndex < 0 || rowIndex >= data.length) return;

  // ⚠️ 不能用 `rowIndex × rowHeight`：变高行模式下每行高度不同，必须问虚拟滚动模块
  //    要**前缀和**里的真实偏移（非自适应模式下它内部就是 `index × rowHeight`，行为不变）。
  scrollContainer.value.scrollTop = virtualCtx.getRowOffset(rowIndex);
}

/**
 * 读取当前筛选状态（按列 key 索引）。
 *
 * 抽成具名函数，是为了让扁平方法 `getFilterStates` 与分组成员 `filters.getStates`
 * 成为**同一个函数引用**。否则两处各写一个箭头函数，`t.getFilterStates !== t.filters.getStates`，
 * 「分组指向同一实现」就成了空话，测试也无法用引用相等把它钉死。
 */
function getFilterStates(): Record<string, FilterState> {
  return filterStates.value;
}

/**
 * 只读展开集 —— 与 `expandAll()` / `collapseAll()` 配对（只读、不改）。
 *
 * ⚠️ 必须是**具名常量**：`defineExpose` 的扁平入口与 `tree` 分组入口要引用**同一函数**，
 *    否则 `t.getTreeExpandedKeys !== t.tree.getExpandedKeys`，「分组指向同一实现」就成了空话。
 * 返回**副本**：外部拿到数组后 `push` 不会污染内部展开集。
 */
const getTreeExpandedKeys = (): Array<string | number> => [...treeCtx.expandedKeys.value];

defineExpose({
  exportToCSV,
  exportToExcel,
  exportToJSON,
  clearAllFilters,
  resetFilter,
  recoverFilter,
  getActiveFilterCount,
  getFilterStates,
  // Selection methods
  clearSelection: selectionCtx.clearSelection,
  getSelectedRows: selectionCtx.getSelectedRows,
  setSelection: selectionCtx.setSelection,
  clearRadio: selectionCtx.clearRadio,
  setRadioValue: selectionCtx.setRadioValue,
  // Phase 3: Tree
  expandAll: treeCtx.expandAll,
  collapseAll: treeCtx.collapseAll,
  toggleExpandRow: treeCtx.toggleExpand,
  // 只读展开集（与 expandAll / collapseAll 配对）—— 与 tree.getExpandedKeys 同一引用
  getTreeExpandedKeys,
  // Phase 3: Validation
  validateAll: validationCtx.validateAll,
  validateRow: validationCtx.validateRow,
  validateCell: validationCtx.validateCell,
  getCellErrors: validationCtx.getCellErrors,
  hasCellError: validationCtx.hasCellError,
  clearErrors: validationCtx.clearErrors,
  // Phase 3: Column custom
  toggleColumn: customCtx.toggleColumn,
  showAllColumns: customCtx.showAllColumns,
  resetColumns: customCtx.resetColumns,
  isColumnVisible: customCtx.isColumnVisible,
  // Phase 3: Import
  pickAndImport: importCtx.pickAndImport,
  importFromString: importCtx.importFromString,
  // Phase 3: Keyboard
  focusCell: keyboardCtx.focusCell,
  startEdit: keyboardCtx.startEdit,
  clearFocus: keyboardCtx.clearFocus,
  // Sort
  sortBy: sortCtx.sortBy,
  clearSort: sortCtx.clearSort,
  // Scroll
  scrollToRow,
  // Edit
  getEditRecords,
  getModifiedRecords,
  getInsertedRows,
  clearModifiedCells,
  startRowEdit,
  cancelRowEdit,
  saveRowEdit,
  markInserted,
  // Data access
  getData,
  getDisplayData,
  setData,
  // Proxy
  loadData: proxyLoadData,
  // Zoom
  toggleZoom,
  isZoomed,

  // ==========================================================================
  // 分组视图 —— 与上面 48 个扁平方法**指向同一批实现**（`t.selection.clear === t.clearSelection`），
  // 仅为按域发现 API 而追加。扁平方法全部保留，不做任何移除或改名。
  // 每个成员都能在扁平清单里找到对应项，由 `tests/table-expose-groups.test.ts` 钉死。
  // ==========================================================================
  selection: {
    clear: selectionCtx.clearSelection,
    getRows: selectionCtx.getSelectedRows,
    set: selectionCtx.setSelection,
    clearRadio: selectionCtx.clearRadio,
    setRadioValue: selectionCtx.setRadioValue,
  },
  edit: {
    getRecords: getEditRecords,
    getModified: getModifiedRecords,
    getInserted: getInsertedRows,
    clearModified: clearModifiedCells,
    startRow: startRowEdit,
    cancelRow: cancelRowEdit,
    saveRow: saveRowEdit,
    markInserted,
  },
  // ⚠️ 分组名不得与任何 prop 同名：`data` / `columns` 已被 prop 占用，
  // 同名会让实例类型变成 `TableRow[] & {...}` 这种交集 —— 消费者写 `t.data.map()` 能编译、运行时报错。
  rows: {
    get: getData,
    getDisplay: getDisplayData,
    set: setData,
    reload: proxyLoadData,
  },
  cols: {
    toggle: customCtx.toggleColumn,
    showAll: customCtx.showAllColumns,
    reset: customCtx.resetColumns,
    isVisible: customCtx.isColumnVisible,
  },
  sort: {
    by: sortCtx.sortBy,
    clear: sortCtx.clearSort,
  },
  /** 筛选域：`clear` / `reset` / `recover` / `activeCount` / `getStates` */
  filters: {
    clear: clearAllFilters,
    reset: resetFilter,
    recover: recoverFilter,
    activeCount: getActiveFilterCount,
    getStates: getFilterStates,
  },
  tree: {
    expandAll: treeCtx.expandAll,
    collapseAll: treeCtx.collapseAll,
    toggle: treeCtx.toggleExpand,
    getExpandedKeys: getTreeExpandedKeys,
  },
  validation: {
    all: validationCtx.validateAll,
    row: validationCtx.validateRow,
    cell: validationCtx.validateCell,
    getErrors: validationCtx.getCellErrors,
    hasError: validationCtx.hasCellError,
    clear: validationCtx.clearErrors,
  },
  keyboard: {
    focusCell: keyboardCtx.focusCell,
    startEdit: keyboardCtx.startEdit,
    clearFocus: keyboardCtx.clearFocus,
  },
  export: {
    csv: exportToCSV,
    excel: exportToExcel,
    json: exportToJSON,
  },
  import: {
    pick: importCtx.pickAndImport,
    fromString: importCtx.importFromString,
  },
  view: {
    scrollToRow,
    toggleZoom,
  },
});
</script>
