# ColorPicker 颜色选择器

<script setup>
import { ref } from 'vue'
import YdColorPicker from '../../src/components/base/color-picker/color-picker.vue'
const color = ref('#409EFF')
</script>

颜色选择器组件。

## 基本用法

:::demo
<YdColorPicker v-model="color" />
:::

## 属性

| 属性名  | 类型     | 默认值 | 说明   |
| ------- | -------- | ------ | ------ |
| v-model | `string` | -      | 绑定值 |
