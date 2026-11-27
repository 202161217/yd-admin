<template>
  <div
    ref="tableRootRef"
    :class="tableClasses"
    :tabindex="keyboardEnabled ? 0 : undefined"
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
      <table
        :class="e('skeleton-table')"
        :aria-label="resolvedAriaLabel"
        :aria-busy="loading ? 'true' : undefined"
      >
        <thead v-if="stickyHeader || leafColumns.length > 0">
          <tr :class="e('skeleton-header-row')">
            <th
              v-for="(col, index) in visibleLeafColumns"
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
              v-for="(col, colIndex) in visibleLeafColumns"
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
        <div
          :class="e('virtual-container')"
          role="table"
          :aria-label="resolvedAriaLabel"
          :aria-busy="loading ? 'true' : undefined"
          :aria-rowcount="virtualRowCount"
          :aria-colcount="virtualColCount"
          :style="{ height: `${totalHeight}px` }"
        >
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
          <!-- Virtual mode summary row (outside the virtual row window)
               ⚠️ 它必须带 `role="row"`：父级是 `role="table"`，ARIA 要求子元素是
               row / rowgroup，裸 `<div>` 会让读屏把整条汇总行当成表格外的内容。
               `aria-rowindex` 接在全部数据行之后（`summaryRowIndex`），
               并由 `virtualRowCount` 一并计入总行数 —— 两者同源。 -->
          <div
            v-if="showSummary && summaryCells.length"
            :class="e('summary-row')"
            role="row"
            :aria-rowindex="summaryRowIndex"
          >
            <!-- ⚠️ 行首特殊列必须先占位：`summaryCells` 按 `visibleLeafColumns` 索引，
                 表头 / 表体 / 表尾都在这四个列之后才开始渲染数据列。缺了占位，
                 整个汇总行会左移 N 列 —— 数值落到「名称」下、最后一列空着。 -->
            <div
              v-if="seqColumn"
              :class="e('summary-cell')"
              role="cell"
              style="width: 60px; flex-shrink: 0; text-align: center"
            />
            <div
              v-if="rowDrag?.enabled"
              :class="e('summary-cell')"
              role="cell"
              style="width: 40px; flex-shrink: 0; text-align: center"
            />
            <div
              v-if="checkboxColumn"
              :class="e('summary-cell')"
              role="cell"
              style="width: 50px; flex-shrink: 0; text-align: center"
            />
            <div
              v-if="radioColumn"
              :class="e('summary-cell')"
              role="cell"
              style="width: 50px; flex-shrink: 0; text-align: center"
            />
            <div
              v-if="expandable"
              :class="e('summary-cell')"
              role="cell"
              style="width: 40px; flex-shrink: 0; text-align: center"
            />
            <div
              v-for="col in renderedColumns"
              :key="col.key"
              :data-col-key="col.key"
              :class="[e('summary-cell'), col.fixed && e(`summary-cell--fixed-${col.fixed}`)]"
              role="cell"
              :style="[
                columnWidthStyle(col),
                col.align ? { textAlign: col.align } : {},
                getFixedStyle(col),
              ]"
            >
              {{ summaryByKey.get(col.key) ?? "" }}
            </div>
          </div>
          <!-- Virtual mode footer
               `role="table"` 的子元素必须是 row / rowgroup；这里是多行，故容器取
               `rowgroup`。自定义 `#footer` 插槽的内容结构由消费者决定 ——
               他们需要自己写 `role="row"`（默认内容已带）。 -->
          <div v-if="footerData" :class="e('footer')" role="rowgroup">
            <slot name="footer" :footer-data="footerData">
              <div
                v-for="(row, fIndex) in footerData"
                :key="fIndex"
                :class="e('footer-row')"
                role="row"
                :aria-rowindex="footerRowIndex(fIndex)"
              >
                <div
                  v-if="seqColumn"
                  :class="e('footer-cell')"
                  role="cell"
                  style="width: 60px; flex-shrink: 0; text-align: center"
                />
                <div
                  v-if="rowDrag?.enabled"
                  :class="e('footer-cell')"
                  role="cell"
                  style="width: 40px; flex-shrink: 0; text-align: center"
                />
                <div
                  v-if="checkboxColumn"
                  :class="e('footer-cell')"
                  role="cell"
                  style="width: 50px; flex-shrink: 0; text-align: center"
                />
                <div
                  v-if="radioColumn"
                  :class="e('footer-cell')"
                  role="cell"
                  style="width: 50px; flex-shrink: 0; text-align: center"
                />
                <div
                  v-if="expandable"
                  :class="e('footer-cell')"
                  role="cell"
                  style="width: 40px; flex-shrink: 0; text-align: center"
                />
                <!--
                  A30 表尾合并：`v-for` 挂在 `<template>` 上、`v-if` 挂在内层 div ——
                  同一元素上写 `v-if` + `v-for` 时 `v-if` 先求值、拿不到 `col` / `fIndex`。
                  （`<template>` 不产生真实元素，flex 行布局不受影响。）
                -->
                <template v-for="col in renderedColumns" :key="col.key">
                  <div
                    v-if="!isFooterCellCovered(fIndex, col)"
                    :class="[
                      e('footer-cell'),
                      col.align && e(`footer-cell--${col.align}`),
                      col.fixed && e(`footer-cell--fixed-${col.fixed}`),
                    ]"
                    role="cell"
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
        <table
          :class="e('table')"
          :aria-label="resolvedAriaLabel"
          :aria-busy="loading ? 'true' : undefined"
        >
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
              <!-- 行首特殊列占位：与表头 / 表体 / 表尾同列，理由见虚拟模式那段注释 -->
              <td
                v-if="seqColumn"
                :class="e('summary-cell')"
                style="width: 60px; text-align: center"
              />
              <td
                v-if="rowDrag?.enabled"
                :class="e('summary-cell')"
                style="width: 40px; text-align: center"
              />
              <td
                v-if="checkboxColumn"
                :class="e('summary-cell')"
                style="width: 50px; text-align: center"
              />
              <td
                v-if="radioColumn"
                :class="e('summary-cell')"
                style="width: 50px; text-align: center"
              />
              <td
                v-if="expandable"
                :class="e('summary-cell')"
                style="width: 40px; text-align: center"
              />
              <td
                v-for="col in renderedColumns"
                :key="col.key"
                :class="[e('summary-cell'), col.fixed && e(`summary-cell--fixed-${col.fixed}`)]"
                :style="[
                  columnWidthStyle(col),
                  col.align ? { textAlign: col.align } : {},
                  getFixedStyle(col),
                ]"
              >
                {{ summaryByKey.get(col.key) ?? "" }}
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
                  v-if="rowDrag?.enabled"
                  :class="e('footer-cell')"
                  style="width: 40px; text-align: center"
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
                <template v-for="col in renderedColumns" :key="col.key">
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
            type="button"
            v-if="toolbarConfig.refresh"
            :class="e('toolbar-btn')"
            :aria-label="t('table.refresh')"
            @click="proxyLoadData()"
          >
            <YdIcon name="refresh-cw" :size="14" />
          </button>
          <!-- Custom buttons -->
          <button
            type="button"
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
              type="button"
              v-if="toolbarConfig.export === true || toolbarConfig.export.csv !== false"
              :class="e('toolbar-btn')"
              @click="exportToCSV()"
            >
              <YdIcon name="file-text" :size="14" /> CSV
            </button>
            <button
              type="button"
              v-if="toolbarConfig.export === true || toolbarConfig.export.excel !== false"
              :class="e('toolbar-btn')"
              @click="exportToExcel()"
            >
              <YdIcon name="bar-chart" :size="14" /> Excel
            </button>
            <button
              type="button"
              v-if="toolbarConfig.export === true || toolbarConfig.export.json !== false"
              :class="e('toolbar-btn')"
              @click="exportToJSON()"
            >
              <YdIcon name="clipboard" :size="14" /> JSON
            </button>
          </template>
          <!-- Zoom button -->
          <button
            type="button"
            v-if="toolbarConfig.zoom"
            :class="e('toolbar-btn')"
            :aria-label="t('table.toggleZoom')"
            :aria-pressed="isZoomed"
            :title="t('table.toggleZoom')"
            @click="toggleZoom"
          >
            <YdIcon :name="isZoomed ? 'minimize-2' : 'maximize-2'" :size="14" />
          </button>
          <!-- Column custom button（`customConfig.enabled` + `toolbarConfig.custom`） -->
          <div v-if="showColumnToggle" ref="columnToggleRef" :class="e('column-toggle')">
            <button
              type="button"
              :class="[e('toolbar-btn'), columnToggleOpen && 'is-active']"
              :aria-expanded="columnToggleOpen"
              aria-haspopup="dialog"
              :aria-controls="columnToggleOpen ? columnTogglePanelId : undefined"
              :aria-label="t('table.columns')"
              :title="t('table.columns')"
              @click="toggleColumnPanel"
            >
              <YdIcon name="columns" :size="14" />
            </button>
            <div
              v-if="columnToggleOpen"
              :id="columnTogglePanelId"
              role="dialog"
              :aria-label="t('table.columns')"
              :class="e('column-toggle-panel')"
              @click.stop
            >
              <div :class="e('column-toggle-header')">{{ t("table.columns") }}</div>
              <div :class="e('column-toggle-body')">
                <label
                  v-for="item in columnToggleItems"
                  :key="item.key"
                  :class="e('column-toggle-item')"
                >
                  <input
                    type="checkbox"
                    :checked="item.visible"
                    :disabled="item.visible && !canHideColumn(item.key)"
                    @change="customCtx.toggleColumn(item.key)"
                  />
                  <span>{{ item.title }}</span>
                </label>
              </div>
              <div :class="e('column-toggle-footer')">
                <button
                  type="button"
                  :class="e('column-toggle-reset')"
                  @click="customCtx.resetColumns()"
                >
                  {{ t("table.filterReset") }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeFilterCount > 0" :class="e('filter-toolbar')">
        <span :class="e('filter-toolbar-text')">{{
          t("table.filterActive", { count: activeFilterCount })
        }}</span>
        <button type="button" :class="e('filter-clear-all-btn')" @click="clearAllFilters">
          {{ t("table.filterClearAll") }}
        </button>
      </div>

      <!-- Legacy export toolbar (when toolbarConfig is not set) -->
      <div v-if="exportable && !toolbarConfig" :class="e('export-toolbar')">
        <button type="button" :class="e('export-btn')" @click="exportToCSV()">
          <YdIcon name="file-text" :size="14" /> CSV
        </button>
        <button type="button" :class="e('export-btn')" @click="exportToExcel()">
          <YdIcon name="bar-chart" :size="14" /> Excel
        </button>
        <button type="button" :class="e('export-btn')" @click="exportToJSON()">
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
          :style="contextMenuStyle"
        >
          <template v-for="(item, mi) in resolvedMenuItems" :key="item.key">
            <div v-if="item.divider" :class="e('context-menu-divider')" />
            <div
              v-else
              :class="[
                e('context-menu-item'),
                item.disabled && e('context-menu-item--disabled'),
                contextMenuIndex === mi && e('context-menu-item--active'),
              ]"
              @click="item.disabled ? undefined : handleContextMenuItemClick(item)"
              @mouseenter="item.disabled || item.divider ? undefined : (contextMenuIndex = mi)"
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
  useId,
} from "vue";
import { cn } from "../../../utils/core";
import { TABLE_COLUMN_REGISTRY_KEY, type ColumnRegistry } from "../../../constants/injection-keys";
import { t } from "../../../locales";
import { useConfig } from "../../../composables/use-config";
import { deepCloneRows } from "./clone-rows";
import { onEvent } from "../../../utils/event-registry";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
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
let unsubscribeColumnToggle: (() => void) | null = null;
let unsubscribeColumnToggleEscape: (() => void) | null = null;

defineOptions({ name: "YdTable" });

interface Props {
  /** Table data rows */
  data?: TableRow[];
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

const resolvedData = computed(() => props.data ?? []);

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
  if (import.meta.env?.DEV && degraded && !warnedDegradedIsolation) {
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
/**
 * 把数值 prop 收敛到 `[min, ∞)` 的有限值。
 *
 * 只兜「脏值」，不兜「缺省」：`undefined` 由 `withDefaults` / 配置层负责，
 * 这里处理的恰是 `withDefaults` **兜不住**的显式 `null`（`withDefaults` 只填
 * `undefined`），以及 `0` / 负数 / `NaN` / `Infinity` 这类「传了但无意义」的值。
 *
 * 不做归一时会发生什么（实测）：`rowHeight=0` 时 `useTableVirtual` 内部的
 * `safeRowHeight()` 把行高钳到 1px 继续算，于是 200 行被压进 200px 的滚动区、
 * 且**放弃窗口化满屏渲染 200 行**；同时表体把**未归一**的原值写进行内联样式
 * （`height: 0px` / `height: -20px` / `height: NaNpx` 全部非法），行的实际高度
 * 与它自己的 `top` 偏移（按 1px 递增）对不上 —— 行重叠、表体错乱、滚动条长度错误。
 * `overscan=NaN` 后果更彻底：`slice(NaN, NaN)` 恒为空 → **表体全空白、滚动条正常**，
 * 看起来像「加载成功但没数据」，且不抛任何错误。
 */
function normalizeNumber(value: unknown, fallback: number, min: number): number {
  // ⚠️ 必须先判 `typeof`：`Number(null)` / `Number("")` 都是 **0**，若直接 `Number(value)`
  // 就会把「显式 null」当成合法的 0 —— `overscan=null` 会被读成「关闭预渲染」而非默认值。
  if (typeof value !== "number") return fallback;
  return Number.isFinite(value) && value >= min ? value : fallback;
}

const resolvedRowHeight = computed(() =>
  isProvided("rowHeight")
    ? normalizeNumber(props.rowHeight, 48, 1)
    : normalizeNumber(tableDefaults.value.rowHeight, 48, 1),
);
const resolvedAutoRowHeight = computed(() =>
  isProvided("autoRowHeight") ? props.autoRowHeight : (tableDefaults.value.autoRowHeight ?? false),
);
// `overscan` 的 `0` 是合法值（关掉预渲染），故下界取 0；脏值见 `normalizeNumber`。
const resolvedOverscan = computed(() =>
  isProvided("overscan")
    ? normalizeNumber(props.overscan, 5, 0)
    : normalizeNumber(tableDefaults.value.overscan, 5, 0),
);
// 阈值同样吃脏值：`NaN` 会让 `行数 > NaN` 恒为 `false` → 虚拟滚动静默失效（只是慢，不崩）。
const resolvedVirtualScrollThreshold = computed(() =>
  isProvided("virtualScrollThreshold")
    ? normalizeNumber(props.virtualScrollThreshold, 100, 0)
    : normalizeNumber(tableDefaults.value.virtualScrollThreshold, 100, 0),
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
  const base = props.columns ?? [];
  // 数组项为 `null` 时（后端稀疏结果、接口层 `any` 化的字段），下游每个读取点
  // （`col.key` / `col.width` / `col.slots`）都会抛 TypeError，整张表挂载即崩。
  // 无 null 项时保持原引用，与引入本特性之前逐字节一致。
  const columns = base.some((col) => !col) ? base.filter(Boolean) : base;
  // 没有声明式列时**返回列源本身**（不复制）：绝大多数用法下下游拿到的仍是
  // 原来的引用，行为与引入本特性之前逐字节一致。
  if (declared.length === 0) return columns;
  return [...columns, ...declared];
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

/**
 * **可见性剪枝后的有效列树**（D-1）—— 表头 / 骨架屏的**渲染列源**。
 *
 * 列自定义隐藏列曾经**只作用于表体**：表体在 `table-body.vue` 内部按 `isColumnVisible`
 * 过滤自己的 `columns`，而表头拿的是**全量**列树（`headerProps.columns` = `effectiveColumns`）
 * ⇒ 表头渲染 3 个 `th`、表体渲染 2 个 `td`，**表头与表体错列**（表尾 / 汇总行 / 骨架屏
 * 同理：它们也 `v-for` 全量 `leafColumns`）。
 *
 * 修法 = 把「可见性」提前到**列树**上做（`getVisibleColumns` 深剪枝，分组列按可见子列
 * 重建），于是所有渲染链路共用同一份列源；`allColumns`（全量）继续只供**下标类**计算
 * （列拖拽索引）—— 那些消费者按全量列坐标工作，不能被剪枝。
 */
const visibleColumns = computed<Column[]>(() =>
  customCtx.getVisibleColumns(effectiveColumns.value),
);

/**
 * **可见叶子列** —— 表体 / 表尾 / 汇总行 / 骨架屏的渲染列，也是**固定列偏移**的列源，
 * 以及横向虚拟滚动的输入列。
 *
 * ⚠️ 必须与 `table-header.vue` 的固定列偏移**同源**（表头改用装配器下发的
 * `getFixedStyle`，其列源即本 computed）—— 否则隐藏一个固定列后，表头与表体的
 * `left` 偏移会各自按不同列清单累加而错位。
 */
const visibleLeafColumns = computed(() => getLeafColumns(visibleColumns.value));

// ── 表尾声明式合并（A30 · `mergeFooterItems`）────────────────────────────────
//
// 与表体 `mergeCells`（A29）**同一套算法**（`merge-layout.ts`），差别只在行下标口径：
// `mergeCells.row` = 数据行下标（排序/筛选/分页后），`mergeFooterItems.row` = `footerData` 下标。
//
// ⚠️ 列源必须是 `visibleLeafColumns` —— 与下方两个表尾分支的 `v-for` **同源**。改用
//    全量 `leafColumns` 会让「覆盖集」与表尾实际渲染的列对不上：覆盖集按**列 key** 判定，
//    列集合不一致时被覆盖的格子仍会渲染出来（表尾比表头多出一格）。
const footerMergeSpanMap = computed(() => buildMergeSpanMap(props.mergeFooterItems));

const footerMergedCovered = computed(() =>
  buildMergedCovered(props.mergeFooterItems, visibleLeafColumns.value),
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
  const cols = visibleLeafColumns.value;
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
  // ⚠️ 可见叶子列：汇总行与表头 / 表体 / 表尾**同列**（隐藏列不参与，索引才能对齐）
  columns: visibleLeafColumns,
  // 行源必须是 `displayData`（筛选 / 排序 / 分页后**实际渲染的行**），不是 `props.data`。
  // 用全量会和表体对不上：每页 2 条时屏幕上是甲乙（10+20），汇总却算上未显示的丙丁（100）。
  // `summaryMethod` 收到的 `data` 同样是这份 —— 自定义汇总也必须能看到与屏幕一致的行集。
  data: () => displayData.value,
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
  // 「列」面板：点击外部 / Escape 关闭。与上面三条同走共享注册表，
  // 否则组件卸载后监听器永久驻留（面板的可见状态虽随之消失，闭包仍持有整个实例）。
  unsubscribeColumnToggle = onEvent("click", (event) => {
    if (!columnToggleOpen.value) return;
    const el = columnToggleRef.value;
    if (el && !el.contains(event.target as Node)) columnToggleOpen.value = false;
  });
  unsubscribeColumnToggleEscape = onEvent("keydown", (event) => {
    if (!columnToggleOpen.value) return;
    if ((event as KeyboardEvent).key !== "Escape") return;
    // 内嵌在 Modal 等弹层里时，只有本层是栈顶才消费这次按键
    if (!columnToggleEscapeLayer.claim(event)) return;
    columnToggleOpen.value = false;
  });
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
  // 列源必须是可见叶子列：用户隐藏的列在屏幕上不存在，导出里也不该出现。
  // 用 `mergedColumns`（全量）会让「隐藏列」在文件里复活 —— 与文档承诺的
  // 「列显示/隐藏与导出走同一条管线」相悖。
  columns: () => visibleLeafColumns.value,
  data: () => displayData.value,
  // getter（非快照）：导出方法在**调用时**读 `filename`，快照会用到挂载时的旧值
  get filename() {
    return props.exportFilename;
  },
});

const { getFixedStyle, getVirtualCellStyle, getNormalCellStyle } = useTableFixed(
  // ⚠️⚠️ 固定列偏移的列源**只有一处**：本文件的 `visibleLeafColumns`
  //    （`getLeafColumns(visibleColumns)` = 可见性剪枝后的叶子列）。
  //    - 表体 ← 这里；
  //    - 表头 ← 装配器下发的 `headerProps.getFixedStyle`（**就是本函数的 `getFixedStyle`**），
  //      见 `use-table-sub-component-props.ts`。
  //    两边共用同一个函数 ⇒ 表头 / 表体的 `left` / `right` **结构上不可能错位**。
  //    历史缺陷：表头曾自带一份 `computeFixedOffsets(全量叶子列)` —— 算法同源但**列源**不同，
  //    列自定义隐藏列后表头按全量累加、表体按可见累加 ⇒ 隐藏一个固定列即错位。
  //    实测只改其中一个（表体退回原始声明）：表头 `left` 仍是 500px、表体变成 180px，
  //    **错位 320px**；且 jsdom 测不出来（`auto` 的实测宽在没有布局引擎的环境里恒为
  //    `undefined`，两边一起退回同一个值 → 看着还是「一致」）。
  //    ⇒ **现在表头 / 表体共用本函数，不再有「两处列源要一起改」的问题**；但列源本身
  //       必须继续 = `visibleLeafColumns`（= 实际渲染的列），否则偏移与实际渲染宽度脱节。
  () => visibleLeafColumns.value,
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

/** 表格的可访问名（root 不再承载 `role="table"`，语义已下沉到真正的表格元素） */
const resolvedAriaLabel = computed(() => props.ariaLabel || t("table.ariaLabel"));

/**
 * 虚拟模式下的总行数（含表头、汇总行与表尾行）。
 *
 * WAI-ARIA 的 `aria-rowcount` 是**完整行数**，不是当前渲染进 DOM 的行数 ——
 * 虚拟滚动只挂载可视窗口，没有它读屏会把「25 行」当成整表规模。
 * 表头在虚拟分支里恒渲染一行 `role="row"`，故 `+1`。
 * 汇总行与每一条 `footerData` 同样是 `role="row"`（它们不是虚拟行序列的一部分，
 * 但确实在表里），漏掉会让 `aria-rowcount` 比实际行数少，且末尾几行的
 * `aria-rowindex` 超出总数 —— 两者必须同源。
 * 触发加载更多的模式下 DOM 里的行数只是已加载的一页，`props.total` 才是真实规模。
 */
const virtualRowCount = computed(() => {
  const base = props.loadMore && (props.total ?? 0) > 0 ? props.total! : displayData.value.length;
  const summary = props.showSummary && summaryCells.value.length ? 1 : 0;
  return base + 1 + summary + (props.footerData?.length ?? 0);
});

/** 汇总行的 `aria-rowindex`：表头 1 + 全部数据行之后 */
const summaryRowIndex = computed(() => {
  const base = props.loadMore && (props.total ?? 0) > 0 ? props.total! : displayData.value.length;
  return base + 2;
});

/** 表尾第 `fIndex` 条的 `aria-rowindex`：接在汇总行（若有）之后 */
function footerRowIndex(fIndex: number): number {
  const base = props.loadMore && (props.total ?? 0) > 0 ? props.total! : displayData.value.length;
  const summary = props.showSummary && summaryCells.value.length ? 1 : 0;
  return base + 2 + summary + fIndex;
}

/**
 * 虚拟模式下的总列数（含特殊列）。
 *
 * 与 `aria-rowcount` 同源理由：横向虚拟滚动把不可见列折叠成 `aria-hidden` 的占位列，
 * DOM 里的 `role="cell"` 只剩可视区那几列。缺 `aria-colcount` 时读屏会把
 * 「这一行有 3 个单元格」当成整表规模 —— 与缺 `aria-rowcount` 是同一个错误，
 * 只是发生在横轴。列数取**可见叶子列**（被自定义隐藏的列不参与渲染），
 * 再加与模板同序的 5 类特殊列。
 */
const virtualColCount = computed(() => {
  let count = visibleLeafColumns.value.length;
  if (props.seqColumn) count++;
  if (props.rowDrag?.enabled) count++;
  if (props.checkboxColumn) count++;
  if (props.radioColumn) count++;
  if (props.expandable) count++;
  return count;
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
    // ⚠️ 选择必须与渲染层共用同一个 key 解析（resolveRowKey），否则默认 `__key`
    //    不存在于业务数据时所有行都拿到 `undefined` —— 勾一行等于勾全表。
    //    虚拟模式的行是 `{...row}` 拷贝（原对象不在 internalData，下标兜底会撞
    //    `__row_unknown`），按 `__virtualIndex` 还原回原始行再解析。
    getRowKey: (row) => {
      const vi = (row as { __virtualIndex?: number }).__virtualIndex;
      if (vi !== undefined) {
        const original = internalData.value[vi];
        if (original)
          return resolveRowKey(original, props.rowKey, props.treeConfig, internalData.value);
      }
      return getRowKey(row);
    },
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
    // `withDefaults` 只兜 `undefined`，显式传 `:selected-keys="null"` 时
    // `setSelection` 里的 `keys.length` / `keys.every` 会抛 TypeError ——
    // 受控清空意图按空集合处理（`undefined` 仍是「不接管」）。
    if (keys === undefined) return;
    selectionCtx.setSelection(Array.isArray(keys) ? keys : []);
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
const toolbarConfigRef = computed(() => props.toolbarConfig);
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
 * 工具栏「列」按钮的可见性判定。
 *
 * 三个公开配置项此前**全部只有声明、没有任何实现**（第九十四轮）：
 * `ToolbarConfig.custom`（类型注释写着「显示列自定义按钮（需要 customConfig.enabled）」）、
 * `CustomConfig.enabled`、`CustomConfig.showToolbarButton`（文档写明「是否显示『列』按钮」）。
 * 后果是消费者按文档同时打开三者，工具栏里**什么都没有** —— 而 `cols.toggle()` /
 * `defaultHidden` / localStorage 持久化早已完整可用，唯独缺进入的 UI 入口，
 * 用户只能通过 ref 调用 API 才能改列可见性。
 *
 * 判据：`customConfig.enabled` 是**总开关**（未开启时列自定义本就不该暴露给用户）；
 * 开启后 `showToolbarButton`（默认 `true`）与 `toolbarConfig.custom` 任一显式为 `false`
 * 都不显示 —— 后者是工具栏侧的显式关闭位。
 */
const showColumnToggle = computed(() => {
  const custom = customConfigRef.value;
  const toolbar = toolbarConfigRef.value;
  if (!toolbar || custom?.enabled !== true) return false;
  if (custom.showToolbarButton === false) return false;
  return toolbar.custom !== false;
});

/**
 * 「列」面板里可供用户勾选的列。
 *
 * 只列**叶子列**且排除 `type` 特殊列（`seq` / `checkbox` / `radio` / `expand`）——
 * 特殊列由表级 props 单独控制、`getVisibleColumns` 对它们恒放行，
 * 把它们放进面板会出现「取消勾选但没有任何变化」的假开关。
 * 分组列不作为可勾选项（它的显隐由子列决定），但其子列按扁平顺序列出。
 */
const columnToggleItems = computed(() => {
  const out: Array<{ key: string; title: string; visible: boolean }> = [];
  const walk = (cols: Column[]) => {
    for (const col of cols) {
      if (col.children?.length) {
        walk(col.children);
        continue;
      }
      if (col.type) continue;
      out.push({
        key: col.key,
        title: col.title,
        visible: customCtx.isColumnVisible(col.key),
      });
    }
  };
  walk(mergedColumns.value);
  return out;
});

/**
 * 是否允许隐藏某一列（防止把**最后一列**也关掉）。
 *
 * 零可见列时表头渲染 0 个 `th`、表体渲染 0 个 `td`，整张表塌成一条空白 ——
 * 比「少一列」糟糕得多，而 `defaultHidden` / `hideColumn()` / 面板勾选三条路径
 * 都能走到这里。规则：至少保留一列可见。
 */
function canHideColumn(columnKey: string): boolean {
  const visibleLeafKeys = columnToggleItems.value.filter((item) => item.visible).map((i) => i.key);
  return !(visibleLeafKeys.length === 1 && visibleLeafKeys[0] === columnKey);
}

/** 「列」下拉的开合状态；面板内的勾选框用原生 input + label，键盘行为交给浏览器 */
const columnToggleOpen = ref(false);
// 面板是独立的一层：宿主弹窗内打开时，Escape 应只关面板
const columnToggleEscapeLayer = useEscapeLayer(() => columnToggleOpen.value);
const columnToggleRef = ref<HTMLElement>();
function toggleColumnPanel() {
  columnToggleOpen.value = !columnToggleOpen.value;
}
// 面板的 ARIA 接线：触发器 aria-controls 必须指向真实存在的面板 id，
// 面板自身要携带 role="dialog" 与可访问名（与 date-picker 等五处 dialog 弹层同口径）
const columnToggleA11yUid = useId();
const columnTogglePanelId = computed(() => `yd-table-column-toggle-${columnToggleA11yUid}`);

/**
 * 行首「特殊列」（序号 / 勾选 / 单选 / 展开）的总宽度。
 *
 * ⚠️ 这四个宽度在 `table-header.vue` / `table-body.vue` 的模板里是**字面量**
 * （`60px` / `50px` / `50px` / `40px`），改那边必须同步改这里 ——
 * 横向虚拟滚动靠它把「可视区间」换算到列坐标系；不同步会让切片整体偏移，
 * 表现为「滚动后左侧多出一条空白 / 少渲染一列」。
 */
const SPECIAL_COLUMN_WIDTHS = {
  seq: 60,
  rowDrag: 40,
  checkbox: 50,
  radio: 50,
  expand: 40,
} as const;

/**
 * 行首「特殊列」（序号 / 勾选 / 单选 / 展开）的总宽度。
 *
 * 两处消费者必须同源：① 横向虚拟滚动的可视区间换算；② `auto` 列宽的「可用宽」
 * （它们占掉容器宽度，必须扣掉）。历史上只有 ①，`auto` 若各算一份必然漂移。
 */
const specialColumnsWidth = computed(
  () =>
    (props.seqColumn ? SPECIAL_COLUMN_WIDTHS.seq : 0) +
    (props.rowDrag?.enabled ? SPECIAL_COLUMN_WIDTHS.rowDrag : 0) +
    (props.checkboxColumn ? SPECIAL_COLUMN_WIDTHS.checkbox : 0) +
    (props.radioColumn ? SPECIAL_COLUMN_WIDTHS.radio : 0) +
    (props.expandable ? SPECIAL_COLUMN_WIDTHS.expand : 0),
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
  if (visibleLeafColumns.value.some((col) => isNonPixelColumnWidth(getColumnWidth(col)))) {
    return "non-pixel-width";
  }
  return null;
});

const virtualXCtx = useTableVirtualX({
  getColumns: () => visibleLeafColumns.value,
  // 与固定列偏移同源的像素解析（拖拽覆盖优先）——`%` / `auto` 按默认列宽回落
  getWidth: (col) => parseColumnWidthToPx(getColumnWidth(col)),
  getScrollLeft: () => virtualCtx.scrollLeft.value,
  getContainerWidth: () => virtualCtx.containerWidth.value,
  getVirtualScroll: () => shouldUseVirtualScroll.value,
  getConfig: () => props.virtualXConfig,
  getLeadingOffset: () => specialColumnsWidth.value,
  getRenderOptimizeBlockedBy: () => renderOptimizeBlockedBy.value,
});

/**
 * 数据列的实际渲染列 —— **表头 / 表体 / 汇总行 / 表尾必须同源**。
 *
 * 横向虚拟滚动生效时表头与表体拿到的是 `virtualX.columns`（切片列 + 左右占位列）。
 * 汇总行与表尾曾各自固定遍历 `visibleLeafColumns`（全量）⇒ 滚到中间时它们仍是
 * 20 个单元格，而表头只剩可视区那几列：整行宽度与滚动条对不上，首格错位到固定列上。
 */
const renderedColumns = computed(() =>
  virtualXCtx.active.value ? virtualXCtx.columns.value : visibleLeafColumns.value,
);

/** 按列 key 取汇总值：切片后下标不再等于 `visibleLeafColumns` 的位置 */
const summaryByKey = computed(() => {
  const map = new Map<string, string | number | null>();
  const cols = visibleLeafColumns.value;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c) map.set(c.key, summaryCells.value[i] ?? null);
  }
  return map;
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
  const visibleKeys = new Set(visibleLeafColumns.value.map((col) => col.key));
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
  for (const col of visibleLeafColumns.value) {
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
    // ⚠️ 可见列：整行编辑的 `edit-start` / `edit-end` 拿它取「代表列」形参
    getVisibleLeafColumns: () => visibleLeafColumns.value,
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
//
// ⚠️⚠️ 列源必须是 `visibleLeafColumns`（可见列），不能用全量 `leafColumns`：
//    方向键按全量列走时，隐藏列也在导航序列里，而隐藏列**没有 `<td>`** ⇒
//    焦点落到不存在的单元格上（焦点环消失、再按右键无反应）。
const keyboardCtx = useTableKeyboard(
  keyboardConfigRef,
  () => visibleLeafColumns.value,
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
//
// ⚠️⚠️ 列源必须是 `visibleLeafColumns`（可见列）：粘贴从当前单元格向右展开，
//    按全量列走会把值写进**看不见的列**（贴 3 个值只看到 2 个生效）。
// ===========================================================================

const { handleTablePaste } = useTableClipboard({
  editingCell,
  visibleLeafColumns,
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
  contextMenuIndex,
} = useTableContextMenu({
  menuConfig: menuConfigRef,
  emit: emit as (event: string, ...args: unknown[]) => void,
});

/** 菜单定位：右键点固定菜单尺寸，越界时向内收（翻转会闪，clamp 更稳） */
const CONTEXT_MENU_EST_SIZE = { w: 160, h: 180 };
const contextMenuStyle = computed(() => {
  const menuW = typeof window === "undefined" ? 0 : window.innerWidth;
  const menuH = typeof window === "undefined" ? 0 : window.innerHeight;
  return {
    left: `${Math.min(contextMenuState.value.x, Math.max(0, menuW - CONTEXT_MENU_EST_SIZE.w))}px`,
    top: `${Math.min(contextMenuState.value.y, Math.max(0, menuH - CONTEXT_MENU_EST_SIZE.h))}px`,
  };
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
  unsubscribeColumnToggle?.();
  unsubscribeColumnToggleEscape?.();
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

// 编辑 / 选择能力依赖「行唯一标识」，而默认 rowKey `__key` 通常并不存在于业务数据里。
// 这种情况下行与行之间无法区分：写回会退化为按对象引用定位（结果仍正确），
// 但标记去重、拖拽排序、插入高亮等按 key 的功能都会不可靠。开发期直接点名（只提示一次）。
/** 已提示过的 rowKey 字段名（模块级：同一字段只提示一次，避免多实例刷屏） */
const warnedRowKeyFields = new Set<string>();

if (import.meta.env?.DEV) {
  watch(
    () => internalData.value,
    (rows) => {
      const field = props.rowKey;
      if (warnedRowKeyFields.has(field) || rows.length === 0) return;
      const editingEnabled =
        !!props.editConfig || mergedColumns.value.some((col) => col.editor || col.editable);
      const selectionEnabled = !!props.checkboxColumn || !!props.radioColumn;
      if (!editingEnabled && !selectionEnabled) return;
      const missing = rows.some((row) => {
        const value = row[field];
        return value === undefined || value === null || value === "";
      });
      if (missing) {
        warnedRowKeyFields.add(field);
        const isDefaultKey = field === "__key";
        const capability =
          editingEnabled && selectionEnabled
            ? "单元格编辑与行选择"
            : editingEnabled
              ? "单元格编辑"
              : "行选择";
        console.warn(
          isDefaultKey
            ? `[YdTable] 启用了${capability}，但未配置 rowKey（默认字段 "${field}" 在数据中不存在）。` +
                `请显式传入指向唯一字段的 rowKey（例如 :row-key="'id'"），` +
                `否则标记去重、拖拽排序、插入高亮与选中状态将不可靠。`
            : `[YdTable] 启用了${capability}，但传入的 rowKey 字段 "${field}" 在部分数据中为空。` +
                `标记去重、拖拽排序、插入高亮与选中状态将不可靠，请确认该字段在每一行都存在且唯一。`,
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
    // ⚠️ 故意用**全量** `leafColumns`（不是可见列）：这里唯一的用途是
    //    `closeActiveEdit()` 按 **key** 精确找回当前编辑列（改可见列结果相同），
    //    而全量更稳 —— 编辑进行中该列被隐藏时仍能落库收尾，不会丢用户的输入。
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
  // ⚠️ 只给**可见**列建 select 筛选选项：筛选入口在表头，隐藏列没有入口 ⇒
  //    为它算 unique 值既不可达又浪费（`getUniqueValues` 是逐行扫描）。
  for (const col of visibleLeafColumns.value) {
    if (col.filterable && col.filterType === "select") {
      map[col.key] = col.filterOptions?.length
        ? (col.filterOptions as Array<{ label: string; value: unknown }>)
        : getUniqueFilterOptions(col);
    }
  }
  return map;
});

// ── 子组件 props 装配 ────────────────────────────────────────────────────────
//
// ⚠️⚠️ 这里传的是**源**（`props` 对象本身 / `Ref` / 函数），**不是取值快照**。
//    `headerProps` / `bodyProps` 是 computed —— 只有在 computed 内部**读取**才建立依赖。
//    传快照（`stripe: props.stripe`）会让 computed 对那个 prop 零依赖 →
//    **运行期改 prop 子组件不更新**（`stripe` / `rowHeight` / `spanMethod` / `mergeCells`
//    … 全部受影响，属静默缺陷）。该不变式现由 `TableSubPropsSources` 的类型结构性保证
//    （裸值不可赋值给 `Ref<T>`），不再只靠注释与测试兜底。
// ⚠️⚠️ 表头的固定列偏移**不再自己算**：由装配器下发 `getFixedStyle`（= 本文件
//     `useTableFixed` 的 `getFixedStyle`，列源 = `visibleLeafColumns`）—— 与表体同源，
//     隐藏列后不会各自按不同列清单累加而错位（表头曾自带一份 `computeFixedOffsets(全量列)`，
//     与表体「算法同源但列源不同 ⇒ 错位」）。`allColumns` 仍传**全量**列树，但它
//     只供**列拖拽索引**（`getLeafIndex`）使用：拖拽状态来自 `mergedColumns`（全量坐标），
//     剪枝后的列树会让下标错位。
const { headerProps, bodyProps } = useTableSubComponentProps({
  props,
  // 已解析值（考虑全局 config 与显式传入后的结果）
  resolvedStripe,
  resolvedRowHeight,
  resolvedShowOverflowTooltip,
  resolvedSize,
  // 列
  effectiveColumns,
  leafColumns,
  visibleColumns,
  visibleLeafColumns,
  allColumns: effectiveColumns,
  virtualX: virtualXCtx,
  virtualScroll: shouldUseVirtualScroll,
  // 变高行：表体要据此决定「用 min-height（内容定高）还是固定 height」
  autoRowHeight: virtualCtx.autoRowHeight,
  // 表体负责**测量**（它才持有行元素、才判得准时机），这里只做转发
  measureRow: virtualCtx.measureRow,
  // 数据
  displayData,
  expandedRows,
  isAllExpanded,
  insertedRows,
  // 排序 / 筛选 / 列拖拽
  sort: sortCtx,
  filterStates,
  activeFilterColumn,
  filteredKeys,
  filterOptions,
  draggedColumnIndex,
  draggedOverColumnIndex,
  // 选择 / 虚拟滚动 / 树 / 校验 / 列自定义 / 键盘
  selection: selectionCtx,
  virtual: virtualCtx,
  tree: treeCtx,
  validation: validationCtx,
  custom: customCtx,
  keyboard: keyboardCtx,
  // 编辑 / 拖拽 / 单元格样式 / 行键
  editingCell,
  editingRow,
  modifiedCells,
  handleEditSave,
  getVirtualCellStyle,
  getNormalCellStyle,
  getFixedStyle,
  getRowKey,
});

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
