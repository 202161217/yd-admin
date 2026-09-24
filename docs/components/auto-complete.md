<script setup>
import { ref } from 'vue'
import YdAutoComplete from '../../src/components/base/auto-complete/auto-complete.vue'
const value = ref('')
const suggestions = ref(['Apple', 'Banana', 'Orange'])
</script>

# AutoComplete 自动补全

自动补全输入框。

## 基本用法

:::demo
<YdAutoComplete v-model="value" :suggestions="suggestions" />
:::

## 属性

| 属性名      | 类型      | 默认值 | 说明     |
| ----------- | --------- | ------ | -------- |
| v-model     | `string`  | -      | 绑定值   |
| suggestions | `array`   | -      | 建议列表 |
| placeholder | `string`  | -      | 占位符   |
| disabled    | `boolean` | false  | 是否禁用 |
