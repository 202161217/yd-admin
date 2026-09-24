# DateRangePicker 日期范围选择器

<script setup>
import { ref } from 'vue'
import YdDateRangePicker from '../../src/components/base/date-picker/date-range-picker.vue'

const rangeValue = ref([])
const rangeValue2 = ref([])
</script>

选择日期范围的组件。

## 基本用法

:::demo

<div style="width: 300px;">
  <YdDateRangePicker v-model="rangeValue" />
</div>
:::

## 快捷选项

:::demo

<div style="width: 300px;">
  <YdDateRangePicker v-model="rangeValue2" />
</div>
:::

## 属性

| 属性名      | 类型       | 默认值         | 说明     |
| ----------- | ---------- | -------------- | -------- |
| v-model     | `string[]` | -              | 绑定值   |
| placeholder | `string[]` | -              | 占位符   |
| disabled    | `boolean`  | `false`        | 是否禁用 |
| format      | `string`   | `'YYYY-MM-DD'` | 日期格式 |

## 事件

| 事件名            | 参数                | 说明     |
| ----------------- | ------------------- | -------- |
| update:modelValue | `(value: string[])` | 值更新   |
| change            | `(value: string[])` | 变化事件 |
