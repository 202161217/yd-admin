/**
 * AI / Chat 套件子路径入口（I3 / W4-2，`yd-admin/base/chat`）。
 *
 * 背景：chat 族组件此前只能从 `yd-admin`（根）或 `yd-admin/base` 导入——
 * 后者同时携带 login / captcha / tree-select 等全部 base 通用组件
 * （dist 实测 base chunk ~551KB）。本文件把 AI 族导出面**逐行镜像**
 * base/index.ts 的对应区段，给 chat 消费方一条不连带通用组件的精简门。
 *
 * ⚠️ 维护契约：base/index.ts 的 AI 族区段增删导出时，必须同步本文件
 * （tests/base-chat-barrel.test.ts 守卫两侧一致性，防止再次漂移）。
 * ai-action-button / ai-feedback-panel 为库内共享基件，不对外导出（同 base/index）。
 */

// ── 会话与消息 ──
export { default as YdChatPage } from "./chat-page/chat-page.vue";
export type { AiChatMessage as ChatPageMessage } from "../../composables/use-chat";
export { default as YdChatBubble } from "./chat-bubble/chat-bubble.vue";
export { default as YdChatMessage } from "./chat-message/chat-message.vue";
export type { ChatMessageProps } from "./chat-message/types";
export { default as YdConversation } from "./conversation/conversation.vue";
export { default as YdConversationSidebar } from "./conversation-sidebar/conversation-sidebar.vue";
export type { ConversationSidebarItem } from "./conversation-sidebar/conversation-sidebar.vue";

// ── 唤醒 ──
export { default as YdChatWelcome } from "./chat-welcome/chat-welcome.vue";
export type { ChatWelcomeProps } from "./chat-welcome/types";
export { default as YdPrompts } from "./prompts/prompts.vue";
export type { PromptItem, PromptsProps } from "./prompts/types";
export { default as YdSuggestion } from "./suggestion/suggestion.vue";
export type { SuggestionItem } from "./suggestion/suggestion.vue";

// ── 输入 ──
export { default as YdPromptInput } from "./prompt-input/prompt-input.vue";
export type { PromptCommand } from "./prompt-input/prompt-command";
export type { PromptContextItem } from "./prompt-input/prompt-context";
export { default as YdAttachmentPreview } from "./attachment-preview/attachment-preview.vue";
export { default as YdVoiceInput } from "./voice-input/voice-input.vue";

// ── 确认 ──
export { default as YdReasoning } from "./reasoning/reasoning.vue";
export { default as YdThoughtChain } from "./thought-chain/thought-chain.vue";
export type { ThoughtChainProps, ThoughtNode, ThoughtStatus } from "./thought-chain/types";

// ── 反馈 ──
export { default as YdMessageActions } from "./message-actions/message-actions.vue";
export type { MessageActionsProps } from "./message-actions/types";
export { default as YdFeedbackButtons } from "./feedback-buttons/feedback-buttons.vue";
export { default as YdSources, type SourceItem } from "./sources/sources.vue";
export { default as YdSourcePanel } from "./source-panel/source-panel.vue";
export { default as YdInlineCitation } from "./inline-citation/inline-citation.vue";

// ── 表达（富内容） ──
export { default as YdCodeBlock } from "./code-block/code-block.vue";
export { default as YdMarkdown } from "./markdown/markdown.vue";
export { default as YdStreamingText } from "./streaming-text/streaming-text.vue";
export { default as YdStreamingMarkdown } from "./streaming-markdown/streaming-markdown.vue";
export { default as YdMermaid } from "./mermaid/mermaid.vue";
export type { MermaidProps } from "./mermaid/types";
export { default as YdFileManager } from "./file-manager/file-manager.vue";
export { default as YdFolder } from "./file-manager/folder.vue";
export type { FileItem, FileManagerProps } from "./file-manager/types";
export { default as YdTokenCounter } from "./token-counter/token-counter.vue";
export { default as YdAudioMessage } from "./audio-message/audio-message.vue";
export { default as YdKnowledgeChip } from "./knowledge-chip/knowledge-chip.vue";
export { default as YdAiLoader } from "./ai-loader/ai-loader.vue";
export { default as YdStopButton } from "./stop-button/stop-button.vue";

// ── Agent 层 ──
export { default as YdAgentWorkflow } from "./agent-workflow/agent-workflow.vue";
export type { WorkflowStep, StepStatus, WorkflowMode } from "./agent-workflow/types";
export { default as YdAgentStatusBar } from "./agent-status-bar/agent-status-bar.vue";
export { default as YdToolCall } from "./tool-call/tool-call.vue";
export type { ToolCallStatus } from "./tool-call/types";
export { default as YdGenerativeUi } from "./generative-ui/generative-ui.vue";
export { default as YdToolUi } from "./generative-ui/tool-ui.vue";
export {
  registerToolRenderer,
  unregisterToolRenderer,
  getToolRenderer,
  hasToolRenderer,
} from "./generative-ui/register-tool";
export type { ToolRenderFn, ToolUiContext } from "./generative-ui/register-tool";
export { default as YdCopilot } from "./copilot/copilot.vue";
export type { CopilotProps } from "./copilot/types";
export { default as YdModelSelector } from "./model-selector/model-selector.vue";
// 定义在 .vue 的 <script> 块内 —— 手工 re-export（与 base/index.ts 同源同步）
export type { ModelMeta, ModelOption } from "./model-selector/model-selector.vue";
export { default as YdMcpPanel } from "./mcp-panel/mcp-panel.vue";
export { default as YdPromptLibrary } from "./prompt-library/prompt-library.vue";
export { default as YdTaskQueue } from "./task-queue/task-queue.vue";
export type { TaskQueueItem, TaskQueueStatus } from "./task-queue/types";
export type { PromptTemplate, PromptVariable } from "./prompt-library/types";
export { default as YdAiUsagePanel } from "./ai-usage-panel/ai-usage-panel.vue";

// ── 提及 ──
export { default as YdMention } from "./mention/mention.vue";
export type { MentionOption, MentionProps } from "./mention/types";
