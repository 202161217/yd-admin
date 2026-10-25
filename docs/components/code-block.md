# CodeBlock 代码块

<script setup>
import YdCodeBlock from '../../src/components/base/code-block/code-block.vue'

const codeSample = `function hello() {
  console.log("你好世界");
  return true;
}`

const slotCodeSample = `function greet(name) {
  return \`Hello, \${name}!\`;
}`
</script>

用于展示代码的组件，支持语法高亮（Shiki 引擎，可选 peer 依赖 `pnpm add shiki`；未安装或语言未收录时回退纯文本）。

## 基本用法

:::demo
<YdCodeBlock language="javascript" :code="codeSample" />
:::

## 属性

| 属性名          | 类型            | 默认值  | 说明                                             |
| --------------- | --------------- | ------- | ------------------------------------------------ |
| code            | `string`        | `""`    | 代码内容（与默认 slot 同时提供时以 `code` 优先） |
| language        | `string`        | `-`     | 编程语言（用于语法高亮）                         |
| filename        | `string`        | `-`     | 文件名（头部展示）                               |
| copyable        | `boolean`       | `true`  | 是否显示复制按钮                                 |
| showLineNumbers | `boolean`       | `false` | 是否显示行号                                     |
| showHeader      | `boolean`       | `true`  | 是否显示头部                                     |
| highlight       | `boolean`       | `true`  | 是否启用语法高亮（shiki，双主题）                |
| size            | `ComponentSize` | `-`     | 尺寸（继承 ConfigProvider 默认值）               |
| collapsible     | `boolean`       | `false` | 超长代码可折叠（头部显示展开/收起）              |
| applyable       | `boolean`       | `false` | 头部显示 Apply / Insert 操作按钮                 |
| fullscreenable  | `boolean`       | `false` | 头部显示全屏按钮（ESC 退出全屏）                 |

## 通过默认 slot 传入代码

代码源为响应式：slot 内容变化时自动重新同步并渲染，无需再传 `code` 属性。

:::demo
<YdCodeBlock language="javascript" show-line-numbers>{{ slotCodeSample }}</YdCodeBlock>
:::

## 复制行为

复制按钮通过 `copyText` 工具写入剪贴板：优先使用 `navigator.clipboard.writeText`（需安全上下文），失败时自动降级为隐藏 textarea + `document.execCommand("copy")`。按钮文案（复制 / 已复制）走 i18n（`codeBlock.copy` / `codeBlock.copied`）。

## 事件

| 事件名 | 参数           | 说明                 |
| ------ | -------------- | -------------------- |
| copy   | `code: string` | 复制代码时触发       |
| apply  | `code: string` | 点击 Apply 按钮触发  |
| insert | `code: string` | 点击 Insert 按钮触发 |

## 插槽

| 插槽名  | 说明                                             |
| ------- | ------------------------------------------------ |
| default | 代码内容（响应式；与 `code` 同时提供时后者优先） |
