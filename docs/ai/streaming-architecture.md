# 流式渲染架构

长文流式输出最大的坑是「每来一个 token 就整页 `innerHTML` 重排一次」——几千次重排足以卡死主线程。「块级增量渲染」是 `YdStreamingMarkdown` / `YdStreamingText` 的核心机制：把全文切成**稳定块**，已稳定的块命中缓存直接复用，只有新增或变化的块才重新解析。

## 原理图

:::demo

<ArchDiagramDemo />
:::

## 稳定块是怎么切的

Markdown 按**空行**切成块（段落、代码块、列表各自成块）。流式过程中：

- 已输出且内容不再变化的块 → 命中缓存，DOM 节点复用，不重新 parse。
- 正在增长的「最后一个块」→ 增量更新，不波及前面的块。
- 全文 `final` 后做**一次性最终 parse**（打开高亮 / 图表 / 公式的完整模式），保证终态正确。

这就是为什么「流式不卡、结束又准确」能同时成立：流式期只动增量，终态才做完整渲染。

## 一个最小示例

:::demo

<StreamingDemo />
:::

## 接入要点

- 内容用 `content` 单向传入，组件内部负责分块与缓存；不要自己 `v-html` 拼接。
- `streaming` 控制光标与「增量模式」，`final` 翻 `true` 时触发最终完整渲染——**两者语义不同**：只判 `streaming` 会让「已 final 但 streaming 未复位」那一帧仍被当成流式。
- 播报时机交给无障碍层：`live="polite"`（默认）+ `aria-busy` 控制读屏，不要在组件里自己写节流定时器。
- 代码高亮统一走 shiki 引擎（按需懒加载，不进默认 chunk；v0.4.9 起已移除 `highlighter` prop，不再支持 hljs）；数学公式开 `math`。

<script setup>
import ArchDiagramDemo from "./demos/ArchDiagramDemo.vue";
import StreamingDemo from "./demos/StreamingDemo.vue";
</script>
