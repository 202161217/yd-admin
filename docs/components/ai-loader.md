# AiLoader AI 加载动画

用于展示 AI 响应的加载动画，支持五种动画变体与可选说明文字。

## 基本用法

:::demo

<div style="display: flex; gap: 24px; align-items: center; flex-wrap: wrap;">
  <YdAiLoader />
  <YdAiLoader variant="dots" />
  <YdAiLoader variant="pulse" />
  <YdAiLoader variant="typing" />
  <YdAiLoader variant="spinner" />
</div>
:::

## 带文字

:::demo

<div style="display: flex; gap: 24px; align-items: center; flex-wrap: wrap;">
  <YdAiLoader text="正在生成..." />
  <YdAiLoader variant="typing" text="正在思考..." />
</div>
:::

<script setup>
import YdAiLoader from '../../src/components/base/ai-loader/ai-loader.vue'
</script>

## 属性

| 属性名    | 类型                                                      | 默认值      | 说明                                              |
| --------- | --------------------------------------------------------- | ----------- | ------------------------------------------------- |
| variant   | `'spinner' \| 'shimmer' \| 'dots' \| 'pulse' \| 'typing'` | `'shimmer'` | 动画类型                                          |
| size      | `ComponentSize`                                           | config      | 尺寸                                              |
| text      | `string`                                                  | `''`        | 附加说明文字                                      |
| ariaLabel | `string`                                                  | `''`        | `role="status"` 的无障碍标签（缺省回退到 `text`） |

## 说明

- 容器带 `role="status"`，`aria-label` 取 `ariaLabel || text`，供读屏软件播报
- 不传 `size` 时跟随全局 config 尺寸
