# ContextMenu 右键菜单

<script setup>
import { ref } from 'vue'
import YdContextMenu from '../../src/components/feedback/context-menu/context-menu.vue'

const visible = ref(false)
const x = ref(0)
const y = ref(0)
const selected = ref('')

const items = ref([
  { key: 'copy', label: '复制', shortcut: 'Ctrl+C' },
  { key: 'paste', label: '粘贴', shortcut: 'Ctrl+V' },
  { separator: true },
  {
    key: 'more',
    label: '更多',
    children: [
      { key: 'export', label: '导出' },
      { key: 'print', label: '打印', disabled: true },
    ],
  },
])

function openMenu(e) {
  x.value = e.clientX
  y.value = e.clientY
  visible.value = true
}

function onSelect(item) {
  selected.value = item.label
}
</script>

右键菜单组件。**受控组件**：自身不监听右键、不渲染任何触发区域，
`visible` / `x` / `y` 全部由调用方驱动，菜单通过 `Teleport` 挂到 `body`。

## 基本用法

:::demo

<div
  style="padding: 24px; border: 1px dashed #ccc; text-align: center;"
  @contextmenu.prevent="openMenu"
>
  在此区域右键点击
</div>
<p v-if="selected" style="margin-top: 8px;">已选择：{{ selected }}</p>

<YdContextMenu
v-model:visible="visible"
:items="items"
:x="x"
:y="y"
@select="onSelect"
/>
:::

## 使用要点

1. 在目标元素上监听 `contextmenu`，把 `clientX` / `clientY` 写入 `x` / `y`；
2. 置 `visible = true` 打开菜单；
3. 用 `v-model:visible` 接收关闭信号 —— 点击外部、按 `Escape`、选中菜单项都会派发
   `update:visible(false)`，不接这个事件菜单会关不掉。

## 属性

| 属性名  | 类型                | 默认值  | 说明                                                                  |
| ------- | ------------------- | ------- | --------------------------------------------------------------------- |
| items   | `ContextMenuItem[]` | `[]`    | 菜单项数组                                                            |
| visible | `boolean`           | `false` | 是否显示（受控）                                                      |
| x       | `number`            | `0`     | 菜单左上角 `left`，单位为 `px`（`position: fixed`）；非有限值回落 `0` |
| y       | `number`            | `0`     | 菜单左上角 `top`，单位为 `px`（`position: fixed`）；非有限值回落 `0`  |
| depth   | `number`            | `0`     | 子菜单嵌套层级，由组件内部递归时自增，**调用方无需传**；上限 3 层     |

## 事件

| 事件名         | 参数                      | 说明                                     |
| -------------- | ------------------------- | ---------------------------------------- |
| select         | `(item: ContextMenuItem)` | 点击可用菜单项时触发                     |
| update:visible | `(value: boolean)`        | 请求关闭（点击外部 / `Escape` / 选中项） |

## 菜单项结构

`ContextMenuItem` 是以 `separator` 判别的联合类型，两种形态：

### 普通项（`ContextMenuActionItem`）

| 字段     | 类型                | 必填 | 说明                                 |
| -------- | ------------------- | ---- | ------------------------------------ |
| label    | `string`            | 是   | 显示文本                             |
| key      | `string`            | 否   | 唯一标识，子菜单展开态依赖它         |
| icon     | `string`            | 否   | `YdIcon` 图标名                      |
| shortcut | `string`            | 否   | 右侧快捷键提示（仅展示，不绑定按键） |
| disabled | `boolean`           | 否   | 禁用（不可点击、不可聚焦）           |
| active   | `boolean`           | 否   | 高亮态                               |
| children | `ContextMenuItem[]` | 否   | 子菜单，有值时渲染右箭头并可展开     |

### 分隔线（`ContextMenuSeparatorItem`）

```ts
{
  separator: true;
}
```

分隔线不渲染文字，因此**不需要也不能带 `label`**。

## 键盘操作

菜单打开后自动聚焦第一个可用项（禁用项不可聚焦）：

| 按键                    | 行为                                        |
| ----------------------- | ------------------------------------------- |
| `ArrowDown` / `ArrowUp` | 在可用项之间循环移动焦点                    |
| `Home` / `End`          | 跳到第一项 / 最后一项                       |
| `ArrowRight`            | 展开当前项的子菜单（仅当该项有 `children`） |
| `ArrowLeft`             | 收起子菜单；在顶层菜单上则关闭整个菜单      |
| `Enter` / `Space`       | 触发当前聚焦项                              |
| `Escape`                | 关闭菜单                                    |
