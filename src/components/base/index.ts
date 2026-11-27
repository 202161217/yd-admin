export { default as YdButton } from "./button/button.vue";
export { default as YdButtonGroup } from "./button-group/button-group.vue";
export { default as YdIcon } from "./icon/icon.vue";
export { registerIcon, getIcon, getIconRegistry } from "./icon/registry.js";
export { default as YdInput } from "./input/input.vue";
export { default as YdTextarea } from "./textarea/textarea.vue";
export { default as YdInputNumber } from "./input-number/input-number.vue";
export { default as YdSelect } from "./select/select.vue";
export { default as YdSwitch } from "./switch/switch.vue";
export { default as YdCheckbox } from "./checkbox/checkbox.vue";
export { default as YdCheckboxGroup } from "./checkbox/checkbox-group.vue";
export { default as YdRadio } from "./radio/radio.vue";
export { default as YdRadioGroup } from "./radio/radio-group.vue";
// radio.md 的 options 行以 RadioOption 作标注 —— 不转发则 import type 不可达
export type { RadioOption } from "./radio/types";
export { default as YdTag } from "./tag/tag.vue";
export { default as YdAvatar } from "./avatar/avatar.vue";
export { default as YdBadge } from "./badge/badge.vue";
export { default as YdRate } from "./rate/rate.vue";
export { default as YdSlider } from "./slider/slider.vue";
export { default as YdDatePicker } from "./date-picker/date-picker.vue";
export { default as YdDateRangePicker } from "./date-picker/date-range-picker.vue";
export { default as YdTimePicker } from "./time-picker/time-picker.vue";
export { default as YdCascader } from "./cascader/cascader.vue";
export { default as YdAutoComplete } from "./auto-complete/auto-complete.vue";
export { default as YdTransfer } from "./transfer/transfer.vue";
// transfer.md 的 props/插槽表以 TransferOption 为参数类型 —— 不转发则 import type 不可达
export type { TransferOption } from "./transfer/types";
export { default as YdUpload } from "./upload/upload.vue";
export type { UploadFile, CustomRequestContext } from "./upload/types";
export { default as YdLogin } from "./login/login.vue";
export { default as YdLoginCentered } from "./login/login-centered.vue";
// login.md / login-centered.md 的 props 表以这些类型作参数标注 —— 不转发则 import type 不可达
export type { LoginBaseProps, Feature, SocialOption, TabOption } from "./login/types";
export { default as YdCaptcha } from "./captcha/captcha.vue";
export { default as YdPinInput } from "./pin-input/pin-input.vue";
export { default as YdTreeSelect } from "./tree-select/tree-select.vue";
export { default as YdColorPicker } from "./color-picker/color-picker.vue";
export { default as YdCalendar } from "./calendar/calendar.vue";
// `CalendarDay` 的规范定义已收口到 `src/types/date.ts`（T2.2 合并两份 useCalendarGrid 后
// 两条 `export *` 链指向同一声明，此前的同名静默冲突风险解除）；calendar/types.ts 与
// composables/use-calendar-grid.ts 均为转发。仍只从 composables barrel 透出，不在此重复。
export type { CalendarEvent } from "./calendar/types";

// ─────────────────────────────────────────────────────────────────────────────
// AI 组件族 —— 按用户旅程的四个交互阶段分组（详见 docs/ai/index.md「设计立场」）
// 分组依据是「用户旅程的站点」，不是原子性。新增 AI 组件请归入对应阶段。
// ─────────────────────────────────────────────────────────────────────────────

// 【通用】会话骨架与消息单元
export { default as YdChatPage } from "./chat-page/chat-page.vue";
export type { AiChatMessage as ChatPageMessage } from "../../composables/use-chat";
export { default as YdChatBubble } from "./chat-bubble/chat-bubble.vue";
export { default as YdChatMessage } from "./chat-message/chat-message.vue";
export type { ChatMessageProps } from "./chat-message/types";
export { default as YdConversation } from "./conversation/conversation.vue";
export { default as YdConversationSidebar } from "./conversation-sidebar/conversation-sidebar.vue";
export type { ConversationSidebarItem } from "./conversation-sidebar/conversation-sidebar.vue";

// 【唤醒】欢迎态与建议
export { default as YdChatWelcome } from "./chat-welcome/chat-welcome.vue";
export type { ChatWelcomeProps } from "./chat-welcome/types";
export { default as YdPrompts } from "./prompts/prompts.vue";
export type { PromptItem, PromptsProps } from "./prompts/types";
export { default as YdSuggestion } from "./suggestion/suggestion.vue";
// 同上：定义在 .vue script 块内，docs/components/suggestion.md 以它为 props/事件参数类型
export type { SuggestionItem } from "./suggestion/suggestion.vue";

// 【表达】输入、附件、提及、语音
export { default as YdPromptInput } from "./prompt-input/prompt-input.vue";
export type { PromptCommand } from "./prompt-input/prompt-command";
export type { PromptContextItem } from "./prompt-input/prompt-context";
export { default as YdAttachmentPreview } from "./attachment-preview/attachment-preview.vue";
export { default as YdVoiceInput } from "./voice-input/voice-input.vue";

// 【确认】思考过程与思维链
export { default as YdReasoning } from "./reasoning/reasoning.vue";
export { default as YdThoughtChain } from "./thought-chain/thought-chain.vue";
export type { ThoughtChainProps, ThoughtNode, ThoughtStatus } from "./thought-chain/types";

// 【反馈】操作、引用、代码 / 图表、文件、用量
export { default as YdMessageActions } from "./message-actions/message-actions.vue";
export type { MessageActionsProps } from "./message-actions/types";
export { default as YdFeedbackButtons } from "./feedback-buttons/feedback-buttons.vue";
export { default as YdSources, type SourceItem } from "./sources/sources.vue";
export { default as YdSourcePanel } from "./source-panel/source-panel.vue";
export { default as YdInlineCitation } from "./inline-citation/inline-citation.vue";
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

// 【Agent 层（本库增强）】可中断任务编排、工具审批、受控渲染、浮动入口
// 注：ai-action-button / ai-feedback-panel 为库内共享基件（不对外导出），
//     由 feedback-buttons / message-actions 相对导入，详见各自 index.ts。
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
// 定义在 .vue 的 <script> 块内 —— 必须手工 re-export，否则消费者 `import type` 失败
// （docs/components/model-selector.md 明确教用户从 "yd-admin" 导入这两个类型）。
export type { ModelMeta, ModelOption } from "./model-selector/model-selector.vue";
export { default as YdMcpPanel } from "./mcp-panel/mcp-panel.vue";
export { default as YdPromptLibrary } from "./prompt-library/prompt-library.vue";
export { default as YdTaskQueue } from "./task-queue/task-queue.vue";
export type { TaskQueueItem, TaskQueueStatus } from "./task-queue/types";
export type { PromptTemplate, PromptVariable } from "./prompt-library/types";
export { default as YdAiUsagePanel } from "./ai-usage-panel/ai-usage-panel.vue";

// ─────────────────────────────────────────────────────────────────────────────
// 通用原子组件（非 AI 族）
// ─────────────────────────────────────────────────────────────────────────────
export { default as YdSegmented } from "./segmented/segmented.vue";
export type { SegmentedOption, SegmentedSize } from "./segmented/types";

export { default as YdInputTag } from "./input-tag/input-tag.vue";
export type { InputTagProps } from "./input-tag/types";

export { default as YdMention } from "./mention/mention.vue";
export type { MentionOption, MentionProps } from "./mention/types";
