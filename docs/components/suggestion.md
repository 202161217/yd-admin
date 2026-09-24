# Suggestion AI 建议按钮

用于展示 AI 建议的可点击建议项列表，点击某项时通过 `select` 事件回调。

## 基本用法

:::demo

<div style="max-width: 360px;">
  <YdSuggestion :suggestions="suggestions" @select="handleSelect" />
</div>
:::

## 带标题与图标

:::demo

<div style="max-width: 360px;">
  <YdSuggestion
    label="推荐问题"
    :suggestions="suggestionsWithIcon"
    @select="handleSelect"
  />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdSuggestion from '../../src/components/base/suggestion/suggestion.vue'

const suggestions = ref([
  { text: '解释这个概念', value: 'explain' },
  { text: '给出代码示例', value: 'example' },
  { text: '提供更多细节', value: 'detail' },
])

const suggestionsWithIcon = ref([
  { text: '解释这个概念', value: 'explain', icon: 'bulb' },
  { text: '给出代码示例', value: 'example', icon: 'code' },
  { text: '提供更多细节', value: 'detail', icon: 'info-circle' },
])

function handleSelect(item) {
  console.log('选中建议:', item.text)
}
</script>

## 属性

| 属性名      | 类型               | 默认值     | 说明         |
| ----------- | ------------------ | ---------- | ------------ |
| suggestions | `SuggestionItem[]` | `[]`       | 建议项列表   |
| label       | `string`           | `''`       | 建议列表标题 |
| disabled    | `boolean`          | `false`    | 是否禁用     |
| size        | `ComponentSize`    | `'medium'` | 尺寸         |

## 事件

| 事件名 | 参数                     | 说明                                    |
| ------ | ------------------------ | --------------------------------------- |
| select | `(item: SuggestionItem)` | 点击建议项时触发（`disabled` 时不触发） |

## 类型定义

```ts
interface SuggestionItem {
  /** 显示文本 */
  text: string;
  /** 值 */
  value: string;
  /** 图标名称（可选） */
  icon?: string;
}
```

## 说明

- 建议项由 `suggestions` prop 渲染为按钮列表，组件不提供默认插槽
- 列表容器带 `role="listbox"`，`label` 同时作为无障碍标签
