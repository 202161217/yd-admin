<script setup>
import { ref } from 'vue'
import YdSlider from '../../src/components/base/slider/slider.vue'
const slider = ref(50)
const noTooltip = ref(20)
</script>

# Slider 滑块

滑块组件用于在给定区间内选择数值。根元素是 `role="slider"` 的可聚焦控件，支持键盘操作。

## 基本用法

:::demo

<div style="width: 200px;">
  <YdSlider v-model="slider" :min="0" :max="100" />
</div>
:::

## 自定义步长

:::demo

<div style="width: 240px;">
  <YdSlider v-model="slider" :min="0" :max="100" :step="10" />
</div>
:::

## 隐藏提示

`showTooltip` 为 `false` 时不渲染数值气泡。

:::demo

<div style="width: 200px;">
  <YdSlider v-model="noTooltip" :show-tooltip="false" />
</div>
:::

## 禁用

:::demo

<div style="width: 200px;">
  <YdSlider v-model="slider" disabled />
</div>
:::

## 属性

| 属性名      | 类型            | 默认值     | 说明                                                                                       |
| ----------- | --------------- | ---------- | ------------------------------------------------------------------------------------------ |
| modelValue  | `number`        | `0`        | 绑定值（`v-model`）                                                                        |
| min         | `number`        | `0`        | 最小值                                                                                     |
| max         | `number`        | `100`      | 最大值                                                                                     |
| step        | `number`        | `1`        | 步长，拖拽与键盘操作都受它约束                                                             |
| disabled    | `boolean`       | `false`    | 是否禁用                                                                                   |
| showTooltip | `boolean`       | `true`     | 是否显示数值气泡                                                                           |
| size        | `ComponentSize` | `'medium'` | 尺寸                                                                                       |
| ariaLabel   | `string`        | `''`       | 根元素 `aria-label`；为空时不输出该属性。在 `YdFormItem` 内改用 `aria-labelledby` 指向标签 |

## 事件

| 事件名            | 参数              | 说明         |
| ----------------- | ----------------- | ------------ |
| update:modelValue | `(value: number)` | 值变化时触发 |
| change            | `(value: number)` | 值变化时触发 |

## 键盘操作

根元素可聚焦，按键直接改变值并触发 `update:modelValue` / `change`：

| 按键                      | 行为                        |
| ------------------------- | --------------------------- |
| `ArrowRight` / `ArrowUp`  | 加一个 `step`，不超过 `max` |
| `ArrowLeft` / `ArrowDown` | 减一个 `step`，不低于 `min` |
| `Home`                    | 跳到 `min`                  |
| `End`                     | 跳到 `max`                  |
