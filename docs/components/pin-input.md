# PinInput PIN 输入框

用于输入 PIN 码的组件。

## 基本用法

<script setup>
import { ref } from 'vue'
import YdPinInput from '../../src/components/base/pin-input/pin-input.vue'

const pinValue = ref('')
const pinValue2 = ref('')
</script>

:::demo

<div style="width: 300px;">
  <YdPinInput v-model="pinValue" :length="4" />
</div>
:::

## 自动聚焦

:::demo

<div style="width: 300px;">
  <YdPinInput v-model="pinValue2" :length="6" auto-focus />
</div>
:::

## 属性

| 属性名    | 类型      | 默认值  | 说明         |
| --------- | --------- | ------- | ------------ |
| v-model   | `string`  | -       | 绑定值       |
| length    | `number`  | `4`     | PIN 码长度   |
| disabled  | `boolean` | `false` | 是否禁用     |
| autoFocus | `boolean` | `false` | 是否自动聚焦 |

## 事件

| 事件名            | 参数              | 说明     |
| ----------------- | ----------------- | -------- |
| update:modelValue | `(value: string)` | 值更新   |
| complete          | `(value: string)` | 输入完成 |
