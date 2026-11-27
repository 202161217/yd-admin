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

function handleSelect(item) {
  console.log('选中:', item.key)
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

| 属性名                 | 类型                                                                                                  | 默认值           | 说明                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------------- | ---------------- | ---------------------------------------------------------------- |
| items                  | `DropdownItem[]`                                                                                      | `[]`             | 菜单项数据                                                       |
| trigger                | `'hover' &#124; 'click'`                                                                              | `'hover'`        | 触发方式                                                         |
| placement              | `'bottom-start' &#124; 'bottom' &#124; 'bottom-end' &#124; 'top-start' &#124; 'top' &#124; 'top-end'` | `'bottom-start'` | 浮层位置                                                         |
| triggerLabel           | `string`                                                                                              | `''`             | 触发器文案（默认插槽优先）                                       |
| scrollBehavior         | `PopperScrollBehavior`                                                                                | `'reposition'`   | 滚动时的浮层行为                                                 |
| virtualThreshold       | `number`                                                                                              | `100`            | 菜单项超过该数量时启用虚拟滚动（非有限值回落 `100`，负数按 `0`） |
| virtualContainerHeight | `number`                                                                                              | `320`            | 虚拟滚动容器高度（px；非正数回落 `320`）                         |
| submenuDelay           | `number`                                                                                              | `200`            | 子菜单展开延迟（ms；非有限值回落 `200`）                         |

> 虚拟滚动只改变「渲染多少个条目」，不影响任何交互语义 —— 子菜单、键盘导航、`aria-activedescendant`
> 在两条分支下行为一致。

## 事件

| 事件名 | 参数                   | 说明                                                   |
| ------ | ---------------------- | ------------------------------------------------------ |
| select | `(item: DropdownItem)` | 选中菜单项（传整个菜单项对象，取 key 请用 `item.key`） |
| open   | —                      | 下拉打开                                               |
| close  | —                      | 下拉关闭                                               |

## 方法（通过 ref 调用）

| 方法名     | 参数 | 说明                                      |
| ---------- | ---- | ----------------------------------------- |
| open       | `—`  | 展开菜单并触发 `open` 事件                |
| close      | `—`  | 收起菜单、清空高亮项，并触发 `close` 事件 |
| getVisible | `—`  | 返回当前是否展开（只读查询，不触发事件）  |

## 键盘操作

| 按键               | 说明                                       |
| ------------------ | ------------------------------------------ |
| `Enter` / `Space`  | 聚焦触发器时展开菜单；菜单内选中当前高亮项 |
| `ArrowDown` / `Up` | 展开菜单（触发器上）；移动高亮，掠过禁用项 |
| `Home` / `End`     | 高亮首个 / 末个可用项（跳过禁用项）        |
| `Esc`              | 关闭菜单并把焦点交还触发器                 |
| `Tab`              | 关闭菜单（焦点按浏览器默认顺序离开）       |

菜单容器持有焦点，条目本身 `tabindex="-1"`；因此选中只能通过 `Enter` / `Space` 转交，与鼠标点击等价。
当前高亮项由容器的 `aria-activedescendant` 指向对应条目的 id —— 读屏会随方向键播报行内容。
