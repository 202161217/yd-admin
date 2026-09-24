<script setup>
import YdBadge from '../../src/components/base/badge/badge.vue'
import YdButton from '../../src/components/base/button/button.vue'
</script>

# Badge 徽标

徽标组件用于显示数量角标。

## 基本用法

:::demo

<div style="display: flex; gap: 20px;">
  <YdBadge :value="5">
    <YdButton>消息</YdButton>
  </YdBadge>
  <YdBadge :value="99">
    <YdButton>消息</YdButton>
  </YdBadge>
</div>
:::

## 属性

| 属性名 | 类型               | 默认值    | 说明       |
| ------ | ------------------ | --------- | ---------- |
| value  | `number \| string` | -         | 徽标值     |
| max    | `number`           | `99`      | 最大值     |
| dot    | `boolean`          | `false`   | 是否为圆点 |
| hidden | `boolean`          | `false`   | 是否隐藏   |
| type   | `string`           | `primary` | 类型       |

## 插槽

| 插槽名 | 说明         |
| ------ | ------------ |
| -      | 默认插槽内容 |
