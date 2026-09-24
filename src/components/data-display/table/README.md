# YdTable 表格组件

功能完整的数据表格组件，支持虚拟滚动、排序、筛选、选择、导出等 15+ 项特性。

## 功能

| 功能       | 描述                            |
| ---------- | ------------------------------- |
| 排序       | 单列/多列排序，自定义排序函数   |
| 筛选       | 文本/数字/选择/日期四种筛选类型 |
| 选择       | 复选框多选 + 单选框单选         |
| 虚拟滚动   | 大数据量只渲染可见行            |
| 列宽调整   | 拖拽调整列宽                    |
| 列拖拽排序 | 拖拽调整列顺序                  |
| 导出       | CSV/Excel/JSON 导出             |
| 粘贴       | Ctrl+V 批量粘贴数据到单元格     |
| 键盘导航   | 方向键移动焦点，Enter 进入编辑  |
| 单元格编辑 | 双击或 Enter 进入编辑模式       |
| 行展开     | 展开/折叠行详情                 |
| 树形数据   | 支持树形表格                    |
| 固定列     | 左侧/右侧固定列                 |
| 单元格提示 | 鼠标悬停显示 tooltip            |
| 右键菜单   | 自定义上下文菜单                |
| 分页       | 内置分页组件                    |
| 骨架屏     | 加载状态骨架屏                  |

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
  { field: "id", title: "ID", width: 80, sortable: true },
  { field: "name", title: "姓名", sortable: true },
  { field: "age", title: "年龄", sortable: true },
];

const data = ref([
  { id: 1, name: "张三", age: 25 },
  { id: 2, name: "李四", age: 30 },
]);
</script>
```

## Props

| Prop               | Type                                                                                 | Default     | 描述                                       |
| ------------------ | ------------------------------------------------------------------------------------ | ----------- | ------------------------------------------ |
| data               | `TableRow[]`                                                                         | `[]`        | 表格数据                                   |
| columns            | `Column[]`                                                                           | `[]`        | 列配置                                     |
| rowKey             | `string`                                                                             | `"id"`      | 行唯一标识字段                             |
| height             | `number \| string`                                                                   | `""`        | 表格高度                                   |
| virtualScroll      | `boolean`                                                                            | `false`     | 启用虚拟滚动                               |
| rowHeight          | `number`                                                                             | `48`        | 虚拟滚动行高                               |
| stripe             | `boolean`                                                                            | `false`     | 条纹样式                                   |
| border             | `boolean`                                                                            | `false`     | 边框                                       |
| loading            | `boolean`                                                                            | `false`     | 加载状态                                   |
| skeleton           | `boolean`                                                                            | `false`     | 骨架屏                                     |
| pagination         | `object`                                                                             | `undefined` | 分页配置                                   |
| expandable         | `boolean`                                                                            | `false`     | 启用行展开                                 |
| treeConfig         | `object`                                                                             | `undefined` | 树形配置                                   |
| checkboxConfig     | `object`                                                                             | `undefined` | 复选框配置                                 |
| radioConfig        | `object`                                                                             | `undefined` | 单选框配置                                 |
| sortConfig         | `object`                                                                             | `undefined` | 排序配置                                   |
| filterConfig       | `object`                                                                             | `undefined` | 筛选配置                                   |
| keyboardConfig     | `object`                                                                             | `undefined` | 键盘导航配置                               |
| exportConfig       | `object`                                                                             | `undefined` | 导出配置                                   |
| tooltipConfig      | `object`                                                                             | `undefined` | 单元格提示配置                             |
| contextMenuConfig  | `object`                                                                             | `undefined` | 右键菜单配置                               |
| columnResizeConfig | `object`                                                                             | `undefined` | 列宽调整配置                               |
| fixedConfig        | `object`                                                                             | `undefined` | 固定列配置                                 |
| showSummary        | `boolean`                                                                            | `false`     | 是否显示汇总行，开启后自动对数值列求和     |
| summaryMethod      | `(options: { columns: Column[]; data: TableRow[] }) => (string \| number \| null)[]` | -           | 自定义汇总方法，返回值数组与叶子列一一对应 |
| footerData         | `Record<string, unknown>[]`                                                          | -           | 尾部自定义汇总数据                         |

## Events

| 事件             | 参数                   | 描述         |
| ---------------- | ---------------------- | ------------ |
| sort             | `(key, order)`         | 排序变化     |
| sort-change      | `(sortStates)`         | 排序状态变化 |
| selection-change | `(keys)`               | 选中行变化   |
| radio-change     | `(key)`                | 单选变化     |
| select-all       | `(checked)`            | 全选变化     |
| filter-change    | `(filterStates)`       | 筛选变化     |
| expand           | `(row, index)`         | 行展开       |
| cell-click       | `(row, column, event)` | 单元格点击   |
| cell-dblclick    | `(row, column, event)` | 单元格双击   |
| row-click        | `(row, event)`         | 行点击       |
| paste            | `(event)`              | 粘贴事件     |

## Column 配置

```ts
interface Column {
  field: string; // 数据字段名
  title: string; // 列标题
  width?: number; // 列宽
  minWidth?: number; // 最小列宽
  fixed?: "left" | "right"; // 固定列
  sortable?: boolean; // 可排序
  filterable?: boolean; // 可筛选
  filterType?: "text" | "number" | "select" | "date";
  editor?: "text" | "number"; // 编辑器类型
  children?: Column[]; // 多级表头
  sortMethod?: (a, b) => number; // 自定义排序
  align?: "left" | "center" | "right";
  type?: "checkbox" | "radio" | "seq" | "expand"; // 特殊列
}
```

## Composables

组件内部使用 16 个 composable（均可独立使用）：

```ts
import {
  useTableSort,
  useTableSelection,
  useTableFilter,
  useTableVirtual,
  useTableExport,
  useTableClipboard,
  useTableExpand,
  useTableKeyboard,
  useTableColumnResize,
  useTableFixed,
  useTableTooltip,
  useTableContextMenu,
  useTableTree,
  useTableImport,
  useTableCellEditing,
  useTableSummary,
} from "yd-admin/composables";
```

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
const { focusedCell, editingCell, handleKeydown, startEdit, cancelEdit } = useTableKeyboard(
  keyboardConfig,
  () => leafColumns.value,
  () => displayData.value,
);
```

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
