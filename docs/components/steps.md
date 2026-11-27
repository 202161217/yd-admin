<script setup>
import { ref } from 'vue'
import YdSteps from '../../src/components/navigation/steps/steps.vue'
import YdButton from '../../src/components/base/button/button.vue'

const active = ref(0)

const stepItems = [
  { title: '第一步', description: '填写信息' },
  { title: '第二步', description: '确认信息' },
  { title: '第三步', description: '完成' },
]
</script>

# Steps 步骤条

步骤条组件。步骤内容通过 `items` prop 传入，组件**不提供默认插槽**。

## 基本用法

:::demo
<YdSteps :items="stepItems" :current="active" />

<div style="margin-top: 12px;">
  <YdButton @click="active = Math.min(active + 1, 2)">下一步</YdButton>
</div>
:::

## 属性

| 属性名    | 类型                         | 默认值       | 说明                                                                                    |
| --------- | ---------------------------- | ------------ | --------------------------------------------------------------------------------------- |
| items     | `StepItem[]`                 | `[]`         | 步骤列表                                                                                |
| current   | `number`                     | `0`          | 当前步骤索引（从 `0` 开始）；越界时夹紧到 `[0, items.length]`，非有限数与负数回落到 `0` |
| direction | `"horizontal" \| "vertical"` | `horizontal` | 方向                                                                                    |
| size      | `ComponentSize`              | -            | 尺寸                                                                                    |

### StepItem

| 字段        | 类型                                         | 说明 |
| ----------- | -------------------------------------------- | ---- |
| title       | `string`                                     | 标题 |
| description | `string`                                     | 描述 |
| status      | `"wait" \| "process" \| "finish" \| "error"` | 状态 |
