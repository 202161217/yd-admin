# Avatar 头像

<script setup>
import YdAvatar from '../../src/components/base/avatar/avatar.vue'
</script>

用户头像展示。支持图片、纯文字与默认插槽三种内容来源。

## 基本用法

:::demo
<YdAvatar src="https://cube.elemecdn.com/3/7c/3ea6beec64369c2642b92c6726f1epng.png" />
:::

## 尺寸与形状

`size` 传预设值（`mini` / `small` / `medium` / `large`）时按主题字号档位渲染；
传数字时按 `px` 处理，直接写进根元素的 `width` / `height`。

:::demo

<div style="display: flex; align-items: center; gap: 12px;">
  <YdAvatar src="https://cube.elemecdn.com/3/7c/3ea6beec64369c2642b92c6726f1epng.png" size="small" />
  <YdAvatar src="https://cube.elemecdn.com/3/7c/3ea6beec64369c2642b92c6726f1epng.png" />
  <YdAvatar src="https://cube.elemecdn.com/3/7c/3ea6beec64369c2642b92c6726f1epng.png" size="large" />
  <YdAvatar src="https://cube.elemecdn.com/3/7c/3ea6beec64369c2642b92c6726f1epng.png" :size="56" shape="square" />
</div>
:::

## 文字头像

没有 `src` 也没有默认插槽时，渲染 `text` 的首字内容；也可以直接用插槽自定义。

:::demo

<div style="display: flex; align-items: center; gap: 12px;">
  <YdAvatar text="张三" />
  <YdAvatar text="AB" color="primary" />
  <YdAvatar text="李四" color="success" shape="square" />
  <YdAvatar color="warning">王五</YdAvatar>
</div>
:::

## 加载失败回退

`src` 图片加载失败时会自动回退到文字 / 插槽内容，并在 `src` 变化时重置失败状态重试。

## 属性

| 属性名 | 类型                                                                       | 默认值      | 说明                                                              |
| ------ | -------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------- |
| src    | `string`                                                                   | `''`        | 图片地址；为空时渲染文字或插槽                                    |
| alt    | `string`                                                                   | `''`        | 图片 `alt`；同时作为根元素 `aria-label` 的首选值（回退到 `text`） |
| text   | `string`                                                                   | `''`        | 无图片、无插槽时显示的文字                                        |
| size   | `ComponentSize &#124; number`                                              | `'medium'`  | 预设档位（`mini` / `small` / `medium` / `large`）或像素数值       |
| shape  | `'circle' &#124; 'square'`                                                 | `'circle'`  | 形状                                                              |
| color  | `'primary' &#124; 'success' &#124; 'warning' &#124; 'error' &#124; 'info'` | `undefined` | 语义色；不传时使用默认背景                                        |

## 插槽

| 插槽名  | 说明                            |
| ------- | ------------------------------- |
| default | 自定义头像内容（优先于 `text`） |

## 事件

组件不派发自定义事件。`src` 加载失败由内部处理，无需外部监听。
