/**
 * Vue composables
 * 组合式函数集合
 */

export { useNamespace } from "./use-namespace.js";
export { useConfig } from "./use-config.js";
export { useEscapeLayer, getEscapeLayerDepth, getTopEscapeLayerId } from "./use-escape-layer.js";
export type { UseEscapeLayerReturn } from "./use-escape-layer.js";
export { useHtmlDirection } from "./use-html-direction.js";
export type { ConfigContext } from "./use-config.js";
export { useDirection, mirrorPlacement } from "./use-direction.js";
export type { UseDirectionReturn } from "./use-direction.js";
export { useDropdown } from "./use-dropdown.js";
export type { UseDropdownOptions, UseDropdownReturn } from "./use-dropdown.js";
export { useDropdownPosition } from "./use-dropdown-position.js";
export type {
  UseDropdownPositionOptions,
  UseDropdownPositionReturn,
} from "./use-dropdown-position.js";
export { useBreakpoint } from "./use-breakpoint.js";
export type { UseBreakpointOptions, UseBreakpointReturn } from "./use-breakpoint.js";
export { useFormValidate } from "./use-form-validate.js";
export { useLoginForm } from "./use-login-form.js";
export type { LoginFormData, UseLoginFormOptions, UseLoginFormReturn } from "./use-login-form.js";
export { useLoadingBar, loadingBar } from "./use-loading-bar.js";
export { createWatermark, removeWatermark } from "./use-watermark.js";

// Overlay composable
export { useOverlay } from "./use-overlay.js";
export type { UseOverlayOptions, UseOverlayReturn } from "./use-overlay.js";

// Body scroll lock — 全局引用计数，自定义浮层必须复用它才能与内置浮层正确嵌套
export { useBodyScrollLock, lockBodyScroll, unlockBodyScroll } from "./use-body-scroll-lock.js";

// Drag slider composable
export { useDragSlider } from "./use-drag-slider.js";

// Menu composables
export {
  filterMenuItems,
  menuToRoutes,
  getBreadcrumbPaths,
  findMenuItem,
  findMenuPath,
  searchMenuItems,
  flattenMenuItems,
  mapMenuItems,
} from "./use-menu.js";
export { useMenuMasonry } from "./use-menu-masonry.js";
export type { UseMenuMasonryOptions, MasonryPosition } from "./use-menu-masonry.js";
export { useMenuPopover } from "./use-menu-popover.js";
export type { DropdownStyle, MenuPopoverOptions } from "./use-menu-popover.js";

// CRUD composables
export { useCrudPage } from "./use-crud-page.js";
export type { CrudApi, UseCrudPageOptions, UseCrudPageReturn } from "./use-crud-page.js";
export { useCrudPagePagination } from "./use-crud-page-pagination.js";
export type {
  UseCrudPagePaginationProps,
  UseCrudPagePaginationReturn,
} from "./use-crud-page-pagination.js";

// Utility composables
export { useSyncedProp } from "./use-synced-prop.js";

// AI chat composables
export {
  useChat,
  toAiFileItem,
  toAiFileItems,
  buildMessageContent,
  normalizeMessageContent,
  getMessageText,
  getMessageFiles,
  getMessageImageParts,
  getMessageFileParts,
  getMessageStatus,
  getAiChatMessageStatusKind,
  isAiChatMessageTerminal,
  toAiNodeStatus,
  applyToolDecision,
  getPendingApprovalToolCall,
  AI_CHAT_MESSAGE_STATUSES,
  AI_CHAT_MESSAGE_TERMINAL_STATUSES,
} from "./use-chat.js";
export type {
  AiChatMessage,
  AiChatMessageContent,
  AiChatMessageStatus,
  AiChatMessageStatusKind,
  AiChatMessageStatusToNodeStatus,
  AiChatResumeRequest,
  AiChatRole,
  AiChatStreamChunk,
  AiChatStreamRequest,
  AiFileItem,
  AiFilePart,
  AiImagePart,
  AiMessageInterrupt,
  AiMessagePart,
  AiTextPart,
  AiToolCall,
  AiToolCallStatus,
  AiToolDecision,
  AiSourceItem,
  AiTokenUsage,
  UseChatOptions,
  UseChatReturn,
  UseChatAbortInfo,
} from "./use-chat.js";

// AI streaming / voice / mcp composables
export { useStream } from "./use-stream.js";
// 工具调用生命周期接线层（I4/W4-4）：MCP 等本地执行器 ↔ use-chat 审批协议
export { useChatTools } from "./use-chat-tools.js";
export type {
  ChatToolExecutor,
  UseChatToolsOptions,
  UseChatToolsReturn,
} from "./use-chat-tools.js";
export type { UseStreamOptions, UseStreamReturn } from "./use-stream.js";
export { useVoice } from "./use-voice.js";
export type { UseVoiceOptions, UseVoiceReturn } from "./use-voice.js";
export {
  useAudioRecorder,
  pickAudioMimeType,
  computeAudioLevels,
  createIdleLevels,
  AUDIO_MIME_CANDIDATES,
  AUDIO_RECORDER_ERRORS,
  AUDIO_RECORDER_BAR_COUNT,
  AUDIO_RECORDER_LEVEL_INTERVAL,
} from "./use-audio-recorder.js";
export type {
  UseAudioRecorderOptions,
  UseAudioRecorderReturn,
  AudioRecorderResult,
  AudioRecorderError,
} from "./use-audio-recorder.js";
export { useVoiceChat, VOICE_CHAT_PHASES } from "./use-voice-chat.js";
export type {
  UseVoiceChatOptions,
  UseVoiceChatReturn,
  VoiceChatResult,
  VoiceChatPhase,
} from "./use-voice-chat.js";
export { useMcp, createFetchMcpTransport } from "./use-mcp.js";
export type {
  McpTool,
  McpTransport,
  FetchMcpTransportOptions,
  UseMcpOptions,
  UseMcpReturn,
} from "./use-mcp.js";

// Calendar composables
export { useCalendarGrid } from "./use-calendar-grid.js";
export type {
  CalendarDay,
  UseCalendarGridOptions,
  UseCalendarGridReturn,
} from "./use-calendar-grid.js";

// Notice factory
export { createNoticeFactory } from "./use-notice-factory.js";

// Font Size composable
export { setGlobalFontSize, useFontSize, FONT_SIZE_MAP } from "./use-font-size.js";
export type { FontSize } from "./use-font-size.js";

// Popper position composable
export { usePopperPosition } from "./use-popper-position.js";
export type { UsePopperPositionOptions, UsePopperPositionReturn } from "./use-popper-position.js";
// dropdown.md 的 scrollBehavior prop 以 PopperScrollBehavior 为类型标注 —— use-popper.js 此前未转发，import type 不可达
export type { PopperScrollBehavior } from "./use-popper.js";

// ResizeObserver lifecycle composable（单目标替换语义；SSR/无 RO 环境静默降级）
export { useResizeObserver } from "./use-resize-observer.js";
export type { UseResizeObserverReturn } from "./use-resize-observer.js";

// i18n composable (safe wrapper for optional vue-i18n)
export { useI18nSafe } from "./use-i18n.js";
export type { TranslationT } from "./use-i18n.js";

// Tab composables
export { useTabBarDrag } from "./use-tab-bar-drag.js";
export { useTabPersistence } from "./use-tab-persistence.js";
export type { UseTabPersistenceProps, UseTabPersistenceReturn } from "./use-tab-persistence.js";
export { useTabFullscreen } from "./use-tab-fullscreen.js";
export type { UseTabFullscreenOptions } from "./use-tab-fullscreen.js";

export {
  useFocusTrap,
  FOCUSABLE_SELECTOR,
  getFocusableElements,
  isTabbable,
} from "./use-focus-trap";
export { useChatKeymap } from "./use-chat-keymap.js";
export type { ChatKeymapHandlers } from "./use-chat-keymap.js";
export { useChatScrollVirtual } from "./use-chat-scroll-virtual.js";
export type { ChatScrollVirtualOptions } from "./use-chat-scroll-virtual.js";
export { useCopyAction } from "./use-copy-action.js";
export type { UseCopyActionOptions, UseCopyActionResult } from "./use-copy-action.js";
