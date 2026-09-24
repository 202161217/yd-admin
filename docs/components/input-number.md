# InputNumber 数字输入框

<script setup>
import { ref } from 'vue'
import YdInputNumber from '../../src/components/base/input-number/input-number.vue'
const num = ref(1)
</script>

数字输入框组件。

:::demo
<YdInputNumber v-model="num" :min="0" :max="100" />
:::

## 属性

| 属性名  | 类型     | 默认值 | 说明   |
| ------- | -------- | ------ | ------ |
| v-model | `number` | -      | 绑定值 |
| min     | `number` | -      | 最小值 |
| max     | `number` | -      | 最大值 |
