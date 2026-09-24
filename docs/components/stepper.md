# Stepper 步进器

用于数值的递增递减。

## 基本用法

<script setup>
import { ref } from 'vue'
import YdStepper from '../../src/components/navigation/stepper/stepper.vue'

const stepperValue = ref(1)
const stepperValue2 = ref(1)
</script>

:::demo

<div style="width: 150px;">
  <YdStepper v-model="stepperValue" />
</div>
:::

## 禁用状态

:::demo

<div style="width: 150px;">
  <YdStepper v-model="stepperValue2" disabled />
</div>
:::

## 属性

| 属性名   | 类型      | 默认值  | 说明     |
| -------- | --------- | ------- | -------- |
| v-model  | `number`  | -       | 绑定值   |
| min      | `number`  | -       | 最小值   |
| max      | `number`  | -       | 最大值   |
| step     | `number`  | `1`     | 步长     |
| disabled | `boolean` | `false` | 是否禁用 |

## 事件

| 事件名            | 参数              | 说明   |
| ----------------- | ----------------- | ------ |
| update:modelValue | `(value: number)` | 值更新 |
