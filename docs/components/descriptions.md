<script setup>
import YdDescriptions from '../../src/components/data-display/descriptions/descriptions.vue'
</script>

# Descriptions 描述列表

成组展示只读字段，对标 Element Plus `el-descriptions` 的 items 形态。

## 基本用法

:::demo

<YdDescriptions
  title="订单详情"
  :items="[
    { label: '订单号', value: 'SO-2026-001' },
    { label: '客户', value: '某某科技有限公司' },
    { label: '状态', value: '已发货' },
    { label: '金额', value: '¥12,800.00' },
    { label: '备注', value: '加急处理', span: 2 },
  ]"
/>

:::

## 带边框

:::demo

<YdDescriptions
  bordered
  title="用户信息"
  :items="[
    { label: '姓名', value: '张三' },
    { label: '部门', value: '研发部' },
    { label: '职位', value: '前端工程师' },
  ]"
/>

:::

## 纵向排列

:::demo

<YdDescriptions
  direction="vertical"
  :column="2"
  :items="[
    { label: '名称', value: 'A' },
    { label: '数量', value: 3 },
  ]"
/>

:::

## 属性

| 属性名    | 类型                             | 默认值         | 说明                              |
| --------- | -------------------------------- | -------------- | --------------------------------- |
| title     | `string`                         | `''`           | 标题（也可用 `title` 插槽）       |
| items     | `DescriptionsItem[]`             | `[]`           | 描述项：`{ label, value, span? }` |
| bordered  | `boolean`                        | `false`        | 是否带边框（表格式）              |
| column    | `number`                         | `3`            | 每行列数                          |
| direction | `'horizontal' \| 'vertical'`     | `'horizontal'` | 布局方向                          |
| size      | `'small' \| 'medium' \| 'large'` | `'medium'`     | 尺寸                              |

## 插槽

| 插槽名  | 说明                      |
| ------- | ------------------------- |
| title   | 标题                      |
| extra   | 右上角扩展操作区          |
| content | 自定义内容（参数 `item`） |
