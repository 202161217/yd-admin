/**
 * Global type definitions
 * 全局 TypeScript 类型
 *
 * 模块化拆分：
 * - base.ts - 基础类型（ComponentSize, ComponentVariant, BaseComponentProps 等）
 * - utility.ts - 工具类型（DeepPartial, DeepRequired, Constructor 等）
 * - form.ts - 表单类型（FormValue, FormRuleExtra, FormError 等）
 * - data.ts - 数据类型（TreeNode, TableColumn, Pagination 等）
 * - select.ts - 选择类型（SelectOption, SelectGroup 等）
 * - overlay.ts - 弹层类型（ModalConfig, DrawerConfig, MessageConfig 等）
 * - date.ts - 日期时间类型（DateFormat, DateRange, DateShortcut）
 * - tab.ts - 标签页类型（TabItem）
 * - css.ts - 样式类型（CssProperty, ThemeTokens）
 * - ai-status.ts - AI 节点统一状态（AiNodeStatus，R11）
 * - ai-message.ts - AI 对话消息与多模态分片（AiChatMessage / AiMessagePart，R13）
 *                   + 多版本回答（AiChatVersion，R15）
 * - ai-session.ts - AI 会话与持久化（AiChatSession，R16）
 */

export type { AiNodeStatus, AiNodeStatusKind } from "./ai-status";
export { AI_NODE_STATUSES, AI_NODE_TERMINAL_STATUSES, getAiNodeStatusKind } from "./ai-status";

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
  AiChatVersion,
  AiChatVersionPatch,
  AiFileItem,
  AiFilePart,
  AiImagePart,
  AiMessageInterrupt,
  AiMessagePart,
  AiSourceItem,
  AiTextPart,
  AiTokenUsage,
  AiToolCall,
  AiToolCallStatus,
  AiToolDecision,
} from "./ai-message";
export {
  AI_CHAT_MESSAGE_STATUSES,
  AI_CHAT_MESSAGE_TERMINAL_STATUSES,
  AI_CHAT_VERSION_PAYLOAD_KEYS,
  applyToolDecision,
  buildMessageContent,
  createAiChatId,
  createVersionFromMessage,
  getActiveVersionIndex,
  getAiChatMessageStatusKind,
  getMessageFileParts,
  getMessageFiles,
  getMessageImageParts,
  getMessageStatus,
  getMessageText,
  getMessageVersionCount,
  getPendingApprovalToolCall,
  isAiChatMessageTerminal,
  normalizeMessageContent,
  pushMessageVersion,
  replaceMessageText,
  setActiveMessageVersion,
  toAiFileItem,
  toAiFileItems,
  toAiNodeStatus,
  versionToMessagePatch,
} from "./ai-message";

export type {
  AiChatSession,
  AiChatSessionFile,
  AiChatSessionParseError,
  AiChatSessionParseResult,
  AiChatSessionSnapshot,
  AiChatSnapshotParseResult,
} from "./ai-session";
export {
  AI_CHAT_SESSION_FORMAT,
  AI_CHAT_SESSION_TITLE_MAX,
  AI_CHAT_SESSION_VERSION,
  createChatSession,
  deriveSessionTitle,
  isEphemeralUrl,
  parseChatSnapshot,
  parseChatSessions,
  sanitizeAttachmentUrl,
  sanitizeMessageForStorage,
  sanitizeSessionForStorage,
  serializeChatSnapshot,
  serializeChatSessions,
} from "./ai-session";

export type {
  ComponentSize,
  ComponentVariant,
  Alignment,
  Direction,
  TextDirection,
  BaseComponentProps,
  VariantComponentProps,
  EventHandler,
  MaybePromise,
} from "./base";

export type {
  DeepPartial,
  StringLiteral,
  DeepRequired,
  DeepReadonly,
  DeepFrozen,
  KeyValuePair,
  Recordable,
  DeepReadonlyArray,
  Noop,
  Constructor,
  Instanceof,
  ParamsOf,
  ReturnOf,
  ThisOf,
  ArrowFunction,
  ArrayElement,
  NonEmptyArray,
  DenseArray,
} from "./utility";

export type {
  FormValue,
  FormModel,
  FormRuleExtra,
  FormError,
  FormValidateResult,
  FormStatus,
  SizeKeys,
  AsyncValidatorCtor,
} from "./form";

export type { UserPermissions } from "./user";

export type {
  TreeNode,
  CascaderNode,
  CascaderOption,
  TableColumn,
  TableRow,
  PaginationParams,
  PaginationResult,
  PaginationConfig,
  EmptyType,
  EmptySize,
} from "./data";

export type { SelectOption, SelectGroup, SelectValue, SelectedValue } from "./select";

export type { ModalConfig, DrawerConfig, MessageConfig, NotificationConfig } from "./overlay";

export type { DateFormat, DateRange, DateShortcut, CalendarDay } from "./date";

export type { TabItem } from "./tab";

export type { CssProperty, ThemeTokens } from "./css";

// Component Instance Types
export type {
  // Base Components
  InputInstance,
  SelectInstance,
  TreeSelectInstance,
  TextareaInstance,
  AutoCompleteInstance,
  PinInputInstance,
  LoginInstance,
  // Date/Calendar Components
  DatePickerInstance,
  CalendarInstance,
  // Upload Component
  UploadInstance,
  // Conversation Component
  ConversationInstance,
  // Feedback Components
  ModalInstance,
  DrawerInstance,
  PopoverInstance,
  LoadingBarInstance,
  // Navigation Components
  TabsInstance,
  DropdownInstance,
  BackTopInstance,
  // Layout Components
  LayoutInstance,
  SplitInstance,
  // Data Display Components
  TreeInstance,
  ListInstance,
  TableInstance,
  FlowChartInstance,
  // Utility Types
  ComponentExposed,
  InstanceMethods,
  InstanceProperties,
} from "../components/types";
