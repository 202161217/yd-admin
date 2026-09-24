# KnowledgeChip 知识库指示器

用于展示当前知识库/模型上下文占用的轻量徽章，可点击触发事件。

## 基本用法

::::demo

<div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center;">
  <YdKnowledgeChip label="产品知识库" :context-usage="35" />
  <YdKnowledgeChip label="企业文档库" :context-usage="72" tone="warning" />
  <YdKnowledgeChip label="点击查看" :context-usage="20" tone="accent" clickable />
</div>
::::

## 属性

| 属性名       | 类型                                              | 默认值      | 说明                   |
| ------------ | ------------------------------------------------- | ----------- | ---------------------- |
| label        | `string`                                          | `''`        | 知识库/上下文名称      |
| contextUsage | `number`                                          | `undefined` | 上下文占用百分比 0-100 |
| contextLabel | `string`                                          | `''`        | 无障碍/悬浮描述        |
| tone         | `'default' \| 'accent' \| 'success' \| 'warning'` | `'default'` | 色调                   |
| clickable    | `boolean`                                         | `false`     | 是否可点击             |
| size         | `ComponentSize`                                   | config.size | 尺寸                   |

## 事件

| 事件名 | 参数 | 说明                       |
| ------ | ---- | -------------------------- |
| click  | `()` | 点击触发（需 `clickable`） |

## 插槽

| 插槽名 | 说明           |
| ------ | -------------- |
| icon   | 自定义前置图标 |
