<script setup>
import { ref } from 'vue'
import YdRate from '../../src/components/base/rate/rate.vue'

const rateValue = ref(3)
</script>

# Rate 评分

评分组件用于用户对内容进行评分。

## 基本用法

:::demo

<div>
  <YdRate v-model="rateValue" />
</div>
:::

## 属性

| 属性名     | 类型            | 默认值    | 说明                                                                       |
| ---------- | --------------- | --------- | -------------------------------------------------------------------------- |
| modelValue | `number`        | `0`       | 绑定值（`v-model`）                                                        |
| count      | `number`        | `5`       | 星星总数                                                                   |
| allowHalf  | `boolean`       | `false`   | 是否允许半星（按点击落在星标的左/右半边判定）                              |
| showText   | `boolean`       | `false`   | 是否显示右侧辅助文字                                                       |
| texts      | `string[]`      | 内置 5 档 | 辅助文字表；取 `texts[Math.ceil(value) - 1]`，越界时回落 `rate.score` 文案 |
| size       | `ComponentSize` | `medium`  | 尺寸；决定星标边长 12 / 14 / 18 / 22px（未传回落 Form / ConfigProvider）   |
| disabled   | `boolean`       | `false`   | 是否禁用                                                                   |

> ⚠️ 星星数量是 **`count`**，不是 `max`。历史版本文档误写为 `max`，按它传值不会生效。

## 事件

| 事件              | 参数              | 说明                     |
| ----------------- | ----------------- | ------------------------ |
| update:modelValue | `(value: number)` | 评分变化（v-model 通道） |
| change            | `(value: number)` | 评分变化                 |
