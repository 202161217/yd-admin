# Stepper 步骤条

用于展示多步骤流程的当前进度。`YdStepper` 是**步骤条**（不是数字步进器），
步骤数据由 `items` 传入，当前步骤由 `current`（从 `0` 开始的索引）控制。

## 基本用法

:::demo
<YdStepper :items="items" :current="current" />
:::

<script setup>
import { ref } from 'vue'
import YdStepper from '../../src/components/navigation/stepper/stepper.vue'

const items = [
  { title: '填写信息', description: '基本信息' },
  { title: '确认订单' },
  { title: '完成支付' },
]
const current = ref(1)
const current2 = ref(2)
</script>

## 可点击

开启 `clickable` 后，**当前步骤及之前**的步骤可点击跳转（之后的步骤不可跳）。

:::demo
<YdStepper :items="items" :current="current2" :clickable="true" />
:::

## 竖直方向

`direction="vertical"` 改为竖直排列。

:::demo
<YdStepper :items="items" :current="current2" direction="vertical" />
:::

## 属性

| 属性名    | 类型                             | 默认值         | 说明                                                                                                                                |
| --------- | -------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| items     | `StepItem[]`                     | `[]`           | 步骤列表                                                                                                                            |
| current   | `number`                         | `0`            | 当前步骤索引（从 `0` 开始）；越界时夹紧到 `[0, items.length]`，非有限数与负数回落到 `0`。等于 `items.length` 表示全部完成、无当前步 |
| direction | `"horizontal" \| "vertical"`     | `"horizontal"` | 排列方向                                                                                                                            |
| size      | `"small" \| "medium" \| "large"` | 全局配置       | 尺寸                                                                                                                                |
| clickable | `boolean`                        | `false`        | 是否允许点击切换（仅当前步骤及之前）                                                                                                |
| readonly  | `boolean`                        | `false`        | 只读，禁用所有点击                                                                                                                  |

### StepItem

| 字段        | 类型                                         | 默认值 | 说明                       |
| ----------- | -------------------------------------------- | ------ | -------------------------- |
| title       | `string`                                     | -      | 步骤标题（必填）           |
| description | `string`                                     | -      | 步骤描述                   |
| status      | `"wait" \| "process" \| "finish" \| "error"` | -      | 状态；`error` 显示错误图标 |
| disabled    | `boolean`                                    | -      | 该步骤是否禁止点击         |

## 事件

| 事件名 | 回调参数          | 说明                               |
| ------ | ----------------- | ---------------------------------- |
| click  | `(index: number)` | 点击可跳转步骤时触发               |
| change | `(index: number)` | 点击可跳转步骤且索引发生变化时触发 |
