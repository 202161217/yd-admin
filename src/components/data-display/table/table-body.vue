<template>
  <!-- Virtual scroll mode: div-based rows -->
  <template v-if="virtualScroll">
    <div :class="e('virtual-container')" :style="{ height: `${totalHeight}px` }">
      <template v-for="(row, index) in visibleRows" :key="row.__virtualIndex">
        <div
          role="row"
          :class="[
            e('tr'),
            {
              [e('tr--hover')]: hover,
              [e('tr--stripe')]: stripe && (startIndex + index) % 2 === 1,
              [e('tr--drag-over')]: rowDrag?.enabled && dragOverRowKey === getRowKeyStr(row),
            },
            getRowClassName(row, startIndex + index),
          ]"
          :draggable="rowDrag?.enabled ? 'true' : undefined"
          :style="{
            position: 'absolute',
            top: `${(startIndex + index) * rowHeight}px`,
            height: `${rowHeight}px`,
            width: '100%',
            display: 'flex',
          }"
          @click="emitRowClick(row)"
          @contextmenu.prevent="emitContextMenu($event, row, undefined, startIndex + index)"
          @dragstart="handleRowDragStart($event, row)"
          @dragover="handleRowDragOver($event, row)"
          @dragleave="handleRowDragLeave"
          @drop="handleRowDrop($event, row)"
          @dragend="handleRowDragEnd"
        >
          <div
            v-if="seqColumn"
            role="cell"
            :class="e('td')"
            :style="{
              width: '60px',
              flexShrink: 0,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              ...cellHeightStyle,
            }"
          >
            {{ (startIndex || 0) + index + 1 }}
          </div>
          <div
            v-if="rowDrag?.enabled"
            role="cell"
            :class="[e('td'), e('td--drag-handle')]"
            :style="{
              width: '40px',
              flexShrink: 0,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              cursor: 'grab',
              ...cellHeightStyle,
            }"
          >
            <slot name="row-drag-handle" :row="row" :row-index="startIndex + index">
              <YdIcon name="menu" :size="14" />
            </slot>
          </div>
          <div
            v-if="checkboxColumn"
            role="cell"
            :class="e('td')"
            :style="{
              width: '50px',
              flexShrink: 0,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              ...cellHeightStyle,
            }"
          >
            <input
              type="checkbox"
              :checked="isRowSelected ? isRowSelected(row) : false"
              :disabled="isRowDisabled ? isRowDisabled(row) : false"
              @change="$emit('toggle-row-selection', row)"
            />
          </div>
          <div
            v-if="radioColumn"
            role="cell"
            :class="e('td')"
            :style="{
              width: '50px',
              flexShrink: 0,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              ...cellHeightStyle,
            }"
          >
            <input
              type="radio"
              :checked="isRowRadioSelected ? isRowRadioSelected(row) : false"
              :disabled="isRowRadioDisabled ? isRowRadioDisabled(row) : false"
              @change="$emit('toggle-radio', row)"
            />
          </div>
          <div
            v-if="expandable"
            role="cell"
            :class="e('td')"
            :style="{
              width: '40px',
              flexShrink: 0,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              ...cellHeightStyle,
            }"
          >
            <span
              :class="[
                e('expand-icon'),
                { [e('expand-icon--expanded')]: isExpanded(startIndex + index, row) },
              ]"
              style="display: inline-flex; align-items: center; justify-content: center"
              @click.stop="emitToggleExpand(startIndex + index)"
            >
              <YdIcon name="expand-right" :size="14" />
            </span>
          </div>
          <div
            v-for="col in visibleColumns"
            :key="col.key"
            role="cell"
            :class="[
              e('td'),
              col.align && e(`td--${col.align}`),
              col.fixed && e(`td--fixed-${col.fixed}`),
              shouldShowTooltip(col) && e('td--ellipsis'),
              getCellClassName(row, col, startIndex + index),
              // Validation error
              validationHasError?.(startIndex + index, col.key) && e('td--error'),
              // Keyboard focus
              focusedCell &&
                focusedCell.rowIndex === startIndex + index &&
                focusedCell.columnKey === col.key &&
                e('td--focused'),
            ]"
            :style="{ ...getCellStyle(col), ...cellHeightStyle }"
            :title="
              shouldShowTooltip(col)
                ? undefined
                : String(formatCellValue(row[col.key], row, col) ?? '')
            "
            @mouseenter="
              shouldShowTooltip(col)
                ? emitCellEnter($event, String(formatCellValue(row[col.key], row, col) ?? ''))
                : undefined
            "
            @mouseleave="shouldShowTooltip(col) ? emitCellLeave() : undefined"
            @click.stop="emitCellClick(row, col, startIndex + index)"
            @dblclick.stop="emitCellDblClick(row, col, startIndex + index)"
            @contextmenu.prevent.stop="emitContextMenu($event, row, col, startIndex + index)"
          >
            <slot
              name="default"
              :row="row"
              :column="col"
              :index="startIndex + index"
              :size="props.size || 'medium'"
            >
              <slot
                :name="col.slots?.default || col.key"
                :row="row"
                :column="col"
                :index="startIndex + index"
                :size="props.size || 'medium'"
              >
                <slot
                  name="custom-cell"
                  :row="row"
                  :column="col"
                  :row-index="startIndex + index"
                  :value="row[col.key]"
                >
                  <CellRenderer
                    v-if="typeof col.renderCell === 'function'"
                    :render-fn="col.renderCell"
                    :row="row"
                    :col="col"
                    :row-index="startIndex + index"
                  />
                  <template v-else>
                    {{ formatCellValue(row[col.key], row, col) }}
                  </template>
                </slot>
              </slot>
            </slot>
          </div>
        </div>
        <div
          v-if="expandable && isExpanded(startIndex + index, row)"
          :class="e('expand-row')"
          :style="{
            position: 'absolute',
            top: `${(startIndex + index) * rowHeight + rowHeight}px`,
            width: '100%',
          }"
        >
          <div :colspan="columns.length + 1" :class="e('expand-cell')">
            <!-- Lazy render: only render when row is in visible buffer -->
            <template v-if="isExpandContentVisible(startIndex + index)">
              <slot name="expand" :row="row" :index="startIndex + index" />
            </template>
            <template v-else>
              <!-- Placeholder to maintain layout -->
              <div :style="{ minHeight: '100px' }" />
            </template>
          </div>
        </div>
      </template>
    </div>
  </template>
  <!-- Normal mode: tbody rows -->
  <template v-else>
    <tbody>
      <tr
        v-for="(row, rowIndex) in data"
        :key="getRowKeyStr(row)"
        :class="[
          e('tr'),
          {
            [e('tr--hover')]: hover,
            [e('tr--stripe')]: stripe && rowIndex % 2 === 1,
            [e('tr--drag-over')]: rowDrag?.enabled && dragOverRowKey === getRowKeyStr(row),
          },
          getRowClassName(row, rowIndex),
        ]"
        :draggable="rowDrag?.enabled ? 'true' : undefined"
        :style="getRowInlineStyle(row, rowIndex)"
        @click="emitRowClick(row)"
        @contextmenu.prevent="emitContextMenu($event, row, undefined, rowIndex)"
        @dragstart="handleRowDragStart($event, row)"
        @dragover="handleRowDragOver($event, row)"
        @dragleave="handleRowDragLeave"
        @drop="handleRowDrop($event, row)"
        @dragend="handleRowDragEnd"
      >
        <td
          v-if="seqColumn"
          :class="e('td')"
          :style="cellHeightStyle"
          style="width: 60px; text-align: center"
        >
          {{ (startIndex || 0) + rowIndex + 1 }}
        </td>
        <td
          v-if="rowDrag?.enabled"
          :class="[e('td'), e('td--drag-handle')]"
          :style="{ ...cellHeightStyle, width: '40px', textAlign: 'center', cursor: 'grab' }"
        >
          <slot name="row-drag-handle" :row="row" :row-index="rowIndex">
            <YdIcon name="menu" :size="14" />
          </slot>
        </td>
        <td
          v-if="checkboxColumn"
          :class="e('td')"
          :style="{ ...cellHeightStyle, width: '50px', textAlign: 'center' }"
        >
          <input
            type="checkbox"
            :checked="isRowSelected ? isRowSelected(row) : false"
            :disabled="isRowDisabled ? isRowDisabled(row) : false"
            @change="$emit('toggle-row-selection', row)"
          />
        </td>
        <td
          v-if="radioColumn"
          :class="e('td')"
          :style="{ ...cellHeightStyle, width: '50px', textAlign: 'center' }"
        >
          <input
            type="radio"
            :checked="isRowRadioSelected ? isRowRadioSelected(row) : false"
            :disabled="isRowRadioDisabled ? isRowRadioDisabled(row) : false"
            @change="$emit('toggle-radio', row)"
          />
        </td>
        <td
          v-if="expandable"
          :class="e('td')"
          :style="{ ...cellHeightStyle, width: '40px', textAlign: 'center' }"
        >
          <span
            :class="[e('expand-icon'), { [e('expand-icon--expanded')]: isExpanded(rowIndex, row) }]"
            style="display: inline-flex; align-items: center; justify-content: center"
            @click.stop="emitToggleExpand(rowIndex)"
          >
            <YdIcon name="expand-right" :size="14" />
          </span>
        </td>
        <template v-for="(col, colIndex) in visibleColumns" :key="col.key">
          <td
            v-if="!isCellHidden(row, col, rowIndex, visibleColIndex(colIndex))"
            :class="[
              e('td'),
              col.align && e(`td--${col.align}`),
              col.fixed && e(`td--fixed-${col.fixed}`),
              shouldShowTooltip(col) && e('td--ellipsis'),
              getCellClassName(row, col, rowIndex),
              // Validation error
              validationHasError?.(rowIndex, col.key) && e('td--error'),
              // Keyboard focus
              focusedCell &&
                focusedCell.rowIndex === rowIndex &&
                focusedCell.columnKey === col.key &&
                e('td--focused'),
              // Modified cell highlight
              isCellModified(row, col) && e('td--modified'),
              // Inserted row highlight
              //
              // ⚠️ 只拦**渲染**，不动数据：`insertedRows` 同时是 `getInsertedRows()` /
              //    `getEditRecords()` 的数据源，把标记本身关掉会连带让公开 API 返回空。
              //    （`showUpdateStatus` 走的是另一条路 —— 它拦在「记录」那一步，两者不对称，
              //     但那边改行为属于破坏性变更，不在本次范围。）
              isRowInserted(row) &&
                props.editConfig?.showInsertStatus !== false &&
                e('td--inserted'),
            ]"
            :style="{
              ...cellHeightStyle,
              ...getCellStyle(col),
              ...(cachedSpan(row, col, rowIndex, visibleColIndex(colIndex)).rowspan > 1
                ? { verticalAlign: 'middle' }
                : {}),
            }"
            :rowspan="
              cachedSpan(row, col, rowIndex, visibleColIndex(colIndex)).rowspan || undefined
            "
            :colspan="
              cachedSpan(row, col, rowIndex, visibleColIndex(colIndex)).colspan || undefined
            "
            :title="
              shouldShowTooltip(col)
                ? undefined
                : String(formatCellValue(row[col.key], row, col) ?? '')
            "
            @mouseenter="
              shouldShowTooltip(col)
                ? emitCellEnter($event, String(formatCellValue(row[col.key], row, col) ?? ''))
                : undefined
            "
            @mouseleave="shouldShowTooltip(col) ? emitCellLeave() : undefined"
            @click.stop="emitCellClick(row, col, rowIndex)"
            @dblclick.stop="emitCellDblClick(row, col, rowIndex)"
            @contextmenu.prevent.stop="emitContextMenu($event, row, col, rowIndex)"
          >
            <!-- Tree mode: indent + toggle -->
            <template v-if="treeConfig && col.key === treeConfigDisplayKey">
              <span
                class="yd-table__tree-indent"
                :style="{
                  width: `${((row._treeLevel as number) || 0) * ((treeConfig.indent as number) || 20)}px`,
                }"
              />
              <span
                :class="[
                  'yd-table__tree-toggle',
                  row._treeExpanded && 'yd-table__tree-toggle--expanded',
                  row._treeIsLeaf && 'yd-table__tree-toggle--leaf',
                ]"
                @click.stop="treeToggleExpand?.(row)"
              >
                <YdIcon
                  :name="treeConfig.expandIcon || 'expand-right'"
                  :size="treeConfig.expandIconSize || 14"
                />
              </span>
            </template>
            <slot
              name="default"
              :row="row"
              :column="col"
              :index="rowIndex"
              :size="props.size || 'medium'"
            >
              <slot
                :name="col.slots?.default || col.key"
                :row="row"
                :column="col"
                :index="rowIndex"
                :size="props.size || 'medium'"
              >
                <!-- Inline editor -->
                <template v-if="isCellEditing(rowIndex, col.key) && col.editor">
                  <slot
                    :name="col.slots?.edit || `edit-${col.key}`"
                    :row="row"
                    :column="col"
                    :value="row[col.key]"
                    :index="rowIndex"
                  >
                    <input
                      v-if="col.editor === 'input' || col.editor === 'number'"
                      :ref="
                        (el) => {
                          if (el) editorRef = el as HTMLInputElement;
                        }
                      "
                      :type="col.editor === 'number' ? 'number' : 'text'"
                      :value="getEditorValue(rowIndex, col)"
                      :placeholder="col.editorOptions?.placeholder"
                      :disabled="col.editorOptions?.disabled"
                      class="yd-table__editor-input"
                      @mousedown.stop
                      @click.stop
                      @input="handleEditorInput($event, col, rowIndex)"
                      @blur="handleEditorBlur(col, rowIndex)"
                      @keydown="handleEditorKeydown($event, col, rowIndex)"
                    />
                    <select
                      v-else-if="col.editor === 'select'"
                      :ref="
                        (el) => {
                          if (el) editorRef = el as HTMLSelectElement;
                        }
                      "
                      :value="getEditorValue(rowIndex, col)"
                      :disabled="col.editorOptions?.disabled"
                      class="yd-table__editor-select"
                      @mousedown.stop
                      @click.stop
                      @change="handleSelectChange($event, col, rowIndex)"
                      @blur="handleEditorBlur(col, rowIndex)"
                      @keydown="handleEditorKeydown($event, col, rowIndex)"
                    >
                      <option
                        v-for="opt in col.editorOptions?.options"
                        :key="opt.value"
                        :value="opt.value"
                      >
                        {{ opt.label }}
                      </option>
                    </select>
                    <input
                      v-else-if="col.editor === 'date'"
                      :ref="
                        (el) => {
                          if (el) editorRef = el as HTMLInputElement;
                        }
                      "
                      type="date"
                      :value="getEditorValue(rowIndex, col)"
                      :placeholder="col.editorOptions?.placeholder"
                      :disabled="col.editorOptions?.disabled"
                      class="yd-table__editor-input"
                      @mousedown.stop
                      @click.stop
                      @input="handleEditorInput($event, col, rowIndex)"
                      @blur="handleEditorBlur(col, rowIndex)"
                      @keydown="handleEditorKeydown($event, col, rowIndex)"
                    />
                    <textarea
                      v-else-if="col.editor === 'textarea'"
                      :ref="
                        (el) => {
                          if (el) editorRef = el as HTMLTextAreaElement;
                        }
                      "
                      :value="getEditorValue(rowIndex, col)"
                      :placeholder="col.editorOptions?.placeholder"
                      :disabled="col.editorOptions?.disabled"
                      class="yd-table__editor-textarea"
                      @mousedown.stop
                      @click.stop
                      @input="handleEditorInput($event, col, rowIndex)"
                      @blur="handleEditorBlur(col, rowIndex)"
                      @keydown="handleEditorKeydown($event, col, rowIndex)"
                    />
                  </slot>
                </template>
                <!-- Normal display (not editing) -->
                <template v-else>
                  <slot
                    name="custom-cell"
                    :row="row"
                    :column="col"
                    :row-index="rowIndex"
                    :value="row[col.key]"
                  >
                    <CellRenderer
                      v-if="typeof col.renderCell === 'function'"
                      :render-fn="col.renderCell"
                      :row="row"
                      :col="col"
                      :row-index="rowIndex"
                    />
                    <template v-else>
                      <!-- Validation error tooltip -->
                      <template v-if="validationHasError?.(rowIndex, col.key)">
                        <span class="yd-table__error-tip">{{
                          validationErrorMessage?.(rowIndex, col.key)
                        }}</span>
                      </template>
                      {{ formatCellValue(row[col.key], row, col) }}
                    </template>
                  </slot>
                </template>
              </slot>
            </slot>
          </td>
        </template>
      </tr>
    </tbody>
  </template>
</template>

<script setup lang="ts">
import "./table-body.css";
import type {
  Column,
  FormatterFunction,
  RowClassNameFunction,
  CellClassNameFunction,
  RowStyleFunction,
  FooterData,
  SpanMethodFunction,
  TreeConfig,
  EditConfig,
  EditRules,
  ValidationError,
  CustomConfig,
  KeyboardConfig,
  RowDragConfig,
  TableSize,
} from "./types.js";
import type { TableRow } from "../../../types";
import YdIcon from "../../base/icon/icon.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { computed, ref, nextTick, watch, onBeforeUnmount, defineComponent, type VNode } from "vue";

defineOptions({ name: "YdTableBody" });

const CellRenderer = defineComponent({
  props: {
    renderFn: { type: Function, required: true },
    row: { type: Object, required: true },
    col: { type: Object, required: true },
    rowIndex: { type: Number, required: true },
  },
  setup(p) {
    return () =>
      (p.renderFn as (row: TableRow, col: Column, idx: number) => VNode | null)(
        p.row,
        p.col as Column,
        p.rowIndex,
      );
  },
});

const props = defineProps<{
  columns: Column[];
  data: TableRow[];
  hover: boolean;
  stripe: boolean;
  virtualScroll: boolean;
  rowHeight: number;
  startIndex: number;
  totalHeight: number;
  visibleRows: TableRow[];
  expandable: boolean;
  expandedRows: Set<string | number>;
  showOverflowTooltip: boolean;
  getCellStyle: (col: Column) => Record<string, string> | undefined;
  getRowKey: (row: TableRow) => string | number;
  globalFormatter?: FormatterFunction;
  rowClassName?: RowClassNameFunction;
  cellClassName?: CellClassNameFunction;
  rowStyle?: RowStyleFunction;
  insertedRows?: Set<string | number>;
  /** Selection props */
  seqColumn?: boolean;
  checkboxColumn?: boolean;
  radioColumn?: boolean;
  isRowSelected?: (row: TableRow) => boolean;
  isRowRadioSelected?: (row: TableRow) => boolean;
  isRowDisabled?: (row: TableRow) => boolean;
  isRowRadioDisabled?: (row: TableRow) => boolean;
  /** Footer data */
  footerData?: FooterData;
  /** Cell merge method */
  spanMethod?: SpanMethodFunction;
  /** Tree table config */
  treeConfig?: TreeConfig;
  /** Flattened tree data (when treeConfig is enabled) */
  treeData?: TableRow[];
  /** Get tree indent for level */
  treeGetIndent?: (level: number) => number;
  /** Toggle tree node expand */
  treeToggleExpand?: (row: TableRow) => void;
  /** Expanded tree keys */
  treeExpandedKeys?: Set<string | number>;
  /** Edit validation rules */
  editRules?: EditRules;
  /** Get cell validation errors */
  validationErrors?: (rowIndex: number, columnKey: string) => ValidationError[];
  /** Check if cell has validation error */
  validationHasError?: (rowIndex: number, columnKey: string) => boolean;
  /** Get cell validation error message */
  validationErrorMessage?: (rowIndex: number, columnKey: string) => string;
  /** Column custom config */
  customConfig?: CustomConfig;
  /** Check if column is visible */
  isColumnVisible?: (columnKey: string) => boolean;
  /** Keyboard navigation config */
  keyboardConfig?: KeyboardConfig;
  /** Currently focused cell */
  focusedCell?: { rowIndex: number; columnKey: string } | null;
  /** Currently editing cell */
  editingCellState?: { rowIndex: number; columnKey: string } | null;
  /** Cell editing config */
  editConfig?: EditConfig;
  /** Global edit save handler */
  onEditSave?: (row: TableRow, column: Column, newValue: unknown) => void;
  /** Modified cells set */
  modifiedCells?: Set<string>;
  /** Currently editing row */
  editingRow?: { rowIndex: number } | null;
  /** Table size */
  size?: TableSize;
  /** Cell height for body cells */
  cellHeight?: number | string;
  /** Row drag config */
  rowDrag?: RowDragConfig;
  /** Row drag end handler */
  onRowDragEnd?: (params: {
    dragRow: TableRow;
    dropRow: TableRow;
    newIndex: number;
    oldIndex: number;
  }) => void;
}>();
const emit = defineEmits<{
  (e: "row-click", row: TableRow): void;
  (e: "cell-click", row: TableRow, column: Column, index: number): void;
  (e: "cell-dblclick", row: TableRow, column: Column, index: number): void;
  (e: "toggle-expand", index: number): void;
  (e: "cell-enter", event: MouseEvent, content: string): void;
  (e: "cell-leave"): void;
  (e: "toggle-row-selection", row: TableRow): void;
  (e: "toggle-radio", row: TableRow): void;
  (e: "context-menu", event: MouseEvent, row: TableRow, column?: Column, index?: number): void;
  (e: "edit-save", row: TableRow, column: Column, newValue: unknown): void;
  (e: "edit-cancel"): void;
  (
    e: "row-drag-end",
    params: { dragRow: TableRow; dropRow: TableRow; newIndex: number; oldIndex: number },
  ): void;
}>();

const ns = useNamespace("yd-table");
const { e } = ns;

// ---------------------------------------------------------------------------
// Cell height style
// ---------------------------------------------------------------------------

const cellHeightStyle = computed(() => {
  if (props.cellHeight == null) return undefined;
  const h = typeof props.cellHeight === "number" ? `${props.cellHeight}px` : props.cellHeight;
  return { height: h, minHeight: h } as Record<string, string>;
});

// Filter columns by visibility
const visibleColumns = computed(() => {
  if (!props.isColumnVisible) return props.columns;
  return props.columns.filter((col) => props.isColumnVisible!(col.key));
});

// ==================== Expand Content Virtualization ====================
// Buffer zone: render expand content for rows within this many positions of visible range
const EXPAND_BUFFER = 3;

const visibleExpandRange = computed(() => {
  if (!props.virtualScroll) return null;
  const start = Math.max(0, (props.startIndex || 0) - EXPAND_BUFFER);
  const end = (props.startIndex || 0) + (props.visibleRows?.length || 0) + EXPAND_BUFFER;
  return { start, end };
});

function isExpandContentVisible(index: number): boolean {
  // In normal mode, always render
  if (!props.virtualScroll) return true;
  const range = visibleExpandRange.value;
  if (!range) return true;
  return index >= range.start && index <= range.end;
}

// Inline editor logic
//
// ⚠️ 草稿值必须**按单元格**分别保存，不能共用一个 ref：
// 整行编辑（editConfig.mode === 'row'）时同一行会同时挂载多个编辑器，
// 共用 ref 会让整行所有格子显示同一个值（且初始值为空串）。
// 草稿里一律存 **DOM 原样的字符串**，类型还原推迟到提交时（resolveEditorValue），
// 否则 number 输入框在 "1." 这种中间态会被 Number() 提前抹平。
const editorRef = ref<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null>(null);
const editorDrafts = ref<Map<string, string>>(new Map());
const dirtyKeys = new Set<string>();
const blurTimer = ref<ReturnType<typeof setTimeout> | null>(null);

function editorKey(rowIndex: number, columnKey: string): string {
  return `${rowIndex}:${columnKey}`;
}

function clearBlurTimer() {
  if (blurTimer.value) {
    clearTimeout(blurTimer.value);
    blurTimer.value = null;
  }
}

/** 编辑器当前值：优先草稿，否则取行数据的原样字符串（null/undefined → 空串） */
function getEditorValue(rowIndex: number, col: Column): string {
  const draft = editorDrafts.value.get(editorKey(rowIndex, col.key));
  if (draft !== undefined) return draft;
  const value = props.data[rowIndex]?.[col.key];
  return value === undefined || value === null ? "" : String(value);
}

function setEditorValue(rowIndex: number, col: Column, raw: string) {
  editorDrafts.value.set(editorKey(rowIndex, col.key), raw);
  dirtyKeys.add(editorKey(rowIndex, col.key));
}

/**
 * 提交时把编辑器原始字符串还原成数据值。
 * - number：空串 → null（`Number("")` 是 0，直接透传会导致数字列永远清不空）；非法数字 → null
 * - select：DOM 的 `option.value` 永远是字符串，按 editorOptions 反查原始类型
 *   （否则数值型选项会被静默写成字符串，例如 2 → "2"）
 */
function resolveEditorValue(col: Column, raw: string): unknown {
  if (col.editor === "number") {
    if (raw.trim() === "") return null;
    const num = Number(raw);
    return Number.isNaN(num) ? null : num;
  }
  if (col.editor === "select") {
    const hit = col.editorOptions?.options?.find((o) => String(o.value) === raw);
    return hit ? hit.value : raw;
  }
  return raw;
}

/** 提交某格草稿；未输入过则按当前值提交（保留旧的「blur 也抛 edit-save/edit-end」行为） */
function commitEditor(col: Column, rowIndex: number) {
  const row = props.data[rowIndex];
  if (!row) return;
  const k = editorKey(rowIndex, col.key);
  const dirty = dirtyKeys.has(k);
  const raw = dirty ? (editorDrafts.value.get(k) ?? "") : String(row[col.key] ?? "");
  dirtyKeys.delete(k);
  emit("edit-save", row, col, resolveEditorValue(col, raw));
}

/**
 * 把「已输入但尚未提交」的草稿立即落库。
 * 供外部在清除编辑态之前调用（`editConfig.autoClear`），否则这些输入会被静默丢弃。
 * 无待提交内容时是 no-op，因此可以无条件调用。
 */
function commitPendingEdit() {
  const state = props.editingCellState;
  if (!state) return;
  if (!dirtyKeys.has(editorKey(state.rowIndex, state.columnKey))) return;
  const col = props.columns.find((c) => c.key === state.columnKey);
  if (!col) return;
  clearBlurTimer();
  commitEditor(col, state.rowIndex);
}

defineExpose({ commitPendingEdit });

function isCellEditing(rowIndex: number, columnKey: string): boolean {
  if (
    props.editingRow?.rowIndex === rowIndex &&
    props.columns.find((c) => c.key === columnKey)?.editor
  ) {
    return true;
  }
  return (
    props.editingCellState?.rowIndex === rowIndex && props.editingCellState?.columnKey === columnKey
  );
}

function isCellModified(row: TableRow, col: Column): boolean {
  if (!props.modifiedCells || !props.onEditSave) return false;
  return props.modifiedCells.has(`${getRowKeyStr(row)}:${col.key}`);
}

function handleEditorInput(event: Event, col: Column, rowIndex: number) {
  setEditorValue(rowIndex, col, (event.target as HTMLInputElement).value);
}

function handleEditorBlur(col: Column, rowIndex: number) {
  clearBlurTimer();
  if (col.editor === "select" || col.editor === "number") {
    // select 的 change、number 的上下箭头点击都晚于 blur，延迟提交避免被 blur 抢先
    blurTimer.value = setTimeout(() => {
      blurTimer.value = null;
      commitEditor(col, rowIndex);
    }, 200);
  } else {
    commitEditor(col, rowIndex);
  }
}

function handleSelectChange(event: Event, col: Column, rowIndex: number) {
  setEditorValue(rowIndex, col, (event.target as HTMLSelectElement).value);
  clearBlurTimer();
  commitEditor(col, rowIndex);
}

function handleEditorKeydown(event: KeyboardEvent, col: Column, rowIndex: number) {
  if (event.key === "Enter") {
    event.preventDefault();
    clearBlurTimer();
    commitEditor(col, rowIndex);
  } else if (event.key === "Escape") {
    event.preventDefault();
    // Escape = 放弃输入：清掉脏标记，避免随后被当成「待提交草稿」而回写
    dirtyKeys.delete(editorKey(rowIndex, col.key));
    emit("edit-cancel");
  }
}

onBeforeUnmount(clearBlurTimer);

watch(
  () => props.editingCellState,
  (state) => {
    if (!state) return;
    const k = editorKey(state.rowIndex, state.columnKey);
    // 新编辑会话：丢弃上一轮的草稿与脏标记，初始值回到行数据
    editorDrafts.value.delete(k);
    dirtyKeys.delete(k);
    const col = props.columns.find((c) => c.key === state.columnKey);
    const row = props.data[state.rowIndex];
    if (col && row) {
      nextTick(() => {
        const el = editorRef.value;
        if (el) {
          el.focus();
          if ("select" in el) el.select();
        }
      });
    }
  },
);

// Get the column key to display tree indent/toggle (first non-special column)
const treeConfigDisplayKey = computed(() => {
  if (!props.treeConfig) return "";
  const first = props.columns.find((c) => !c.type);
  return first?.key || "";
});

// Map visible column index to original column index (for spanMethod)
function visibleColIndex(visibleIdx: number): number {
  if (!props.isColumnVisible) return visibleIdx;
  let count = 0;
  for (let i = 0; i < props.columns.length; i++) {
    if (props.isColumnVisible(props.columns[i]!.key)) {
      if (count === visibleIdx) return i;
      count++;
    }
  }
  return visibleIdx;
}

function shouldShowTooltip(col: Column): boolean {
  return col.showOverflowTooltip ?? props.showOverflowTooltip;
}

function getRowKeyStr(row: TableRow): string | number {
  return props.getRowKey(row);
}

function isRowInserted(row: TableRow): boolean {
  if (!props.insertedRows) return false;
  return props.insertedRows.has(getRowKeyStr(row));
}

function getRowInlineStyle(
  row: Record<string, unknown>,
  index: number,
): Record<string, string> | undefined {
  if (!props.rowStyle) return undefined;
  return props.rowStyle(row, index);
}

function isExpanded(index: number, row?: TableRow): boolean {
  if (row) return props.expandedRows.has(props.getRowKey(row));
  return props.expandedRows.has(index);
}

function emitRowClick(row: TableRow) {
  emit("row-click", row);
}

function emitCellClick(row: TableRow, column: Column, index: number) {
  emit("cell-click", row, column, index);
}

function emitCellDblClick(row: TableRow, column: Column, index: number) {
  emit("cell-dblclick", row, column, index);
}

function emitToggleExpand(index: number) {
  emit("toggle-expand", index);
}

function emitCellEnter(event: MouseEvent, content: string) {
  emit("cell-enter", event, content);
}

function emitCellLeave() {
  emit("cell-leave");
}

function emitContextMenu(event: MouseEvent, row: TableRow, col?: Column, index?: number) {
  emit("context-menu", event, row, col, index);
}

function formatCellValue(
  value: unknown,
  row: Record<string, unknown>,
  col: Column,
): string | number {
  const formatter = col.formatter ?? props.globalFormatter;
  if (formatter) {
    return formatter(value, row, col);
  }
  return value as string | number;
}

function getRowClassName(row: Record<string, unknown>, index: number): string {
  if (!props.rowClassName) return "";
  const result = props.rowClassName(row, index);
  if (typeof result === "string") return result;
  if (Array.isArray(result)) {
    return result
      .map((r) =>
        typeof r === "string"
          ? r
          : Object.keys(r)
              .filter((k) => r[k])
              .join(" "),
      )
      .join(" ");
  }
  return Object.keys(result)
    .filter((k) => result[k])
    .join(" ");
}

function getCellClassName(row: Record<string, unknown>, col: Column, index: number): string {
  if (!props.cellClassName) return "";
  const result = props.cellClassName(row, col, index);
  if (typeof result === "string") return result;
  if (Array.isArray(result)) {
    return result
      .map((r) =>
        typeof r === "string"
          ? r
          : Object.keys(r)
              .filter((k) => r[k])
              .join(" "),
      )
      .join(" ");
  }
  return Object.keys(result)
    .filter((k) => result[k])
    .join(" ");
}

// Span method support for cell merge
function getSpan(row: TableRow, col: Column, rowIndex: number, colIndex: number) {
  if (!props.spanMethod) return { rowspan: 1, colspan: 1 };
  const result = props.spanMethod({ row, column: col, rowIndex, columnIndex: colIndex });
  if (!result) return { rowspan: 1, colspan: 1 };
  return { rowspan: result.rowspan || 1, colspan: result.colspan || 1 };
}

// Cache getSpan results to avoid redundant calls for the same cell
// Cleared on data/spanMethod change to prevent unbounded growth (memory leak fix)
const spanCache = new Map<string, { rowspan: number; colspan: number }>();
watch([() => props.data, () => props.spanMethod, () => props.columns], () => spanCache.clear());
function cachedSpan(row: TableRow, col: Column, rowIndex: number, colIndex: number) {
  const key = `${getRowKeyStr(row)}:${col.key}:${rowIndex}:${colIndex}`;
  let result = spanCache.get(key);
  if (!result) {
    result = getSpan(row, col, rowIndex, colIndex);
    spanCache.set(key, result);
  }
  return result;
}

// Track which cells are hidden by span merge (colspan/rowspan > 1)
function isCellHidden(row: TableRow, col: Column, rowIndex: number, colIndex: number): boolean {
  if (!props.spanMethod) return false;
  // Check all previous columns in this row for colspan covering this cell
  for (let ci = 0; ci < colIndex; ci++) {
    const prevCol = props.columns[ci]!;
    const span = cachedSpan(row, prevCol, rowIndex, ci);
    if (span.colspan > 1 && ci + span.colspan > colIndex) return true;
  }
  // Check all previous rows for rowspan covering this cell
  for (let ri = 0; ri < rowIndex; ri++) {
    const prevRow = props.data[ri]!;
    const span = cachedSpan(prevRow, col, ri, colIndex);
    if (span.rowspan > 1 && ri + span.rowspan > rowIndex) return true;
  }
  return false;
}

// Row drag state
const dragRowKey = ref<string | number | null>(null);
const dragOverRowKey = ref<string | number | null>(null);

function handleRowDragStart(e: DragEvent, row: TableRow) {
  if (!props.rowDrag?.enabled) return;
  dragRowKey.value = getRowKeyStr(row);
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(dragRowKey.value));
  }
}

function handleRowDragOver(e: DragEvent, row: TableRow) {
  if (!props.rowDrag?.enabled) return;
  e.preventDefault();
  if (e.dataTransfer) {
    e.dataTransfer.dropEffect = "move";
  }
  dragOverRowKey.value = getRowKeyStr(row);
}

function handleRowDragLeave() {
  dragOverRowKey.value = null;
}

function handleRowDrop(e: DragEvent, dropRow: TableRow) {
  if (!props.rowDrag?.enabled) return;
  e.preventDefault();
  dragOverRowKey.value = null;

  if (dragRowKey.value === null) return;
  if (dragRowKey.value === getRowKeyStr(dropRow)) {
    dragRowKey.value = null;
    return;
  }

  const allData = props.data || [];
  const oldIndex = allData.findIndex((r) => getRowKeyStr(r) === dragRowKey.value);
  const newIndex = allData.findIndex((r) => getRowKeyStr(r) === getRowKeyStr(dropRow));

  if (oldIndex === -1 || newIndex === -1) {
    dragRowKey.value = null;
    return;
  }

  const dragRow = allData[oldIndex]!;
  emit("row-drag-end", { dragRow, dropRow, newIndex, oldIndex });
  dragRowKey.value = null;
}

function handleRowDragEnd() {
  dragRowKey.value = null;
  dragOverRowKey.value = null;
}
</script>
