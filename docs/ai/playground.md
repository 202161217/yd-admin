# 交互实验场

上面几页讲的是「为什么这么设计」，这一页是**可以真的点一遍**的对照实验场。
五个场景各自对应一条 AI 界面里最容易出错的链路，源码见 `docs/ai/demos/`。

每个场景都把内部状态暴露成 `data-*` 属性，所以既方便人肉观察，也能被自动化脚本断言
（本仓库用系统浏览器 + CDP 逐项核验，见下文「怎么跑」）。

## 1 · 长回答流式：选区不能丢

块级增量渲染最容易被回退破坏的地方。如果实现退化成「每个分片都整块替换
`innerHTML`」，DOM 节点会被整体换掉、选区锚点脱离文档、用户正划着的词当场塌缩 ——
**而且不报任何错**。

试试：先点「重置」，再点「开始流式」，等前面几个段落稳定后在其中划选一段文字，
然后盯着状态行。选区字数不变、锚点仍挂载，才说明增量渲染只重建了尾部块。

:::demo

<StreamingSelectionDemo />
:::

## 2 · 工具审批：interrupt → approve → resume

流里出现 `requiresApproval: true` 的 `tool_call` 时，`useChat` 会**挂起整个回合**：
消息仍是 `streaming`、`isStreaming` 仍为 `true`，但不再产出内容，直到 `approve()` /
`reject()` 落下决议，再消费 `resume` 返回的分片**追加到同一条 assistant 消息**上
（不新增气泡）。

试试：点「发送」→ 等出现待审批条 → 点「批准」看续跑结果；重置后点「拒绝」对比另一条路径。

:::demo

<ApprovalResumeDemo />
:::

## 3 · 重新生成：上一版不能丢

`regenerate()` 不再把回答裁掉重建，而是在**同一条** assistant 消息上追加一个版本并切过去
——消息 `id` 不变、列表不增删。消息顶层字段恒为 `versions[activeVersion]` 的镜像，
所以旧消费方读 `message.content` 完全不变。

试试：点「发送」，再点两次「重新生成」，然后用 `1/3 ‹ ›` 切换器来回看三个版本。
流式进行中切换会被禁用 —— 否则后续增量会写进刚切过去的旧版本，把那一版污染掉。

:::demo

<BranchSwitchDemo />
:::

## 4 · 行内引用：hover 与键盘聚焦等价

预览卡 Teleport 到 `body`，**只放文本、不放可点击元素**：`role="tooltip"` 的语义前提
就是内容非交互，否则键盘用户会聚焦进卡片内部却无法用 `Escape` 退出。鼠标 `mouseenter`
与键盘 `focusin` 等价生效（WAI-ARIA 要求 hover 与 focus 等价）。

试试：把鼠标移到角标上，或按 `Tab` 聚焦角标。

:::demo

<CitationHoverDemo />
:::

## 5 · 语音：识别不可用时降级为纯附件

`fallbackToAttachment === true` 表示这次没有可用文本（环境没有 Web Speech，或没开
`transcribe`），调用方应把 `blob` 当附件发出去，而不是把空串当成用户输入。
识别是**加分项**：它任何一步失败都不该让录音白录。

:::demo

<VoiceInputDemo />
:::

## 怎么跑这些断言

场景里的 `data-*` 属性是为自动化核验准备的。本仓库的做法是：起一个静态服务托管
`docs/.vitepress/dist`，用系统浏览器的 headless 模式加远程调试端口打开页面，再通过
CDP 驱动交互并读取这些属性。核验脚本与结果记录见 `.omo/archive/plans/ai-optimization-master-plan.md`
（历史快照归档）的「总体验收」一节。

<script setup>
import StreamingSelectionDemo from "./demos/StreamingSelectionDemo.vue";
import ApprovalResumeDemo from "./demos/ApprovalResumeDemo.vue";
import BranchSwitchDemo from "./demos/BranchSwitchDemo.vue";
import CitationHoverDemo from "./demos/CitationHoverDemo.vue";
import VoiceInputDemo from "./demos/VoiceInputDemo.vue";
</script>
