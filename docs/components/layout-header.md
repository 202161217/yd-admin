# LayoutHeader 顶部布局

后台管理系统的顶部布局组件。

## 基本用法

:::demo

<div style="height: 60px; border: 1px solid #ddd;">
  <YdLayoutHeader>
    顶部导航栏
  </YdLayoutHeader>
</div>
:::

<script setup>
import YdLayoutHeader from '../../src/components/layout/layout/layout-header.vue'
</script>

## 属性

| 属性名 | 类型               | 默认值  | 说明     |
| ------ | ------------------ | ------- | -------- |
| height | `string \| number` | `60`    | 高度     |
| fixed  | `boolean`          | `false` | 是否固定 |
