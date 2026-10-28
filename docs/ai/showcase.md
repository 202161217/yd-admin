# Showcase

可运行的示例集。每个示例都是真实组件，源码见 `docs/ai/demos/`。

## 代码高亮（shiki）

`YdMarkdown` 的代码高亮默认走按需懒加载的 shiki 引擎（v0.4.9 起无 `highlighter` 开关），不进入默认打包 chunk。

:::demo

<MarkdownShikiDemo />
:::

## 图表（mermaid）

`YdMarkdown` 直接渲染 ` ```mermaid ` 围栏；渲染失败自动回退为代码块。

:::demo

<MarkdownMermaidDemo />
:::

## 数学公式（KaTeX）

开 `math` 后支持行内 `$...$` 与块级 `$$...$$`，KaTeX 在水合阶段懒加载。

:::demo

<MarkdownKatexDemo />
:::

## 审批流对话

高风险工具调用先 `interrupt` 挂起，UI 渲染成「待审批」，用户批准后才真正执行。

:::demo

<ApprovalFlowDemo />
:::

## 流式 Markdown

`YdStreamingMarkdown` 的块级增量渲染：已稳定块命中缓存，只有增量重解析。

:::demo

<StreamingDemo />
:::

<script setup>
import MarkdownShikiDemo from "./demos/MarkdownShikiDemo.vue";
import MarkdownMermaidDemo from "./demos/MarkdownMermaidDemo.vue";
import MarkdownKatexDemo from "./demos/MarkdownKatexDemo.vue";
import ApprovalFlowDemo from "./demos/ApprovalFlowDemo.vue";
import StreamingDemo from "./demos/StreamingDemo.vue";
</script>
