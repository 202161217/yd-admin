<script setup>
import { ref } from 'vue'
import YdPopover from '../../src/components/feedback/popover/popover.vue'
import YdButton from '../../src/components/base/button/button.vue'

const controlledVisible = ref(false)
</script>

# Popover 弹出框

弹出框组件，用于显示悬浮信息或操作菜单，支持多种触发方式和丰富的弹出位置。

## 基本用法

Popover 使用 `trigger` 插槽触发，通过 `content` 插槽展示内容。

:::demo

<div style="display: flex; gap: 16px; align-items: center;">
  <YdPopover placement="bottom">
    <template #trigger>
      <YdButton>hover 触发</YdButton>
    </template>
    <template #content>
      <div>这是弹出内容</div>
    </template>
  </YdPopover>

  <YdPopover trigger="click" placement="bottom">
    <template #trigger>
      <YdButton>click 触发</YdButton>
    </template>
    <template #content>
      <div>点击其他地方关闭</div>
    </template>
  </YdPopover>
</div>
:::

## 弹出位置

支持 12 种弹出位置：`top` / `top-start` / `top-end` / `bottom` / `bottom-start` / `bottom-end` / `left` / `left-start` / `left-end` / `right` / `right-start` / `right-end`。

:::demo

<div style="display: flex; gap: 12px; flex-wrap: wrap;">
  <YdPopover placement="top" title="Top">
    <template #trigger><YdButton size="mini">top</YdButton></template>
    <template #content>顶部弹出</template>
  </YdPopover>
  <YdPopover placement="bottom" title="Bottom">
    <template #trigger><YdButton size="mini">bottom</YdButton></template>
    <template #content>底部弹出</template>
  </YdPopover>
  <YdPopover placement="left" title="Left">
    <template #trigger><YdButton size="mini">left</YdButton></template>
    <template #content>左侧弹出</template>
  </YdPopover>
  <YdPopover placement="right" title="Right">
    <template #trigger><YdButton size="mini">right</YdButton></template>
    <template #content>右侧弹出</template>
  </YdPopover>
</div>
:::

## 带标题

通过 `title` 属性或 `title` 插槽设置标题。

:::demo

<YdPopover title="提示信息" placement="bottom">
  <template #trigger>
    <YdButton>带标题的 Popover</YdButton>
  </template>
  <template #content>
    <div style="padding: 4px 0;">这是一段提示内容，帮助用户理解当前操作。</div>
  </template>
</YdPopover>
:::

## 受控模式

通过 `v-model:visible` 手动控制显示状态。

:::demo

<div style="display: flex; gap: 12px; align-items: center;">
  <YdPopover v-model:visible="controlledVisible" trigger="manual" placement="bottom">
    <template #trigger>
      <YdButton @click="controlledVisible = !controlledVisible">
        {{ controlledVisible ? '隐藏' : '显示' }} Popover
      </YdButton>
    </template>
    <template #content>
      <div>我通过 v-model:visible 控制显示</div>
    </template>
  </YdPopover>
</div>

:::

## 延迟触发

通过 `delay` 属性设置 hover 触发的延迟时间（毫秒）。

:::demo

<YdPopover :delay="500" placement="bottom">
  <template #trigger>
    <YdButton>延迟 500ms 显示</YdButton>
  </template>
  <template #content>
    <div>鼠标悬停 500ms 后显示</div>
  </template>
</YdPopover>
:::

## 属性

| 属性名          | 类型                                                                                                                                                                 | 默认值    | 说明                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------ |
| title           | `string`                                                                                                                                                             | `''`      | 标题                           |
| placement       | `'top' \| 'top-start' \| 'top-end' \| 'bottom' \| 'bottom-start' \| 'bottom-end' \| 'left' \| 'left-start' \| 'left-end' \| 'right' \| 'right-start' \| 'right-end'` | `'top'`   | 弹出位置                       |
| trigger         | `'hover' \| 'click' \| 'focus' \| 'manual'`                                                                                                                          | `'hover'` | 触发方式                       |
| delay           | `number`                                                                                                                                                             | `150`     | 延迟时间（毫秒）               |
| offset          | `number`                                                                                                                                                             | `10`      | 触发元素与弹框的间距           |
| width           | `number \| string`                                                                                                                                                   | `'auto'`  | 弹出宽度                       |
| maxHeight       | `number \| string`                                                                                                                                                   | `400`     | 最大高度                       |
| v-model:visible | `boolean`                                                                                                                                                            | -         | 受控模式下的显示状态           |
| destroyOnClose  | `boolean`                                                                                                                                                            | `false`   | 关闭时是否销毁 DOM（默认保留） |

## 事件

| 事件名         | 参数               | 说明                                      |
| -------------- | ------------------ | ----------------------------------------- |
| update:visible | `(value: boolean)` | 受控模式下的显隐请求（`v-model:visible`） |
| show           | -                  | 显示时触发                                |
| hide           | -                  | 隐藏时触发                                |

## 插槽

| 插槽名  | 说明       |
| ------- | ---------- |
| trigger | 触发元素   |
| content | 弹出内容   |
| title   | 自定义标题 |

## 方法（通过 ref 调用）

| 方法名 | 参数 | 说明                 |
| ------ | ---- | -------------------- |
| show   | `—`  | 显示弹层             |
| hide   | `—`  | 隐藏弹层             |
| toggle | `—`  | 显示 / 隐藏 状态取反 |
