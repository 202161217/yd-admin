# CrudPage 增删改查页面

用于快速构建 CRUD（查询、新增、编辑、删除）页面的综合组件，包含三层结构：
**操作按钮组 → 筛选条件区 → 表格与分页**。

## 基本用法

通过 `columns` 和 `data` 属性快速构建一个带表格的 CRUD 页面。

:::demo src=./components/demos/CrudPageBasic.vue
:::

## 带筛选条件

通过 `filters` 属性配置筛选条件，支持输入框、下拉框、日期范围选择等多种类型。

:::demo src=./components/demos/CrudPageFilters.vue
:::

## 筛选条件带开关

每个筛选条件可通过 `showCheckbox` 启用开关切换，勾选时启用、取消时禁用（查询时排除该字段）。
通过 `enabled: false` 可设置默认禁用状态。

:::demo src=./components/demos/CrudPageCheckboxFilters.vue
:::

## 自定义操作按钮

通过 `actions` 属性在最上层配置右对齐的动态按钮组，支持自定义文本、类型、图标和点击事件。

:::demo src=./components/demos/CrudPageActions.vue
:::

## 属性

| 属性名                    | 类型                                       | 默认值              | 说明                                                                                          |
| ------------------------- | ------------------------------------------ | ------------------- | --------------------------------------------------------------------------------------------- |
| columns                   | `Column[]`                                 | `[]`                | 表格列配置（[Column 类型](./table#column-列配置)）                                            |
| data                      | `Record[]`                                 | `[]`                | 表格数据                                                                                      |
| total                     | `number`                                   | `0`                 | 数据总量（分页用）                                                                            |
| loading                   | `boolean`                                  | `false`             | 加载中状态                                                                                    |
| page                      | `number`                                   | `1`                 | 当前页码（v-model 双向绑定）                                                                  |
| pageSize                  | `number`                                   | `20`                | 每页条数（v-model 双向绑定）                                                                  |
| size                      | `'mini' \| 'small' \| 'medium' \| 'large'` | —                   | 组件尺寸（同时作用于表格、按钮与分页）                                                        |
| rowKey                    | `string`                                   | `'id'`              | 行唯一标识字段                                                                                |
| stripe                    | `boolean`                                  | `true`              | 是否斑马纹                                                                                    |
| bordered                  | `boolean`                                  | `true`              | 是否显示边框                                                                                  |
| filters                   | `CrudPageFilter[]`                         | `[]`                | 筛选条件配置                                                                                  |
| actions                   | `CrudPageAction[]`                         | `[]`                | 自定义操作按钮组（右对齐）                                                                    |
| modelValue                | `Record<string, any>`                      | `{}`                | 筛选表单值（v-model）                                                                         |
| queryButton               | `CrudPageButtonConfig`                     | —                   | 查询按钮配置                                                                                  |
| resetButton               | `CrudPageButtonConfig`                     | —                   | 重置按钮配置                                                                                  |
| showQueryButton           | `boolean`                                  | `true`              | 是否显示查询按钮                                                                              |
| showResetButton           | `boolean`                                  | `true`              | 是否显示重置按钮                                                                              |
| showPagination            | `boolean`                                  | `true`              | 是否显示分页（设为 false 可隐藏分页）                                                         |
| pageSizes                 | `number[]`                                 | `[10, 20, 50, 100]` | 每页条数选项                                                                                  |
| paginationShowTotal       | `boolean`                                  | `true`              | 分页是否显示总数                                                                              |
| paginationShowSizeChanger | `boolean`                                  | `true`              | 分页是否显示每页条数切换                                                                      |
| paginationShowQuickJumper | `boolean`                                  | `true`              | 分页是否显示快速跳转                                                                          |
| showFilterToggle          | `boolean`                                  | `true`              | 是否显示筛选区折叠 / 展开按钮（有筛选条件时生效）                                             |
| defaultFiltersCollapsed   | `boolean`                                  | `false`             | 筛选区初始是否折叠（非受控）                                                                  |
| filtersCollapsed          | `boolean`                                  | —                   | 筛选区受控折叠状态（v-model:filters-collapsed），不传则组件内部自管理                         |
| queryDebounceMs           | `number`                                   | `300`               | 查询防抖延时（毫秒），设为 0 禁用防抖                                                         |
| showSelection             | `boolean`                                  | `false`             | 是否显示行多选框列                                                                            |
| selectionConfig           | `Record<string, unknown>`                  | —                   | 多选框列配置，透传给 YdTable `checkboxConfig`（`reserve: true` 时翻页保留选中，默认翻页清空） |
| tableProps                | `Record<string, any>`                      | `{}`                | 透传给 YdTable 的额外属性                                                                     |

### CrudPageFilter

| 属性         | 类型                                                                                                         | 默认值  | 说明                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------ | ------- | -------------------------------------- |
| field        | `string`                                                                                                     | —       | 字段名（必填）                         |
| type         | `'input' \| 'select' \| 'checkbox' \| 'radio' \| 'date' \| 'daterange' \| 'time' \| 'timerange' \| 'custom'` | —       | 筛选组件类型                           |
| label        | `string`                                                                                                     | —       | 标签文本                               |
| placeholder  | `string \| string[]`                                                                                         | —       | 占位符（数组用于范围选择）             |
| options      | `{ label: string; value: unknown; disabled?: boolean }[]`                                                    | —       | 选项列表（select/checkbox/radio 使用） |
| clearable    | `boolean`                                                                                                    | `true`  | 是否可清除                             |
| props        | `Record<string, any>`                                                                                        | —       | 透传给筛选组件的额外属性               |
| enabled      | `boolean`                                                                                                    | `true`  | 是否默认启用                           |
| showCheckbox | `boolean`                                                                                                    | `false` | 是否显示启用/禁用复选框                |
| width        | `string \| number`                                                                                           | `200`   | 筛选控件宽度（数字按 px）              |

### CrudPageAction

| 属性     | 类型                                                                                                                 | 默认值      | 说明                                 |
| -------- | -------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------ |
| text     | `string`                                                                                                             | —           | 按钮文本（必填）                     |
| variant  | `'default' \| 'primary' \| 'success' \| 'warning' \| 'error' \| 'info' \| 'outline' \| 'dashed' \| 'text' \| 'link'` | `'default'` | 按钮变体（标准名）                   |
| size     | `ComponentSize`                                                                                                      | —           | 按钮尺寸                             |
| icon     | `string`                                                                                                             | —           | 图标名称                             |
| onClick  | `(selectedKeys?: (string \| number)[], selectedRows?: Record<string, unknown>[]) => void`                            | —           | 点击事件（批量操作时接收当前选中行） |
| disabled | `boolean \| ((selectedKeys?: (string \| number)[], selectedRows?: Record<string, unknown>[]) => boolean)`            | `false`     | 是否禁用（可根据选中行动态判断）     |
| show     | `boolean \| (() => boolean)`                                                                                         | `true`      | 是否显示                             |
| props    | `Record<string, any>`                                                                                                | —           | 透传给 YdButton 的属性               |

### CrudPageButtonConfig

| 属性名  | 类型                                                                                                                 | 默认值 | 说明               |
| ------- | -------------------------------------------------------------------------------------------------------------------- | ------ | ------------------ |
| text    | `string`                                                                                                             | —      | 按钮文本           |
| variant | `'default' \| 'primary' \| 'success' \| 'warning' \| 'error' \| 'info' \| 'outline' \| 'dashed' \| 'text' \| 'link'` | —      | 按钮变体（标准名） |
| size    | `ComponentSize`                                                                                                      | —      | 按钮尺寸           |

## 事件

| 事件名                  | 参数                                                            | 说明                                                   |
| ----------------------- | --------------------------------------------------------------- | ------------------------------------------------------ |
| query                   | `({ page: 1, pageSize, ...筛选值 })`                            | 点击查询或执行查询时触发，参数包含分页与启用中的筛选值 |
| reset                   | `()`                                                            | 点击重置按钮时触发                                     |
| change                  | `({ page, pageSize })`                                          | 分页变更时触发                                         |
| update:modelValue       | `(value: Record<string, any>)`                                  | 筛选值变化时触发                                       |
| update:page             | `(page: number)`                                                | 页码变化时触发                                         |
| update:pageSize         | `(pageSize: number)`                                            | 每页条数变化时触发                                     |
| update:filtersCollapsed | `(collapsed: boolean)`                                          | 筛选区折叠状态变化时触发                               |
| filter-change           | `({ field: string, value: unknown })`                           | 单个筛选条件的值变化时触发                             |
| filter-toggle           | `({ field: string, enabled: boolean })`                         | 单个筛选条件的启用 / 禁用切换时触发                    |
| selection-change        | `(keys: (string \| number)[], rows: Record<string, unknown>[])` | 行多选变更时触发（`show-selection=true` 时）           |

> 点击重置会依次触发 `update:modelValue` → `reset` → `query` → `change`（重置后自动查询，
> 页码回到第 1 页）。**不要同时监听 `reset` 和 `query` 各拉一次数据**，否则一次重置会发两次请求；
> 只在 `query` 里取数即可。

## 插槽

| 插槽名           | 作用域                                 | 说明                                                  |
| ---------------- | -------------------------------------- | ----------------------------------------------------- |
| toolbar-left     | —                                      | 工具栏左侧内容（旧名称，保留兼容）                    |
| actions-left     | —                                      | 操作栏左侧内容                                        |
| actions-right    | —                                      | 操作栏最右侧内容                                      |
| query            | —                                      | 自定义查询/重置按钮区域                               |
| filters          | —                                      | 自定义整个筛选区                                      |
| table            | —                                      | 自定义表格区域                                        |
| pagination       | —                                      | 自定义分页区域                                        |
| filter-`{field}` | `{ filter, value, enabled, setValue }` | 自定义指定字段的筛选组件（`setValue` 用于回写筛选值） |
| action-`{text}`  | `{ action }`                           | 自定义指定操作的按钮                                  |
| toolbar          | 透传自 YdTable                         | 表格工具栏                                            |
| empty            | 透传自 YdTable                         | 空数据占位                                            |
| footer           | 透传自 YdTable                         | 表格底部                                              |
| `{column-key}`   | `{ row, column }`                      | 表格列自定义渲染（按列 key 命名）                     |
| `header-{key}`   | 透传自 YdTable                         | 列头自定义渲染                                        |

> 表格插槽**不整体透传**：组件按固定白名单（`toolbar` / `empty` / `footer` / `default` /
> `custom-cell`）与当前列配置派生的名称（`col.slots.default`、`col.slots.header`、
> `header-{key}`、`col.slots.edit`、`edit-{key}`）逐个转发。未在列配置里声明的插槽不会被转发。
