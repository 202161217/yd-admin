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

| 属性名       | 类型            | 默认值  | 说明                                                     |
| ------------ | --------------- | ------- | -------------------------------------------------------- |
| modelValue   | `string`        | `''`    | 绑定值（`v-model`）                                      |
| length       | `number`        | `6`     | 输入格数量；**运行时变化会保留已输入字符**（补齐或截断） |
| disabled     | `boolean`       | `false` | 是否禁用                                                 |
| error        | `boolean`       | `false` | 错误态（输入框描红 + 显示 `errorMessage`）               |
| errorMessage | `string`        | `''`    | 错误文案                                                 |
| mask         | `boolean`       | `false` | 是否以 `•` 遮蔽已输入内容                                |
| autoFocus    | `boolean`       | `false` | 挂载后自动聚焦**第一个**格子（回填场景不会跳到空格）     |
| size         | `ComponentSize` | -       | 尺寸；未传时回落 Form 上下文 / ConfigProvider            |

> ⚠️ `length` 的默认值是 **`6`**（历史版本文档误记为 `4`）。

## 事件

| 事件名            | 参数              | 说明     |
| ----------------- | ----------------- | -------- |
| update:modelValue | `(value: string)` | 值更新   |
| complete          | `(value: string)` | 输入完成 |

## 方法（通过 ref 调用）

| 方法名 | 参数             | 说明                                                       |
| ------ | ---------------- | ---------------------------------------------------------- |
| focus  | `index?: number` | 聚焦指定格（默认 `0`），用于外部按钮「重新输入」时定位     |
| clear  | `—`              | 清空全部格并把焦点放回第一格，同时触发 `update:modelValue` |
