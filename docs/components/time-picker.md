<script setup>
import { ref } from 'vue'
import YdTimePicker from '../../src/components/base/time-picker/time-picker.vue'
const time = ref('')
</script>

# TimePicker 时间选择器

时间选择器组件。

## 基本用法

:::demo
<YdTimePicker v-model="time" />
:::

## 属性

| 属性名  | 类型     | 默认值  | 说明   |
| ------- | -------- | ------- | ------ |
| v-model | `string` | -       | 绑定值 |
| format  | `string` | `HH:mm` | 格式   |
