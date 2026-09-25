# StreamingMarkdown 流式 Markdown 展示

用于展示流式输出的 Markdown 内容，内置破损 Markdown 修复、DOMPurify 白名单消毒与安全链接/图片渲染。

## 基本用法

:::demo

<div style="max-width: 400px;">
  <YdStreamingMarkdown
    :content="content"
    :streaming="streaming"
  />
</div>
:::

## 结束渲染（final）

流式输出完成后，传入 `final` 会做一次完整渲染（不再截断损坏的代码块等）并隐藏光标，同时触发 `done` 事件。

:::demo

<div style="max-width: 400px;">
  <YdStreamingMarkdown
    :content="finalContent"
    :streaming="false"
    final
    @done="onDone"
  />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdStreamingMarkdown from '../../src/components/base/streaming-markdown/streaming-markdown.vue'

const streaming = ref(true)
const content = ref('# Hello\n\n这是**流式**渲染的 _Markdown_ 内容...')

const finalContent = ref('```js\nconst a = 1\n```')

function onDone() {
  console.log('渲染完成')
}
</script>

## 属性

| 属性名           | 类型                | 默认值      | 说明                               |
| ---------------- | ------------------- | ----------- | ---------------------------------- |
| content          | `string`            | `''`        | Markdown 内容                      |
| streaming        | `boolean`           | `true`      | 是否流式输出中                     |
| final            | `boolean`           | `false`     | 是否最终渲染（隐藏光标、完整渲染） |
| autoScroll       | `boolean`           | `true`      | 流式渲染时是否自动滚动到底部       |
| cursor           | `string`            | `'▋'`       | 光标字符                           |
| cursorColor      | `string`            | `''`        | 光标颜色                           |
| showCursor       | `boolean`           | `true`      | 是否显示光标                       |
| size             | `ComponentSize`     | config.size | 尺寸                               |
| debounceInterval | `number`            | `50`        | 渲染防抖间隔（毫秒）               |
| math             | `boolean`           | `false`     | 是否渲染数学公式（懒加载 KaTeX）   |
| highlighter      | `'hljs' \| 'shiki'` | `'hljs'`    | 高亮引擎；`shiki` 为懒加载可选依赖 |
| live             | `'polite' \| 'off'` | `'polite'`  | 读屏播报策略，`'off'` 不进读屏     |

## 事件

| 事件名 | 参数 | 说明         |
| ------ | ---- | ------------ |
| done   | `()` | 最终渲染完成 |

## 方法

通过 `ref` 调用：

| 方法名          | 返回值   | 说明              |
| --------------- | -------- | ----------------- |
| scrollToBottom  | `void`   | 滚动到底部        |
| getRenderedHtml | `string` | 获取渲染后的 HTML |

## Mermaid 图表自动接管

已闭合的 ```mermaid 围栏块会自动交由 [YdMermaid](/components/mermaid) 渲染为图表：

- 遵循块级增量提交语义：围栏闭合行及其后内容提交为稳定块时才接管；流式期间（半行未提交）照常显示代码，避免逐 token 重渲闪烁。
- `getRenderedHtml()` 对接管后的块仍返回补全后的代码块 HTML（不含 SVG），保证导出/复制文本稳定。
- mermaid 未安装或语法错误时回退代码块，与直接渲染一致。

## 数学公式渲染（KaTeX）

开启 `math` 属性后渲染 `$..$`、`\(..\)`（行内）与 `$$..$$`、`\[..\]`（块级，定界符须在行首），katex 懒加载、产物独立消毒，详见 [YdMarkdown 数学公式渲染](/components/markdown#数学公式渲染-katex)。

流式专属语义：

- 定界符未闭合（如流到一半的 `$$\alpha`）不参与解析，保持字面文本；闭合后随块提交自动水合，天然无半截公式闪烁。
- 尾块逐 tick 重渲会重建占位，水合结果命中缓存即时回填，无重复渲染开销。

## Shiki 高亮引擎（可选）

`highlighter="shiki"` 用 Shiki 替换 highlight.js，详见 [YdMarkdown Shiki 高亮引擎](/components/markdown#shiki-高亮引擎-可选)。

流式专属语义：

- 与语法高亮的 second-pass 闸门同义：**流式期代码块按纯文本渲染**（不出占位、不逐 token 重高亮），完成态（`final` 或非 streaming）才水合为 shiki 产物。
- `getRenderedHtml()` 返回占位 HTML（内含转义后的代码原文），导出/复制文本保持稳定，不含水合产物。
- 块级缓存 key 已含高亮模式位，流式文本与完成态高亮两份结果互不污染。

## 安全说明

- 渲染结果经过 DOMPurify 白名单清洗（`ALLOWED_TAGS` / `ALLOWED_ATTR`）。
- 链接与图片 src 经 `safeHref` 校验，拦截 `javascript:`、`vbscript:`、`data:`（SVG/HTML）等可编程载体；外链自动追加 `target="_blank" rel="noopener noreferrer"`。

## 无障碍

根节点默认是 live region：`role="log"` + `aria-live="polite"`，`aria-busy` 跟随「是否还在流」：

| 场景                                 | `aria-busy` | 说明                                       |
| ------------------------------------ | ----------- | ------------------------------------------ |
| `streaming: true`                    | `"true"`    | 辅助技术挂起播报                           |
| `streaming: false`                   | `"false"`   | 把这段时间的更新整体播报一次               |
| `final: true`（streaming 仍为 true） | `"false"`   | `final` 一真即算结束，不能只看 `streaming` |
| `live: 'off'`                        | 不渲染      | 同时也不挂 `role` / `aria-live`            |

⚠️ 「还在流」的唯一定义是 `streaming && !final`。若只判 `streaming`，那么「已 `final` 但 `streaming` 尚未复位」的那一帧仍会显示 `aria-busy="true"`，辅助技术于是**永远不播报**。

光标是纯装饰，已带 `aria-hidden="true"`。`YdChatMessage` 内部使用本组件时固定传 `live="off"`：它在 `streaming` 翻假的**同一帧**就被 `YdMarkdown` 替换掉，留给自己什么也播不出来，交给外层消息列表统一播报。
