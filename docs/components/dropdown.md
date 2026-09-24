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

| 属性名  | 类型                 | 默认值    | 说明       |
| ------- | -------------------- | --------- | ---------- |
| items   | `DropdownItem[]`     | `[]`      | 菜单项数据 |
| trigger | `'click' \| 'hover'` | `'click'` | 触发方式   |

## 事件

| 事件名 | 参数            | 说明       |
| ------ | --------------- | ---------- |
| select | `(key: string)` | 选中菜单项 |
