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

| 属性名     | 类型               | 默认值   | 说明                                          |
| ---------- | ------------------ | -------- | --------------------------------------------- |
| value      | `number \| string` | `0`      | 徽标值                                        |
| max        | `number`           | `99`     | 数值上限；超出显示 `99+`；非有限值回落到 `99` |
| dot        | `boolean`          | `false`  | 只显示圆点、不显示数字                        |
| show       | `boolean`          | `true`   | 是否显示徽标（总开关）                        |
| variant    | `ComponentVariant` | `error`  | 语义色                                        |
| offset     | `[number, number]` | `[0, 0]` | 徽标偏移（x, y，px）；非有限值的轴按 `0` 处理 |
| standalone | `boolean`          | `false`  | 独立展示（不依附于默认插槽内容）              |
| ariaLabel  | `string`           | -        | 无障碍标签；不传时用数字本身                  |

> ⚠️ 名称是 **`show`** 与 **`variant`**，不是 `hidden` / `type`（历史版本文档误记）。
> `dot` 为真时忽略 `value`；`value` 为 `0` 或空串时徽标也不显示（除 `dot`）。

## 插槽

| 插槽名 | 说明         |
| ------ | ------------ |
| -      | 默认插槽内容 |
