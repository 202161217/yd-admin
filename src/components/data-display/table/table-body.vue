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
          :ref="(el) => onRowRef(row.__virtualIndex ?? 0, el)"
          :style="virtualRowStyle(row)"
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
          <template v-for="col in visibleColumns" :key="col.key">
            <!-- 横向虚拟滚动的占位列：只占宽度，不渲染内容 -->
            <div
              v-if="isVirtualXSpacer(col)"
              :class="[e('td'), e('td--vx-spacer')]"
              :style="{ width: spacerWidth(col), flexShrink: 0, ...cellHeightStyle }"
              aria-hidden="true"
            />
            <div
              v-else
              role="cell"
              :data-col-key="col.key"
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
          </template>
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
          <!-- `colspan` 只对 <td>/<th> 有效；虚拟模式是 div 布局（flex），
               写在这里是无效属性，既不撑宽也不被任何选择器读取 → 直接不写。
               （非虚拟模式那份 `expandColSpan` 挂在真正的 <td> 上，两者不是一套 DOM） -->
          <div :class="e('expand-cell')">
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
      <template v-for="(row, rowIndex) in data" :key="getRowKeyStr(row)">
        <tr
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
              :class="[
                e('expand-icon'),
                { [e('expand-icon--expanded')]: isExpanded(rowIndex, row) },
              ]"
              style="display: inline-flex; align-items: center; justify-content: center"
              @click.stop="emitToggleExpand(rowIndex)"
            >
              <YdIcon name="expand-right" :size="14" />
            </span>
          </td>
          <template v-for="(col, colIndex) in visibleColumns" :key="col.key">
            <td
              v-if="!isCellHidden(row, col, rowIndex, visibleColIndex(colIndex))"
              :data-col-key="col.key"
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
                // 树连接线的定位容器（仅树节点列 + `showLine`）：连线用绝对定位铺满整行
                treeConfig?.showLine && col.key === treeConfigDisplayKey && e('td--tree-line'),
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
                <!--
                  缩进占位：连线**开或关**都存在，宽度恒为 `level × indent` ——
                  连线是覆盖层（绝对定位），不参与布局，几何因此完全不变。
                -->
                <span
                  class="yd-table__tree-indent"
                  :style="{ width: `${treeIndentWidth(row)}px` }"
                />
                <!--
                  连接线（`treeConfig.showLine`）：第 L 层渲染 L 个槽位，每个宽 `indent`。
                  纵向由绝对定位铺满整个单元格（`top: 0; bottom: 0`），相邻行的竖线首尾相接。
                -->
                <span
                  v-if="treeConfig.showLine && treeIndentWidth(row) > 0"
                  class="yd-table__tree-lines"
                  aria-hidden="true"
                  :style="{ width: `${treeIndentWidth(row)}px` }"
                >
                  <span
                    v-for="(slotClass, lineIndex) in treeLineSlots(row)"
                    :key="lineIndex"
                    class="yd-table__tree-line"
                    :class="slotClass"
                    :style="{ width: `${treeIndentWidth(row, 1)}px` }"
                  />
                </span>
                <span
                  :class="[
                    'yd-table__tree-toggle',
                    row._treeExpanded && 'yd-table__tree-toggle--expanded',
                    row._treeIsLeaf && 'yd-table__tree-toggle--leaf',
                    row._treeLoading && 'yd-table__tree-toggle--loading',
                  ]"
                  @click.stop="treeToggleExpand?.(row)"
                >
                  <YdSpin v-if="row._treeLoading" :size="14" />
                  <YdIcon
                    v-else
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
                      <EditRenderer
                        v-if="typeof col.renderEdit === 'function'"
                        :render-fn="col.renderEdit"
                        :row="row"
                        :col="col"
                        :value="getEditorValue(rowIndex, col)"
                        :row-index="rowIndex"
                      />
                      <input
                        v-else-if="col.editor === 'input' || col.editor === 'number'"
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
        <!-- 展开行（非虚拟模式）。
             ⚠️ 曾经的缺陷：`<slot name="expand">` 只写在虚拟滚动分支里，而**自动模式下
             `expandable` 会主动关掉虚拟滚动**（table.vue 的 shouldUseVirtualScroll 前提 3）
             → 默认用法下展开内容根本不渲染。两个分支必须成对存在。 -->
        <tr v-if="expandable && isExpanded(rowIndex, row)" :class="e('expand-row')">
          <td :colspan="expandColSpan" :class="e('expand-cell')">
            <slot name="expand" :row="row" :index="rowIndex" />
          </td>
        </tr>
      </template>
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
  MergeCell,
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
import { buildMergeSpanMap, buildMergedCovered, NO_MERGE, type MergeSpan } from "./merge-layout.js";
import YdIcon from "../../base/icon/icon.vue";
import YdSpin from "../../feedback/spin/spin.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { isVirtualXSpacer } from "../../../composables/use-table-virtual-x";
import {
  computed,
  ref,
  nextTick,
  watch,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  defineComponent,
  type VNode,
} from "vue";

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

/**
 * 编辑器 render 函数宿主（`Column.renderEdit`，D10 声明式列的 `#edit` 落点）。
 *
 * 与 `CellRenderer` 同一套路，多一个 `value`（编辑器要的是「当前正在编辑的值」，
 * 而非整行）。只在单元格进入编辑态时才会被创建。
 */
const EditRenderer = defineComponent({
  props: {
    renderFn: { type: Function, required: true },
    row: { type: Object, required: true },
    col: { type: Object, required: true },
    // 编辑器当前值可以是任意类型（含 `undefined`），故不限定 type
    value: { type: null },
    rowIndex: { type: Number, required: true },
  },
  setup(p) {
    return () =>
      (p.renderFn as (row: TableRow, col: Column, value: unknown, idx: number) => VNode | null)(
        p.row,
        p.col as Column,
        p.value,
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
  /**
   * **变高行**：行高由内容实测决定（`min-height: rowHeight`，不给固定 `height`）。
   * 未提供 = 固定行高（历史行为）。
   */
  adaptiveRowHeight?: boolean;
  /**
   * 上报某行的**实测高度**（变高行用）；未提供 = 不测量。
   *
   * ⚠️ 传的是**高度**而不是元素：测量时机（DOM 是否已接入文档、是否已布局）只有持有
   * 行元素的表体才判断得准（见 `measureRenderedRows` 的注释）。
   */
  measureRow?: (index: number, height: number) => void;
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
  /** 声明式单元格合并（`spanMethod` 存在时以 `spanMethod` 为准） */
  mergeCells?: MergeCell[];
  /** Tree table config */
  treeConfig?: TreeConfig;
  /** Toggle tree node expand */
  treeToggleExpand?: (row: TableRow) => void;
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

/**
 * 非虚拟模式展开行的 `colspan`：特殊列（序号 / 拖拽 / 多选 / 单选 / 展开）+ 可见数据列。
 *
 * ⚠️ 必须用 `visibleColumns`（而非 `props.columns`）：列被自定义隐藏时，
 *    按全量列数会让展开行比数据行宽出一截。
 */
const expandColSpan = computed(() => {
  let count = visibleColumns.value.length;
  if (props.seqColumn) count++;
  if (props.rowDrag?.enabled) count++;
  if (props.checkboxColumn) count++;
  if (props.radioColumn) count++;
  if (props.expandable) count++;
  return count;
});

/**
 * 横向虚拟滚动的**占位列**：只占宽度、不渲染内容（把被折叠掉的列宽补回来，
 * 从而保持行的总宽与滚动条长度不变）。
 */
function spacerWidth(col: Column): string {
  return `${typeof col.width === "number" ? col.width : Number.parseFloat(String(col.width)) || 0}px`;
}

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

/**
 * 虚拟模式下**行元素**的行内样式。
 *
 * ⚠️⚠️ `top` 必须取 `row.__virtualTop`（由 `useTableVirtual` 按**前缀和**算好），
 * 不能再写成 `index × rowHeight` —— 变高行模式下每行高度不同，乘法是错的。
 * 取 `__virtualTop` 要用 `??` 而**不是** `||`：第一行的偏移恰好是 `0`，
 * 用 `||` 会被当成「没有值」而回落到乘法。
 *
 * ⚠️⚠️ 变高行模式必须给 `min-height` 而**不能**给固定 `height`：
 * 行高一旦被固定，量出来的永远是那个固定值，**自适应等于没开**。
 * 用 `min-height`（= `rowHeight`）而不是 `height: auto`，是为了让矮内容行
 * 不低于用户配置的 `rowHeight` —— 与 vxe `getRowMaxHeight()`（取实测与配置的较大者）同语义。
 */
function virtualRowStyle(row: TableRow): Record<string, string> {
  const style: Record<string, string> = {
    position: "absolute",
    top: `${row.__virtualTop ?? (row.__virtualIndex ?? 0) * props.rowHeight}px`,
    width: "100%",
    // ⚠️⚠️ 必须与 `.yd-table__virtual-header` 同样补 `min-width: max-content`：
    // 行是 flex 容器，`width: 100%` 解析到的是**视口宽**，列总宽 > 视口宽时列是**溢出**的，
    // 行的内容盒只有视口那么宽 → 固定列的 `position: sticky` 活动范围被钳在行内 →
    // 横向滚动时固定列随内容滚走（实测滚到最右时 L.left 从应有的 12 变成 -1996）。
    minWidth: "max-content",
    display: "flex",
  };
  if (props.adaptiveRowHeight) style.minHeight = `${props.rowHeight}px`;
  else style.height = `${props.rowHeight}px`;
  return style;
}

/**
 * 已渲染的行元素（键 = **行下标**），供变高行的**测量**使用。
 *
 * ⚠️ 模板里是内联箭头 ref，每次渲染都是新函数 → Vue 会「旧函数传 `null` + 新函数传元素」，
 * 即**每次 patch 都会回调一次**；这里只负责登记 / 注销元素，**不在回调里测量**（原因见下）。
 */
const rowEls = new Map<number, HTMLElement>();

function onRowRef(index: number, el: unknown): void {
  if (el) rowEls.set(index, el as HTMLElement);
  else rowEls.delete(index);
}

/**
 * 把当前渲染的每一行的**实测高度**上报给上层（变高行）。
 *
 * ⚠️⚠️ **不能在 `ref` 回调里量**（本文件曾如此，是真实缺陷）：
 * Vue 挂载 DOM 是**自底向上**插入的 —— 行元素的 `ref` 触发时，它的祖先很可能**还没接入
 * 文档**（整棵树要等根节点插入才连通）。此时 `getBoundingClientRect()` **恒为 0**
 * （未接入文档的元素没有布局盒）。0 会被 `measureRow` 当成「还没布局」丢弃，
 * 而此后若没有别的重渲染，就**再也不会补测** → 变高行静默失效（行位置全按 `rowHeight` 估）。
 * 真机实测：`ref` 回调里 24 次测量**全部返回 0**；容器总高停在 `8 × rowHeight`，
 * 而行本身已按内容变高（50/100/70/150…）→ 行与行互相重叠。
 * ⚠️ 单测抓不到它：`getBoundingClientRect` 被桩成非零时，ref 回调路径是「绿」的。
 *
 * 改为在 `onMounted` / `onUpdated` 里量：两者都在**本次 DOM 更新完成、且已接入文档**
 * 之后才跑，`getBoundingClientRect()` 必然拿到真实布局；且天然按帧合并，不会每行一次强制重排。
 */
function measureRenderedRows(): void {
  if (!props.measureRow) return;
  for (const [index, el] of rowEls) {
    const height = el.getBoundingClientRect().height;
    // ⚠️ **只用 `> 0` 判据**，不要加 `isConnected`：
    // 游离 / `display: none` / 尚未布局的元素 rect 本来就是 0，`> 0` 已经把它们排除了；
    // 而加了 `isConnected` 会把「挂载在游离容器上」的合法场景（如测试里的 `mount()`）
    // 一并误杀 —— 那类元素一旦被布局过，rect 是有效的。
    if (height > 0) props.measureRow(index, height);
  }
}

onMounted(measureRenderedRows);
onUpdated(measureRenderedRows);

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

/**
 * 树缩进宽度（px）= `level × indent`。
 *
 * 连接线**开或关**都走这一个口径 —— 连线只是把「一个空白块」换成 N 个槽位，
 * 几何上不得有任何变化。`unit = 1` 时返回单个槽位的宽度（即 `indent`）。
 */
function treeIndentWidth(row: TableRow, unit = 0): number {
  const indent = (props.treeConfig?.indent as number) || 20;
  if (unit === 1) return indent;
  return ((row._treeLevel as number) || 0) * indent;
}

/**
 * 连接线槽位的样式类列表（仅 `treeConfig.showLine` 时使用），长度 = 层级。
 *
 * 末位槽位（`index === level - 1`）是「本行自己的枝」，画 `├`（还有后续兄弟）或
 * `└`（最后一个）；更靠外的槽位只画**贯穿竖线**（该层祖先还有后续兄弟），否则留空 ——
 * 某一支结束后，其内侧槽位不再有竖线。
 */
function treeLineSlots(row: TableRow): string[] {
  const level = (row._treeLevel as number) || 0;
  const flags = (row._treeLineFlags as boolean[] | undefined) ?? [];
  const slots: string[] = [];
  for (let index = 0; index < level; index++) {
    const hasNext = flags[index] === true;
    if (index === level - 1) {
      slots.push(hasNext ? "yd-table__tree-line--branch" : "yd-table__tree-line--elbow");
    } else {
      slots.push(hasNext ? "yd-table__tree-line--vertical" : "yd-table__tree-line--blank");
    }
  }
  return slots;
}

// Map visible column index to original column index (for spanMethod)
//
// ⚠️ 曾经每调一次都做 O(列数) 线性扫描 → 整表渲染 O(n × m²)。
//    列与可见性不变时映射恒定，预计算成数组（B3-1）。
const visibleIndexMap = computed(() => {
  if (!props.isColumnVisible) return null;
  const map: number[] = [];
  for (let i = 0; i < props.columns.length; i++) {
    if (props.isColumnVisible(props.columns[i]!.key)) map.push(i);
  }
  return map;
});

function visibleColIndex(visibleIdx: number): number {
  const map = visibleIndexMap.value;
  if (!map) return visibleIdx;
  return map[visibleIdx] ?? visibleIdx;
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

// 声明式合并查找表（A29）：锚点 `行下标:列key` → 跨度。仅 `spanMethod` 未提供时生效。
// ⚠️ 算法与表尾 `mergeFooterItems`（A30）**同一实现**（`merge-layout.ts`）——
//    两份实现里迟早会漏掉「斜对角被覆盖格」那条细节，详见该模块头注释。
const mergeCellMap = computed(() => buildMergeSpanMap(props.mergeCells));

// 被合并覆盖的单元格集合（`行下标:列key`）→ `isCellHidden` 的 O(1) 判定。
const mergedCovered = computed(() => buildMergedCovered(props.mergeCells, props.columns));

// Span method support for cell merge
function getSpan(row: TableRow, col: Column, rowIndex: number, colIndex: number): MergeSpan {
  // `spanMethod` 优先；未提供时回落到声明式 `mergeCells`
  if (props.spanMethod) {
    const result = props.spanMethod({ row, column: col, rowIndex, columnIndex: colIndex });
    if (!result) return NO_MERGE;
    return { rowspan: result.rowspan || 1, colspan: result.colspan || 1 };
  }
  return mergeCellMap.value.get(`${String(rowIndex)}:${col.key}`) ?? NO_MERGE;
}

// Cache getSpan results to avoid redundant calls for the same cell
// Cleared on data/spanMethod/mergeCells change to prevent unbounded growth (memory leak fix)
const spanCache = new Map<string, { rowspan: number; colspan: number }>();
watch(
  [() => props.data, () => props.spanMethod, () => props.mergeCells, () => props.columns],
  () => {
    spanCache.clear();
    resetSpanMerge();
  },
);
function cachedSpan(row: TableRow, col: Column, rowIndex: number, colIndex: number) {
  const key = `${getRowKeyStr(row)}:${col.key}:${rowIndex}:${colIndex}`;
  let result = spanCache.get(key);
  if (!result) {
    result = getSpan(row, col, rowIndex, colIndex);
    spanCache.set(key, result);
  }
  return result;
}

// ---------------------------------------------------------------------------
// spanMethod 覆盖判定：增量单遍 + 行级缓存（B3-1）
//
// ⚠️ 曾经的实现**逐格回扫**：每个格子都回看「本行前序所有列 + 本列之前所有行」，
//    整表渲染复杂度 O(n² × m)。上千行 + spanMethod 的下首次渲染要做上亿次 Map 查找
//    （实测 800 行 × 4 列 ≈ 11s 才挂载完）。
//
// 现改为按行号**升序推进**，边推进边维护：
//   · `active`：列下标 → 该列仍被某行 rowspan 覆盖到的最后行号（含）
//   · `rowHidden`：行号 → 本行被覆盖（隐藏）的列下标集合（colspan 与 rowspan 两种来源）
// 任意顺序的查询都由缓存回答（升序推进、乱序直接命中缓存）。
//
// ⚠️ 顺带修掉一个静默缺陷：`colspan × rowspan` 合并（如 2×2）的**斜对角格**。
//    旧实现判 rowspan 覆盖时只看**同列**锚点，右侧被 rowspan 带下来的列漏判 →
//    2×2 合并的第 2 行第 2 列会多渲染一格。声明式 `mergeCells` 路径本来就是对的
//    （`buildMergedCovered` 含斜对角），只有 spanMethod 路径漏。
// ---------------------------------------------------------------------------
const spanMerge = {
  /** 已推进到的行号（下一行待处理） */
  built: 0,
  /** 列下标 → 覆盖截止行号（含） */
  active: new Map<number, number>(),
  /** 行号 → 被隐藏的列下标集合 */
  rowHidden: new Map<number, Set<number>>(),
  /** 数据比请求行短时置位：下次请求需重置后重建（数据原地变长） */
  stalled: false,
};

function resetSpanMerge() {
  spanMerge.built = 0;
  spanMerge.active.clear();
  spanMerge.rowHidden.clear();
  spanMerge.stalled = false;
}
resetSpanMerge();

/** 把行号 <= uptoRow 的覆盖关系算完（升序推进，乱序查询由缓存兜住） */
function ensureSpanMergeRows(uptoRow: number) {
  if (spanMerge.stalled && uptoRow >= spanMerge.built) resetSpanMerge();
  const cols = props.columns;
  while (spanMerge.built <= uptoRow) {
    const r = spanMerge.built;
    const row = props.data[r];
    if (row === undefined) {
      spanMerge.stalled = true;
      break;
    }
    const hidden = new Set<number>();
    // ① 更早行的 rowspan 仍覆盖本行的列
    for (const [ci, until] of spanMerge.active) {
      if (until >= r) hidden.add(ci);
    }
    // ② 本行自身的 colspan / rowspan 锚点
    for (let ci = 0; ci < cols.length; ci++) {
      const span = cachedSpan(row, cols[ci]!, r, ci);
      if (span.colspan > 1) {
        const end = Math.min(ci + span.colspan, cols.length);
        for (let c = ci + 1; c < end; c++) hidden.add(c);
      }
      if (span.rowspan > 1) {
        const until = r + span.rowspan - 1;
        // ⚠️ 覆盖范围含右侧被 colspan 带上的列（2×2 斜对角格靠这一行）
        const end = Math.min(ci + span.colspan, cols.length);
        for (let c = ci; c < end; c++) spanMerge.active.set(c, until);
      }
    }
    if (hidden.size > 0) spanMerge.rowHidden.set(r, hidden);
    spanMerge.built = r + 1;
  }
}

// Track which cells are hidden by span merge (colspan/rowspan > 1)
function isCellHidden(row: TableRow, col: Column, rowIndex: number, colIndex: number): boolean {
  // 声明式合并（无 spanMethod 时生效）：O(1) 命中被覆盖集合 —— 含 2×2 合并的斜对角格
  if (!props.spanMethod) return mergedCovered.value.has(`${rowIndex}:${col.key}`);
  if (rowIndex >= spanMerge.built) ensureSpanMergeRows(rowIndex);
  return spanMerge.rowHidden.get(rowIndex)?.has(colIndex) ?? false;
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
