<script setup>
import { ref } from 'vue'
import YdCascader from '../../src/components/base/cascader/cascader.vue'
const value = ref([])
const options = ref([
  { label: '浙江', value: 'zj', children: [{ label: '杭州', value: 'hz' }] }
])
</script>

# Cascader 级联选择

级联选择器。

## 基本用法

:::demo
<YdCascader v-model="value" :options="options" placeholder="请选择" />
:::

## 属性

| 属性名  | 类型    | 默认值 | 说明     |
| ------- | ------- | ------ | -------- |
| v-model | `array` | -      | 选中值   |
| options | `array` | -      | 选项数据 |
