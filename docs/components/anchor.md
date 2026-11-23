# Anchor 锚点

用于跳转到页面指定位置的组件。

## 基本用法

:::demo

<div style="display: flex; gap: 24px;">
  <YdAnchor style="width: 200px;" :items="anchorItems" />
  <div style="flex: 1; height: 200px; overflow-y: auto;">
    <div id="section1" style="height: 100px; padding: 20px; background: #f5f5f5; margin-bottom: 20px;">
      <h3>章节 1</h3>
      <p>这是章节 1 的内容...</p>
    </div>
    <div id="section2" style="height: 100px; padding: 20px; background: #f5f5f5; margin-bottom: 20px;">
      <h3>章节 2</h3>
      <p>这是章节 2 的内容...</p>
    </div>
    <div id="section3" style="height: 100px; padding: 20px; background: #f5f5f5;">
      <h3>章节 3</h3>
      <p>这是章节 3 的内容...</p>
    </div>
  </div>
</div>
:::

<script setup>
import YdAnchor from '../../src/components/navigation/anchor/anchor.vue'

const anchorItems = [
  { title: '章节 1', href: '#section1' },
  { title: '章节 2', href: '#section2' },
  { title: '章节 3', href: '#section3' },
]
</script>

## 属性

| 属性名 | 类型           | 默认值 | 说明                                                                               |
| ------ | -------------- | ------ | ---------------------------------------------------------------------------------- |
| items  | `AnchorItem[]` | `[]`   | 锚点数据（见下方 `AnchorItem`）                                                    |
| offset | `number`       | `0`    | 顶部偏移量（px）；写入 `rootMargin` 的上边距，非有限值回落 `0`                     |
| bounds | `number`       | `5`    | 底部判定余量（百分比）；写入 `rootMargin` 的下边距，越大越难激活；非有限值回落 `5` |

### AnchorItem

| 字段     | 类型           | 说明             |
| -------- | -------------- | ---------------- |
| title    | `string`       | 显示文案         |
| href     | `string`       | 锚点，形如 `#id` |
| children | `AnchorItem[]` | 二级锚点（可选） |

> ⚠️ 本组件**没有** `target` 属性（历史版本文档误记）。滚动容器即 `document`，
> 高亮由 `IntersectionObserver` 判定；`href` 必须是 `#` + 合法 id（`/^[a-zA-Z0-9_-]+$/`），
> 否则点击时只更新高亮、不滚动。

## 事件

| 事件名 | 参数             | 说明     |
| ------ | ---------------- | -------- |
| change | `(href: string)` | 链接变化 |
