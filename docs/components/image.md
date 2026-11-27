# Image 图片

<script setup>
import YdImage from '../../src/components/data-display/image/image.vue'
</script>

用于展示图片的组件。

## 基本用法

:::demo

<div style="width: 200px;">
  <YdImage src="https://picsum.photos/200" alt="示例图片" />
</div>
:::

## 填充模式

:::demo

<div style="display: flex; gap: 16px;">
  <div style="width: 100px; height: 100px; border: 1px solid #ddd;">
    <YdImage src="https://picsum.photos/200" fit="cover" :width="100" :height="100" />
  </div>
  <div style="width: 100px; height: 100px; border: 1px solid #ddd;">
    <YdImage src="https://picsum.photos/200" fit="contain" :width="100" :height="100" />
  </div>
</div>
:::

## 加载失败

:::demo

<div style="width: 200px;">
  <YdImage src="/nonexistent.jpg" alt="加载失败" />
</div>
:::

## 属性

| 属性名  | 类型                                                       | 默认值    | 说明                                                |
| ------- | ---------------------------------------------------------- | --------- | --------------------------------------------------- |
| src     | `string`                                                   | `''`      | 图片地址                                            |
| alt     | `string`                                                   | `''`      | 图片描述（同时作为 `aria-label`；预览大图沿用此值） |
| width   | `string \| number`                                         | -         | 宽度；数字按 px                                     |
| height  | `string \| number`                                         | -         | 高度；数字按 px                                     |
| fit     | `'contain' \| 'cover' \| 'fill' \| 'none' \| 'scale-down'` | `'cover'` | 填充模式，对应 `object-fit`                         |
| rounded | `boolean`                                                  | `false`   | 是否圆角                                            |
| preview | `boolean`                                                  | `true`    | 是否可点击预览（大图浮层）；传 `false` 关闭         |
| loading | `boolean`                                                  | `false`   | 是否懒加载；`true` → 原生 `loading="lazy"`          |

> ⚠️ 懒加载开关是 **`loading`**，不是 `lazy`（历史版本文档误记）。

## 事件

| 事件名 | 参数                  | 说明                                 |
| ------ | --------------------- | ------------------------------------ |
| load   | `(event: Event)`      | 加载成功，回传原生 `load` 事件       |
| error  | `(event: Event)`      | 加载失败，回传原生 `error` 事件      |
| click  | `(event: MouseEvent)` | 点击图片（`preview` 时同时打开预览） |

## 插槽

| 插槽名   | 说明                                         |
| -------- | -------------------------------------------- |
| fallback | 加载失败时的占位内容；默认是一个 32px 的图标 |
