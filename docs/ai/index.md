# AI 界面指南

`yd-admin` 提供一组面向对话式 AI 场景的组件与组合式（`YdChatPage`、`YdStreamingMarkdown`、`YdAgentWorkflow`、`useChat` 等）。本指南聚焦「怎么把这些能力接进你的业务」，而不是逐个组件的 API（组件 API 见侧边栏的 **AI 组件** 分组）。

## 设计立场：为什么是这些组件

能力清单只是结果，**坐标系**才是理解本库的入口。我们采用 Ant Design X 提出的 **RICH 设计范式**（蚂蚁集团《RICH 设计范式——创造卓越 AI 产品体验》）作为 AI 界面的设计坐标系，而不是自创一套：RICH 从「界面范式层」出发，界定了 AI 时代设计者应当关注的四类要素。

| 要素                   | 含义                                         | 本库的落地                                                                                                                                                  |
| ---------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **I**ntention 意图     | AI 听懂并理解用户意图，协助拆解方案与步骤    | `YdAgentWorkflow`（多步骤可中断编排）、`YdToolCall`（挂起等人审批）、`useChat` 的 interrupt / resume                                                        |
| **R**ole 角色          | AI 扮演某种身份来匹配意图，保障互动符合预期  | ⚠️ **部分**——`YdChatWelcome` 可用 `title` / `description` / `suggestions` 表达身份与开场，但**无组件 API 承载 persona / system prompt**（见下「已知缺口」） |
| **C**onversation 会话  | 模糊意图通过会话逐步对焦、拆解               | `YdChatPage`、`YdConversation`、`YdChatBubble`、`YdPromptInput`、`useChatStore` 持久化                                                                      |
| **H**ybrid UI 混合界面 | 执行动作与结果反馈承载在融合多种交互的界面中 | `YdChatPage` 三栏布局（sidebar + content + workspace）、`YdGenerativeUi`、`YdArtifact`                                                                      |

> **我们不重新发明范式，而是借 RICH 的四个要素做坐标系**：新增组件时先问「它服务于哪个要素」，避免「先做能力、后补理由」。

### 混合界面（Hybrid UI）的取舍

RICH 中 **Hybrid UI** 是最容易被误读的一环——它不是「把聊天框旁边塞一个面板」，而是要求**把 AI 的执行动作与结果反馈，承载在合适的界面形态里**。本库据此划了一条清晰的边界：

| 内容类型                                                     | 应当落在哪里                | 本库承载者                                                           |
| ------------------------------------------------------------ | --------------------------- | -------------------------------------------------------------------- |
| **对话与追问**（需要来回对焦的）                             | 会话流                      | `YdChatPage` 的 content 列                                           |
| **结构化产出**（报告 / 图表 / 代码块，需要长时间查看与操作） | 并排工作区                  | `YdChatPage` 的 `workspace` 列（`layout="workspace"`）、`YdArtifact` |
| **瞬时可交互 UI**（表单 / 确认按钮 / 选择器，由模型生成）    | 内联嵌入会话流              | `YdGenerativeUi` + `YdToolUi` 注册的受控渲染器                       |
| **可中断的长任务**（多步骤、需审批）                         | 会话流中的状态条 + 审批入口 | `YdAgentWorkflow`、`YdToolCall`、`YdAgentStatusBar`                  |

**判断法则**：如果一块内容用户会**反复看、要操作、且和当前对话轮次无关**，它就该离开会话流进入工作区；如果它与**某一条回复强绑定**（如「这条回答引用的来源」），就应内联在会话流里。把长周期产出硬塞进气泡，会让对话流被「不可滚走的巨物」截断——这是最常见的混合界面事故。

> 三栏布局（`layout="workspace"`）不是默认开启的：只有当业务真的存在「产出物」概念时才打开，否则右侧空列会白白挤占阅读宽度。`YdCopilot` 的内置组合就是**刻意关掉侧边栏**的最小形态。

### 组件按交互阶段分组

RICH 引导我们**按用户旅程的站点**（而非原子性）切分组件——这与 Ant Design X 的「唤醒 / 表达 / 确认 / 反馈」分组一致，本图书馆同样遵循：

| 阶段                     | 组件                                                                                                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **通用**                 | `YdChatBubble`、`YdChatMessage`、`YdConversation`、`YdConversationSidebar`、`YdNotification`                                                                                                                                      |
| **唤醒**                 | `YdChatWelcome`（含建议集）、`YdSuggestion`                                                                                                                                                                                       |
| **表达**                 | `YdPromptInput`（含指令菜单 / 附件 / 语音）、`YdAttachmentPreview`、`YdMention`、`YdVoiceInput`                                                                                                                                   |
| **确认**                 | `YdReasoning`、`YdThoughtChain`、`YdAgentWorkflow`                                                                                                                                                                                |
| **反馈**                 | `YdMessageActions`、`YdFeedbackButtons`、`YdSources`、`YdSourcePanel`、`YdInlineCitation`、`YdCodeBlock`、`YdMarkdown`、`YdStreamingMarkdown`、`YdMermaid`、`YdFileManager`、`YdTokenCounter`、`YdAiUsagePanel`、`YdAudioMessage` |
| **Agent 层（本库增强）** | `YdAgentWorkflow`、`YdToolCall`、`YdMcpPanel`、`YdAgentStatusBar`、`YdGenerativeUi`、`YdCopilot`、`YdModelSelector`                                                                                                               |

> **本库的差异化主张 = Agent 运行时编排。** Ant Design X 的组件停在「把 AI 说的话画出来」（如 `ThoughtChain` 只读展示思维链）；本库在此之上做到「把 AI 做的事编排起来」——可停止、可重试、可挂起等人审批、可通过 `YdToolUi` 注册受控渲染器。这不是「多几个组件」，而是多一层**可中断任务的界面资产**，恰好补上 RICH 中 Intention 要素缺失的落地方式。

### 已知缺口（诚实标注）

| 缺口                          | 影响                                                                                       | 计划                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| **Role（角色）无承载**        | 无法在组件层表达 persona / system prompt / 语气边界                                        | P2：在输入器与欢迎态引入 `persona` / `systemPrompt` 透传      |
| **`Prompts`（提示集）未独立** | 目前嵌在 `YdChatWelcome` 的 `suggestions` 里，非欢迎态（如对话中途「你可能想问」）无法复用 | P1：抽出 `YdPrompts` 独立组件，`YdChatWelcome` 内部改为消费它 |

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
- **Agent 编排**：`YdAgentWorkflow`（步骤状态）、`YdToolCall`（工具调用 + 审批）、`YdMcpPanel`（MCP 工具开关）、`YdAgentStatusBar`（运行状态）。
- **输入与反馈**：`YdPromptInput`（提示输入框）、`YdStopButton`（停止生成）、`YdFeedbackButtons`（点赞/点踩）、`YdSuggestion`（建议）、`YdAiUsagePanel`（token 用量与费用）。
- **状态管理**：`useChat`（对话状态）、`useChatStore`（会话持久化）、`useVoiceChat`（语音链路 + TTS）、`useStream`（含断线续流）、`useMcp` / `useChatTools`（工具发现与审批桥接）。

> 所有 AI 组件默认跟随全局 `ConfigProvider` 的 `size` 与暗色主题；品牌色、提供商配色走设计令牌，不写死在组件里。
