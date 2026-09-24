<script setup>
import { ref } from 'vue'
import YdSwitch from '../../src/components/base/switch/switch.vue'
const switchValue = ref(true)
</script>

# Switch 开关

切换组件。

## 基本用法

:::demo
<YdSwitch v-model="switchValue" />
:::

## 属性

| 属性名   | 类型      | 默认值  | 说明     |
| -------- | --------- | ------- | -------- |
| v-model  | `boolean` | `false` | 绑定值   |
| disabled | `boolean` | `false` | 是否禁用 |
