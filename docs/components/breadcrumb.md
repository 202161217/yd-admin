# Breadcrumb 面包屑

<script setup>
import YdBreadcrumb from '../../src/components/navigation/breadcrumb/breadcrumb.vue'

const breadcrumbItems = [
  { title: '首页', path: '/' },
  { title: '组件', path: '/components' },
  { title: 'Breadcrumb' },
]

const breadcrumbItems2 = [
  { title: '首页' },
  { title: '组件' },
  { title: 'Breadcrumb' },
]
</script>

显示当前页面在导航结构中的位置。

## 基本用法

:::demo
<YdBreadcrumb :items="breadcrumbItems" />
:::

## 分隔符

:::demo
<YdBreadcrumb :items="breadcrumbItems2" separator=">" />
:::

## 属性

| 属性名    | 类型               | 默认值 | 说明       |
| --------- | ------------------ | ------ | ---------- |
| items     | `BreadcrumbItem[]` | `[]`   | 面包屑数据 |
| separator | `string`           | `/`    | 分隔符     |

## 事件

| 事件     | 参数                     | 说明                                             |
| -------- | ------------------------ | ------------------------------------------------ |
| navigate | `(item: BreadcrumbItem)` | 点击带 `to` 的层级（末项与无 `to` 的层级不触发） |

## 插槽

| 插槽名    | 说明                                 |
| --------- | ------------------------------------ |
| separator | 自定义层级之间的分隔符；默认渲染 `/` |
