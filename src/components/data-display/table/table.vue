<template>
  <div
    :class="tableClasses"
    role="table"
    :aria-busy="loading ? 'true' : undefined"
    :aria-label="ariaLabel || t('table.ariaLabel')"
  >
    <!-- State priority: skeleton > loading > empty > data -->
    <!-- Loading overlay (shows only when skeleton is not displayed) -->
    <div v-if="combinedLoading && !skeleton" :class="e('loading')">
      <YdSpin :size="32" :tip="loadingText || t('table.loading')" />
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
              :class="e('skeleton-cell')"
              :style="col.width ? { width: col.width, minWidth: col.width } : {}"
            >
              <div :class="e('skeleton-title')" />
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="rowIndex in skeletonRows || 5"
            :key="rowIndex"
            :class="[
              e('skeleton-row'),
              { [e('skeleton-row--stripe')]: stripe && rowIndex % 2 === 1 },
            ]"
          >
            <td v-for="(_col, colIndex) in leafColumns" :key="colIndex" :class="e('skeleton-cell')">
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
        ...(virtualScroll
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
      <template v-if="virtualScroll">
        <div :class="e('virtual-container')" :style="{ height: `${totalHeight}px` }">
          <YdTableHeader
            v-bind="headerProps"
            @sort="handleSort"
            @toggle-expand-all="toggleExpandAll"
            @toggle-filter="toggleFilterDropdown"
            @apply-filter="handleApplyFilter"
            @clear-filter="handleClearFilter"
            @select-all="selectAllValues"
            @clear-select="clearSelectValues"
            @toggle-select="toggleSelectValue"
            @update-filter-operator="handleUpdateFilterOperator"
            @update-filter-value="handleUpdateFilterValue"
            @update-filter-min="handleUpdateFilterMin"
            @update-filter-max="handleUpdateFilterMax"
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
            v-bind="bodyProps"
            @row-click="handleRowClick"
            @cell-click="handleCellClick"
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
          </YdTableBody>
          <!-- Virtual mode summary row (fixed, outside virtual scroll) -->
          <div
            v-if="showSummary && summaryCells.length"
            :class="e('summary-row')"
            aria-rowindex="summary"
          >
            <div
              v-for="(col, idx) in leafColumns"
              :key="col.key"
              :class="e('summary-cell')"
              :style="[
                { width: col.width ? col.width + 'px' : undefined },
                col.align ? { textAlign: col.align } : {},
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
                <div
                  v-for="col in leafColumns"
                  :key="col.key"
                  :class="[e('footer-cell'), col.align && e(`footer-cell--${col.align}`)]"
                  :style="col.width ? { width: col.width, minWidth: col.width } : {}"
                >
                  {{ row[col.key] }}
                </div>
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
            @select-all="selectAllValues"
            @clear-select="clearSelectValues"
            @toggle-select="toggleSelectValue"
            @update-filter-operator="handleUpdateFilterOperator"
            @update-filter-value="handleUpdateFilterValue"
            @update-filter-min="handleUpdateFilterMin"
            @update-filter-max="handleUpdateFilterMax"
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
            v-bind="bodyProps"
            @row-click="handleRowClick"
            @cell-click="handleCellClick"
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
          </YdTableBody>
          <!-- Normal mode summary row -->
          <tfoot v-if="showSummary && summaryCells.length" :class="e('summary-row')">
            <tr>
              <td
                v-for="(col, idx) in leafColumns"
                :key="col.key"
                :class="e('summary-cell')"
                :style="col.align ? { textAlign: col.align } : {}"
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
                <td
                  v-for="col in leafColumns"
                  :key="col.key"
                  :class="[e('footer-cell'), col.align && e(`footer-cell--${col.align}`)]"
                  :style="col.width ? { width: col.width, minWidth: col.width } : {}"
                >
                  {{ row[col.key] }}
                </td>
              </tr>
            </slot>
          </tfoot>
        </table>
      </template>

      <!-- Empty state: centered outside table/virtual-container -->
      <div v-if="displayData.length === 0 && !loading" :class="e('empty')">
        <slot name="empty">
          <YdEmpty :description="emptyText || t('table.empty')" />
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
      :total="total"
      :current-page="currentPage"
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
          :class="[e('context-menu'), props.size && e(`context-menu--${props.size}`)]"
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
  </div>
</template>

<script setup lang="ts">
import "./table.css";
import { computed, ref, shallowRef, watch, toRaw, onMounted, onUnmounted } from "vue";
import { cn } from "../../../utils";
import { t } from "../../../locales";
import { onEvent } from "../../../utils/event-registry";
import { useTableFilter } from "../../../composables/use-table-filter";
import { useTableSort } from "../../../composables/use-table-sort";
import { useTableVirtual } from "../../../composables/use-table-virtual";
import type { FilterState } from "../../../composables/use-table-filter";
import { useTableTooltip } from "../../../composables/use-table-tooltip";
import { useTableColumnResize } from "../../../composables/use-table-column-resize";
import { useTableFixed } from "../../../composables/use-table-fixed";
import { useTableExport } from "../../../composables/use-table-export";
import { useTableSelection } from "../../../composables/use-table-selection";
import { useTableTree } from "../../../composables/use-table-tree";
import { useTableValidation } from "../../../composables/use-table-validation";
import { useTableCustom } from "../../../composables/use-table-custom";
import { useTableImport } from "../../../composables/use-table-import";
import { useTableKeyboard } from "../../../composables/use-table-keyboard";
import { useTableClipboard } from "../../../composables/use-table-clipboard";
import { useTableContextMenu } from "../../../composables/use-table-context-menu";
import { useTableDataPipeline } from "../../../composables/use-table-data-pipeline";
import { useTableCellEditing } from "../../../composables/use-table-cell-editing";
import { useTableExpand } from "../../../composables/use-table-expand";
import { useTableFilterHandlers } from "../../../composables/use-table-filter-handlers";
import { useTableRowHandlers } from "../../../composables/use-table-row-handlers";
import { useTableSelectionHandlers } from "../../../composables/use-table-selection-handlers";
import { useTableSubComponentProps } from "../../../composables/use-table-sub-component-props";
import { useTableProxy } from "../../../composables/use-table-proxy";
import { getLeafColumns, type ToolbarButton } from "./types";
import { useTableSummary } from "./use-table-summary";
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
  SpanMethodFunction,
  TreeConfig,
  EditRules,
  CustomConfig,
  ImportOptions,
  KeyboardConfig,
  HeaderClassNameFunction,
  RowStyleFunction,
  HeaderStyleFunction,
  RowDragConfig,
  ProxyConfig,
  ToolbarConfig,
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
  virtualScroll?: boolean;
  rowHeight?: number;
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
  /** 受控模式：已选中的行 key 列表 */
  selectedKeys?: (string | number)[];
  /** 受控模式：单选框选中的行 key */
  radioValue?: string | number | null;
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
  /** 单元格编辑配置 */
  editConfig?: EditConfig;
  /** 右键菜单配置 */
  menuConfig?: MenuConfig;
  /** 默认排序配置 */
  defaultSort?: DefaultSort;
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
  virtualScroll: false,
  rowHeight: 48,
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
  selectedKeys: undefined,
  radioValue: undefined,
  formatter: undefined,
  rowClassName: undefined,
  cellClassName: undefined,
  size: "medium",
  footerData: undefined,
  spanMethod: undefined,
  editConfig: undefined,
  menuConfig: undefined,
  defaultSort: undefined,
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

watch(
  resolvedData,
  (val) => {
    internalData.value = (val || []).map((row) => Object.assign({}, toRaw(row)));
  },
  { immediate: true, deep: false },
);

const leafColumns = computed(() => getLeafColumns(props.columns));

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
  for (const col of props.columns ?? []) {
    names.add(col.slots?.default ?? String(col.key));
    if (col.slots?.header) names.add(col.slots.header);
    names.add(`header-${col.key}`);
    if (col.slots?.edit) names.add(col.slots.edit);
    names.add(`edit-${col.key}`);
  }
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
    getCurrentPage: () => currentPage,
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
  e,
});

const {
  handleClearAllFilters: clearAllFilters,
  handleApplyFilter,
  handleClearFilter,
  handleUpdateFilterOperator,
  handleUpdateFilterValue,
  handleUpdateFilterMin,
  handleUpdateFilterMax,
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
  useTableTooltip(props.showOverflowTooltip);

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
} = useTableColumnResize(() => props.columns, emit);

const { exportToCSV, exportToExcel, exportToJSON } = useTableExport({
  columns: () => props.columns,
  data: () => displayData.value,
  filename: props.exportFilename,
});

const { getVirtualCellStyle, getNormalCellStyle } = useTableFixed(
  () => props.columns,
  getColumnWidth,
);

const sortCtx = useTableSort(
  () => internalData.value,
  () => props.remote,
  emit as import("../../../composables/use-table-sort").TableSortEmit,
  () => props.columns,
);

const { handleSort } = sortCtx;

const virtualCtx = useTableVirtual(
  () => props.virtualScroll,
  () => props.rowHeight,
  () => props.overscan,
  () => displayData.value,
  () => props.remote,
  () => props.loadMore,
  emit,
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
    checkboxConfig: undefined, // Will be passed via column config
    radioConfig: undefined,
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
const treeCtx = useTableTree(
  computed(() => displayData.value),
  treeConfigRef,
);

// Validation
const validationCtx = useTableValidation(
  computed(() => displayData.value),
  editRulesRef,
);

// Column custom visibility
const customCtx = useTableCustom(
  computed(() => props.columns),
  customConfigRef,
);

// Import
const importCtx = useTableImport(importOptionsRef);

// Cell editing
const editCtx = useTableCellEditing(
  {
    getInternalData: () => internalData.value,
    setInternalData: (rows) => {
      internalData.value = rows as import("../../../types").TableRow[];
    },
    rowKey: props.rowKey || "__key",
    getDisplayData: () => displayData.value,
    getLeafColumns: () => leafColumns.value,
    editConfig: props.editConfig,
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

function getRowKey(row: TableRow): string | number {
  const key = row[props.rowKey!];
  if (key !== undefined && key !== null) return key as string | number;
  // Fallback: use data index with prefix to avoid all rows sharing undefined key
  const idx = internalData.value.indexOf(row);
  return `__row_${idx}`;
}

const tableClasses = computed(() =>
  cn(
    "yd-table-wrapper",
    props.bordered && "yd-table-wrapper--bordered",
    props.size && `yd-table-wrapper--${props.size}`,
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
    remoteTotal: effectiveRemoteTotal.value,
    externalCurrentPage:
      props.currentPage !== undefined ? computed(() => props.currentPage!) : undefined,
    externalPageSize:
      props.currentPageSize !== undefined ? computed(() => props.currentPageSize!) : undefined,
  },
  emit as (e: "update:currentPage", page: number) => void,
  emit as (e: "update:currentPageSize", size: number) => void,
);

const {
  filteredData: _filteredData,
  total,
  totalPages: _totalPages,
  displayData,
  currentPage,
  localPageSize,
  handlePageChange,
  handlePageSizeChange,
} = dataCtx;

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
  currentPage,
  localPageSize,
  sortStates: sortCtx.sortStates,
  filterStates: computed(() => filterStates.value),
  setData: (rows) => {
    internalData.value = rows;
  },
  setTotal: (newTotal) => {
    proxyTotal.value = newTotal;
  },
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
    expandable: props.expandable,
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
    setInternalData: (rows) => {
      internalData.value = rows as import("../../../types").TableRow[];
    },
    editingCell,
    editConfig: props.editConfig,
    rowDrag: props.rowDrag,
    handleEditSave,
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

// Selection event handlers
const selectionHandlersCtx = useTableSelectionHandlers(
  { selectionCtx },
  emit as {
    (e: "select-all", checked: boolean): void;
    (e: "selection-change", keys: (string | number)[]): void;
    (e: "radio-change", key: string | number | null): void;
  },
);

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
  // Props (already reactive in Vue 3)
  columns: props.columns,
  virtualScroll: props.virtualScroll,
  stickyHeader: props.stickyHeader,
  expandable: props.expandable,
  hover: props.hover,
  stripe: props.stripe,
  rowHeight: props.rowHeight,
  showOverflowTooltip: props.showOverflowTooltip,
  globalFormatter: props.formatter,
  rowClassName: props.rowClassName,
  cellClassName: props.cellClassName,
  rowStyle: props.rowStyle,
  headerClassName: props.headerClassName,
  headerStyle: props.headerStyle,
  headerHeight: props.headerHeight,
  cellHeight: props.cellHeight,
  seqColumn: props.seqColumn,
  checkboxColumn: props.checkboxColumn,
  radioColumn: props.radioColumn,
  footerData: props.footerData,
  spanMethod: props.spanMethod,
  editConfig: props.editConfig,
  editRules: props.editRules,
  treeConfig: props.treeConfig,
  customConfig: props.customConfig,
  keyboardConfig: props.keyboardConfig,
  rowDrag: props.rowDrag,
  size: props.size,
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
  getTreeFlatData: () => treeCtx.flatData.value,
  treeGetIndent: treeCtx.getIndent,
  treeToggleExpand: treeCtx.toggleExpand,
  getTreeExpandedKeys: () => treeCtx.expandedKeys.value,
  // Validation
  getCellErrors: validationCtx.getCellErrors,
  hasCellError: validationCtx.hasCellError,
  getCellErrorMessage: validationCtx.getCellErrorMessage,
  // Custom
  isColumnVisible: customCtx.isColumnVisible,
  // Keyboard
  getFocusedCell: () => keyboardCtx.focusedCell.value,
  getEditingCellState: () => editingCell.value,
  keyboardHandleKeydown: keyboardCtx.handleKeydown,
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

function getEditRecords() {
  return {
    editingCell: editingCell.value,
  };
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

  const rowHeight = props.rowHeight || 48;
  const targetScrollTop = rowIndex * rowHeight;
  scrollContainer.value.scrollTop = targetScrollTop;
}

defineExpose({
  exportToCSV,
  exportToExcel,
  exportToJSON,
  clearAllFilters,
  getActiveFilterCount,
  getFilterStates: () => filterStates.value,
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
  clearModifiedCells,
  startRowEdit,
  cancelRowEdit,
  saveRowEdit,
  markInserted,
  // Proxy
  loadData: proxyLoadData,
  // Zoom
  toggleZoom,
  isZoomed,
});
</script>
