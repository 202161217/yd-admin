<script setup>
import { ref } from 'vue'
import YdSlider from '../../src/components/base/slider/slider.vue'
const slider = ref(50)
</script>

# Slider 滑块

滑块组件用于选择范围内的数值。

## 基本用法

:::demo

<div style="width: 200px;">
  <YdSlider v-model="slider" :min="0" :max="100" />
</div>
:::

## 属性

| 属性名  | 类型     | 默认值 | 说明   |
| ------- | -------- | ------ | ------ |
| v-model | `number` | -      | 绑定值 |
| min     | `number` | `0`    | 最小值 |
| max     | `number` | `100`  | 最大值 |
