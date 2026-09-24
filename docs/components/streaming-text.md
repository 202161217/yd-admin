# StreamingText 流式文本展示

用于包裹流式输出的文本，并显示闪烁光标提示正在生成。

## 基本用法

:::demo

<div style="max-width: 400px;">
  <YdStreamingText tag="p">
    这是一段流式文本内容，光标会在末尾闪烁。
  </YdStreamingText>
</div>
:::

## 关闭光标

:::demo

<div style="max-width: 400px;">
  <YdStreamingText tag="p" :show-cursor="false" cursor-color="#d946ef">
    显示完毕后可关闭光标，或自定义光标颜色。
  </YdStreamingText>
</div>
:::

<script setup>
import YdStreamingText from '../../src/components/base/streaming-text/streaming-text.vue'
</script>

## 属性

| 属性名      | 类型                                                                                         | 默认值   | 说明             |
| ----------- | -------------------------------------------------------------------------------------------- | -------- | ---------------- |
| tag         | `'span' \| 'p' \| 'div' \| 'h1' \| 'h2' \| 'h3' \| 'h4' \| 'h5' \| 'h6' \| 'strong' \| 'em'` | `'span'` | 渲染的 HTML 标签 |
| size        | `ComponentSize`                                                                              | config   | 尺寸             |
| streaming   | `boolean`                                                                                    | `true`   | 是否正在流式输出 |
| cursor      | `string`                                                                                     | `'\|'`   | 光标字符         |
| cursorColor | `string`                                                                                     | `''`     | 光标颜色         |
| showCursor  | `boolean`                                                                                    | `true`   | 是否显示光标     |

## 事件

| 事件名 | 参数 | 说明                                                      |
| ------ | ---- | --------------------------------------------------------- |
| done   | -    | 流式输出完成（`streaming` 由 `true` 变为 `false` 时触发） |

## 插槽

| 插槽名  | 说明     |
| ------- | -------- |
| default | 文本内容 |

## 说明

- `streaming` 为 `true` 时添加 `--streaming` 样式类（光标闪烁动画），文本内容由插槽传入
- 不传 `size` 时跟随全局 config 尺寸
