# Table 表格

数据表格组件，支持虚拟滚动、列排序、列筛选、列拖拽排序、列宽调整等功能。

::: warning v0.4.10：`keyboardConfig` 已真正接线（0.4.9 时整组不可达）
0.4.9 时 `useTableKeyboard` 的 `handleKeydown` 没有绑定到任何 DOM 事件上，
`enabled` / `loop` / `enterAction` 全部观察不到效果。0.4.10 已修：

- 根元素在 `keyboardConfig.enabled === true` 时带 `tabindex="0"`，`keydown` 绑在根元素上；
- **点击单元格**会设置焦点格并把焦点交给表格 —— 单元格是普通 `div`，不这样做的话
  keydown 的事件目标是 `body`，根本冒泡不到根元素上的监听器；
- `enabled` 默认值改为 **`false`（opt-in）**。此前实现判的是 `!== false`（默认开），
  但那条路径从未接线，所以「默认开」只是纸面语义，没有任何既有行为依赖它；
- `loop` 改为**方向键**在边界是否循环（原文档写「Tab 键是否循环」；Tab 现在**不被拦截**
  —— 拦 Tab 会让表格变成键盘陷阱，违反 WCAG 2.1.2）。

⚠️ 已知限制：根元素 `role` 仍是 `table`（不是 ARIA `grid`），焦点格高亮（`td--focused` 外框）
**只是视觉提示**，读屏软件不会播报「当前单元格」。
:::

::: warning v0.4.9 破坏性变更：删除了一批「声明了但从未生效」的字段
以下字段此前**在类型里存在、在文档里被写成可用功能，但整条链路没有任何读取点** ——
写上去不报错、也不生效。本次一律删除，改用**确实生效**的等价项：

| 已删除                                         | 替代                                                                         |
| ---------------------------------------------- | ---------------------------------------------------------------------------- |
| `Column.defaultSortOrder`                      | 表级 `defaultSort: { key, order }`（本就在用，功能完整）                     |
| `Column.checkboxConfig` / `Column.radioConfig` | 表级 `checkboxConfig` / `radioConfig`（见下，本次新增接线）                  |
| `Column._rowSpan`                              | 无（内部字段，多级表头跨行由组件自行计算，从未写回列定义）                   |
| `EditConfig.editLock`                          | 无（「不并发编辑」是组件的固定行为，不存在可关的开关）                       |
| `KeyboardConfig.editOnNavigate`                | 无（键盘子系统 0.4.9 时整体未接线；0.4.10 已接线，但该字段仍不恢复 —— 见上） |

同时**修复**了三个「文档说可用、实际是空壳」的配置：`checkboxConfig.disabled`、
`checkboxConfig.beforeCheck`、`checkboxConfig.showAll`（此前 `table.vue` 给选择逻辑传的是
常量 `undefined`，三项全部失效，连带「禁用行选择」这个功能根本不存在）。
:::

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
  <YdTable :data="data" :columns="columns" />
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

::: tip 按需导入：用子路径入口可少加载 200 kB
table 是 `data-display` 里体积最大的单体。从 0.4.7 起它有了独立子路径入口：

```diff
- import { YdTable } from "yd-admin/data-display";        // 仍可用（向后兼容）
+ import { YdTable } from "yd-admin/data-display/table";  // 只拉 table 及其依赖
  import { YdCard }  from "yd-admin/data-display";        // 不再连带 table
```

实测 `data-display` 主 chunk 由 319.97 kB 降到 115.76 kB（gzip 68.47 → 23.96 kB）。
只用到 `YdCard` / `YdEmpty` / `YdTimeline` 等轻量组件时，**不要**从主 barrel 引 `YdTable`。
:::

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

### 自定义筛选方法（`filterMethod`）

内置匹配覆盖不了业务语义时（例如按拼音首字母、按标签数组包含、按区间分桶），
给列加 `filterMethod` 即可接管该列的匹配：

```vue
<script setup>
// ⚠️ 请放在组件外或模块级常量，保持**稳定引用**（函数身份是筛选结果缓存键的一部分）
const nameFilter = (value, row) => String(value).startsWith(String(row.__keyword));
</script>
```

```js
// 列级（优先）
{ title: "姓名", key: "name", filterable: true, filterMethod: (value, row) => String(value).startsWith("A") }
```

也可以给**整表**一个兜底方法（列级没写时生效）：

```vue
<YdTable :dataSource="data" :columns="columns" :filter-method="globalFilterMethod" />
```

解析顺序：**列级 `Column.filterMethod` → 表级 `filterMethod` → 内置匹配**。

⚠️ 某列一旦解析到 `filterMethod`，该列的**内置匹配（文本/数值/日期/多选）会被整体短路**，
包括 `filterType: 'select'` —— 此时不再按「选中值集合成员」判断，也不走倒排索引快路径。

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

```js
// 单列排序
{ title: '姓名', key: 'name', sortable: true }

// 该列参与多列排序（点击本列时不清理其它列的排序，无需按 Shift）
{ title: '姓名', key: 'name', sortable: true, multipleSortable: true }
```

### 排序配置（`sortConfig`）

```vue
<YdTable
  :dataSource="data"
  :columns="columns"
  :sort-config="{ multiple: true, orders: ['asc', 'desc'], remote: false }"
/>
```

| 字段       | 类型                             | 默认值                  | 说明                                                      |
| ---------- | -------------------------------- | ----------------------- | --------------------------------------------------------- |
| `multiple` | `boolean`                        | `false`                 | 免按 Shift 的多列排序（表级恒开）                         |
| `orders`   | `Array<'asc' \| 'desc' \| null>` | `['asc', 'desc', null]` | 点击表头的循环顺序，`null` = 取消排序                     |
| `remote`   | `boolean`                        | `false`                 | 只派发 `sort` / `sort-change`，不做本地排序（只影响排序） |

多列模式的判定：**`sortConfig.multiple` 或该列 `multipleSortable` 或按住 Shift**，三者取其一。

`orders` 示例：`['asc', 'desc']` 只在这两个方向间循环、永不取消；`[null, 'asc']` 从 `asc` 开始，
再点回到取消。不传时行为与历史版本完全一致（`asc → desc → 取消`）。

## 列拖拽排序

```vue
{ title: '姓名', key: 'name', draggable: true }
```

## 列宽调整

```vue
{ title: '姓名', key: 'name', resizable: true }
```

### 固定列宽度约束（`fixed`）

固定列的 `left` / `right` 偏移由**各固定列宽度累加**得出。而 `%` / `auto` / `rem` / `calc()`
的真实像素宽取决于容器宽度与字号，**必须渲染后测量才能得知**，组件内部拿不到。

因此：

- **固定列请使用数字或 px 字符串宽度**：`width: 120` 或 `width: '120px'`。
- 固定列若写了 `%` / `auto` / `rem` / `calc()`：该列宽度仍会**原样透传给样式**（浏览器能正常渲染），
  但**偏移累加会按默认列宽 `100px` 回落**，导致其后所有固定列错位；开发期控制台会提示一次。
- 拖拽调宽（`resizable`）的**起点**同样只能取可解析的像素宽；`%` 列拖动时会以默认列宽 `100px` 为起点。

```vue
<!-- ✅ 推荐：偏移精确 -->
{ title: '序号', key: 'seq', fixed: 'left', width: 60 }
<!-- ⚠️ 偏移会错位：该列按 100px 计入累加 -->
{ title: '序号', key: 'seq', fixed: 'left', width: '10%' }
```

非固定列不受此约束，可自由使用 `%` / `auto`。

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

| 属性名                 | 类型                                                                                 | 默认值              | 说明                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------ | ------------------- | ------------------------------------------------------------------------------------------------ |
| dataSource             | `Record<string, unknown>[]`                                                          | `[]`                | 表格数据                                                                                         |
| columns                | `Column[]`                                                                           | `[]`                | 列配置                                                                                           |
| loading                | `boolean`                                                                            | `false`             | 加载状态                                                                                         |
| loadingText            | `string`                                                                             | `'加载中...'`       | 加载提示文本                                                                                     |
| skeleton               | `boolean`                                                                            | `false`             | 显示骨架屏                                                                                       |
| skeletonRows           | `number`                                                                             | `5`                 | 骨架屏行数                                                                                       |
| pagination             | `boolean`                                                                            | `false`             | 启用分页                                                                                         |
| pageSize               | `number`                                                                             | `10`                | 每页条数                                                                                         |
| hover                  | `boolean`                                                                            | `true`              | 行悬停效果                                                                                       |
| stripe                 | `boolean`                                                                            | `false`             | 斑马纹                                                                                           |
| bordered               | `boolean`                                                                            | `false`             | 边框                                                                                             |
| emptyText              | `string`                                                                             | `'暂无数据'`        | 空数据提示                                                                                       |
| height                 | `string \| number`                                                                   | `undefined`         | 表格高度                                                                                         |
| maxHeight              | `string \| number`                                                                   | `undefined`         | 最大高度（非虚拟滚动）                                                                           |
| stickyHeader           | `boolean`                                                                            | `false`             | 固定表头                                                                                         |
| expandable             | `boolean`                                                                            | `false`             | 可展开行                                                                                         |
| virtualScroll          | `boolean \| null`                                                                    | `null`              | 虚拟滚动：`true` 强制开 / `false` 强制关 / `null` 自动（见下行）                                 |
| virtualScrollThreshold | `number`                                                                             | `100`               | 虚拟滚动自动启用阈值；自动还需已配 `height`/`maxHeight`，且非 `fillContainer`/`expandable`       |
| rowHeight              | `number`                                                                             | `48`                | 行高（虚拟滚动）                                                                                 |
| overscan               | `number`                                                                             | `5`                 | 预渲染行数                                                                                       |
| showOverflowTooltip    | `boolean`                                                                            | `false`             | 全局溢出提示                                                                                     |
| exportable             | `boolean`                                                                            | `false`             | 启用导出工具栏                                                                                   |
| exportFilename         | `string`                                                                             | `'table-data'`      | 导出文件名前缀                                                                                   |
| remote                 | `boolean`                                                                            | `false`             | 远程模式                                                                                         |
| total                  | `number`                                                                             | `0`                 | 总记录数（远程模式）                                                                             |
| loadMore               | `boolean`                                                                            | `false`             | 滚动加载更多                                                                                     |
| rowKey                 | `string`                                                                             | `'__key'`           | 行唯一标识字段名（**启用编辑时必须指向数据中真实存在的唯一字段**，详见「编辑数据回传」）         |
| size                   | `'mini' \| 'small' \| 'medium' \| 'large'`                                           | `'medium'`          | 表格尺寸                                                                                         |
| seqColumn              | `boolean`                                                                            | `false`             | 显示序号列                                                                                       |
| checkboxColumn         | `boolean`                                                                            | `false`             | 显示复选框列                                                                                     |
| radioColumn            | `boolean`                                                                            | `false`             | 显示单选框列                                                                                     |
| checkboxConfig         | `CheckboxConfig`                                                                     | -                   | 复选框列配置（**表级**，配合 `checkboxColumn`；含 `showAll`/`disabled`/`beforeCheck`/`reserve`） |
| radioConfig            | `RadioConfig`                                                                        | -                   | 单选框列配置（**表级**，配合 `radioColumn`；含 `disabled`）                                      |
| selectedKeys           | `(string \| number)[]`                                                               | -                   | 受控：已选中行 key 列表                                                                          |
| radioValue             | `string \| number \| null`                                                           | -                   | 受控：单选框选中的行 key                                                                         |
| filterMethod           | `FilterMethod`                                                                       | -                   | 表级自定义筛选匹配方法（列级 `Column.filterMethod` 的兜底；命中即短路该列内置匹配）              |
| showSizeChanger        | `boolean`                                                                            | `false`             | 显示每页条数选择器                                                                               |
| pageSizeOptions        | `number[]`                                                                           | `[10, 20, 50, 100]` | 每页条数选项                                                                                     |
| ariaLabel              | `string`                                                                             | `undefined`         | 无障碍标签                                                                                       |
| formatter              | `FormatterFunction`                                                                  | -                   | 全局列格式化函数                                                                                 |
| rowClassName           | `RowClassNameFunction`                                                               | -                   | 行样式类名函数                                                                                   |
| cellClassName          | `CellClassNameFunction`                                                              | -                   | 单元格样式类名函数                                                                               |
| headerClassName        | `HeaderClassNameFunction`                                                            | -                   | 列头样式类名函数                                                                                 |
| rowStyle               | `RowStyleFunction`                                                                   | -                   | 行内样式函数                                                                                     |
| headerStyle            | `HeaderStyleFunction`                                                                | -                   | 列头内样式函数                                                                                   |
| showSummary            | `boolean`                                                                            | `false`             | 是否显示汇总行，开启后自动对数值列求和                                                           |
| summaryMethod          | `(options: { columns: Column[]; data: TableRow[] }) => (string \| number \| null)[]` | -                   | 自定义汇总方法，返回值数组与叶子列一一对应，传入时覆盖默认求和                                   |
| footerData             | `Record<string, unknown>[]`                                                          | -                   | 尾部汇总数据                                                                                     |
| spanMethod             | `SpanMethodFunction`                                                                 | -                   | 单元格合并方法                                                                                   |
| defaultSort            | `{ key: string, order: 'asc' \| 'desc' }`                                            | -                   | 默认排序配置（`Column.defaultSortOrder` 已于 0.4.9 删除，请用此项）                              |
| sortConfig             | `SortConfig`                                                                         | -                   | 排序配置（`multiple` / `orders` / `remote`，见「列排序」）                                       |
| editConfig             | `EditConfig`                                                                         | -                   | 单元格编辑配置                                                                                   |
| menuConfig             | `MenuConfig`                                                                         | -                   | 右键菜单配置                                                                                     |
| treeConfig             | `TreeConfig`                                                                         | -                   | 树形表格配置                                                                                     |
| editRules              | `EditRules`                                                                          | -                   | 编辑验证规则                                                                                     |
| customConfig           | `CustomConfig`                                                                       | -                   | 列自定义配置                                                                                     |
| importOptions          | `ImportOptions`                                                                      | -                   | 导入配置                                                                                         |
| keyboardConfig         | `KeyboardConfig`                                                                     | -                   | 键盘导航配置                                                                                     |
| rowDrag                | `RowDragConfig`                                                                      | -                   | 行拖拽配置                                                                                       |
| dataIsolation          | `'shared' \| 'deep'`                                                                 | `'shared'`          | 内部副本与 `data` 的隔离级别；`'deep'` 递归深拷贝，嵌套字段互不影响                              |

### EditConfig

| 属性名           | 类型                                         | 默认值     | 说明                                                                            |
| ---------------- | -------------------------------------------- | ---------- | ------------------------------------------------------------------------------- |
| trigger          | `'click' \| 'dblclick'`                      | `'click'`  | 触发编辑方式                                                                    |
| mode             | `'cell' \| 'row'`                            | `'cell'`   | 编辑模式                                                                        |
| beforeEdit       | `({ row, column }) => boolean`               | -          | 编辑前拦截                                                                      |
| afterEdit        | `({ row, column, value, oldValue }) => void` | -          | 编辑后回调                                                                      |
| showUpdateStatus | `boolean`                                    | `true`     | 已修改单元格高亮                                                                |
| showInsertStatus | `boolean`                                    | `true`     | 新增行高亮（需配合 `markInserted`）；只影响渲染，`getInsertedRows()` 仍照常返回 |
| autoClear        | `boolean \| 'commit' \| 'discard'`           | `'commit'` | 切换到另一单元格时：先提交 / 放弃 / `false` 不处理                              |
| activeMethod     | `({ row, column }) => boolean`               | -          | 可编辑条件动态控制                                                              |

### TreeConfig

| 属性名           | 类型      | 默认值           | 说明                                                       |
| ---------------- | --------- | ---------------- | ---------------------------------------------------------- |
| childrenField    | `string`  | `'children'`     | children 字段名                                            |
| rowField         | `string`  | `'id'`           | 行唯一标识字段名                                           |
| indent           | `number`  | `20`             | 缩进像素值                                                 |
| defaultExpandAll | `boolean` | `false`          | 默认展开所有节点（在**树数据首次非空**时生效，见下方说明） |
| expandIcon       | `string`  | `'expand-right'` | 展开/折叠图标名称                                          |
| expandIconSize   | `number`  | `14`             | 展开图标尺寸                                               |

#### `defaultExpandAll` 的生效时机

「默认展开」在**树数据首次非空**的那一刻应用一次，之后由用户的手动展开/折叠接管：

- **异步加载**（挂载时 `data` 还是 `[]`，请求回来后才有数据）→ 数据到达后自动展开；
  数据被筛选临时清空、之后又恢复可见时同样会展开。
- **只应用一次**：展开后用户手动折叠，再刷新数据**不会**被强行重新展开。
  需要重新全展开请显式调用表格实例的 `expandAll()`。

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

**opt-in**：只有显式写 `enabled: true` 才会启用（0.4.10 起）。

| 属性名      | 类型                         | 默认值   | 说明                                                         |
| ----------- | ---------------------------- | -------- | ------------------------------------------------------------ |
| enabled     | `boolean`                    | `false`  | 是否启用键盘导航                                             |
| loop        | `boolean`                    | `false`  | 焦点在边界时**方向键**是否循环（末列→下一行首列、末行→首行） |
| enterAction | `'edit' \| 'next' \| 'none'` | `'edit'` | Enter 键行为                                                 |

交互约定：

- 启用后根元素可聚焦（`tabindex="0"`）；**点击单元格**进入导航态（焦点格 + 根元素获得焦点）；
- 有焦点格时：方向键在可编辑列间移动（跳过 `seq` / `checkbox` / `radio` 列），
  `Escape` 退出导航态，`Enter` 按 `enterAction` 执行；
- 无焦点格时：只有 `Enter` 会把焦点落到第一个可编辑单元格；**方向键一律放行**
  （不 `preventDefault`），以免无理由吞掉页面 / 表格滚动；
- **`Tab` 不被拦截** —— 拦 Tab 会让表格变成键盘陷阱（WCAG 2.1.2），用户无法再用 Tab 离开；
- 事件来自容器内的输入控件（内联编辑器、表头筛选按钮等）时一律放行，不会抢键盘。

::: tip 手工进入导航态
`tableRef.focusCell(rowIndex, columnKey)` 可直接设置焦点格（不依赖 `enabled`），
用于「外部按钮把焦点定位到某格」这类场景。
:::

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

| 属性名              | 类型                                                      | 默认值      | 说明                                                                       |
| ------------------- | --------------------------------------------------------- | ----------- | -------------------------------------------------------------------------- |
| type                | `'seq' \| 'checkbox' \| 'radio'`                          | -           | 标记「特殊列」：该列会被汇总行 / 键盘导航 / 列自定义跳过，且始终可见       |
| title               | `string`                                                  | -           | 列标题                                                                     |
| key                 | `string`                                                  | -           | 列字段名                                                                   |
| width               | `string \| number`                                        | `undefined` | 列宽度（固定列请用数字或 `px`，见[固定列宽度约束](#固定列宽度约束-fixed)） |
| minWidth            | `string \| number`                                        | `undefined` | 列最小宽度                                                                 |
| sortable            | `boolean`                                                 | `false`     | 启用排序                                                                   |
| multipleSortable    | `boolean`                                                 | `false`     | 点击本列时不清理其它列排序（即参与多列排序，无需 Shift）                   |
| resizable           | `boolean`                                                 | `false`     | 支持调整列宽                                                               |
| draggable           | `boolean`                                                 | `false`     | 支持拖拽排序                                                               |
| filterable          | `boolean`                                                 | `false`     | 启用筛选                                                                   |
| filterType          | `'text' \| 'number' \| 'select' \| 'date'`                | `'text'`    | 筛选类型                                                                   |
| filterOptions       | `Array<{ label: string, value: string \| number }>`       | `[]`        | 筛选选项（select 类型）                                                    |
| filterMethod        | `FilterMethod`                                            | -           | 列级自定义筛选匹配 `(value, row) => boolean`（命中即短路该列内置匹配）     |
| align               | `'left' \| 'center' \| 'right'`                           | `'left'`    | 对齐方式                                                                   |
| headerAlign         | `'left' \| 'center' \| 'right'`                           | -           | 列头对齐方式（不设置则使用 align）                                         |
| fixed               | `'left' \| 'right'`                                       | `undefined` | 固定列（宽度请用数字或 `px`，见[固定列宽度约束](#固定列宽度约束-fixed)）   |
| showOverflowTooltip | `boolean`                                                 | `false`     | 溢出显示提示                                                               |
| formatter           | `(value, row, column) => string \| number`                | -           | 列格式化函数                                                               |
| children            | `Column[]`                                                | -           | 多级表头子列定义                                                           |
| editable            | `boolean`                                                 | `false`     | 是否可编辑                                                                 |
| editor              | `'input' \| 'select' \| 'number' \| 'date' \| 'textarea'` | -           | 单元格编辑器类型                                                           |
| editorOptions       | `{ options?, placeholder?, disabled? }`                   | -           | 编辑器配置                                                                 |
| sortMethod          | `(a, b) => number`                                        | -           | 自定义排序方法                                                             |
| slots               | `{ default?, header?, edit? }`                            | -           | 声明式 slot 映射                                                           |
| renderCell          | `(row, column, rowIndex) => VNode`                        | -           | 自定义单元格渲染函数                                                       |

::: tip 已删除的列字段
`Column.checkboxConfig` / `Column.radioConfig` / `Column.defaultSortOrder` / `Column._rowSpan`
在 0.4.9 删除（从未生效）。复选框/单选框配置改用**表级** prop，默认排序改用表级 `defaultSort`。
:::

### CheckboxConfig（表级 `checkboxConfig`）

| 属性名      | 类型                      | 默认值  | 说明                                                         |
| ----------- | ------------------------- | ------- | ------------------------------------------------------------ |
| showAll     | `boolean`                 | `true`  | 是否显示表头「全选」复选框（`false` 只关全选，行复选框保留） |
| disabled    | `(row, index) => boolean` | -       | 禁用行选择的条件                                             |
| beforeCheck | `(row, index) => boolean` | -       | 勾选前的拦截，返回 `false` 取消本次勾选                      |
| reserve     | `boolean`                 | `false` | 翻页 / 改每页条数时是否**保留**已选中行（`true` = 跨页保留） |

> ⚠️ 使用复选框列时**务必显式指定 `rowKey`**：默认值 `__key` 不会被自动写入行数据，
> 此时 `row["__key"]` 恒为 `undefined`，所有行共用一个 key，勾选任意一行会表现为「全选」。
> 请把 `rowKey` 指向数据中真实存在的唯一字段（如 `id`）。开发环境下组件会给出一次告警。

### RadioConfig（表级 `radioConfig`）

| 属性名   | 类型                      | 默认值 | 说明             |
| -------- | ------------------------- | ------ | ---------------- |
| disabled | `(row, index) => boolean` | -      | 禁用行选择的条件 |

## 编辑数据回传

### 数据流：默认单向

`YdTable` 挂载时会对 `data` 的每一行做**浅拷贝**（深度可用 `dataIsolation` 调整，见下文），编辑只写入组件内部的副本。因此：

- **父组件的数组不会被就地改写**，`edit` 事件是唯一的跨边界出口；
- **输入过程中不逐字符回传**，只在提交点触发：`blur` / `Enter` / `select` 的 `change`。
  其中 `select` 与 `number` 的 `blur` 会延迟 200ms 提交（避免与 `change`、数字上下箭头抢时序）。

`edit` 事件的 4 个参数是**位置参数**（不是对象），且首个参数 `row` 是**新的行对象**
（`!==` 原对象），请按 `rowKey` 匹配而不是用 `===`：

```vue
<YdTable
  :columns="columns"
  :data="rows"
  row-key="id"
  :edit-config="{ trigger: 'dblclick' }"
  @edit="
    (row, column, value) => {
      const i = rows.findIndex((r) => r.id === row.id);
      if (i >= 0) rows[i] = { ...row, [column.key]: value };
      rows = [...rows]; // ⚠️ 必须替换数组引用，见下文「反向同步」
    }
  "
/>
```

### 方式二：`v-model:data` 双向绑定

**绑定 `v-model:data`（或监听 `@update:data`）就是双向，不绑定就是单向** —— 这是 Vue
原生 `v-model` 的语义，不需要额外的开关 prop。绑定后，任何导致内部数据变化的行为
（单元格编辑、行拖拽、插入、删除、`setData()`、代理加载）都会抛出 `update:data`：

```vue
<YdTable
  v-model:data="rows"
  :columns="columns"
  row-key="id"
  :edit-config="{ trigger: 'dblclick' }"
/>

<!-- 等价于 -->
<YdTable :data="rows" @update:data="(v) => (rows = v)" ... />
```

组件内部会区分「变更来自 props」与「变更来自内部编辑」，前者不回抛，因此不会形成
`props → 内部 → emit → props` 的更新回环。未绑定该事件时不会触发，也不产生拷贝开销。

### `dataIsolation`：共享引用 vs 深拷贝隔离

内部副本的拷贝深度由 `dataIsolation` 决定：

| 取值               | 拷贝深度                                      | 适用场景                           |
| ------------------ | --------------------------------------------- | ---------------------------------- |
| `'shared'`（默认） | 只浅拷贝**顶层行对象**，嵌套对象/数组共享引用 | 大数据量、遵循不可变更新契约的代码 |
| `'deep'`           | 递归深拷贝，两侧完全隔离                      | 需就地修改嵌套字段、数据来自第三方 |

#### `'shared'` 的契约（默认）

**嵌套对象与父组件共享同一个引用**，这与 antd / vxe-table / PrimeVue 的通行做法一致。
父组件请用**不可变更新**：

```js
// ✅ 正确：替换顶层行对象与需要改的嵌套对象
rows[i] = { ...rows[i], meta: { ...rows[i].meta, tag: "new" } };
rows = [...rows];

// ❌ 危险：就地修改嵌套字段
rows[i].meta.tag = "new";
```

就地修改嵌套字段会**静默穿透**进组件内部；而内部是浅层响应式（`shallowRef` + 非深度
watch），感知不到这次变更 → **表格不会重新渲染**，出现「数据已经变了，界面还是旧的」
这种父子不一致。

#### `'deep'` 的代价与边界

开启后派生与回抛各多一次全量遍历（实测 1 万行 × 20 字段约 2 倍耗时）。复制按
`structuredClone` 语义进行：

- ✅ 正确还原：`Date` / `RegExp` / `Map` / `Set` / `ArrayBuffer` / 循环引用；
- ✅ 类实例保留原型（原型上的方法可用）；
- ⚠️ **无法复制**：函数、DOM 节点、`Symbol` 键、类私有字段（`#field`）——遇到时该项
  **退化为共享引用**，开发环境给出一次性警告，不会抛错。

> `deep` 只影响「内部副本 ↔ 父组件 `data`」的引用关系，**不改变单向数据流** ——
> 编辑结果仍只写在内部副本里，不会就地改写父组件数组。

### 反向同步（父 → 子）

由于内部保存的是拷贝，**就地修改行字段或 `push` 都不会同步到表格**，只有替换整个
`data` 数组引用才生效：

```js
rows[0].name = "x";      // ❌ 表格不会更新
rows.push({ ... });      // ❌ 表格不会更新
rows = [...rows];        // ✅ 替换引用才会同步
```

> 上面说的是**顶层**字段。`dataIsolation="shared"`（默认）下，就地改**嵌套**字段会
> 穿透进内部副本却不触发重渲染（见上文契约）；改成 `"deep"` 后两侧完全无关，
> 连穿透都不会发生。

### `rowKey` 是编辑的硬前提

默认 `rowKey` 为 `'__key'`，它通常并不存在于业务数据中。此时行与行之间无法区分，
虽然写回会退化为按对象引用定位（结果仍正确），但**标记去重、拖拽排序、插入高亮
都会不可靠**。启用编辑时请显式传入指向唯一字段的 `rowKey`；开发环境下组件会给出
一次性提示。

### 编辑器取值约定

| 编辑器                        | 提交值                                                                                 |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| `input` / `textarea` / `date` | DOM 原样字符串                                                                         |
| `number`                      | 数字；**清空回传 `null`**（不会变成 `0`），非法输入同样为 `null`                       |
| `select`                      | 按 `editorOptions.options` 反查**原始类型**（数值型选项回传 number，不会退化成字符串） |

### 树形模式

树形模式下 `displayData` 是扁平化后的副本，写回会按 `rowField` 在嵌套结构中递归定位、
并沿路径重建数组。因此：

- 子节点的编辑能正确落到嵌套数据上；
- 扁平化时挂上的 `_treeLevel` / `_treeParentKey` / `_treeIsLeaf` / `_treeExpanded`
  等内部字段**不会**写进数据，也不会出现在 `edit` 事件载荷里；
- 排序与筛选作用于**根层级**节点，其子树随父节点一起显示/隐藏。

## 事件

| 事件名                 | 参数                                          | 说明                                                     |
| ---------------------- | --------------------------------------------- | -------------------------------------------------------- |
| sort                   | `(key: string, order: string)`                | 排序变化                                                 |
| sort-change            | `(sortStates: SortState[])`                   | 多列排序变化                                             |
| filter-change          | `(filterStates: Record<string, FilterState>)` | 筛选变化                                                 |
| update:currentPage     | `(page: number)`                              | 页码变化                                                 |
| update:currentPageSize | `(size: number)`                              | 每页条数变化                                             |
| row-click              | `(row: Record<string, unknown>)`              | 行点击                                                   |
| cell-click             | `(row, column, index)`                        | 单元格点击                                               |
| cell-dblclick          | `(row, column, index)`                        | 单元格双击                                               |
| expand                 | `(row, index)`                                | 行展开                                                   |
| scroll-end             | `-`                                           | 滚动到底部                                               |
| column-resize          | `(key, width)`                                | 列宽调整                                                 |
| column-reorder         | `(fromIndex, toIndex)`                        | 列拖拽排序                                               |
| selection-change       | `(keys: (string \| number)[])`                | 复选框选中变化                                           |
| radio-change           | `(key: string \| number \| null)`             | 单选框选中变化                                           |
| select-all             | `(checked: boolean)`                          | 全选/取消全选                                            |
| edit                   | `(row, column, value, oldValue)`              | 单元格编辑完成                                           |
| edit-start             | `(row, column)`                               | 开始编辑                                                 |
| edit-end               | `(row, column)`                               | 结束编辑                                                 |
| context-menu           | `({ item, row, column?, rowIndex })`          | 右键菜单点击                                             |
| cell-validate          | `(rowIndex, columnKey, valid)`                | 单元格验证结果                                           |
| import                 | `(data: Record<string, unknown>[])`           | 数据导入                                                 |
| cell-focus             | `(rowIndex, columnKey)`                       | 单元格获得焦点                                           |
| row-drag-end           | `({ dragRow, dropRow, newIndex, oldIndex })`  | 行拖拽结束                                               |
| update:data            | `(data: TableRow[])`                          | 内部数据变更后回抛最新数据（绑定 `v-model:data` 即生效） |

::: tip 0.4.5 起：以下 4 个事件现已真实发射
`cell-focus` / `cell-validate` / `import` / `proxy-data-load` 此前仅在类型与文档中声明、实现从未调用（emits 审计发现的「死事件」）。
自 0.4.5 起，它们分别在**自然完成点**补发真实 `emit`，并配套对应 composable 的可选回调（不破坏既有调用方）：

- `cell-focus` ← `useTableKeyboard` 的 `onCellFocus`（`focusCell` 落焦时触发）
- `cell-validate` ← `useTableValidation` 的 `onCellValidated`（`validateCell` 完成时触发，携带 `valid`）
- `import` ← `useTableImport` 的 `onImported`（`importFromString` 解析完成时触发）
- `proxy-data-load` ← `useTableProxy` 的 `onLoaded`（`loadData` 落库时触发，携带 `data` / `total`）

> 注意：`import` 事件**仅**由 `importFromString()` 触发；工具栏「文件导入」走 `pickAndImport()`，它调用的是 `ImportOptions.onImported` 回调而非组件 `emit`。
> :::

## 事件示例

下面这个示例把 4 个事件实时打印到日志区；也可以用键盘（方向键移动 / Enter 进入导航）或直接点击单元格来触发 `cell-focus`：

:::demo src=./demos/TableEventsDemo.vue
:::

## 暴露方法

共 46 个，全部通过模板 ref 访问：`tableRef.value.xxx()`。

| 方法名               | 参数                                       | 返回                          | 说明                                                              |
| -------------------- | ------------------------------------------ | ----------------------------- | ----------------------------------------------------------------- |
| exportToCSV          | `(filename?: string)`                      | `void`                        | 导出 CSV                                                          |
| exportToExcel        | `(filename?: string)`                      | `void`                        | 导出 Excel                                                        |
| exportToJSON         | `(filename?: string)`                      | `void`                        | 导出 JSON                                                         |
| clearAllFilters      | –                                          | `void`                        | 清除所有筛选                                                      |
| getActiveFilterCount | –                                          | `number`                      | 活跃筛选数量                                                      |
| getFilterStates      | –                                          | `Record<string, FilterState>` | 当前筛选状态（按列 key 索引）                                     |
| clearSelection       | –                                          | `void`                        | 清除复选框选中                                                    |
| getSelectedRows      | –                                          | `TableRow[]`                  | 已选中行                                                          |
| setSelection         | `(keys: (string \| number)[])`             | `void`                        | 设置选中行（**行 key**，不是行对象）                              |
| clearRadio           | –                                          | `void`                        | 清除单选框选中                                                    |
| setRadioValue        | `(key: string \| number \| null)`          | `void`                        | 设置单选框选中值                                                  |
| expandAll            | –                                          | `void`                        | 展开所有树形节点                                                  |
| collapseAll          | –                                          | `void`                        | 折叠所有树形节点                                                  |
| toggleExpandRow      | `(row: TableRow)`                          | `void`                        | 切换某行展开/折叠（**行对象**）                                   |
| validateAll          | –                                          | `ValidationError[]`           | 校验全部行，返回错误列表（**同步**返回，空数组 = 通过）           |
| validateRow          | `(rowIndex, row)`                          | `ValidationError[]`           | 校验指定行                                                        |
| validateCell         | `(rowIndex, columnKey, value, row)`        | `ValidationError[]`           | 校验指定单元格                                                    |
| getCellErrors        | `(rowIndex, columnKey)`                    | `ValidationError[]`           | 某单元格的校验错误                                                |
| hasCellError         | `(rowIndex, columnKey)`                    | `boolean`                     | 某单元格是否有校验错误                                            |
| clearErrors          | –                                          | `void`                        | 清除全部校验错误                                                  |
| toggleColumn         | `(columnKey)`                              | `void`                        | 切换列显隐                                                        |
| showAllColumns       | –                                          | `void`                        | 显示所有隐藏列                                                    |
| resetColumns         | –                                          | `void`                        | 重置列显隐到默认                                                  |
| isColumnVisible      | `(columnKey)`                              | `boolean`                     | 列是否可见                                                        |
| pickAndImport        | –                                          | `Promise<TableRow[]>`         | 打开文件选择器并解析（**无参**，组件自开选择器；取消时返回 `[]`） |
| importFromString     | `(content: string, type: 'csv' \| 'json')` | `TableRow[]`                  | 从字符串导入                                                      |
| focusCell            | `(rowIndex, columnKey)`                    | `void`                        | 聚焦指定单元格                                                    |
| startEdit            | –                                          | `void`                        | 编辑**当前聚焦**的单元格（需先 `focusCell`）                      |
| clearFocus           | –                                          | `void`                        | 清除单元格聚焦                                                    |
| sortBy               | `(key, order: 'asc' \| 'desc')`            | `void`                        | 按列排序                                                          |
| clearSort            | –                                          | `void`                        | 清除全部排序                                                      |
| scrollToRow          | `(keyOrIndex: string \| number)`           | `void`                        | 滚动到指定行（行 key 或行下标）                                   |
| getEditRecords       | –                                          | `TableEditRecords`            | 编辑状态快照（编辑中单元格/行 + 变更明细 + 新增行 key）           |
| getModifiedRecords   | –                                          | `ModifiedRecord[]`            | 已修改单元格明细（含 `oldValue` / `value` / 整行）                |
| getInsertedRows      | –                                          | `(string \| number)[]`        | 已通过 `markInserted` 标记为新增的行 key                          |
| clearModifiedCells   | –                                          | `void`                        | 清除全部修改标记与明细                                            |
| startRowEdit         | `(rowIndex: number)`                       | `void`                        | 开始整行编辑（**行下标**，不是行对象）                            |
| cancelRowEdit        | –                                          | `void`                        | 取消当前行编辑                                                    |
| saveRowEdit          | –                                          | `void`                        | 提交当前行编辑                                                    |
| markInserted         | `(row: TableRow)`                          | `void`                        | 标记为新增行                                                      |
| loadData             | –                                          | `Promise<void>`               | 重跑 `proxyConfig` 查询（**无参**；加载本地数组请用 `setData`）   |
| getData              | –                                          | `TableRow[]`                  | 最新完整数据（未排序/筛选/分页/树扁平化）                         |
| getDisplayData       | –                                          | `TableRow[]`                  | 当前显示数据（排序/筛选/分页/树扁平化之后）                       |
| setData              | `(rows: TableRow[])`                       | `void`                        | 覆盖内部数据源（不改动 `data` prop）                              |
| toggleZoom           | –                                          | `void`                        | 切换缩放/全屏                                                     |
| isZoomed             | –                                          | `boolean`                     | 是否处于缩放态（**是值，不是函数** —— 不要写 `isZoomed()`）       |

### 分组视图（按域发现 API）

上面 46 个方法之外，实例上还有 12 个**分组对象**，成员与扁平方法是**同一函数引用**
（`tableRef.value.selection.clear === tableRef.value.clearSelection`）。
分组只是让 IDE 补全能按域收敛，**扁平方法全部保留、未改名**。

| 分组         | 成员                                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `selection`  | `clear` / `getRows` / `set` / `clearRadio` / `setRadioValue`                                                           |
| `edit`       | `getRecords` / `getModified` / `getInserted` / `clearModified` / `startRow` / `cancelRow` / `saveRow` / `markInserted` |
| `rows`       | `get` / `getDisplay` / `set` / `reload`                                                                                |
| `cols`       | `toggle` / `showAll` / `reset` / `isVisible`                                                                           |
| `sort`       | `by` / `clear`                                                                                                         |
| `filters`    | `clear` / `activeCount` / `getStates`                                                                                  |
| `tree`       | `expandAll` / `collapseAll` / `toggle`                                                                                 |
| `validation` | `all` / `row` / `cell` / `getErrors` / `hasError` / `clear`                                                            |
| `keyboard`   | `focusCell` / `startEdit` / `clearFocus`                                                                               |
| `export`     | `csv` / `excel` / `json`                                                                                               |
| `import`     | `pick` / `fromString`                                                                                                  |
| `view`       | `scrollToRow` / `toggleZoom`                                                                                           |

```ts
tableRef.value.selection.getRows(); // === getSelectedRows()
tableRef.value.edit.getModified(); // === getModifiedRecords()
tableRef.value.rows.set(next); // === setData(next)
tableRef.value.cols.toggle("name"); // === toggleColumn("name")
```

::: warning 分组名与 prop 同名会制造新的类型陷阱
数据域叫 `rows`、列域叫 `cols`，而**不是** `data` / `columns` —— 这两个名字已被 prop 占用。
同名会让实例类型变成 `TableRow[] & { get… }` 这种交集：消费者写 `tableRef.value.data.map()`
能通过类型检查，运行时却抛「`.map` is not a function」。
:::

::: tip 类型契约有编译期守卫
`TableInstance`（`src/components/types.ts`）是手写接口，与组件实际 `defineExpose` 的一致性
由 `src/types/table-instance-contract.ts` 在 `vue-tsc` 阶段逐成员严格比对，**零漂移才算过**。
若你的下游代码此前依赖了错的签名（例如 `isZoomed()`、`validateAll()` 返回 `Promise`），
升级到 0.4.7 时会看到类型报错 —— 那些用法在运行时本来就是坏的，详见 CHANGELOG。
:::

::: tip 0.4.11：全部 23 个 `*Instance` 接口都进了编译期契约
`src/types/instance-contracts.ts` 已把覆盖范围从 4 个扩到**全部 23 个** `*Instance`。
本轮实测出 **11 个接口**存在漂移并全部修正，例如 `TreeInstance` 声明了 4 个从未 expose 的
`Ref` 成员、`ConversationInstance.isAtBottom` 运行时不存在、`InputInstance.select` 的返回类型
与实现不符。

⚠️ 契约只做**正向**检查（声明 → 实现）。反向的「实现了但类型没声明」由文本守卫
`scripts/check-instance-expose.js` 覆盖（已并入 `pnpm guard`）—— 因为
`keyof InstanceType<typeof Comp>` 混入了 `$attrs` / `$props` 等内部成员，
反向检查在类型层面做不到。
:::

::: tip 右键菜单尺寸与 CSS 变量覆盖
Table 的右键菜单（context menu）通过 `<Teleport to="body">` 渲染到 `<body>` 下，其尺寸样式（padding、font-size）使用固定值定义，确保在不同 `size` 属性（`mini`/`small`/`medium`/`large`）下正确显示。

如果你覆盖了 `--yd-spacing-*` 或 `--yd-font-size-*` 变量，右键菜单的间距和字号不会随之变化。右键菜单的尺寸由 Table 的 `size` 属性控制，与全局 CSS 变量解耦。
:::
