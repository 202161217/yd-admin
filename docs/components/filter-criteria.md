# FilterCriteria 筛选条件

筛选条件组件，用于列表页面的筛选条件区域，支持动态生成筛选字段和查询/重置操作。

## 基本用法

```vue
<template>
  <YdFilterCriteria
    v-model="filters"
    :filters="filterConfig"
    @query="handleQuery"
    @reset="handleReset"
  />
</template>

<script setup>
import { ref } from "vue";
import { YdFilterCriteria } from "yd-admin";

const filters = ref({});

const filterConfig = [
  { field: "name", type: "input", label: "名称" },
  {
    field: "status",
    type: "select",
    label: "状态",
    options: [
      { label: "启用", value: 1 },
      { label: "禁用", value: 0 },
    ],
  },
  { field: "date", type: "date", label: "创建日期" },
];

function handleQuery(params) {
  console.log("查询参数:", params);
}

function handleReset() {
  console.log("已重置");
}
</script>
```

## Filter 配置

| 属性名      | 类型                                                                                | 默认值 | 说明                                   |
| ----------- | ----------------------------------------------------------------------------------- | ------ | -------------------------------------- |
| field       | `string`                                                                            | —      | 字段名                                 |
| type        | `'input' \| 'select' \| 'checkbox' \| 'radio' \| 'date' \| 'daterange' \| 'custom'` | —      | 筛选类型                               |
| label       | `string`                                                                            | —      | 标签文本（默认等于 field）             |
| placeholder | `string`                                                                            | —      | 占位符                                 |
| options     | `Array<{ label: string; value: unknown; disabled?: boolean }>`                      | —      | 选项列表（select/checkbox/radio 使用） |
| clearable   | `boolean`                                                                           | `true` | 是否可清空                             |
| props       | `Record<string, unknown>`                                                           | —      | 透传给筛选组件的额外属性               |

## 属性

| 属性名      | 类型                                   | 默认值                                 | 说明               |
| ----------- | -------------------------------------- | -------------------------------------- | ------------------ |
| filters     | `CrudPageFilter[]`                     | `[]`                                   | 筛选条件配置       |
| modelValue  | `Record<string, any>`                  | `{}`                                   | 筛选值（v-model）  |
| showQuery   | `boolean`                              | `true`                                 | 是否显示查询按钮   |
| showReset   | `boolean`                              | `true`                                 | 是否显示重置按钮   |
| loading     | `boolean`                              | `false`                                | 是否加载中         |
| size        | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | —                                      | 组件尺寸           |
| queryButton | `FilterCriteriaButtonConfig`           | `{ text: '查询', variant: 'primary' }` | 查询按钮配置       |
| resetButton | `FilterCriteriaButtonConfig`           | `{ text: '重置', variant: 'outline' }` | 重置按钮配置       |
| hideToolbar | `boolean`                              | `false`                                | 是否隐藏工具栏区域 |

### FilterCriteriaButtonConfig

| 属性名  | 类型                                                                                                                 | 默认值 | 说明                                                      |
| ------- | -------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------- |
| text    | `string`                                                                                                             | —      | 按钮文本                                                  |
| variant | `'default' \| 'primary' \| 'success' \| 'warning' \| 'error' \| 'info' \| 'outline' \| 'dashed' \| 'text' \| 'link'` | —      | 按钮变体（标准名）                                        |
| type    | `LegacyButtonVariant`（`@deprecated`，含 `"danger"`）                                                                | —      | 遗留别名，经 `toButtonVariant()` 归一化后映射到 `variant` |
| size    | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'`                                                                               | —      | 按钮尺寸                                                  |

## 事件

| 事件名            | 参数                          | 说明             |
| ----------------- | ----------------------------- | ---------------- |
| update:modelValue | `Record<string, any>`         | 筛选值更新       |
| query             | `params: Record<string, any>` | 点击查询按钮触发 |
| reset             | —                             | 点击重置按钮触发 |

## 插槽

| 插槽名          | 作用域              | 说明                 |
| --------------- | ------------------- | -------------------- |
| toolbar-left    | —                   | 工具栏左侧自定义内容 |
| toolbar-actions | —                   | 工具栏按钮区域       |
| filter-{field}  | `{ filter, value }` | 自定义筛选字段渲染   |
