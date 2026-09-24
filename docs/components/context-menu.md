# ContextMenu 右键菜单

<script setup>
import { ref } from 'vue'
import YdContextMenu from '../../src/components/feedback/context-menu/context-menu.vue'
const menus = ref([
  { label: '菜单项1', key: '1' },
  { label: '菜单项2', key: '2' }
])
const handleSelect = (key) => console.log(key)
</script>

右键菜单组件。

## 基本用法

:::demo
<YdContextMenu :menus="menus" @select="handleSelect">

  <div style="padding: 20px; border: 1px dashed #ccc;">右键点击此处</div>
</YdContextMenu>
:::

## 属性

| 属性名  | 类型     | 默认值 | 说明   |
| ------- | -------- | ------ | ------ |
| menus   | `array`  | -      | 菜单项 |
| z-index | `number` | `1000` | 层级   |
