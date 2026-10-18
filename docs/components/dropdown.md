<script setup>
import { ref } from 'vue'
import YdDropdown from '../../src/components/navigation/dropdown/dropdown.vue'
import YdButton from '../../src/components/base/button/button.vue'

const dropdownItems = ref([
  { key: 'option1', label: '选项 1' },
  { key: 'option2', label: '选项 2' },
  { type: 'divider' },
  { key: 'option3', label: '选项 3' },
])

function handleSelect(key) {
  console.log('选中:', key)
}
</script>

# Dropdown 下拉菜单

下拉菜单组件。

## 基本用法

:::demo

<div style="width: 150px;">
  <YdDropdown :items="dropdownItems" @select="handleSelect">
    <template #default>
      <YdButton>下拉菜单</YdButton>
    </template>
  </YdDropdown>
</div>
:::

## 属性

| 属性名                 | 类型                                                                                                  | 默认值           | 说明                           |
| ---------------------- | ----------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------ |
| items                  | `DropdownItem[]`                                                                                      | `[]`             | 菜单项数据                     |
| trigger                | `'hover' &#124; 'click'`                                                                              | `'hover'`        | 触发方式                       |
| placement              | `'bottom-start' &#124; 'bottom' &#124; 'bottom-end' &#124; 'top-start' &#124; 'top' &#124; 'top-end'` | `'bottom-start'` | 浮层位置                       |
| triggerLabel           | `string`                                                                                              | `''`             | 触发器文案（默认插槽优先）     |
| scrollBehavior         | `PopperScrollBehavior`                                                                                | `'reposition'`   | 滚动时的浮层行为               |
| virtualThreshold       | `number`                                                                                              | `100`            | 菜单项超过该数量时启用虚拟滚动 |
| virtualContainerHeight | `number`                                                                                              | `320`            | 虚拟滚动容器高度（px）         |
| submenuDelay           | `number`                                                                                              | `200`            | 子菜单展开延迟（ms）           |

## 事件

| 事件名 | 参数            | 说明       |
| ------ | --------------- | ---------- |
| select | `(key: string)` | 选中菜单项 |
