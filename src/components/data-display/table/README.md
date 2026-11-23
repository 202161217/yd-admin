# YdTable 表格组件

功能完整的数据表格组件，支持虚拟滚动、排序、筛选、选择、导出等 15+ 项特性。

## 功能

| 功能       | 描述                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------ |
| 排序       | 单列/多列排序，自定义排序函数                                                                                      |
| 筛选       | 文本/数字/选择/日期四种筛选类型                                                                                    |
| 选择       | 复选框多选 + 单选框单选                                                                                            |
| 虚拟滚动   | 大数据量只渲染可见行                                                                                               |
| 列宽调整   | 拖拽调整列宽                                                                                                       |
| 列宽自适应 | `width: 'auto'` —— 内容固有宽实测 + 剩余空间均分撑满容器（虚拟模式）                                               |
| 列拖拽排序 | 拖拽调整列顺序                                                                                                     |
| 导出       | CSV/Excel/JSON 导出                                                                                                |
| 粘贴       | Ctrl+V 批量粘贴数据到单元格                                                                                        |
| 键盘导航   | 方向键移动焦点，Enter 进入编辑                                                                                     |
| 单元格编辑 | 双击或 Enter 进入编辑模式                                                                                          |
| 行展开     | 展开/折叠行详情                                                                                                    |
| 树形数据   | 支持树形表格（`children` 嵌套 / `transform` 扁平转树 / `lazy` 懒加载 / `filterDeep` 深度筛选 / `showLine` 连接线） |
| 固定列     | 左侧/右侧固定列                                                                                                    |
| 单元格提示 | 鼠标悬停显示 tooltip                                                                                               |
| 右键菜单   | 自定义上下文菜单                                                                                                   |
| 分页       | 内置分页组件                                                                                                       |
| 骨架屏     | 加载状态骨架屏                                                                                                     |
| 声明式列   | `<YdTableColumn>` 子组件声明列，`#default` / `#header` / `#edit` 槽自定义渲染，`#columns` 槽写多级表头             |

## 基础用法

```vue
<template>
  <YdTable
    :data="data"
    :columns="columns"
    :pagination="{ total: 100, currentPage: 1 }"
    @sort-change="handleSort"
    @selection-change="handleSelection"
  />
</template>

<script setup lang="ts">
import { ref } from "vue";
import { YdTable } from "yd-admin";

const columns = [
  { key: "id", title: "ID", width: 80, sortable: true },
  { key: "name", title: "姓名", sortable: true },
  { key: "age", title: "年龄", sortable: true },
];

const data = ref([
  { id: 1, name: "张三", age: 25 },
  { id: 2, name: "李四", age: 30 },
]);
</script>
```

## Props

> ⚠️ **本表只列分组入口，完整逐项列表（含默认值）见 `docs/components/table.md`。**
> 2026-10-09 核实：本表此前列出的 `sortConfig` / `filterConfig` / `exportConfig` /
> `tooltipConfig` / `contextMenuConfig` / `columnResizeConfig` / `fixedConfig`
> **七个 prop 在组件里根本不存在**（`Props` 接口里没有），照抄会静默失效；
> `checkboxConfig` / `radioConfig` 也不是表级 prop 而是挂在 `Column` 上且从未被读取
> （0.4.9 已改为**表级** prop 并接线）。为避免再次漂移，这里不再复制整张表。

| 分组        | Prop                                                                                                                                                                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 数据 / 列   | `data` · `columns` · `rowKey` · `dataIsolation`                                                                                                                                                                                                                                |
| 外观        | `height` · `maxHeight` · `fillContainer` · `stripe` · `border` · `hover` · `size`                                                                                                                                                                                              |
| 状态        | `loading` · `skeleton` · `loadingText` · `emptyText` · `preserveHeightDuringLoading`                                                                                                                                                                                           |
| 虚拟滚动    | `virtualScroll` · `virtualScrollThreshold` · `virtualXConfig` · `rowHeight` · `autoRowHeight` · `overscan` · `loadMore`                                                                                                                                                        |
| 自动列      | `seqColumn` · `checkboxColumn` · `radioColumn` · `expandable`                                                                                                                                                                                                                  |
| 选择        | `checkboxConfig` · `radioConfig` · `selectedKeys` · `radioValue`                                                                                                                                                                                                               |
| 排序 / 筛选 | `defaultSort`                                                                                                                                                                                                                                                                  |
| 编辑        | `editConfig` · `editRules`                                                                                                                                                                                                                                                     |
| 树形        | `treeConfig`                                                                                                                                                                                                                                                                   |
| 分页        | `currentPage` · `currentPageSize` · `showSizeChanger` · `pageSizeOptions`                                                                                                                                                                                                      |
| 服务端      | `proxyConfig` · `remote`                                                                                                                                                                                                                                                       |
| 汇总        | `showSummary` · `summaryMethod` · `footerData` · `mergeFooterItems`                                                                                                                                                                                                            |
| 其他        | `spanMethod` · `mergeCells` · `menuConfig` · `customConfig` · `importOptions` · `keyboardConfig` · `rowDrag` · `toolbarConfig` · `formatter` · `rowClassName` · `cellClassName` · `rowStyle` · `headerClassName` · `headerStyle` · `headerHeight` · `cellHeight` · `ariaLabel` |

## Events

完整签名以 `table.vue` 的 `Emits` 接口为准（26 个）。常用：

| 事件                                            | 参数                                         | 描述                                       |
| ----------------------------------------------- | -------------------------------------------- | ------------------------------------------ |
| `update:data`                                   | `(data)`                                     | 内部数据变更后回抛（`v-model:data`）       |
| `edit` / `edit-start` / `edit-end`              | `(row, column, value, oldValue)` / …         | 单元格编辑                                 |
| `selection-change` / `radio-change`             | `(keys)` / `(key)`                           | 选中变化                                   |
| `select-all`                                    | `(checked)`                                  | 全选变化                                   |
| `sort` / `sort-change`                          | `(key, order)` / `(sortStates)`              | 排序变化                                   |
| `filter-change`                                 | `(filterStates)`                             | 筛选变化                                   |
| `row-click`                                     | `(row)`                                      | 行点击                                     |
| `cell-click` / `cell-dblclick`                  | `(row, column, index)`                       | 单元格点击                                 |
| `cell-focus`                                    | `(rowIndex, columnKey)`                      | 单元格获得键盘焦点                         |
| `cell-validate`                                 | `(rowIndex, columnKey, valid)`               | 单元格校验结果                             |
| `expand`                                        | `(row, index)`                               | 行展开                                     |
| `tree-expand-change`                            | `({ row, expanded, expandedKeys })`          | 树形展开变化（受控需回写 `expandRowKeys`） |
| `column-resize` / `column-reorder`              | `(key, width)` / `(fromIndex, toIndex)`      | 列宽 / 列序                                |
| `row-drag-end`                                  | `({ dragRow, dropRow, newIndex, oldIndex })` | 行拖拽结束                                 |
| `context-menu`                                  | `({ item, row, column, rowIndex })`          | 右键菜单                                   |
| `import`                                        | `(data)`                                     | 导入完成                                   |
| `scroll-end`                                    | –                                            | 虚拟滚动到底                               |
| `update:currentPage` / `update:currentPageSize` | `(page)` / `(size)`                          | 分页受控                                   |
| `proxy-data-load`                               | `(data, total)`                              | 代理数据加载完成                           |

## Slots

| 插槽      | 插槽 props       | 描述                                                |
| --------- | ---------------- | --------------------------------------------------- |
| `toolbar` | -                | 整体替换工具栏（不传时按 `toolbarConfig` 渲染内置） |
| `empty`   | -                | 空数据态内容（默认 `YdEmpty` + `emptyText`）        |
| `loading` | -                | 加载态内容（默认 `YdSpin` + `loadingText`）         |
| `footer`  | `{ footerData }` | 表尾内容（默认按 `footerData` 渲染）                |

> ⚠️ 状态优先级 `skeleton` > `loading` > `empty` > 数据行：开启 `skeleton` 时加载遮罩
> （含 `loading` 插槽）整体不渲染。列级插槽见 `Column.slots`。

## 编辑与数据回传

**默认单向**：组件对 `data` 的每一行做浅拷贝后存入内部 `shallowRef`，编辑只改内部副本，
父数组不会被就地改写。跨边界只有 `edit` 事件（4 个位置参数 `row, column, value, oldValue`，
`row` 是新对象，需按 `rowKey` 匹配）。

- 提交点：`blur` / `Enter` / `select` 的 `change`（`select`、`number` 的 blur 延迟 200ms）；
  输入过程不逐字符回传。
- 切换单元格（`editConfig.autoClear`，默认 `'commit'`）会**先提交未落库的输入**再关闭编辑态；
  设 `'discard'` 则放弃，设 `false` 则不处理。
- 编辑器取值：`number` 清空回传 `null`（不是 `0`）；`select` 按 `editorOptions` 反查原始类型。
- **`rowKey` 是硬前提**：默认 `'__key'` 通常不存在于业务数据，此时写回退化为按对象引用定位
  （结果仍正确），但标记去重 / 拖拽排序 / 插入高亮不可靠。开发环境会一次性提示。

需要绑定变量自动跟随，直接绑 `v-model:data`（绑了即双向，无需额外开关）：

```vue
<YdTable v-model:data="rows" :columns="columns" row-key="id" />
```

内部会区分「变更来自 props」与「变更来自内部编辑」，前者不回抛，不会形成更新回环；
未绑定时不触发、也不产生拷贝开销。

**数据隔离**：`dataIsolation` 控制内部副本的拷贝深度。

- `'shared'`（默认）：只浅拷贝顶层行对象，**嵌套对象/数组与父组件共享引用**（对齐
  antd / vxe-table / PrimeVue 的通行契约）。父组件必须用不可变更新，就地改嵌套字段
  （`row.meta.tag = "x"`）会穿透进内部却不触发重渲染，出现「数据变了界面没变」。
- `'deep'`：递归深拷贝，两侧完全隔离。代价是派生与回抛各多一次全量遍历（实测 1 万行
  × 20 字段约 2 倍耗时）；`Date` / `Map` / `Set` / 循环引用能正确还原，但函数、DOM 节点、
  类私有字段无法复制，遇到时退化为共享引用并给出开发期警告。

**反向同步**：就地改字段或 `push` 都不会同步到表格，必须替换整个 `data` 数组引用。

数据读取方法：`getData()`（全量副本，深度跟随 `dataIsolation`）、`getDisplayData()`
（排序/筛选/分页/树扁平化后）、`setData(rows)`、`getModifiedRecords()`、
`getInsertedRows()`、`getEditRecords()`。

## Column 配置

> 完整列表见 `docs/components/table.md` 的「Column 列配置」小节。以下为常用项。
> ⚠️ 字段名是 **`key`**（不是 `field`）。

```ts
interface Column {
  key: string; // 数据字段名（必填）
  title: string; // 列标题（必填）
  type?: "seq" | "checkbox" | "radio"; // 标记特殊列：被汇总/键盘/列自定义跳过
  width?: number | string;
  minWidth?: number | string;
  maxWidth?: number | string;
  fixed?: "left" | "right";
  align?: "left" | "center" | "right";
  headerAlign?: "left" | "center" | "right";
  sortable?: boolean;
  multipleSortable?: boolean;
  resizable?: boolean;
  draggable?: boolean;
  filterable?: boolean;
  filterType?: "text" | "number" | "select" | "date";
  filterOptions?: Array<{ label: string; value: string | number }>;
  showOverflowTooltip?: boolean;
  formatter?: (value: unknown, row: Record<string, unknown>, column: Column) => string | number;
  sortMethod?: (a: Record<string, unknown>, b: Record<string, unknown>) => number;
  children?: Column[]; // 多级表头
  // 编辑
  editable?: boolean;
  editor?: "input" | "select" | "number" | "date" | "textarea";
  editorOptions?: {
    options?: Array<{ label: string; value: string | number }>;
    placeholder?: string;
    disabled?: boolean;
  };
  slots?: { default?: string; header?: string; edit?: string };
  renderCell?: (row: Record<string, unknown>, column: Column, rowIndex: number) => VNode;
}
```

> `width` 支持 `'auto'`（列宽**内容自适应** + 剩余空间均分撑满容器）：虚拟滚动模式下由组件
> **实测**内容固有宽后写成像素宽，普通模式仍交给浏览器（`table-layout: auto`）。
> 详见 `docs/components/table.md` 的「列宽自适应（`auto`）」。

> 0.4.9 删除了 `Column.checkboxConfig` / `Column.radioConfig` / `Column.defaultSortOrder` /
> `Column._rowSpan` —— 它们从未被读取。复选框/单选框配置改挂**表级** `checkboxConfig` /
> `radioConfig`，默认排序改用表级 `defaultSort`。

## 声明式列 <YdTableColumn>

同一份 `Column` 也可以用子组件写在模板里，注册机制是 `provide/inject`（不是渲染插槽）：

```vue
<YdTable :data="rows" row-key="id">
  <YdTableColumn field="name" title="姓名" width="120" sortable />

  <!-- 多级表头：子列写在分组列自己的 #columns 里 -->
  <YdTableColumn title="联系方式">
    <template #columns>
      <YdTableColumn field="phone" title="手机" />
      <YdTableColumn field="email" title="邮箱" />
    </template>
  </YdTableColumn>

  <!-- 自定义单元格：#default 槽即 renderCell（槽优先于 renderCell prop） -->
  <YdTableColumn field="status" title="状态">
    <template #default="{ row }">
      <YdTag :type="row.status === 'active' ? 'success' : 'info'">{{ row.status }}</YdTag>
    </template>
  </YdTableColumn>
</YdTable>
```

- 声明式列**追加在** `columns` 数组之后；不传数组时全部列都来自声明式。
- 属性名与 `Column` 同名字段一致，`key` 是 Vue 保留属性 → 用 `field` / `columnKey`（后者优先）。
- `#default` / `#header` / `#edit` 分别映射到 `renderCell` / `renderHeader` / `renderEdit`，
  `#columns` 映射到 `children`。`renderEdit` 仍需声明 `editable` + `editor`。
- ⚠️ **子列必须写 `#columns`，不能写默认插槽**：默认插槽是单元格内容，会被转发进每个单元格，
  写进去会把列声明按单元格重复注册 → `Maximum recursive updates exceeded`。
- 内部把 `props.columns` 与声明式列合并成单一列源 `mergedColumns`，下游所有 composable
  （排序 / 筛选 / 列显隐 / 导出 / 自动列宽 / 列宽拖拽 / 单元格编辑）改读它。

完整说明见 `docs/components/table.md` 的「声明式列」。

## Composables

组件内部使用 24 个 composable，用于拆分状态与副作用。

::: warning 它们**不是公开 API**，不能 `import` 使用
本包**没有** `yd-admin/composables` 这个子路径入口 —— `package.json` 的 `exports` 里
只有 `"."`、`./base`、`./data-display`、`./data-display/table` 等分类入口，
而 `src/composables/index.ts` 只导出通用 composable（`useNamespace` / `useChat` /
`useOverlay` …），**不含任何 `useTable*`**。

> ⚠️ 本文档此前给出的 `import { useTableSort } from "yd-admin/composables"` 是**错的**，
> 该入口不存在，照抄会直接解析失败。下面逐项列出，是为了说明**内部实现结构**
> （便于读源码、定位行为、提 PR），**不是**可以 import 的公开接口。

需要定制行为时，请走组件公开的 **props / events / `defineExpose` 方法**
（见本文档上方各表与 `docs/components/table.md`）。
:::

| composable                  | 职责                                                                   |
| --------------------------- | ---------------------------------------------------------------------- |
| `useTableSort`              | 排序状态与 `sort-change`                                               |
| `useTableSelection`         | 复选/单选状态，发射 `selection-change` / `radio-change` / `select-all` |
| `useTableFilter`            | 列筛选状态                                                             |
| `useTableVirtual`           | 虚拟滚动窗口计算                                                       |
| `useTableAutoWidth`         | 列宽 `auto` 的内容实测与剩余均分（仅虚拟模式）                         |
| `useTableExport`            | 导出（CSV/Excel/JSON）                                                 |
| `useTableClipboard`         | 复制 / 粘贴单元格                                                      |
| `useTableExpand`            | 展开行                                                                 |
| `useTableKeyboard`          | 键盘导航（焦点格 / 编辑态）                                            |
| `useTableColumnResize`      | 列宽拖拽                                                               |
| `useTableFixed`             | 固定列/表头                                                            |
| `useTableTooltip`           | 单元格 tooltip                                                         |
| `useTableContextMenu`       | 右键菜单                                                               |
| `useTableTree`              | 树形数据展平                                                           |
| `useTableImport`            | 导入解析                                                               |
| `useTableCellEditing`       | 单元格编辑状态                                                         |
| `useTableSummary`           | 合计行                                                                 |
| `useTableCustom`            | 列显示/隐藏                                                            |
| `useTableValidation`        | 单元格校验                                                             |
| `useTableProxy`             | 服务端分页代理                                                         |
| `useTableRowHandlers`       | 行/单元格事件包装                                                      |
| `useTableSelectionHandlers` | 选择事件包装（**纯委托**，发射点唯一在 `useTableSelection`）           |
| `useTableFilterHandlers`    | 筛选事件包装 + 点击外部关闭                                            |
| `useTableSubComponentProps` | 向 `YdTableHeader` / `YdTableBody` 组装 props                          |

### useTableSort

排序状态管理。

```ts
const { sortedData, handleSort, sortBy, clearSort } = useTableSort(
  () => dataSource.value,
  () => false, // isRemote
  emit,
  () => columns.value, // optional: for custom sortMethod
);
```

### useTableSelection

选择状态管理（复选框 + 单选框）。

```ts
const {
  selectedKeys,
  isAllChecked,
  isIndeterminate,
  toggleRowSelection,
  toggleAllSelection,
  clearSelection,
} = useTableSelection(
  { getData: () => data.value, rowKey: "id", checkboxConfig: { disabled: (row) => row.locked } },
  emit,
);
```

> `checkboxConfig` / `radioConfig` 接受**对象 / ref / getter**（`MaybeRefOrGetter`）。
> 从组件里调用时请传 `() => props.checkboxConfig`：裸对象会在 setup 里被解构成快照，
> 父组件之后换 `disabled` / `beforeCheck` 函数就再也看不到了（0.4.9 起组件内已按 getter 传）。

### useTableFilter

列筛选状态管理。

```ts
const { filterStates, applyFilter, clearFilter, clearAllFilters, activeFilterCount } =
  useTableFilter(
    {
      columns: computedColumns,
      dataSource: computedData,
      remote: computed(false),
      getCurrentPage: () => currentPage,
      e: (c) => c,
    },
    emit,
  );
```

### useTableExpand

行展开/折叠管理。

```ts
const { expandedRows, isAllExpanded, toggleExpand, toggleExpandAll } = useTableExpand(
  { getDisplayData: () => data.value, getRowKey: (row) => row.id, expandable: true },
  emit,
);
```

### useTableKeyboard

键盘导航与单元格编辑。

```ts
const { focusedCell, editingCell, isEnabled, handleKeydown, startEdit, cancelEdit } =
  useTableKeyboard(
    keyboardConfig,
    () => leafColumns.value,
    () => displayData.value,
    { isCellEditable: (rowIndex, columnKey) => /* … */ true },
  );
```

> 0.5.0 起组件内**已接线**：`table.vue` 把 `handleKeydown` 绑在根元素
> （`<div tabindex="0">`，仅在 `keyboardConfig.enabled === true` 时给
> `tabindex`），并补了「点击单元格 → 设焦点格 + `focus()` 根元素」这一步
> —— 少了这一步，点击后事件目标是 `body`，keydown 冒泡不到根元素，键盘导航等于没接。
>
> ⚠️ 根元素**不再**承载 `role="table"`：它不包含任何行，语义已下沉 ——
> 非虚拟模式由原生 `<table>` 承担，虚拟模式由 `role="table"` 的
> `virtual-container` 承担（带 `aria-rowcount` + 行级 `aria-rowindex`）。
>
> 交互约定与已知 a11y 限制见 `types.ts` 的 `KeyboardConfig` 注释。

### useTableExport

CSV/Excel/JSON 导出。

```ts
const { exportToCSV, exportToExcel, exportToJSON } = useTableExport({
  columns: () => columns.value,
  data: () => data.value,
  filename: "table-data",
});
```

### useTableClipboard

Ctrl+V 批量粘贴到单元格。

```ts
const { handleTablePaste } = useTableClipboard({
  editingCell,
  leafColumns,
  displayData,
  handleEditSave,
});
```

## 按需导入（子路径入口）

table 是 `data-display` 里体积最大的单体（含 23 个 `use-table-*` composable）。
从 0.4.7 起提供独立子路径入口，非 table 用户不再连带整份 table 代码：

```ts
import { YdTable } from "yd-admin/data-display/table"; // 只拉 table
import { YdCard } from "yd-admin/data-display"; // 不再连带 table
```

实测 `data-display` 主 chunk 319.97 kB → 115.76 kB（gzip 68.47 → 23.96 kB）。
主 barrel `yd-admin/data-display` 仍原样导出 `YdTable`，现有用法零影响。

## 暴露方法

共 48 个，通过模板 ref 访问；另有 12 个**分组对象**（`selection` / `edit` / `rows` / `cols` /
`sort` / `filters` / `tree` / `validation` / `keyboard` / `export` / `import` / `view`），
分组成员与对应扁平方法是同一函数引用，仅用于按域发现 API。

完整签名表见 [`docs/components/table.md`](../../../../docs/components/table.md#暴露方法)。

⚠️ 两条最容易踩的签名：

- `isZoomed` 是**值**（`boolean`）不是函数 —— `tableRef.value.isZoomed()` 会抛
  「isZoomed is not a function」。
- `startRowEdit` 收的是**行下标**（`rowIndex: number`）不是行对象；传对象会静默编辑到错误的那一行。

类型一致性由编译期契约 `src/types/table-instance-contract.ts` 钉死（`vue-tsc` 阶段逐成员严格比对）。
