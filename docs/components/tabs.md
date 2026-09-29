<script setup>
import { ref } from 'vue'
import YdTabs from '../../src/components/navigation/tabs/tabs.vue'

const activeTab = ref('tab1')
const tabs = [
  { key: 'tab1', label: 'Tab 1' },
  { key: 'tab2', label: 'Tab 2' },
  { key: 'tab3', label: 'Tab 3' },
]
</script>

# Tabs 标签页

标签页组件。标签项通过 `items` prop 传入，元素结构为 `{ key, label }`。

## 基本用法

:::demo

<div style="width: 100%; max-width: 400px;">
  <YdTabs v-model="activeTab" :items="tabs" />
</div>
:::

## 属性

| 属性名     | 类型                                                                                                            | 默认值 | 说明                      |
| ---------- | --------------------------------------------------------------------------------------------------------------- | ------ | ------------------------- |
| modelValue | `string`                                                                                                        | -      | 当前激活标签（`v-model`） |
| items      | `TabItem[]`                                                                                                     | `[]`   | 标签配置列表              |
| type       | `"line" \| "card" \| "segment" \| "border-card" \| "chrome" \| "rounded" \| "minimal" \| "envelope" \| "glass"` | `line` | 类型                      |

### TabItem

| 字段  | 类型     | 说明     |
| ----- | -------- | -------- |
| key   | `string` | 唯一标识 |
| label | `string` | 显示标题 |
