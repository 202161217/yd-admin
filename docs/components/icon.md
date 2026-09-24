<script setup>
import YdIcon from '../../src/components/base/icon/icon.vue'
</script>

# Icon 图标

图标组件用于显示图标。

## 基本用法

:::demo

<div style="display: flex; gap: 16px;">
  <YdIcon name="home" />
  <YdIcon name="user" />
  <YdIcon name="setting" />
  <YdIcon name="search" />
</div>
:::

## 属性

| 属性名 | 类型               | 默认值 | 说明     |
| ------ | ------------------ | ------ | -------- |
| name   | `string`           | -      | 图标名称 |
| size   | `number \| string` | -      | 尺寸     |
