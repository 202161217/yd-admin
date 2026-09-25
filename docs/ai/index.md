# AI 界面指南

`yd-admin` 提供一组面向对话式 AI 场景的组件与组合式（`YdChatPage`、`YdStreamingMarkdown`、`YdAgentWorkflow`、`useChat` 等）。本指南聚焦「怎么把这些能力接进你的业务」，而不是逐个组件的 API（组件 API 见侧边栏的 **AI 组件** 分组）。

## 你能在这里找到什么

| 页面                                     | 解决什么问题                                              |
| ---------------------------------------- | --------------------------------------------------------- |
| [流式渲染架构](./streaming-architecture) | 为什么长文流式输出不卡顿；块级增量是怎么做的              |
| [Agent 闭环接入](./agent-loop)           | interrupt / resume 时序；怎么把工具调用挂起等人审批       |
| [Copilot 快速接入](./copilot)            | 最小可用的一行代码补全 / 问答入口                         |
| [安全模型](./security)                   | 三层消毒 + 沙箱；为什么 AI 生成的 HTML / 链接不可直接信任 |
| [Showcase](./showcase)                   | shiki / mermaid / KaTeX / 审批流对话 的可运行示例         |

## 组件总览（快速对号入座）

- **对话骨架**：`YdChatPage`（整页）、`YdConversation`（消息容器）、`YdChatBubble`（单条气泡）、`YdChatMessage`（富消息）。
- **流式内容**：`YdStreamingText`（纯文本）、`YdStreamingMarkdown`（Markdown + 代码高亮 + 图表 + 公式）。
- **Agent 编排**：`YdAgentWorkflow`（步骤状态）、`YdToolCall`（工具调用 + 审批）、`YdAgentStatusBar`（运行状态）。
- **输入与反馈**：`YdPromptInput`（提示输入框）、`YdStopButton`（停止生成）、`YdFeedbackButtons`（点赞/点踩）、`YdSuggestion`（建议）。
- **状态管理**：`useChat`（对话状态）、`useChatStore`（会话持久化）、`useVoiceChat`（语音链路）。

> 所有 AI 组件默认跟随全局 `ConfigProvider` 的 `size` 与暗色主题；品牌色、提供商配色走设计令牌，不写死在组件里。
