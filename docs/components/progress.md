# Progress 进度条

<script setup>
import YdProgress from '../../src/components/data-display/progress/progress.vue'
</script>

用于展示进度信息的组件。

## 基本用法

:::demo

<div style="width: 300px;">
  <YdProgress :percentage="60" />
</div>
:::

## 不同状态

:::demo

<div style="width: 300px; display: flex; flex-direction: column; gap: 16px;">
  <YdProgress :percentage="30" status="normal" />
  <YdProgress :percentage="60" status="success" />
  <YdProgress :percentage="80" status="warning" />
  <YdProgress :percentage="100" status="error" />
</div>
:::

## 属性

| 属性名      | 类型                                            | 默认值     | 说明         |
| ----------- | ----------------------------------------------- | ---------- | ------------ |
| percentage  | `number`                                        | `0`        | 进度百分比   |
| status      | `'normal' \| 'success' \| 'warning' \| 'error'` | `'normal'` | 状态         |
| showText    | `boolean`                                       | `true`     | 是否显示文字 |
| strokeWidth | `number`                                        | `8`        | 进度条高度   |
