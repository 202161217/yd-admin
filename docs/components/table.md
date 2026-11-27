# Table 表格

数据表格组件，支持虚拟滚动、列排序、列筛选、列拖拽排序、列宽调整等功能。

::: warning v0.5.0：`keyboardConfig` 已真正接线（0.4.9 时整组不可达）
0.4.9 时 `useTableKeyboard` 的 `handleKeydown` 没有绑定到任何 DOM 事件上，
`enabled` / `loop` / `enterAction` 全部观察不到效果。0.5.0 已修：

- 根元素在 `keyboardConfig.enabled === true` 时带 `tabindex="0"`，`keydown` 绑在根元素上；
- **点击单元格**会设置焦点格并把焦点交给表格 —— 单元格是普通 `div`，不这样做的话
  keydown 的事件目标是 `body`，根本冒泡不到根元素上的监听器；
- `enabled` 默认值改为 **`false`（opt-in）**。此前实现判的是 `!== false`（默认开），
  但那条路径从未接线，所以「默认开」只是纸面语义，没有任何既有行为依赖它；
- `loop` 改为**方向键**在边界是否循环（原文档写「Tab 键是否循环」；Tab 现在**不被拦截**
  —— 拦 Tab 会让表格变成键盘陷阱，违反 WCAG 2.1.2）。

::: tip v0.4.7：隐藏列不参与交互
通过列自定义（`customConfig` / `toggleColumn`）隐藏的列，**键盘导航与剪贴板粘贴都会跳过它**：

- 方向键只在**可见列**之间移动焦点（此前按全量列走，焦点会落到不渲染的隐藏列上，
  表现为焦点环消失、再按方向键无反应）；
- 粘贴时从当前单元格向右展开，同样只覆盖**可见列**（此前会把值写进看不见的列）；
- 整行编辑（`edit-start` / `edit-end`）的 `column` 参数取**首个可见列**。

注意：**筛选**仍然按全量列工作 —— 隐藏列的筛选条件会继续生效（列重新显示后依旧筛着），
这是有意为之。
:::

⚠️ 已知限制：根元素 `role` 仍是 `table`（不是 ARIA `grid`），焦点格高亮（`td--focused` 外框）
**只是视觉提示**，读屏软件不会播报「当前单元格」。
:::

::: warning v0.4.9 破坏性变更：删除了一批「声明了但从未生效」的字段
以下字段此前**在类型里存在、在文档里被写成可用功能，但整条链路没有任何读取点** ——
写上去不报错、也不生效。本次一律删除，改用**确实生效**的等价项：

| 已删除                                         | 替代                                                                        |
| ---------------------------------------------- | --------------------------------------------------------------------------- |
| `Column.defaultSortOrder`                      | 表级 `defaultSort: { key, order }`（本就在用，功能完整）                    |
| `Column.checkboxConfig` / `Column.radioConfig` | 表级 `checkboxConfig` / `radioConfig`（见下，本次新增接线）                 |
| `Column._rowSpan`                              | 无（内部字段，多级表头跨行由组件自行计算，从未写回列定义）                  |
| `EditConfig.editLock`                          | 无（「不并发编辑」是组件的固定行为，不存在可关的开关）                      |
| `KeyboardConfig.editOnNavigate`                | 无（键盘子系统 0.4.9 时整体未接线；0.5.0 已接线，但该字段仍不恢复 —— 见上） |

同时**修复**了三个「文档说可用、实际是空壳」的配置：`checkboxConfig.disabled`、
`checkboxConfig.beforeCheck`、`checkboxConfig.showAll`（此前 `table.vue` 给选择逻辑传的是
常量 `undefined`，三项全部失效，连带「禁用行选择」这个功能根本不存在）。
:::

:::demo src=./components/demos/TableDemo.vue
:::

## 自动列居中

序号列、复选框列、单选按钮列、展开列等自动生成的列默认居中对齐，支持普通模式和虚拟滚动模式。

:::demo src=./components/demos/TableAutoColumnsDemo.vue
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

## 声明式列 `<YdTableColumn>`

除了 `columns` 数组，也可以用 `<YdTableColumn>` 子组件直接声明列。列、多级表头、自定义
单元格都写在模板里，不需要再维护一份 JS 数组：

```vue
<template>
  <YdTable :data="data" row-key="id">
    <YdTableColumn field="name" title="姓名" width="120" sortable />
    <YdTableColumn field="age" title="年龄" align="right" />

    <!-- 分组列：子列写在自己的 #columns 里 -->
    <YdTableColumn title="联系方式">
      <YdTableColumn field="phone" title="手机" />
      <YdTableColumn field="email" title="邮箱" :width="200" />
    </YdTableColumn>

    <!-- 自定义单元格：#default 槽即 renderCell -->
    <YdTableColumn field="status" title="状态">
      <template #default="{ row }">
        <YdTag :type="row.status === 'active' ? 'success' : 'info'">
          {{ row.status === "active" ? "启用" : "停用" }}
        </YdTag>
      </template>
    </YdTableColumn>
  </YdTable>
</template>
```

每条 `<YdTableColumn>` 会在挂载时把自己注册进表格，默认**追加在 `columns` 数组之后**。
未指定 `field` / `columnKey` 且有子列时自动生成分组键。

### 属性

与 `Column` 同名字段一一对应（`width` / `minWidth` / `maxWidth` / `align` / `headerAlign` /
`fixed` / `sortable` / `multipleSortable` / `resizable` / `draggable` / `showOverflowTooltip` /
`type` / `editable` / `editor` / `editorOptions` / `filterable` / `filterType` / `filterOptions` /
`filterMethod` / `filterDefault` / `sortMethod` / `formatter` / `renderCell` / `renderHeader` /
`renderEdit`）。两处命名不同：

| 组件属性    | 对应 `Column` 字段 | 说明                                                                                                  |
| ----------- | ------------------ | ----------------------------------------------------------------------------------------------------- |
| `field`     | `key`              | 列字段名，同时用作插槽名（表格具名插槽兜底是按列 `key` 匹配的）                                       |
| `columnKey` | `key`              | 显式指定列唯一键；与 `field` 同时给出时**以 `columnKey` 为准**（`key` 是 Vue 保留属性，组件上写不了） |

### 插槽

| 插槽       | 挂载点                                       | slot props                                | 对应 `Column` 字段 |
| ---------- | -------------------------------------------- | ----------------------------------------- | ------------------ |
| `#default` | 每个单元格                                   | `{ row, column, rowIndex, index, value }` | `renderCell`       |
| `#header`  | 表头单元格                                   | `{ column }`                              | `renderHeader`     |
| `#edit`    | 编辑态单元格（需 `editable` + `editConfig`） | `{ row, column, value, index, rowIndex }` | `renderEdit`       |
| `#columns` | 子列挂在分组列下                             | -                                         | `children`         |

**槽优先于 prop**：同时给了 `#default` 槽和 `renderCell` prop 时，以槽为准（`renderHeader` /
`renderEdit` 同理）。这与「数组列」的 `renderCell > slots` 优先级相反——声明式列在模板里写着，
槽必然离用户更近。

### 与 `columns` 数组混用

两种写法可以同时用，顺序固定为「`columns` 数组在前，声明式列在后」。所以**只**用声明式列时
不必传空数组（`[]` 不传也行），想插到数组前面只能整体改成声明式。

### 声明式列必须写在 `#columns` 槽里（子列）

```vue
<!-- ✅ 分组列的子列挂在 #columns -->
<YdTableColumn title="分组">
  <template #columns>
    <YdTableColumn field="a" title="A" />
  </template>
</YdTableColumn>
```

分组列自己的默认槽是**它自己的单元格内容**，不是子列容器：

```vue
<!-- ❌ 子列写在默认槽里：会被当成分组列的单元格内容，注册不到表格 -->
<YdTableColumn title="分组">
  <YdTableColumn field="a" title="A" />
</YdTableColumn>

<!-- ✅ 分组列的默认槽另有他用：给分组列的所有单元格套一层 -->
<YdTableColumn title="分组">
  <template #columns>
    <YdTableColumn field="a" title="A" />
  </template>
  <template #default="{ row }">
    <em>{{ row.a }}</em>
  </template>
</YdTableColumn>
```

> ⚠️ **子列只能用 `#columns`，不能用默认插槽**：表格的默认插槽是**单元格内容**，会随每个
> 单元格渲染一次；把 `<YdTableColumn>` 写进去会让它被反复注册，触发 `Maximum recursive
> updates exceeded`。这是框架层面的约束，不是使用习惯问题。

### 生效范围

声明式列与数组列合并后走同一条管线，所以列宽拖拽、列排序、列显示/隐藏、导出、自动列宽、
单元格编辑全部对声明式列生效，不需要额外开关。

### 与 `Column` 数组写法的取舍

|             | `columns` 数组                     | 声明式列                      |
| ----------- | ---------------------------------- | ----------------------------- |
| 动态增删列  | 直接改数组                         | `v-if` 控制 `<YdTableColumn>` |
| 后端下发列  | 天然适合                           | 仍需转成数组                  |
| 模板内联 UI | 需手写 `renderCell` / `slots` 映射 | 直接写槽                      |
| 类型提示    | 走 `Column` 接口                   | 走组件 props（`field` 等）    |

## 列筛选

为列设置 `filterable: true` 即可启用筛选功能。支持四种筛选类型：

> 树形模式默认**只筛根层级**；要在整棵树里找匹配行，见 [深度筛选（`filterDeep`）](#深度筛选-filterdeep)。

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

日期筛选是**区间**（起 ~ 止）：只填一端即只约束该端，两端填同一天即「精确到该天」。
状态落在 `FilterState.dateRange`：

```js
{ key: 'createTime', type: 'date', dateRange: { start: '2026-01-01', end: '2026-03-31' } }
```

**匹配语义**（实现见 `src/composables/table-date-value.ts`）：

| 情形                                     | 行为                                                                                                                                          |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 单元格值                                 | 支持 `Date` / 毫秒时间戳 / 十位秒级时间戳串 / `YYYY-M-D`（`-` `.` `/` 分隔，可带 `HH:mm[:ss]`）/ 八位 `YYYYMMDD` / 任何 `Date.parse` 认得的串 |
| 边界**不含**时间部分                     | 按**本地日历日**比较，**含边界日**（`2026-01-01` 命中 `2026-01-01 10:30`）                                                                    |
| 边界**含**时间部分（`2026-01-01 10:30`） | 按**毫秒**比较                                                                                                                                |
| 单元格值不是日期                         | **不**命中（日期列上的 `"apple"` 不会被某天命中）                                                                                             |
| 边界无法解析为日期                       | 忽略该边界并 DEV 告警一次；**两端都无法解析 ≡ 未设置筛选**（不误滤）                                                                          |

::: tip 为什么不再按字符串包含
0.4.5 之前 `type: 'date'` 是 `String(filter.value)` 与单元格字符串做 `includes`：`2026-1-1`
匹配不到 `2026-01-01`（字面格式不同即失配），而筛选值 `"1"` 又会命中所有含 `1` 的日期。
:::

::: warning 时区
`YYYY-M-D` 形态一律按**本地时区**解析，不走 `new Date('2026-01-01')` 的 **UTC** 语义
（后者在 UTC-5 这类负时区会落到前一天）。带 `Z` 的完整 ISO 串按**瞬时**语义处理。
:::

::: warning `type: 'date'` 不读 `value`
日期匹配只读 `dateRange`，`value` 仅用于 `text` / `number`。远程模式下请从
`filters.<key>.dateRange` 取区间，而不是 `filters.<key>.value`。
:::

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
<YdTable :data="data" :columns="columns" :filter-method="globalFilterMethod" />
```

解析顺序：**列级 `Column.filterMethod` → 表级 `filterMethod` → 内置匹配**。

⚠️ 某列一旦解析到 `filterMethod`，该列的**内置匹配（文本/数值/日期/多选）会被整体短路**，
包括 `filterType: 'select'` —— 此时不再按「选中值集合成员」判断，也不走倒排索引快路径。

### 远程模式筛选

在 `remote` 模式下，筛选条件通过 `filter-change` 事件传递给父组件：

```vue
<template>
  <YdTable :data="data" :columns="columns" remote @filter-change="handleFilterChange" />
</template>

<script setup>
function handleFilterChange(filterStates) {
  // filterStates 包含所有列的筛选状态
  // 发送到服务端进行筛选
  console.log(filterStates);
}
</script>
```

`FilterState` 的字段按 `type` 分工（**未用到的字段一律不读**）：

| 字段             | 适用 `type`       | 说明                                                                 |
| ---------------- | ----------------- | -------------------------------------------------------------------- |
| `operator`       | `text`            | `contains` / `equals` / `startsWith` / `endsWith`（默认 `contains`） |
| `value`          | `text` / `number` | 文本关键字 / 精确数值；**`date` 不读此字段**                         |
| `min` / `max`    | `number`          | 数值区间（含端）                                                     |
| `selectedValues` | `select`          | 选中值集合（集合内 OR，多个筛选列之间 AND）                          |
| `dateRange`      | `date`            | 日期区间 `{ start?, end? }`，语义见上一节                            |

### 筛选重置与恢复

给列声明 `filterDefault` 后，该列的筛选面板底部会多出一个「重置」按钮 —— 它把这一列恢复到
**声明的默认值**（而不是清空）。未声明 `filterDefault` 的列不显示该按钮（此时「重置」与
「清除」完全等价，摆两个按钮只会误导）。

```js
const columns = [
  {
    title: "状态",
    key: "status",
    filterable: true,
    filterType: "select",
    filterOptions: [
      { label: "启用", value: "active" },
      { label: "禁用", value: "inactive" },
    ],
    // 面板「重置」与 tableRef.resetFilter('status') 都回到这里
    filterDefault: { type: "select", selectedValues: ["active"] },
  },
  { title: "姓名", key: "name", filterable: true }, // 无默认值 → 不显示「重置」
];
```

也可以程序化重置 / 撤销：

```js
tableRef.value.resetFilter("status"); // 单列回到 filterDefault（该列无默认值时 = 清空）
tableRef.value.resetFilter(); // 所有列：有默认值的回默认、无默认值的清空
tableRef.value.recoverFilter(); // 撤销上一次重置，回到重置前的状态
```

⚠️ 三条边界：

- `filterDefault` 会**深拷贝**进筛选状态 —— 面板上的改动不会反向污染列声明，
  同一个默认值可以反复重置。
- 「恢复」只在**上一次重置之后、且期间没有其它筛选变更**时有效。任何其它筛选操作
  （`applyFilter` / `clearFilter` / `clearAllFilters`）都会让快照失效 ——
  否则「恢复」会把用户刚做的操作覆盖掉。
- `recoverFilter()`（省略 key）是一次性撤销，调用后快照被消费；`recoverFilter(key)`
  只恢复该列且**保留**快照，因此可以逐列恢复。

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
  :data="data"
  :columns="columns"
  :sort-config="{ multiple: true, orders: ['asc', 'desc'], remote: false, chronological: true }"
/>
```

| 字段            | 类型                             | 默认值                  | 说明                                                         |
| --------------- | -------------------------------- | ----------------------- | ------------------------------------------------------------ |
| `multiple`      | `boolean`                        | `false`                 | 免按 Shift 的多列排序（表级恒开）                            |
| `orders`        | `Array<'asc' \| 'desc' \| null>` | `['asc', 'desc', null]` | 点击表头的循环顺序，`null` = 取消排序                        |
| `remote`        | `boolean`                        | `false`                 | 只派发 `sort` / `sort-change`，不做本地排序（只影响排序）    |
| `chronological` | `boolean`                        | `true`                  | 多列排序的**优先级**按「点击先后」（`false` = 按列左右顺序） |

多列模式的判定：**`sortConfig.multiple` 或该列 `multipleSortable` 或按住 Shift**，三者取其一。

`orders` 示例：`['asc', 'desc']` 只在这两个方向间循环、永不取消；`[null, 'asc']` 从 `asc` 开始，
再点回到取消。不传时行为与历史版本完全一致（`asc → desc → 取消`）。

`chronological` 决定**多列排序时谁优先**（表头角标 1 / 2 就是它）。列左右顺序是 `[姓名, 年龄]`，
而用户先点「年龄」、再点「姓名」时：

```vue
<!-- 默认（chronological: true）→ 按点击先后 → 年龄优先级 1（先点的先比） -->
<YdTable :data="data" :columns="columns" :sort-config="{ multiple: true }" />

<!-- chronological: false → 按列左右顺序 → 姓名优先级 1（与点击先后无关） -->
<YdTable :data="data" :columns="columns" :sort-config="{ multiple: true, chronological: false }" />
```

⚠️ 运行时切换 `chronological` 会**立即重排**已有排序（顺序与角标同步更新），不是等下一次点击才生效。
同理，`chronological: false` 时**列被拖拽重排后优先级立即跟随新的列序**（不是等下一次点击）。

### 自定义排序方法（`sortMethod`）

内置比较（`localeCompare` + 数值感知）覆盖不了业务语义时（例如按自定义枚举序、按状态机优先级、
按金额单位），给列加 `sortMethod` 即可接管该列的排序：

```js
// 列级（优先）—— 返回负数 / 0 / 正数
{ title: "优先级", key: "priority", sortable: true, sortMethod: (a, b) => RANK[a.priority] - RANK[b.priority] }
```

也可以给**整表**一个兜底方法（列级没写时生效）：

```vue
<YdTable :data="data" :columns="columns" :sort-method="globalSortMethod" />
```

解析顺序：**列级 `Column.sortMethod` → 表级 `sortMethod` → 内置比较**。

⚠️ `sortMethod` 是**升序语义**的比较器：只返回负数 / `0` / 正数，降序由组件对结果取反 ——
**不需要**在方法里判断方向。⚠️ 请传**稳定引用**（模块级常量），不要写内联箭头函数。
多列排序时每个排序列的方法**只解析一次**，不随比较次数重算。

运行期替换 `sortMethod`（包括列级换成表级兜底、或反之）会让排序结果**立即重算** ——
解析出的比较器参与结果缓存的失效判定，不会命中上一份结果。

## 列拖拽排序

```vue
{ title: '姓名', key: 'name', draggable: true }
```

## 列宽调整

```vue
{ title: '姓名', key: 'name', resizable: true }
```

**拖拽是非受控的**：拖动即生效（表头 `th` 与表体 `td` 同步变宽），**不需要**父组件配合。
最小宽度 50px。

需要持久化时监听 `column-resize` 并回写 `Column.width`：

```vue
<YdTable :columns="columns" :data="rows" @column-resize="onResize" />
```

```ts
function onResize(key: string, width: string) {
  columns.value = columns.value.map((c) => (c.key === key ? { ...c, width } : c));
}
```

> **覆盖的失效规则**：拖拽结果记录为「起点声明宽度 → 拖拽后宽度」。
> 只要外部把该列的 `Column.width` 改成**与起点不同**的值（例如换了一套列定义），
> 拖拽覆盖立即失效、改用新声明值 —— 避免旧的拖拽宽度继续盖住新声明值（陈旧状态）。
> 若外部回写的正是 `column-resize` 给出的宽度，渲染值不变（无跳变）。

### 宽度约束（`minWidth` / `maxWidth`）

```vue
{ title: '姓名', key: 'name', width: 120, minWidth: 80, maxWidth: 240, resizable: true }
```

- `minWidth` / `maxWidth` 与 `width` 一起写入单元格样式，且**所有消费者同源**：
  表头 `th`、表体 `td`、骨架屏、汇总行、表尾取到的 `min-width` / `max-width` 必然一致。
- **拖拽会被 `maxWidth` 钳制**：能解析为像素的 `maxWidth` 即拖拽上限（下限固定 `50px`）。
  `%` / `auto` / `rem` / `calc()` 表达不出像素上限 → **不参与钳制**（交给 CSS）。
- 未声明 `width` 时**不写入任何宽度样式**（`minWidth` / `maxWidth` 一并忽略），
  保持「交给浏览器 `auto`」的既有语义。

> ⚠️ `max-width` 对表格单元格的**封顶效果取决于布局算法**，浏览器在自动布局下的支持并不一致。
> 需要「列宽严格可控」时，请配合下面的 `--yd-table-layout: fixed`。

### 列宽自适应（`auto`）

把 `width` 写成 `'auto'`，该列的宽度由**内容实测**决定：

```vue
const columns = [ { title: '姓名', key: 'name', width: 'auto' }, { title: '备注', key: 'remark',
width: 'auto' }, { title: '操作', key: 'actions', width: 120 }, ]
```

**算法（对齐 vxe-table 的「实测 + 均值分配」）**

1. 实测每列内容的**固有宽度**（表头标题与已渲染的单元格取最大值）；
2. 若所有 `auto` 列的固有宽之和**小于**可用宽（= 容器宽 − 定宽列宽 − 行首特殊列宽），
   把**剩余空间均分**给它们 —— 于是整行**撑满容器**；
3. 内容比可用宽更宽时保持固有宽，表格横向滚动；
4. `minWidth` / `maxWidth`（**可解析为像素**时）分别是下界与上界；某列被 `maxWidth` 封顶后，
   余量**继续分给还没封顶的列**。

**生效范围**

| 模式             | 行为                                                                              |
| ---------------- | --------------------------------------------------------------------------------- |
| 普通（真实表格） | `auto` **原样交给浏览器**（`table-layout: auto` 原生按内容排 + 撑满容器，零干预） |
| 虚拟滚动         | 由组件**全局实测一次**后写成像素宽                                                |

> ⚠️ 虚拟模式必须全局实测：虚拟模式的行是 flex 容器，**没有**浏览器那套自动表格布局 ——
> 每个单元格会按**自己那一行**的内容定宽，结果是「同一列在各行宽度不同、列与列跨行错位」。

**边界与约束**

- ⚠️ **实测基于「已渲染的单元格」**：虚拟模式只渲染可视行，因此**首屏没渲染到的超长内容不参与实测**。
  这是刻意的取舍 —— 若跟着滚动重测，列宽会随可视内容抖动。
- **重测时机**：容器宽变化 / 换数据 / 改 `minWidth`·`maxWidth` / 拖拽调宽。
  **滚动时不重测**（同上，避免抖动）。
- 内容为**自定义插槽**时，按插槽**实际渲染出的内容**测量（组件克隆真实单元格量宽）。
- 被**拖拽调过宽**的 `auto` 列退出 `auto`（用户显式意图优先），此后按普通定宽列参与分配。
- 实测宽度会同步给**固定列偏移**与**横向虚拟滚动**的切片计算 —— 三处同源，不会各自按
  「默认列宽 100px」回落。
- ⚠️ 与「固定列宽度约束」的关系：`auto` 列在**虚拟模式**下已有真实像素宽，可直接参与固定列偏移；
  但**非虚拟模式**下组件不写像素宽（交给浏览器），此时 `auto` 固定列仍按默认列宽 100px 累加偏移 ——
  固定列请优先使用数字或 `px` 宽度。

### 表格布局（`--yd-table-layout`）

表格默认 `table-layout: auto`：列宽只是**建议值**，内容长会把列撑开。
需要「列宽严格按 `Column.width` 分配」时，在**任意祖先元素**上覆盖令牌即可：

```vue
<div style="--yd-table-layout: fixed">
  <YdTable :columns="columns" :data="rows" />
</div>
```

> 走**设计令牌**而非新增 prop：这是纯样式开关，符合本库「不轻易为样式新增 prop」的既有约定
> （参见 chat 列宽的 `--yd-chat-workspace-width`），业务侧也不必引用任何内部类名。

### 固定列宽度约束（`fixed`）

固定列的 `left` / `right` 偏移由**各固定列宽度累加**得出。而 `%` / `rem` / `calc()`
的真实像素宽取决于容器宽度与字号，**必须渲染后测量才能得知**，组件内部拿不到。

因此：

- **固定列请使用数字或 px 字符串宽度**：`width: 120` 或 `width: '120px'`。
- 固定列若写了 `%` / `rem` / `calc()`：该列宽度仍会**原样透传给样式**（浏览器能正常渲染），
  但**偏移累加会按默认列宽 `100px` 回落**，导致其后所有固定列错位；开发期控制台会提示一次。
- 拖拽调宽（`resizable`）的**起点**同样只能取可解析的像素宽；`%` 列拖动时会以默认列宽 `100px` 为起点。
- 表头与表体共用同一套偏移解析（`computeFixedOffsets`）—— 同一列在表头与表体的 `left` / `right`
  必然一致（历史缺陷：表头自带一套解析，`%` 列会出现表头 50px / 表体 100px 的错位）。

```vue
<!-- ✅ 推荐：偏移精确 -->
{ title: '序号', key: 'seq', fixed: 'left', width: 60 }
<!-- ⚠️ 偏移会错位：该列按 100px 计入累加 -->
{ title: '序号', key: 'seq', fixed: 'left', width: '10%' }
```

> **`auto` 是例外**：它不属于「无法解析」，而是**受支持**的列宽
> （见[列宽自适应](#列宽自适应-auto)）。**虚拟模式**下组件已测出真实像素宽，
> 会**直接参与固定列偏移累加**（不回落 100px）—— 只有「测量未就绪的首帧」短暂按默认列宽计算，
> 随后立即纠正。**非虚拟模式**下组件不写像素宽（交给浏览器），此时 `auto` 固定列仍按
> 默认列宽 `100px` 累加偏移，故固定列请优先使用数字或 `px`。

非固定列不受此约束，可自由使用 `%` / `rem` / `calc()`。

## 虚拟滚动

```vue
<YdTable :data="largeData" :columns="columns" virtualScroll :rowHeight="48" :height="500" />
```

### 横向虚拟滚动

列很多（宽表）时，横向也只会渲染**视口内的列**，视口左右两侧被折叠的列由**占位列**补足宽度，
因此列位置、表头/表体对齐、滚动条长度与全量渲染**逐像素一致**。

```vue
<YdTable
  :data="data"
  :columns="columns"
  virtualScroll
  :height="500"
  :virtualXConfig="{ enabled: true, overscan: 1 }"
/>
```

| 字段             | 类型      | 默认值      | 说明                                                                                                  |
| ---------------- | --------- | ----------- | ----------------------------------------------------------------------------------------------------- |
| `enabled`        | `boolean` | `undefined` | `true` 强制开 / `false` 强制关 / `undefined` 自动                                                     |
| `threshold`      | `number`  | `20`        | 自动启用的列数阈值（列数 > 阈值时启用）                                                               |
| `overscan`       | `number`  | `1`         | 可视区左右两侧各额外保留的列数                                                                        |
| `renderOptimize` | `boolean` | `undefined` | **渲染优化（条件降级）**：`undefined` 自动判定 / `true` 强制折叠 / `false` 永不折叠，见下「条件降级」 |

**条件降级（`renderOptimize`）**

折叠在部分场景下会产出**错误布局**。默认（`undefined`）会先判定场景是否**可安全折叠**，
不安全就**自动退化为全量渲染** —— 只损失性能，不损失正确性。

| 场景                                                                     | 为什么不能折叠                                                                                                                                      |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 使用了**单元格合并**（`spanMethod` / `mergeCells` / `mergeFooterItems`） | 合并格可能跨越被折叠的列，渲染出的 `colspan` 会大于实际渲染的列数（表尾合并格同理：它按「跨列宽度之和」定宽，折叠掉跨列中任一列都会让这个和不成立） |
| 存在**非像素列宽**（`%` / `rem` / `calc()`）                             | 占位列宽度只能按默认列宽回落，「占位列 + 渲染列」的总宽与实际不符 → 滚动条长度随滚动位置漂移                                                        |

`true` 会**跳过判定强制折叠**（自担风险，主要给测试 / 特殊场景用）；`false` 则**永不折叠**。

> 分组表头**不**构成降级理由：虚拟滚动模式下表头本就是**单层**的（分组被拍平、只认叶子列），
> 折叠与否都与表体对齐。需要真正的多级表头请用普通表格模式（不开 `virtualScroll`）。

**前置条件与边界**

- ⚠️ **只在虚拟滚动模式下生效**（`virtualScroll` 解析为真）。普通 `<table>` 模式依赖浏览器原生横向滚动，不做列虚拟化。
- ⚠️ 列宽**最好**用可解析为像素的取值（`number` / `'100px'`）：
  - `%` / `rem` / `calc()` —— 无法累加出真实宽度，**自动降级为全量渲染**（见上「条件降级」）；
  - `auto` —— **受支持，且不触发降级**：由列宽自适应实测出像素值后回填（见「列宽自适应」）。
    正常路径下「实测完成」早于「切片生效」——实测在 `onMounted` 里**同步**执行，而容器尺寸要等
    `ResizeObserver` 回调（异步），故顺序天然成立。
    > ⚠️ **已知边界（不触发降级）**：若**数据晚于容器尺寸到位**（首帧无行可测 → 该次测量被跳过），
    > 则存在**一帧**占位列按默认列宽回落、总宽短暂不准；数据渲染后的 `onUpdated` 会立即补测并自愈。
    > 这一帧不会降级为全量渲染 —— 因为无法区分「还没测」与「测不出来（容器零尺寸 / 无布局引擎）」，
    > 若据此降级，后一种情形会**永久**关掉横向虚拟滚动，损失大于收益。
- **固定列不参与折叠**，始终渲染并钉在容器两侧。
- 首帧 / SSR 下若量不到容器宽度（`clientWidth === 0`），**自动退化为全量渲染**，不会白屏。

### 变高行（自动行高）

行内容换行 / 多行文本 / 自定义插槽导致行高不一致时，开启 `autoRowHeight`，表格会**实测**每一行的
真实高度并按前缀和排布后续行；滚动到任意位置都按二分定位起始行，行数上万也不会掉帧。

```vue
<YdTable
  :data="data"
  :columns="columns"
  virtualScroll
  autoRowHeight
  :rowHeight="40"
  :height="500"
/>
```

**语义：`rowHeight` 是「最小行高」，不是固定行高**

- 未实测到的行按 `rowHeight` 估位；实测行取实测高度。
- 组件对自适应行写的是 `min-height: rowHeight`（而非 `height`），因此**实测值必然 ≥ `rowHeight`** ——
  内容更矮的行也不会比关闭时更矮，两套模式的视觉基线一致。与 vxe-table 的
  `getRowMaxHeight()`（取实测与配置的较大者）同语义。

**前置条件与边界**

- ⚠️ **只在虚拟滚动模式下生效**。非虚拟模式走浏览器原生流式布局，行本来就自适应，无需也不该干预。
- ⚠️ **行高必须在真实浏览器里测量**。`getBoundingClientRect()` 在 jsdom 中恒为 0，
  单测无法覆盖该能力，需配合真实浏览器探针。
- 测量会改变行位置，因此开启**滚动锚定**：测量发生在视口上方时，`scrollTop` 会被同步补正，
  视口内容**原地不动**，不会出现「测一行、跳一下」。
- 实测结果按**行下标**缓存；换数据（排序 / 筛选 / 翻页）时整份作废，不会让新数据沿用旧行高。
- 高度上报有 **0.5px 容差**：亚像素抖动不会反复触发重排（否则滚动时会持续抖动）。
- ⚠️ **运行时改了行内容后，需要一次重渲染才会被重新实测**（实测在 `onMounted` / `onUpdated` 里做）。
  也就是说：改数据、改任一 prop、滚动、筛选等都会顺带触发重测；而**绕过 Vue 直接改 DOM**
  （或内容变化不引起任何重渲染）不会自动重测 —— 此时可改一下 `data` 引用强制刷新。
  ⚠️ 实测**必须**发生在「DOM 已接入文档并完成布局」之后，否则量到的是 0（行位置会静默退回按
  `rowHeight` 估算）。组件已按此实现，业务侧无需关心。

## 可展开行

`expandable` 给每行加一个展开图标，点开后在该行下方渲染 `#expand` 插槽的内容。

```vue
<YdTable :data="data" :columns="columns" expandable row-key="id">
  <template #expand="{ row, index }">
    <div class="detail">
      <h4>{{ row.name }} 的明细</h4>
      <p>第 {{ index + 1 }} 行 · {{ row.note }}</p>
    </div>
  </template>
</YdTable>
```

| 插槽      | 作用域参数       | 说明                                     |
| --------- | ---------------- | ---------------------------------------- |
| `#expand` | `{ row, index }` | 展开行内容（`index` 是行在数据里的下标） |

### ⚠️ `expandable` 会**默认关掉虚拟滚动**

这是有意的限制，不是缺陷。原因是虚拟滚动把展开行**绝对定位**在 `(i + 1) * rowHeight`，
而 `totalHeight` 只按 `行数 × rowHeight` 计算，**没有计入展开行的高度** —— 展开后会与
下一行**重叠**。因此「自动启用」的三个前提里有一条是「非 `expandable`」。

```vue
<!-- 自动模式：expandable 在时，即使数据超过阈值、也配了 height，也不会走虚拟滚动 -->
<YdTable :data="rows" :columns="columns" expandable :height="500" />

<!-- 确实需要同时用：显式强制。此时展开行会与后续行重叠，需要自己控制展开内容高度 -->
<YdTable :data="rows" :columns="columns" expandable :height="500" :virtualScroll="true" />
```

- `virtualScroll` 传 `true` / `false` 是**显式强制**，不受上述前提约束；不传（`undefined`）
  才走「自动」判定。
- 展开内容是**懒渲染**的：只有落在可见缓冲区（含上下各 3 行的缓冲带）内的行才真正渲染插槽
  内容，缓冲区外用一个占位块撑住布局。

## 高度控制

### 固定高度（虚拟滚动）

```vue
<YdTable :data="data" :columns="columns" virtualScroll :height="500" />
```

### 最大高度（非虚拟滚动）

```vue
<YdTable :data="data" :columns="columns" :maxHeight="500" />
```

### 高度优先级

（原 v0.1.46/47 版本说明中的模式表，已归档至 `CHANGELOG.md` 对应版本条目）

| 模式       | height    | maxHeight | fillContainer | 实际行为                             |
| ---------- | --------- | --------- | ------------- | ------------------------------------ |
| 虚拟滚动   | ✅ 设置   | -         | -             | `height` 作为固定高度                |
| 虚拟滚动   | ❌ 未设置 | ✅ 设置   | -             | `maxHeight` 作为固定高度（fallback） |
| 虚拟滚动   | ✅ 设置   | ✅ 设置   | -             | `height` 优先                        |
| 非虚拟滚动 | ✅ 设置   | -         | ❌            | 转为 `max-height` CSS                |
| 非虚拟滚动 | ❌ 未设置 | ✅ 设置   | ❌            | `max-height` CSS                     |
| 非虚拟滚动 | -         | -         | ✅            | `height: 100%` 填满容器              |

## 汇总行

### 自动求和

开启 `showSummary` 后，组件自动对数值列求和，非数值列留空。

汇总范围是**表格当前展示的行**（筛选、排序、分页之后，与表体完全一致）：开启分页时只算当前页；`remote` 模式下算父组件传入的那一页。

```vue
<YdTable :data="data" :columns="columns" showSummary />
```

> 需要「全部筛选结果」的合计时，把分页放到服务端（`remote` + `proxyConfig`），或自行在 `summaryMethod` 里对原始数据求和。

### 自定义汇总

传入 `summaryMethod` 覆盖默认求和行为，返回值数组与可见叶子列一一对应。`options.data` 是**当前展示的行**，`options.columns` 是**当前可见的叶子列**（隐藏列不在其中）。

```vue
<template>
  <YdTable :data="data" :columns="columns" showSummary :summaryMethod="customSummary" />
</template>

<script setup>
const customSummary = ({ columns, data }) => {
  return columns.map((col) => {
    if (col.key === "name") return "合计";
    if (col.key === "amount") return data.reduce((sum, row) => sum + row.amount, 0);
    return "";
  });
};
</script>
```

## 合并单元格

两种方式，**二选一**（`spanMethod` 存在时优先）：

- **函数式 `spanMethod`**：对每个单元格返回 `{ rowspan, colspan }`，可按 `rowKey` / 行内容动态计算；
- **声明式 `mergeCells`**：数组描述若干「合并区」，每条给出左上角锚点（`row` 行下标 + `col` 列 key）与跨度。

```vue
<template>
  <YdTable
    :columns="columns"
    :data="data"
    :merge-cells="[
      { row: 0, col: 'name', rowspan: 2 },
      { row: 0, col: 'age', colspan: 2 },
    ]"
  />
</template>
```

要点：

- `mergeCells` 会自动隐藏被覆盖的单元格（含 2×2 合并的**斜对角格**）；`rowspan` / `colspan` 缺省为 `1`，
  跨度为 `1` 的项不产生合并。
- `rowspan` / `colspan` 必须是**正整数**：非整数、`0`、负数按 `1` 处理（不产生合并），
  超过 `10000` 会夹到上限，且两种情况都会在 DEV 下告警一次。同一条 `(row, col)`
  重复声明时后一条覆盖前一条的跨度（DEV 告警）；`Column.key` 重名时锚点解析到
  **最后一个同名列**（DEV 告警），因此请保证列 key 唯一。
- `row` 是**当前渲染数据**（排序 / 筛选 / 分页后）的行下标，数据重排后同一份配置指向的行会变化；
  动态数据请改用 `spanMethod`（可按 `rowKey` 计算）。
- `spanMethod` 与 `mergeCells` 均支持**运行期变更**（改 prop 即重算）。

## 表尾合并

表尾（`footerData`）用 `mergeFooterItems` 声明合并区，语义与 `mergeCells` 一致，
**只支持横向跨列（`colspan`）**：

```vue
<template>
  <YdTable
    :columns="columns"
    :data="data"
    :footer-data="[{ label: '合计', amount: 300, tax: 30 }]"
    :merge-footer-items="[{ row: 0, col: 'label', colspan: 2 }]"
  />
</template>
```

要点：

- `row` 是 **`footerData` 的下标**（从 0 起），不是数据行下标 —— 与 `mergeCells.row` 是两套坐标系；
- 锚点格渲染 `colspan`，被覆盖的表尾格**不出现在 DOM**；前导特殊列（序号 / 多选 / 单选 / 展开）不参与合并；
- **虚拟滚动模式**下没有真实 `colspan` 可用，锚点格宽度 = 各跨列宽度**求和**
  （与固定列偏移、横向切片同一像素解析：`%` / `rem` / `auto` 按默认列宽回落）；
- 存在 `mergeFooterItems` 时，**横向虚拟滚动的渲染优化会自动降级**为全量渲染
  （合并格可能跨越被折叠的列），与 `mergeCells` 同一判据；
- 锚点列不存在 / 跨度为 `1` → 静默忽略（不报错、也不产生合并）；
- 支持**运行期变更**（改 prop 即重算）。

> 需要纵向跨行的表尾请改用 `#footer` 插槽自行渲染 `<tr>` / `<td>`（插槽存在时组件不再渲染内置表尾）。

## 属性

> `columns` 之外的另一种声明方式是 `<YdTableColumn>` 子组件，字段与 `Column` 同名，
> 属性与插槽清单见「[声明式列](#声明式列-ydtablecolumn)」。

### 表格属性

| 属性名                 | 类型                                                                                 | 默认值              | 说明                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------ | ------------------- | ------------------------------------------------------------------------------------------------ |
| data                   | `Record<string, unknown>[]`                                                          | `undefined`         | 表格数据（运行时按空数组处理）                                                                   |
| columns                | `Column[]`                                                                           | `[]`                | 列配置                                                                                           |
| loading                | `boolean`                                                                            | `false`             | 加载状态                                                                                         |
| loadingText            | `string`                                                                             | `''`（回落 i18n）   | 加载提示文本；不传时用 i18n `table.loading`（中文「加载中...」/ 英文 "Loading..."）              |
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
| fillContainer          | `boolean`                                                                            | `false`             | 撑满容器高度（仅非虚拟滚动模式）                                                                 |
| stickyHeader           | `boolean`                                                                            | `false`             | 固定表头                                                                                         |
| expandable             | `boolean`                                                                            | `false`             | 可展开行                                                                                         |
| virtualScroll          | `boolean \| null`                                                                    | `null`              | 虚拟滚动：`true` 强制开 / `false` 强制关 / `null` 自动（见下行）                                 |
| virtualScrollThreshold | `number`                                                                             | `100`               | 虚拟滚动自动启用阈值；自动还需已配 `height`/`maxHeight`，且非 `fillContainer`/`expandable`       |
| virtualXConfig         | `VirtualXConfig`                                                                     | `undefined`         | **横向虚拟滚动**（宽表列虚拟化），仅虚拟滚动模式下生效，见「横向虚拟滚动」                       |
| rowHeight              | `number`                                                                             | `48`                | 行高（虚拟滚动）；开启 `autoRowHeight` 时是**最小**行高                                          |
| autoRowHeight          | `boolean`                                                                            | `false`             | **变高行**（自动行高），仅虚拟滚动模式生效，见「变高行」                                         |
| headerHeight           | `number \| string`                                                                   | `undefined`         | 表头单元格高度（数字或 CSS 字符串，如 `48` / `'48px'`）                                          |
| cellHeight             | `number \| string`                                                                   | `undefined`         | 内容区单元格高度（数字或 CSS 字符串，如 `48` / `'48px'`）                                        |
| overscan               | `number`                                                                             | `5`                 | 预渲染行数                                                                                       |
| showOverflowTooltip    | `boolean`                                                                            | `false`             | 全局溢出提示                                                                                     |
| exportable             | `boolean`                                                                            | `false`             | 启用导出工具栏                                                                                   |
| exportFilename         | `string`                                                                             | `'table-data'`      | 导出文件名前缀                                                                                   |
| remote                 | `boolean`                                                                            | `false`             | 远程模式                                                                                         |
| total                  | `number`                                                                             | `0`                 | 总记录数（远程模式）                                                                             |
| currentPage            | `number`                                                                             | -                   | 受控模式：当前页码（1-indexed）                                                                  |
| currentPageSize        | `number`                                                                             | -                   | 受控模式：每页条数                                                                               |
| proxyConfig            | `ProxyConfig`                                                                        | -                   | 服务端代理配置 —— 自动处理分页/排序/筛选的 AJAX 生命周期，配好即取代手写 `remote` + 事件回填     |
| toolbarConfig          | `ToolbarConfig`                                                                      | -                   | 工具栏配置 —— 刷新/导出/列自定义/全屏/自定义按钮；不传时退回 `exportable` 的旧导出条             |
| loadMore               | `boolean`                                                                            | `false`             | 滚动加载更多                                                                                     |
| rowKey                 | `string`                                                                             | `'__key'`           | 行唯一标识字段名（**启用编辑或行选择时必须指向数据中真实存在的唯一字段**，详见「编辑数据回传」） |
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
| spanMethod             | `SpanMethodFunction`                                                                 | -                   | 单元格合并方法（函数式）                                                                         |
| mergeCells             | `MergeCell[]`                                                                        | -                   | 声明式单元格合并（`spanMethod` 存在时以 `spanMethod` 为准，见「合并单元格」）                    |
| mergeFooterItems       | `MergeFooterItem[]`                                                                  | -                   | 声明式**表尾**合并（只支持 `colspan`，见「表尾合并」）                                           |
| defaultSort            | `{ key: string, order: 'asc' \| 'desc' }`                                            | -                   | 默认排序配置（`Column.defaultSortOrder` 已于 0.4.9 删除，请用此项）                              |
| sortConfig             | `SortConfig`                                                                         | -                   | 排序配置（`multiple` / `orders` / `remote` / `chronological`，见「列排序」）                     |
| sortMethod             | `SortMethod`                                                                         | -                   | 表级自定义排序比较方法（列级 `Column.sortMethod` 的兜底，见「列排序」）                          |
| editConfig             | `EditConfig`                                                                         | -                   | 单元格编辑配置                                                                                   |
| menuConfig             | `MenuConfig`                                                                         | -                   | 右键菜单配置                                                                                     |
| treeConfig             | `TreeConfig`                                                                         | -                   | 树形表格配置                                                                                     |
| editRules              | `EditRules`                                                                          | -                   | 编辑验证规则                                                                                     |
| customConfig           | `CustomConfig`                                                                       | -                   | 列自定义配置                                                                                     |
| importOptions          | `ImportOptions`                                                                      | -                   | 导入配置                                                                                         |
| keyboardConfig         | `KeyboardConfig`                                                                     | -                   | 键盘导航配置                                                                                     |
| rowDrag                | `RowDragConfig`                                                                      | -                   | 行拖拽配置                                                                                       |
| dataIsolation          | `'shared' \| 'deep'`                                                                 | `'shared'`          | 内部副本与 `data` 的隔离级别；`'deep'` 递归深拷贝，嵌套字段互不影响                              |

### MergeCell（表级 `mergeCells` 的元素）

| 属性名  | 类型     | 默认值 | 说明                                                 |
| ------- | -------- | ------ | ---------------------------------------------------- |
| row     | `number` | -      | 合并区左上角所在**行下标**（当前渲染数据，从 0 起）  |
| col     | `string` | -      | 合并区左上角所在列的 `Column.key`                    |
| rowspan | `number` | `1`    | 纵向跨行数（非正整数按 `1`，上限 `10000`，DEV 告警） |
| colspan | `number` | `1`    | 横向跨列数（同上；超出列数组末尾的部分被丢弃）       |

> 与 `spanMethod` **二选一**：`spanMethod` 存在时优先，`mergeCells` 仅在未提供 `spanMethod` 时生效。

### MergeFooterItem（表级 `mergeFooterItems` 的元素）

| 属性名  | 类型     | 默认值 | 说明                                                         |
| ------- | -------- | ------ | ------------------------------------------------------------ |
| row     | `number` | -      | 合并区左上角所在**表尾行下标**（`footerData` 下标，从 0 起） |
| col     | `string` | -      | 合并区左上角所在列的 `Column.key`                            |
| colspan | `number` | `1`    | 横向跨列数                                                   |

> ⚠️ **没有 `rowspan`** —— 虚拟滚动模式下表尾是 `display: flex` 的 `div` 行，结构上无法表达跨行单元格。
> 类型里不提供该字段（写上去会被 TS 拦下，不是静默失效）；需要跨行表尾请用 `#footer` 插槽自行渲染 `<tr>`。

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

| 属性名           | 类型                                         | 默认值           | 说明                                                                                  |
| ---------------- | -------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------- |
| childrenField    | `string`                                     | `'children'`     | children 字段名                                                                       |
| rowField         | `string`                                     | `'id'`           | 行唯一标识字段名                                                                      |
| indent           | `number`                                     | `20`             | 缩进像素值                                                                            |
| defaultExpandAll | `boolean`                                    | `false`          | 默认展开所有节点（在**树数据首次非空**时生效，见下方说明）                            |
| expandIcon       | `string`                                     | `'expand-right'` | 展开/折叠图标名称                                                                     |
| expandIconSize   | `number`                                     | `14`             | 展开图标尺寸                                                                          |
| transform        | `boolean`                                    | `false`          | 数据为**扁平**结构（靠 `parentField` 指向父行）。见下方「扁平数据」                   |
| parentField      | `string`                                     | `'parentId'`     | 父行标识字段名（仅 `transform: true` 时生效）                                         |
| expandRowKeys    | `(string \| number)[]`                       | `undefined`      | 受控展开的行 key 集合；不传 = 非受控。见下方「受控展开」                              |
| lazy             | `boolean`                                    | `false`          | 懒加载：展开 `childrenField` 缺失的节点时调用 `loadMethod` 取子节点。见下方「懒加载」 |
| loadMethod       | `(row) => TableRow[] \| Promise<TableRow[]>` | `undefined`      | 懒加载取数回调（仅 `lazy: true` 时生效），返回子节点数组或 Promise                    |
| filterDeep       | `boolean`                                    | `false`          | 筛选**深入每一层**（而非只筛根层级）。见下方「深度筛选」                              |
| showLine         | `boolean`                                    | `false`          | 渲染树**连接线**（`├` / `└` / 竖线）。见下方「连接线」                                |

#### `defaultExpandAll` 的生效时机

「默认展开」在**树数据首次非空**的那一刻应用一次，之后由用户的手动展开/折叠接管：

- **异步加载**（挂载时 `data` 还是 `[]`，请求回来后才有数据）→ 数据到达后自动展开；
  数据被筛选临时清空、之后又恢复可见时同样会展开。
- **只应用一次**：展开后用户手动折叠，再刷新数据**不会**被强行重新展开。
  需要重新全展开请显式调用表格实例的 `expandAll()`。

#### 受控展开（`expandRowKeys`）

默认（不传 `expandRowKeys`）展开状态由组件内部维护，即「非受控」。
传入 `expandRowKeys` 后进入**受控**模式：展开集**只**由该数组决定，组件不再自行修改状态，
所有变更通过 `tree-expand-change` 事件上报，父组件回写该字段即可。

```vue
<YdTable
  :columns="columns"
  :data="data"
  :tree-config="{
    rowField: 'id',
    childrenField: 'children',
    expandRowKeys: expandedKeys,
  }"
  @tree-expand-change="(p) => (expandedKeys = p.expandedKeys)"
/>
```

要点：

- **判据是「有没有传」而不是真值**：显式传 `[]` 表示「受控且全部折叠」，
  与「不传」是两种语义（后者是非受控）。
- 受控模式下 `defaultExpandAll` **不生效**（展开集由 `expandRowKeys` 唯一决定，
  避免两个来源打架）；`expandAll()` / `collapseAll()` 也只会派发事件、不改内部状态。
- `tree-expand-change` 的载荷是 `{ row, expanded, expandedKeys }`；
  `row` 为 `null` 表示「展开全部 / 折叠全部」，`expandedKeys` 是**完整**集合，可直接回写。
- 只想**读**当前展开集、不想接管，用非受控 + 实例方法 `getTreeExpandedKeys()`。

#### 扁平数据（`transform`）

后端常返回「每行带一个父 id」的**扁平**数组。`transform: true` 时组件先按
`rowField` + `parentField` 构建成树再渲染，**不改动传入的数据**（内部用浅拷贝构建）：

```vue
<YdTable
  :columns="columns"
  :data="flatRows"
  :tree-config="{ transform: true, rowField: 'id', parentField: 'parentId' }"
/>
```

- 默认 `transform: false` —— 此时数据必须是 `childrenField` 嵌套结构（历史行为）。
- 构建规则：父字段为空 / 指向不存在的行 / 指向自身 → 视为**根节点**；
  父链成环时断开一条边（坏数据不会让组件卡死），但这类数据本身是错误，应在上游修正。
- `rowField` 必须唯一；重复会让索引以后出现的为准。
- `transform` 与 `expandRowKeys` / `defaultExpandAll` 正交，可任意组合。

#### 懒加载（`lazy`）

数据量大的树常把子节点留到「展开父节点时」再向后台请求。`lazy: true` 时，
`childrenField` 为 `undefined` 的节点**不再被视为叶子** —— 展开它会触发 `loadMethod(row)`，
把返回的子节点写回该节点后子行自然出现；展开图标在请求期间显示 **loading 转圈**。

```vue
<YdTable
  :columns="columns"
  :data="roots"
  :tree-config="{
    rowField: 'id',
    childrenField: 'children',
    lazy: true,
    loadMethod: (row) => fetchChildren(row.id),
  }"
/>
```

要点：

- **开关两态的唯一差异**：`lazy: false`（默认）时 `childrenField` 缺失的节点按**叶子**处理
  （无展开图标 / 点击无效）；`lazy: true` 时它保留展开图标并等待加载。
- `loadMethod` 返回**数组**或 **Promise<数组>** 均可；返回非数组 / 抛错 → **只警告一次**、
  节点按「无子节点」处理、不阻塞展开，且 loading 会自动清除、可再次点击重试。
- **同一节点并发点击只发一次请求**（`loadingKeys` 去重）；已加载（`childrenField` 已是数组，含 `[]`）
  的节点再展开**不再**调用 `loadMethod`。
- 与受控展开正交：受控模式下 `toggleExpand` 仍只上报 `tree-expand-change`，但取数照常进行，
  父组件可随后把该 key 写进 `expandRowKeys`。
- 与 `transform` 可组合：`transform: true` 的扁平数据也能懒加载 —— 取到子节点后按 `parentField` 追加回数据。

#### 深度筛选（`filterDeep`）

树形模式下**默认只筛根层级**：根节点自身不命中就被丢掉，其子树一并消失。业务上更常见的是
「在整棵树里找匹配的行」—— 此时开 `filterDeep: true`：

```vue
<YdTable
  :columns="columns"
  :data="treeData"
  :tree-config="{ rowField: 'id', childrenField: 'children', filterDeep: true }"
/>
```

规则（对齐 vxe-table 的 `filterConfig.isDeep` + `XEUtils.searchTree`）：

- 节点**保留** ⟺ ① 自身命中筛选 或 ② 有**任一后代**命中（作为通往命中项的路径保留）。
- 自身命中的节点，其**整棵子树**一并保留（命中即认为整支都相关）；这与「仅保留命中的行」
  不同，是 `searchTree` 的既定语义（`isEvery: false`）。
- 若没有任何节点命中 → 结果为空数组。

```text
筛选 name 包含 "Beta"：
  A
  ├── A-1
  └── B            ← 自身命中 → 整支保留
      ├── B-1
      └── B-2
  C
  └── Beta         ← 后代命中 → C 作为路径保留
```

最终保留 `B`（连同 `B-1`/`B-2`）与 `C → Beta`；`A` 与 `A-1` 都不命中、也没有命中后代，
整支被移除。

要点：

- **`transform` 两种数据形态都支持**：嵌套（`childrenField`）与扁平（`transform: true`）
  走各自实现，扁平形态下父链成环 / 自引用不会死循环（按 key 去重 + 访问集）。
- **不改动传入数据**：未命中但有后代命中的节点返回**浅拷贝**；自身命中的节点返回**原对象**
  （与 vxe 一致，便于下游按引用做 diff）。所以 `filteredData` 里的行引用**可能**与源数据不同，
  写回请以 `rowField` 定位，不要按引用相等判断。
- **缓存键已带上筛选配置**：运行时切换 `filterDeep` / `transform` / `childrenField` /
  `rowField` / `parentField` 会**自动重算**，无需手动清缓存。
- 与 `filterMethod` / `dateRange` / 多选等既有筛选**正交**：深度只改「命中后保留哪些行」，
  不改「单行是否命中」。
- 与懒加载（`lazy`）组合时，**尚未加载的子节点不参与匹配**（它们还不在数据里）。

#### 连接线（`showLine`）

层级深了以后，「缩进」本身不足以看出某个节点属于哪一支。`showLine: true` 为每个树节点
渲染连接线，把父子关系画出来：

```vue
<YdTable
  :columns="columns"
  :data="treeData"
  :tree-config="{ rowField: 'id', childrenField: 'children', showLine: true }"
/>
```

```text
A                        ← 第 0 层：无槽位（根节点不画线）
├── A1                   ← 还有后续兄弟 → ├
│   ├── A1a              ← 外侧槽位画竖线；自己是最后一个 → └
│   └── A1b
└── A2                   ← 最后一个 → └
    └── A2a              ← A2 那一支已结束，外侧槽位留空
B
└── B1
```

要点：

- **几何完全不变**：缩进宽度仍为 `level × indent`，`_treeLevel` 不变，行高不变
  （真机逐行核对过：开 / 关两态的行高与展开图标 x 坐标完全一致）。连线是**覆盖层**，
  不参与布局。
- **槽位规则**：第 L 层节点有 L 个槽位（每个宽 `indent`）。末位槽位画 `├`（还有后续兄弟）
  或 `└`（最后一个）；更靠外的槽位在该层祖先还有后续兄弟时画**竖线**，否则**留空** ——
  所以「某一支结束后，其内侧槽位不再有竖线」。
- **竖线纵向铺满整行**，相邻行的竖线首尾相接：接缝处正好是行分隔线，而两者用的是
  **同一个颜色令牌**（`--yd-color-border`），视觉上连续无断口。
- **纯装饰**：`pointer-events: none` + `aria-hidden`，不挡单元格的点击 / 双击编辑 / 右键菜单，
  也不进入无障碍树。
- 与 `transform`（扁平转树）、`lazy`、`filterDeep`、受控展开等**正交**，可任意组合。
- ⚠️ 与 vxe 的差异：vxe 另有 `treeConfig.showRootLine`（默认 `true`）控制**根级**连线。
  本仓**不实现** —— 根节点无父可连，为其再画一条贯穿竖线只增加视觉噪声；
  本仓 `showLine: true` 的视觉等价于 vxe 的 `showRootLine: false`。
- ⚠️ 真机几何由 `node scripts/browser-verify-tree-line.mjs` 核验（jsdom 没有布局引擎，
  「竖线是否铺满整行」这类结论单测测不了）。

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

| 属性名            | 类型       | 默认值  | 说明                                                             |
| ----------------- | ---------- | ------- | ---------------------------------------------------------------- |
| enabled           | `boolean`  | `false` | 是否允许列自定义（**总开关**，不显式开启则工具栏不出「列」按钮） |
| storageKey        | `string`   | -       | 持久化 key（localStorage）；**不配置则不持久化**，也不读任何存档 |
| defaultHidden     | `string[]` | `[]`    | 默认隐藏的列 key 列表                                            |
| showToolbarButton | `boolean`  | `true`  | 是否显示「列」按钮（`enabled` 开启后才生效）                     |

**列自定义的显示条件**：`customConfig.enabled === true` **且** `showToolbarButton !== false`
**且** `toolbarConfig.custom !== false`。三者同时满足时工具栏右侧出现「列」按钮，
点击展开勾选面板。

面板行为：

- 只列**叶子列**并排除 `seq` / `checkbox` / `radio` / `expand` 特殊列 ——
  它们由表级 props 控制，放进面板会变成「勾了没反应」的假开关；
- **至少保留一列可见**：唯一可见列的勾选框被禁用，避免表格塌成零列（表头 0 个 `th`）；
- 「重置」按钮回到 `defaultHidden` 的初始分布；
- 勾选结果按 `storageKey` 持久化，刷新后保留。

### ToolbarConfig

| 属性名  | 类型                                 | 默认值  | 说明                                                  |
| ------- | ------------------------------------ | ------- | ----------------------------------------------------- |
| refresh | `boolean`                            | `false` | 显示刷新按钮                                          |
| export  | `boolean \| { csv?, excel?, json? }` | `false` | 导出按钮；细分对象可逐格式关闭                        |
| custom  | `boolean`                            | `true`  | 显示列自定义按钮（**还需要** `customConfig.enabled`） |
| zoom    | `boolean`                            | `false` | 显示全屏切换按钮                                      |
| buttons | `ToolbarButton[]`                    | `[]`    | 自定义按钮列表                                        |

### KeyboardConfig

**opt-in**：只有显式写 `enabled: true` 才会启用（0.5.0 起）。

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

| 属性名              | 类型                                                      | 默认值      | 说明                                                                                                                  |
| ------------------- | --------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------- |
| type                | `'seq' \| 'checkbox' \| 'radio'`                          | -           | 标记「特殊列」：该列会被汇总行 / 键盘导航 / 列自定义跳过，且始终可见                                                  |
| title               | `string`                                                  | -           | 列标题                                                                                                                |
| key                 | `string`                                                  | -           | 列字段名                                                                                                              |
| width               | `string \| number`                                        | `undefined` | 列宽度（固定列请用数字或 `px`，见[固定列宽度约束](#固定列宽度约束-fixed)；`'auto'` 见[列宽自适应](#列宽自适应-auto)） |
| minWidth            | `string \| number`                                        | `undefined` | 列最小宽度                                                                                                            |
| maxWidth            | `string \| number`                                        | `undefined` | 列最大宽度（拖拽上限，见[宽度约束](#宽度约束-minwidth-maxwidth)）                                                     |
| sortable            | `boolean`                                                 | `false`     | 启用排序                                                                                                              |
| multipleSortable    | `boolean`                                                 | `false`     | 点击本列时不清理其它列排序（即参与多列排序，无需 Shift）                                                              |
| resizable           | `boolean`                                                 | `false`     | 支持调整列宽                                                                                                          |
| draggable           | `boolean`                                                 | `false`     | 支持拖拽排序                                                                                                          |
| filterable          | `boolean`                                                 | `false`     | 启用筛选                                                                                                              |
| filterType          | `'text' \| 'number' \| 'select' \| 'date'`                | `'text'`    | 筛选类型（`date` 为**区间**筛选，语义见「列筛选 → 日期筛选」）                                                        |
| filterOptions       | `Array<{ label: string, value: string \| number }>`       | `[]`        | 筛选选项（select 类型）                                                                                               |
| filterMethod        | `FilterMethod`                                            | -           | 列级自定义筛选匹配 `(value, row) => boolean`（命中即短路该列内置匹配）                                                |
| filterDefault       | `Partial<FilterState>`（不含 `key`）                      | -           | 该列筛选的**默认值**（「重置」的目标状态）；未声明则「重置」= 清空                                                    |
| align               | `'left' \| 'center' \| 'right'`                           | `'left'`    | 对齐方式                                                                                                              |
| headerAlign         | `'left' \| 'center' \| 'right'`                           | -           | 列头对齐方式（不设置则使用 align）                                                                                    |
| fixed               | `'left' \| 'right'`                                       | `undefined` | 固定列（宽度请用数字或 `px`，见[固定列宽度约束](#固定列宽度约束-fixed)）                                              |
| showOverflowTooltip | `boolean`                                                 | `false`     | 溢出显示提示                                                                                                          |
| formatter           | `(value, row, column) => string \| number`                | -           | 列格式化函数                                                                                                          |
| children            | `Column[]`                                                | -           | 多级表头子列定义                                                                                                      |
| editable            | `boolean`                                                 | `false`     | 是否可编辑                                                                                                            |
| editor              | `'input' \| 'select' \| 'number' \| 'date' \| 'textarea'` | -           | 单元格编辑器类型                                                                                                      |
| editorOptions       | `{ options?, placeholder?, disabled? }`                   | -           | 编辑器配置                                                                                                            |
| sortMethod          | `(a, b) => number`                                        | -           | 自定义排序方法                                                                                                        |
| slots               | `{ default?, header?, edit? }`                            | -           | 声明式 slot 映射                                                                                                      |
| renderCell          | `(row, column, rowIndex) => VNode`                        | -           | 自定义单元格渲染函数                                                                                                  |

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

## 插槽

| 插槽名    | 插槽 props       | 说明                                                    |
| --------- | ---------------- | ------------------------------------------------------- |
| `toolbar` | -                | 整体替换工具栏；不传时按 `toolbarConfig` 渲染内置工具栏 |
| `empty`   | -                | 空数据态内容；不传时为 `YdEmpty` + `emptyText`          |
| `loading` | -                | 加载态内容；不传时为 `YdSpin` + `loadingText`           |
| `footer`  | `{ footerData }` | 表尾内容；不传时按 `footerData` 渲染内置表尾            |
| `expand`  | `{ row, index }` | 可展开行的内容，见「可展开行」                          |
| `columns` | -                | 声明式列 `<YdTableColumn>` 的挂载点，见「声明式列」     |

> ⚠️ `#columns` 与默认插槽职责不同：默认插槽是**单元格内容**，`#columns` 才是**列声明**。
> 把 `<YdTableColumn>` 写进默认插槽会按单元格重复注册，触发递归更新上限。

> ⚠️ 状态优先级：`skeleton` > `loading` > `empty` > 数据行。
> 开启 `skeleton` 时加载遮罩**整体不渲染**（`loading` 插槽同样不会出现）。

列级插槽见「Column 列配置」的 `Column.slots`（`default` / `header` / `edit`），
也可直接用列 `key` 作为插槽名。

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

| 事件名                 | 参数                                               | 说明                                                            |
| ---------------------- | -------------------------------------------------- | --------------------------------------------------------------- |
| sort                   | `(key: string, order: string)`                     | 排序变化                                                        |
| sort-change            | `(sortStates: SortState[])`                        | 多列排序变化                                                    |
| filter-change          | `(filterStates: Record<string, FilterState>)`      | 筛选变化                                                        |
| update:currentPage     | `(page: number)`                                   | 页码变化                                                        |
| update:currentPageSize | `(size: number)`                                   | 每页条数变化                                                    |
| row-click              | `(row: Record<string, unknown>)`                   | 行点击                                                          |
| cell-click             | `(row, column, index)`                             | 单元格点击                                                      |
| cell-dblclick          | `(row, column, index)`                             | 单元格双击                                                      |
| expand                 | `(row, index)`                                     | 行展开                                                          |
| tree-expand-change     | `({ row, expanded, expandedKeys })`                | 树形展开状态变化（受控模式下需回写 `treeConfig.expandRowKeys`） |
| scroll-end             | `-`                                                | 滚动到底部                                                      |
| column-resize          | `(key, width)`                                     | 列宽调整                                                        |
| column-reorder         | `(fromIndex, toIndex)`                             | 列拖拽排序                                                      |
| selection-change       | `(keys: (string \| number)[])`                     | 复选框选中变化                                                  |
| radio-change           | `(key: string \| number \| null)`                  | 单选框选中变化                                                  |
| select-all             | `(checked: boolean)`                               | 全选/取消全选                                                   |
| edit                   | `(row, column, value, oldValue)`                   | 单元格编辑完成                                                  |
| edit-start             | `(row, column)`                                    | 开始编辑                                                        |
| edit-end               | `(row, column)`                                    | 结束编辑                                                        |
| context-menu           | `({ item, row, column?, rowIndex })`               | 右键菜单点击                                                    |
| cell-validate          | `(rowIndex, columnKey, valid)`                     | 单元格验证结果                                                  |
| import                 | `(data: Record<string, unknown>[])`                | 数据导入                                                        |
| cell-focus             | `(rowIndex, columnKey)`                            | 单元格获得焦点                                                  |
| row-drag-end           | `({ dragRow, dropRow, newIndex, oldIndex })`       | 行拖拽结束                                                      |
| proxy-data-load        | `(data: Record<string, unknown>[], total: number)` | `proxyConfig` 数据加载完成                                      |
| update:data            | `(data: TableRow[])`                               | 内部数据变更后回抛最新数据（绑定 `v-model:data` 即生效）        |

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

:::demo src=./components/demos/TableEventsDemo.vue
:::

## 暴露方法

共 49 个，全部通过模板 ref 访问：`tableRef.value.xxx()`。

| 方法名               | 参数                                       | 返回                          | 说明                                                              |
| -------------------- | ------------------------------------------ | ----------------------------- | ----------------------------------------------------------------- |
| exportToCSV          | `(filename?: string)`                      | `void`                        | 导出 CSV                                                          |
| exportToExcel        | `(filename?: string)`                      | `void`                        | 导出 Excel                                                        |
| exportToJSON         | `(filename?: string)`                      | `void`                        | 导出 JSON                                                         |
| clearAllFilters      | –                                          | `void`                        | 清除所有筛选                                                      |
| resetFilter          | `(key?: string)`                           | `void`                        | 重置某列（省略则全部）到 `Column.filterDefault`；无默认值 = 清空  |
| recoverFilter        | `(key?: string)`                           | `void`                        | 撤销上一次重置；无可用快照时为空操作                              |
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
| getTreeExpandedKeys  | –                                          | `(string \| number)[]`        | 当前展开的树形行 key（**只读**，返回副本；非树形表格返回 `[]`）   |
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

上面 49 个方法之外，实例上还有 12 个**分组对象**，成员与扁平方法是**同一函数引用**
（`tableRef.value.selection.clear === tableRef.value.clearSelection`）。
分组只是让 IDE 补全能按域收敛，**扁平方法全部保留、未改名**。

| 分组         | 成员                                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `selection`  | `clear` / `getRows` / `set` / `clearRadio` / `setRadioValue`                                                           |
| `edit`       | `getRecords` / `getModified` / `getInserted` / `clearModified` / `startRow` / `cancelRow` / `saveRow` / `markInserted` |
| `rows`       | `get` / `getDisplay` / `set` / `reload`                                                                                |
| `cols`       | `toggle` / `showAll` / `reset` / `isVisible`                                                                           |
| `sort`       | `by` / `clear`                                                                                                         |
| `filters`    | `clear` / `reset` / `recover` / `activeCount` / `getStates`                                                            |
| `tree`       | `expandAll` / `collapseAll` / `toggle` / `getExpandedKeys`                                                             |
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
