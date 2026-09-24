# Tooltip 文字提示

文字提示用于显示提示信息。

## 基本用法

:::demo

<div style="display: flex; gap: 20px;">
  <YdTooltip content="提示内容">
    <YdButton>hover</YdButton>
  </YdTooltip>
</div>
:::

<script setup>
import YdTooltip from '../../src/components/feedback/tooltip/tooltip.vue'
import YdButton from '../../src/components/base/button/button.vue'
</script>

## 属性

| 属性名    | 类型                                     | 默认值  | 说明     |
| --------- | ---------------------------------------- | ------- | -------- |
| content   | `string`                                 | -       | 提示内容 |
| placement | `'top' \| 'bottom' \| 'left' \| 'right'` | `'top'` | 位置     |
