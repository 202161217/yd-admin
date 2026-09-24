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

| 属性名   | 类型      | 默认值  | 说明     |
| -------- | --------- | ------- | -------- |
| v-model  | `number`  | `0`     | 绑定值   |
| max      | `number`  | `5`     | 最大值   |
| disabled | `boolean` | `false` | 是否禁用 |
