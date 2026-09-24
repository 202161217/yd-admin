<script setup>
import { ref } from 'vue'
import YdSteps from '../../src/components/navigation/steps/steps.vue'
import YdButton from '../../src/components/base/button/button.vue'

const active = ref(0)
</script>

# Steps 步骤条

步骤条组件。

## 基本用法

:::demo
<YdSteps :active="active">
<template #default="{ step }">
<span>{{ step.title }}</span>
</template>
</YdSteps>

<div style="margin-top: 12px;">
  <YdButton @click="active = Math.min(active + 1, 2)">下一步</YdButton>
</div>
:::

## 属性

| 属性名    | 类型     | 默认值       | 说明                       |
| --------- | -------- | ------------ | -------------------------- |
| active    | `number` | `0`          | 当前步骤                   |
| direction | `string` | `horizontal` | 方向: horizontal, vertical |
| space     | `number` | -            | 间距                       |
