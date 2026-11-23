# Progress 进度条

<script setup>
import YdProgress from '../../src/components/data-display/progress/progress.vue'
</script>

用于展示进度信息的组件。

## 基本用法

:::demo

<div style="width: 300px;">
  <YdProgress :percent="60" />
</div>
:::

## 不同状态

:::demo

<div style="width: 300px; display: flex; flex-direction: column; gap: 16px;">
  <YdProgress :percent="30" status="normal" />
  <YdProgress :percent="60" status="success" />
  <YdProgress :percent="80" status="exception" />
  <YdProgress :percent="100" />
</div>
:::

## 属性

| 属性名      | 类型                                   | 默认值     | 说明                                                       |
| ----------- | -------------------------------------- | ---------- | ---------------------------------------------------------- |
| percent     | `number`                               | `0`        | 进度百分比（自动夹在 0~100）                               |
| type        | `'line' \| 'circle' \| 'dashboard'`    | `'line'`   | 形态                                                       |
| size        | `ComponentSize`                        | `medium`   | 尺寸；`circle` / `dashboard` 下决定画布 60/80/100/120      |
| status      | `'normal' \| 'success' \| 'exception'` | `'normal'` | 语义状态（决定默认取色）                                   |
| showInfo    | `boolean`                              | `true`     | 是否显示百分比文字（`format` 插槽可改写）                  |
| strokeWidth | `number`                               | `8`        | 线条粗细（px），非有限值或负数回落 `8`；`0` 合法（无描边） |
| strokeColor | `string`                               | -          | 自定义进度色；不传时按 `status` 取主题色                   |
| ariaLabel   | `string`                               | -          | 进度条的可访问名（`role="progressbar"` 的 `aria-label`）   |

> ⚠️ 名称是 **`showInfo`**（不是 `showText`），异常状态是 **`exception`**（不是 `warning` / `error`）；
> 历史版本文档在这两处都写错了，照旧写法传不会生效。

## 插槽

| 插槽名 | 说明                                                         |
| ------ | ------------------------------------------------------------ |
| format | 进度文本；作用域参数 `{ percent }`，不传时按 `showInfo` 渲染 |
