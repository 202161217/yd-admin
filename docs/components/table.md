# Table 表格

数据表格组件，支持虚拟滚动、列排序、列筛选、列拖拽排序、列宽调整等功能。

## v0.1.46 修复说明

::: tip v0.1.46 更新
Table 虚拟滚动修复：虚拟模式使用固定 `height` 替代 `maxHeight`，修复虚拟滚动高度异常问题。

新增 `maxHeight` 属性，用于非虚拟滚动模式下的最大高度控制。优先级：`height` > `maxHeight`。
:::

::: tip v0.1.47 增强
虚拟滚动支持 `maxHeight` 作为 fallback：当未设置 `height` 时，虚拟滚动会自动使用 `maxHeight` 作为固定高度容器。

新增 `fillContainer` 属性：非虚拟滚动模式下，强制表格填满父容器高度（使用 `height: 100%`）。

| 模式       | height    | maxHeight | fillContainer | 实际行为                             |
| ---------- | --------- | --------- | ------------- | ------------------------------------ |
| 虚拟滚动   | ✅ 设置   | -         | -             | `height` 作为固定高度                |
| 虚拟滚动   | ❌ 未设置 | ✅ 设置   | -             | `maxHeight` 作为固定高度（fallback） |
| 虚拟滚动   | ✅ 设置   | ✅ 设置   | -             | `height` 优先                        |
| 非虚拟滚动 | ✅ 设置   | -         | ❌            | 转为 `max-height` CSS                |
| 非虚拟滚动 | ❌ 未设置 | ✅ 设置   | ❌            | `max-height` CSS                     |
| 非虚拟滚动 | -         | -         | ✅            | `height: 100%` 填满容器              |
| :::        |

:::demo src=./demos/TableDemo.vue
:::

## 自动列居中

序号列、复选框列、单选按钮列、展开列等自动生成的列默认居中对齐，支持普通模式和虚拟滚动模式。

:::demo src=./demos/TableAutoColumnsDemo.vue
:::

<script setup>
import { ref } from 'vue'
import YdTable from '../../src/components/data-display/table/table.vue'
const tableData = ref([
  { name: '张三', age: 25 },
  { name: '李四', age: 30 }
])
const columns = ref([
  { key: 'name', label: '姓名' },
  { key: 'age', label: '年龄' }
])
</script>

## 基础用法

```vue
<template>
  <YdTable :dataSource="data" :columns="columns" />
</template>

<script setup>
import { ref } from "vue";

const data = ref([
  { id: 1, name: "张三", age: 25, status: "active" },
  { id: 2, name: "李四", age: 30, status: "inactive" },
]);

const columns = ref([
  { title: "ID", key: "id", width: "80px" },
  { title: "姓名", key: "name", sortable: true, filterable: true },
  { title: "年龄", key: "age", sortable: true, filterable: true, filterType: "number" },
  { title: "状态", key: "status", filterable: true, filterType: "select" },
]);
</script>
```

## 列筛选

为列设置 `filterable: true` 即可启用筛选功能。支持四种筛选类型：

### 文本筛选（默认）

```vue
{ title: '姓名', key: 'name', filterable: true } // 支持：包含、等于、开头是、结尾是
```

### 数值筛选

```vue
{ title: '年龄', key: 'age', filterable: true, filterType: 'number' } // 支持：范围筛选（最小值 ~
最大值）
```

### 多选筛选

```vue
{ title: '状态', key: 'status', filterable: true, filterType: 'select' } // 自动从数据中提取唯一值
// 或自定义选项 { title: '状态', key: 'status', filterable: true, filterType: 'select',
filterOptions: [ { label: '启用', value: 'active' }, { label: '禁用', value: 'inactive' }, ], }
```

### 日期筛选

```vue
{ title: '创建时间', key: 'createTime', filterable: true, filterType: 'date' }
```

### 远程模式筛选

在 `remote` 模式下，筛选条件通过 `filter-change` 事件传递给父组件：

```vue
<template>
  <YdTable :dataSource="data" :columns="columns" remote @filter-change="handleFilterChange" />
</template>

<script setup>
function handleFilterChange(filterStates) {
  // filterStates 包含所有列的筛选状态
  // 发送到服务端进行筛选
  console.log(filterStates);
}
</script>
```

## 列排序

```vue
// 单列排序 { title: '姓名', key: 'name', sortable: true } // 多列排序（Shift+点击） { title:
'姓名', key: 'name', sortable: true, multipleSortable: true }
```

## 列拖拽排序

```vue
{ title: '姓名', key: 'name', draggable: true }
```

## 列宽调整

```vue
{ title: '姓名', key: 'name', resizable: true }
```

## 虚拟滚动

```vue
<YdTable :dataSource="largeData" :columns="columns" virtualScroll :rowHeight="48" :height="500" />
```

## 高度控制

### 固定高度（虚拟滚动）

```vue
<YdTable :dataSource="data" :columns="columns" virtualScroll :height="500" />
```

### 最大高度（非虚拟滚动）

```vue
<YdTable :dataSource="data" :columns="columns" :maxHeight="500" />
```

### 高度优先级

- **虚拟滚动模式**：`height` 优先，`maxHeight` 被忽略
- **非虚拟滚动模式**：`height` 优先于 `maxHeight`；如果只设置 `maxHeight`，则使用最大高度

## 汇总行

### 自动求和

开启 `showSummary` 后，组件自动对数值列求和，非数值列留空。

```vue
<YdTable :data="data" :columns="columns" showSummary />
```

### 自定义汇总

传入 `summaryMethod` 覆盖默认求和行为，返回值数组与叶子列一一对应。

```vue
<template>
  <YdTable :data="data" :columns="columns" showSummary :summaryMethod="customSummary" />
</template>

<script setup>
const customSummary = ({ columns, data }) => {
  return columns.map((col) => {
    if (col.field === "name") return "合计";
    if (col.field === "amount") return data.reduce((sum, row) => sum + row.amount, 0);
    return "";
  });
};
</script>
```

## 属性

### 表格属性

| 属性名              | 类型                                                                                 | 默认值              | 说明                                                           |
| ------------------- | ------------------------------------------------------------------------------------ | ------------------- | -------------------------------------------------------------- |
| dataSource          | `Record<string, unknown>[]`                                                          | `[]`                | 表格数据                                                       |
| columns             | `Column[]`                                                                           | `[]`                | 列配置                                                         |
| loading             | `boolean`                                                                            | `false`             | 加载状态                                                       |
| loadingText         | `string`                                                                             | `'加载中...'`       | 加载提示文本                                                   |
| skeleton            | `boolean`                                                                            | `false`             | 显示骨架屏                                                     |
| skeletonRows        | `number`                                                                             | `5`                 | 骨架屏行数                                                     |
| pagination          | `boolean`                                                                            | `false`             | 启用分页                                                       |
| pageSize            | `number`                                                                             | `10`                | 每页条数                                                       |
| hover               | `boolean`                                                                            | `true`              | 行悬停效果                                                     |
| stripe              | `boolean`                                                                            | `false`             | 斑马纹                                                         |
| bordered            | `boolean`                                                                            | `false`             | 边框                                                           |
| emptyText           | `string`                                                                             | `'暂无数据'`        | 空数据提示                                                     |
| height              | `string \| number`                                                                   | `undefined`         | 表格高度                                                       |
| maxHeight           | `string \| number`                                                                   | `undefined`         | 最大高度（非虚拟滚动）                                         |
| stickyHeader        | `boolean`                                                                            | `false`             | 固定表头                                                       |
| expandable          | `boolean`                                                                            | `false`             | 可展开行                                                       |
| virtualScroll       | `boolean`                                                                            | `false`             | 虚拟滚动                                                       |
| rowHeight           | `number`                                                                             | `48`                | 行高（虚拟滚动）                                               |
| overscan            | `number`                                                                             | `5`                 | 预渲染行数                                                     |
| showOverflowTooltip | `boolean`                                                                            | `false`             | 全局溢出提示                                                   |
| exportable          | `boolean`                                                                            | `false`             | 启用导出工具栏                                                 |
| exportFilename      | `string`                                                                             | `'table-data'`      | 导出文件名前缀                                                 |
| remote              | `boolean`                                                                            | `false`             | 远程模式                                                       |
| total               | `number`                                                                             | `0`                 | 总记录数（远程模式）                                           |
| loadMore            | `boolean`                                                                            | `false`             | 滚动加载更多                                                   |
| rowKey              | `string`                                                                             | `'__key'`           | 行唯一标识字段名                                               |
| size                | `'mini' \| 'small' \| 'medium' \| 'large'`                                           | `'medium'`          | 表格尺寸                                                       |
| seqColumn           | `boolean`                                                                            | `false`             | 显示序号列                                                     |
| checkboxColumn      | `boolean`                                                                            | `false`             | 显示复选框列                                                   |
| radioColumn         | `boolean`                                                                            | `false`             | 显示单选框列                                                   |
| selectedKeys        | `(string \| number)[]`                                                               | -                   | 受控：已选中行 key 列表                                        |
| radioValue          | `string \| number \| null`                                                           | -                   | 受控：单选框选中的行 key                                       |
| showSizeChanger     | `boolean`                                                                            | `false`             | 显示每页条数选择器                                             |
| pageSizeOptions     | `number[]`                                                                           | `[10, 20, 50, 100]` | 每页条数选项                                                   |
| ariaLabel           | `string`                                                                             | `undefined`         | 无障碍标签                                                     |
| formatter           | `FormatterFunction`                                                                  | -                   | 全局列格式化函数                                               |
| rowClassName        | `RowClassNameFunction`                                                               | -                   | 行样式类名函数                                                 |
| cellClassName       | `CellClassNameFunction`                                                              | -                   | 单元格样式类名函数                                             |
| headerClassName     | `HeaderClassNameFunction`                                                            | -                   | 列头样式类名函数                                               |
| rowStyle            | `RowStyleFunction`                                                                   | -                   | 行内样式函数                                                   |
| headerStyle         | `HeaderStyleFunction`                                                                | -                   | 列头内样式函数                                                 |
| showSummary         | `boolean`                                                                            | `false`             | 是否显示汇总行，开启后自动对数值列求和                         |
| summaryMethod       | `(options: { columns: Column[]; data: TableRow[] }) => (string \| number \| null)[]` | -                   | 自定义汇总方法，返回值数组与叶子列一一对应，传入时覆盖默认求和 |
| footerData          | `Record<string, unknown>[]`                                                          | -                   | 尾部汇总数据                                                   |
| spanMethod          | `SpanMethodFunction`                                                                 | -                   | 单元格合并方法                                                 |
| defaultSort         | `{ key: string, order: 'asc' \| 'desc' }`                                            | -                   | 默认排序配置                                                   |
| editConfig          | `EditConfig`                                                                         | -                   | 单元格编辑配置                                                 |
| menuConfig          | `MenuConfig`                                                                         | -                   | 右键菜单配置                                                   |
| treeConfig          | `TreeConfig`                                                                         | -                   | 树形表格配置                                                   |
| editRules           | `EditRules`                                                                          | -                   | 编辑验证规则                                                   |
| customConfig        | `CustomConfig`                                                                       | -                   | 列自定义配置                                                   |
| importOptions       | `ImportOptions`                                                                      | -                   | 导入配置                                                       |
| keyboardConfig      | `KeyboardConfig`                                                                     | -                   | 键盘导航配置                                                   |
| rowDrag             | `RowDragConfig`                                                                      | -                   | 行拖拽配置                                                     |

### EditConfig

| 属性名           | 类型                                         | 默认值    | 说明                 |
| ---------------- | -------------------------------------------- | --------- | -------------------- |
| trigger          | `'click' \| 'dblclick'`                      | `'click'` | 触发编辑方式         |
| mode             | `'cell' \| 'row'`                            | `'cell'`  | 编辑模式             |
| beforeEdit       | `({ row, column }) => boolean`               | -         | 编辑前拦截           |
| afterEdit        | `({ row, column, value, oldValue }) => void` | -         | 编辑后回调           |
| showUpdateStatus | `boolean`                                    | `true`    | 已修改单元格高亮     |
| showInsertStatus | `boolean`                                    | `true`    | 新增高亮             |
| autoClear        | `boolean`                                    | `true`    | 点击外部自动清除编辑 |
| editLock         | `boolean`                                    | `true`    | 编辑锁，防止并发编辑 |
| activeMethod     | `({ row, column }) => boolean`               | -         | 可编辑条件动态控制   |

### TreeConfig

| 属性名           | 类型      | 默认值       | 说明              |
| ---------------- | --------- | ------------ | ----------------- |
| childrenField    | `string`  | `'children'` | children 字段名   |
| rowField         | `string`  | `'id'`       | 行唯一标识字段名  |
| indent           | `number`  | `20`         | 缩进像素值        |
| defaultExpandAll | `boolean` | `false`      | 默认展开所有节点  |
| expandIcon       | `string`  | -            | 展开/折叠图标名称 |
| expandIconSize   | `number`  | `12`         | 展开图标尺寸      |

### MenuConfig

| 属性名 | 类型                                                                    | 说明                     |
| ------ | ----------------------------------------------------------------------- | ------------------------ |
| items  | `ContextMenuItem[] \| ({ row, column, rowIndex }) => ContextMenuItem[]` | 菜单项列表或动态返回函数 |

### ContextMenuItem

| 属性名   | 类型      | 说明             |
| -------- | --------- | ---------------- |
| key      | `string`  | 唯一标识         |
| label    | `string`  | 显示文本         |
| icon     | `string`  | 图标名称         |
| disabled | `boolean` | 是否禁用         |
| divider  | `boolean` | 此项后显示分割线 |

### CustomConfig

| 属性名            | 类型       | 默认值  | 说明                       |
| ----------------- | ---------- | ------- | -------------------------- |
| enabled           | `boolean`  | `false` | 是否允许列自定义           |
| storageKey        | `string`   | -       | 持久化 key（localStorage） |
| defaultHidden     | `string[]` | `[]`    | 默认隐藏的列 key 列表      |
| showToolbarButton | `boolean`  | `true`  | 是否显示「列」按钮         |

### KeyboardConfig

| 属性名         | 类型                         | 默认值   | 说明                         |
| -------------- | ---------------------------- | -------- | ---------------------------- |
| enabled        | `boolean`                    | `false`  | 是否启用键盘导航             |
| editOnNavigate | `boolean`                    | `false`  | 方向键移动时是否自动开始编辑 |
| loop           | `boolean`                    | `true`   | Tab 键是否循环               |
| enterAction    | `'edit' \| 'next' \| 'none'` | `'edit'` | Enter 键行为                 |

### RowDragConfig

| 属性名    | 类型                                                                    | 默认值  | 说明           |
| --------- | ----------------------------------------------------------------------- | ------- | -------------- |
| enabled   | `boolean`                                                               | `false` | 是否启用行拖拽 |
| onDragEnd | `({ dragRow, dropRow, newIndex, oldIndex, data }) => Record[] \| false` | -       | 拖拽结束回调   |

### ImportOptions

| 属性名     | 类型                       | 说明             |
| ---------- | -------------------------- | ---------------- |
| mapper     | `(raw) => Record`          | 导入数据映射函数 |
| onImported | `(data: Record[]) => void` | 导入完成回调     |
| accept     | `string`                   | 允许的文件类型   |

### Column 列配置

| 属性名              | 类型                                                      | 默认值      | 说明                               |
| ------------------- | --------------------------------------------------------- | ----------- | ---------------------------------- |
| type                | `'seq' \| 'checkbox' \| 'radio'`                          | -           | 特殊列类型                         |
| title               | `string`                                                  | -           | 列标题                             |
| key                 | `string`                                                  | -           | 列字段名                           |
| width               | `string \| number`                                        | `undefined` | 列宽度                             |
| minWidth            | `string \| number`                                        | `undefined` | 列最小宽度                         |
| sortable            | `boolean`                                                 | `false`     | 启用排序                           |
| multipleSortable    | `boolean`                                                 | `false`     | 支持多列排序                       |
| resizable           | `boolean`                                                 | `false`     | 支持调整列宽                       |
| draggable           | `boolean`                                                 | `false`     | 支持拖拽排序                       |
| filterable          | `boolean`                                                 | `false`     | 启用筛选                           |
| filterType          | `'text' \| 'number' \| 'select' \| 'date'`                | `'text'`    | 筛选类型                           |
| filterOptions       | `Array<{ label: string, value: string \| number }>`       | `[]`        | 筛选选项（select 类型）            |
| align               | `'left' \| 'center' \| 'right'`                           | `'left'`    | 对齐方式                           |
| headerAlign         | `'left' \| 'center' \| 'right'`                           | -           | 列头对齐方式（不设置则使用 align） |
| fixed               | `'left' \| 'right'`                                       | `undefined` | 固定列                             |
| showOverflowTooltip | `boolean`                                                 | `false`     | 溢出显示提示                       |
| formatter           | `(value, row, column) => string \| number`                | -           | 列格式化函数                       |
| checkboxConfig      | `CheckboxConfig`                                          | -           | 复选框列配置（type="checkbox" 时） |
| radioConfig         | `RadioConfig`                                             | -           | 单选框列配置（type="radio" 时）    |
| children            | `Column[]`                                                | -           | 多级表头子列定义                   |
| editable            | `boolean`                                                 | `false`     | 是否可编辑                         |
| editor              | `'input' \| 'select' \| 'number' \| 'date' \| 'textarea'` | -           | 单元格编辑器类型                   |
| editorOptions       | `{ options?, placeholder?, disabled? }`                   | -           | 编辑器配置                         |
| sortMethod          | `(a, b) => number`                                        | -           | 自定义排序方法                     |
| defaultSortOrder    | `'asc' \| 'desc' \| null`                                 | `null`      | 默认排序方向                       |
| slots               | `{ default?, header?, edit? }`                            | -           | 声明式 slot 映射                   |
| renderCell          | `(row, column, rowIndex) => VNode`                        | -           | 自定义单元格渲染函数               |

### CheckboxConfig

| 属性名      | 类型                      | 说明               |
| ----------- | ------------------------- | ------------------ |
| showAll     | `boolean`                 | 是否显示全选复选框 |
| disabled    | `(row, index) => boolean` | 禁用行选择的条件   |
| beforeCheck | `(row, index) => boolean` | 勾选前的拦截       |

### RadioConfig

| 属性名   | 类型                      | 说明             |
| -------- | ------------------------- | ---------------- |
| disabled | `(row, index) => boolean` | 禁用行选择的条件 |

## 事件

| 事件名             | 参数                                          | 说明           |
| ------------------ | --------------------------------------------- | -------------- |
| sort               | `(key: string, order: string)`                | 排序变化       |
| sort-change        | `(sortStates: SortState[])`                   | 多列排序变化   |
| filter-change      | `(filterStates: Record<string, FilterState>)` | 筛选变化       |
| update:currentPage | `(page: number)`                              | 页码变化       |
| update:pageSize    | `(pageSize: number)`                          | 每页条数变化   |
| row-click          | `(row: Record<string, unknown>)`              | 行点击         |
| cell-click         | `(row, column, index)`                        | 单元格点击     |
| cell-dblclick      | `(row, column, index)`                        | 单元格双击     |
| expand             | `(row, index)`                                | 行展开         |
| scroll-end         | `-`                                           | 滚动到底部     |
| column-resize      | `(key, width)`                                | 列宽调整       |
| column-reorder     | `(fromIndex, toIndex)`                        | 列拖拽排序     |
| selection-change   | `(keys: (string \| number)[])`                | 复选框选中变化 |
| radio-change       | `(key: string \| number \| null)`             | 单选框选中变化 |
| select-all         | `(checked: boolean)`                          | 全选/取消全选  |
| edit               | `(row, column, value, oldValue)`              | 单元格编辑完成 |
| edit-start         | `(row, column)`                               | 开始编辑       |
| edit-end           | `(row, column)`                               | 结束编辑       |
| context-menu       | `({ item, row, column?, rowIndex })`          | 右键菜单点击   |
| cell-validate      | `(rowIndex, columnKey, valid)`                | 单元格验证结果 |
| import             | `(data: Record<string, unknown>[])`           | 数据导入       |
| cell-focus         | `(rowIndex, columnKey)`                       | 单元格获得焦点 |
| row-drag-end       | `({ dragRow, dropRow, newIndex, oldIndex })`  | 行拖拽结束     |

## 暴露方法

| 方法名               | 参数                  | 说明                 |
| -------------------- | --------------------- | -------------------- |
| exportToCSV          | `(filename?: string)` | 导出 CSV             |
| exportToExcel        | `(filename?: string)` | 导出 Excel           |
| exportToJSON         | `(filename?: string)` | 导出 JSON            |
| clearAllFilters      | `-`                   | 清除所有筛选         |
| getActiveFilterCount | `-`                   | 获取活跃筛选数量     |
| clearSelection       | `-`                   | 清除复选框选中       |
| getSelectedRows      | `-`                   | 获取已选中行数据     |
| setSelection         | `(keys)`              | 设置选中行           |
| clearRadio           | `-`                   | 清除单选框选中       |
| setRadioValue        | `(key)`               | 设置单选框选中值     |
| expandAll            | `-`                   | 展开所有树形节点     |
| collapseAll          | `-`                   | 折叠所有树形节点     |
| toggleExpandRow      | `(key)`               | 切换行展开/折叠      |
| validateAll          | `-`                   | 验证所有可编辑单元格 |
| validateRow          | `(rowIndex)`          | 验证指定行           |

::: tip 右键菜单尺寸与 CSS 变量覆盖
Table 的右键菜单（context menu）通过 `<Teleport to="body">` 渲染到 `<body>` 下，其尺寸样式（padding、font-size）使用固定值定义，确保在不同 `size` 属性（`mini`/`small`/`medium`/`large`）下正确显示。

如果你覆盖了 `--yd-spacing-*` 或 `--yd-font-size-*` 变量，右键菜单的间距和字号不会随之变化。右键菜单的尺寸由 Table 的 `size` 属性控制，与全局 CSS 变量解耦。
:::
