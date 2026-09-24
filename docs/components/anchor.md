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

| 属性名 | 类型           | 默认值 | 说明           |
| ------ | -------------- | ------ | -------------- |
| items  | `AnchorItem[]` | `[]`   | 锚点数据       |
| target | `string`       | `''`   | 滚动容器选择器 |

## 事件

| 事件名 | 参数             | 说明     |
| ------ | ---------------- | -------- |
| change | `(href: string)` | 链接变化 |
