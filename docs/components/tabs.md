<script setup>
import { ref } from 'vue'
import YdTabs from '../../src/components/navigation/tabs/tabs.vue'

const activeTab = ref('tab1')
const tabs = [
  { label: 'Tab 1', name: 'tab1', content: '内容一' },
  { label: 'Tab 2', name: 'tab2', content: '内容二' },
  { label: 'Tab 3', name: 'tab3', content: '内容三' },
]
</script>

# Tabs 标签页

标签页组件。

## 基本用法

:::demo

<div style="width: 100%; max-width: 400px;">
  <YdTabs v-model="activeTab" :tabs="tabs" />
</div>
:::

## 属性

| 属性名  | 类型     | 默认值 | 说明             |
| ------- | -------- | ------ | ---------------- |
| v-model | `string` | -      | 当前激活标签     |
| tabs    | `Tab[]`  | -      | 标签配置列表     |
| type    | `string` | -      | 类型: card, line |
