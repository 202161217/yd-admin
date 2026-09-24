<script setup>
import { ref } from 'vue'
import YdDatePicker from '../../src/components/base/date-picker/date-picker.vue'
const date = ref('')
</script>

# DatePicker 日期选择器

日期选择器组件。

## 基本用法

:::demo
<YdDatePicker v-model="date" />
:::

## 属性

| 属性名  | 类型     | 默认值 | 说明                 |
| ------- | -------- | ------ | -------------------- |
| v-model | `string` | -      | 绑定值               |
| type    | `string` | `date` | 类型: date, datetime |
