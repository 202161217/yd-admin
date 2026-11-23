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

| 属性名    | 类型                                     | 默认值    | 说明                                         |
| --------- | ---------------------------------------- | --------- | -------------------------------------------- |
| content   | `string`                                 | `''`      | 提示内容（`content` 插槽优先）               |
| placement | `'top' \| 'bottom' \| 'left' \| 'right'` | `'top'`   | 期望方位（视口溢出时会翻转，箭头沿用该方位） |
| trigger   | `'hover' \| 'click'`                     | `'hover'` | 触发方式                                     |
| delay     | `number`                                 | `200`     | 显隐延时（ms）                               |

## 插槽

| 插槽名  | 说明                                      |
| ------- | ----------------------------------------- |
| default | 触发元素                                  |
| content | 自定义浮层内容；不传时渲染 `content` prop |
