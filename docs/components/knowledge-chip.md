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

## 从模型元数据取占用

不自己算百分比时，直接给 `usedTokens` + `contextLength`（单位千 token，与 `ModelMeta.context_length` 一致）：

::::demo

<div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center;">
  <YdKnowledgeChip label="gpt-4o" :used-tokens="32000" :context-length="128" />
  <YdKnowledgeChip label="gpt-4o" :used-tokens="100000" :context-length="128" />
  <YdKnowledgeChip label="gpt-4o" :used-tokens="120000" :context-length="128" />
</div>
::::

占条按占用率分档着色，阈值与 `YdTokenCounter` 同源（`utils/context-window`）：`< 75%` 强调色、`75%~90%` 警告色、`>= 90%` 错误色。

## 属性

| 属性名        | 类型                                              | 默认值      | 说明                                                           |
| ------------- | ------------------------------------------------- | ----------- | -------------------------------------------------------------- |
| label         | `string`                                          | `''`        | 知识库/上下文名称                                              |
| contextUsage  | `number`                                          | `undefined` | 上下文占用百分比 0-100（显式给定则优先于下面两个）             |
| usedTokens    | `number`                                          | `undefined` | 已用 token 数；与 `contextLength` 搭配时自动换算               |
| contextLength | `number`                                          | `undefined` | 上下文窗口，**单位千 token**（`128` = 128k）；不传则不渲染占条 |
| contextLabel  | `string`                                          | `''`        | 无障碍/悬浮描述（占条对读屏不可见，占用情况需在这里说明）      |
| tone          | `'default' \| 'accent' \| 'success' \| 'warning'` | `'default'` | 色调                                                           |
| clickable     | `boolean`                                         | `false`     | 是否可点击                                                     |
| size          | `ComponentSize`                                   | config.size | 尺寸                                                           |

## 事件

| 事件名 | 参数 | 说明                       |
| ------ | ---- | -------------------------- |
| click  | `()` | 点击触发（需 `clickable`） |

## 插槽

| 插槽名 | 说明           |
| ------ | -------------- |
| icon   | 自定义前置图标 |

## 无障碍

占条是纯装饰（可点击变体里它位于 `<button>` 内部，嵌套 `progressbar` 语义不成立），因此带 `aria-hidden="true"`；占用情况请通过 `contextLabel` 提供给读屏用户。
