# Stop Button 停止生成按钮

用于中断 AI 流式生成。可作为独立的停止控制（如悬浮在输入区上方），也可嵌入自定义场景。

## 基本用法

:::demo

<div style="display: flex; align-items: center; gap: 12px;">
  <YdStopButton />
  <YdStopButton label="停止生成" />
  <YdStopButton label="停止生成" disabled />
</div>
:::

<script setup>
import YdStopButton from '../../src/components/base/stop-button/stop-button.vue'
</script>

## 属性

| 属性名    | 类型                   | 默认值  | 说明                                                                             |
| --------- | ---------------------- | ------- | -------------------------------------------------------------------------------- |
| size      | `ComponentSize`        | config  | 尺寸                                                                             |
| shape     | `"square" \| "circle"` | square  | 形态；circle 用于与输入器圆形控制并排的场景，尺寸经 `--yd-stop-button-size` 注入 |
| label     | `string`               | `''`    | 按钮文案；为空时仅显示方形图标                                                   |
| showLabel | `boolean`              | `false` | 是否始终显示文案                                                                 |
| disabled  | `boolean`              | `false` | 是否禁用                                                                         |
| ariaLabel | `string`               | `''`    | 无障碍描述（缺省用文案/默认文案）                                                |

## 事件

| 事件名 | 参数 | 说明     |
| ------ | ---- | -------- |
| stop   | -    | 点击停止 |

## 无障碍

渲染为 `<button>`，提供 `aria-label`；支持 `focus-visible` 焦点样式。

## 提示

`YdPromptInput` 自带停止按钮；此组件适用于需要独立放置停止控件的场景（例如流式生成时悬浮在输入区上方的「停止生成」按钮）。
