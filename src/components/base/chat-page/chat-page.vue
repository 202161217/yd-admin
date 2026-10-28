<script setup lang="ts">
import "./chat-page.css";
import { ref, computed, watch, nextTick, onMounted, onUnmounted, provide } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useChatKeymap } from "../../../composables/use-chat-keymap";
import { useChatScrollVirtual } from "../../../composables/use-chat-scroll-virtual";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { cn } from "../../../utils";
import type { ComponentSize } from "../../../types";
import { YD_CHAT_KEY } from "../../../constants/injection-keys";
import type { AiChatMessage, AiToolCall } from "../../../composables/use-chat";
import {
  getActiveVersionIndex,
  getMessageFileParts,
  getMessageImageParts,
  getMessageStatus,
  getMessageText,
  getMessageVersionCount,
} from "../../../composables/use-chat";

defineOptions({ name: "YdChatPage" });

const ns = useNamespace("yd-chat-page");
const { t } = useI18nSafe();

import YdButton from "../button/button.vue";
import YdIcon from "../icon/icon.vue";
import YdChatBubble from "../chat-bubble/chat-bubble.vue";
import YdMarkdown from "../markdown/markdown.vue";
import YdModelSelector from "../model-selector/model-selector.vue";
import YdConversation from "../conversation/conversation.vue";
import YdPromptInput from "../prompt-input/prompt-input.vue";
import YdReasoning from "../reasoning/reasoning.vue";
import YdStreamingMarkdown from "../streaming-markdown/streaming-markdown.vue";
import YdAttachmentPreview from "../attachment-preview/attachment-preview.vue";
import YdChatWelcome from "../chat-welcome/chat-welcome.vue";
import YdMessageActions from "../message-actions/message-actions.vue";
import YdAiLoader from "../ai-loader/ai-loader.vue";
import YdConversationSidebar from "../conversation-sidebar/conversation-sidebar.vue";
import YdToolCall from "../tool-call/tool-call.vue";

// Types
interface Conversation {
  id: string;
  title: string;
  [key: string]: unknown;
}

// 消息契约单一来源：与 useChat 共用 AiChatMessage（role 兼容扩至 system/tool，附件为 AiFileItem）
type Message = AiChatMessage;

// Props
const props = withDefaults(
  defineProps<{
    size?: ComponentSize;
    title?: string;
    model?: string;
    models?: string[];
    showModelSelector?: boolean;
    showSidebar?: boolean;
    sidebarWidth?: number | string;
    messages?: Message[];
    conversations?: Conversation[];
    currentConversationId?: string;
    userInfo?: { name: string; avatar: string };
    streaming?: boolean;
    streamingContent?: string;
    streamingReason?: string;
    showReasoning?: boolean;
    placeholder?: string;
    disabled?: boolean;
    /** 双栏工作区模式：右侧渲染 #workspace 插槽（Artifact/预览） */
    layout?: "default" | "workspace";
    /** 长对话虚拟滚动阈值：消息数超过该值启用窗口化渲染（0 关闭） */
    virtualThreshold?: number;
  }>(),
  {
    size: "medium",
    title: "",
    model: "",
    models: () => [],
    showModelSelector: true,
    showSidebar: true,
    sidebarWidth: 280,
    messages: () => [],
    conversations: () => [],
    currentConversationId: "",
    userInfo: () => ({ name: "", avatar: "" }),
    streaming: false,
    streamingContent: "",
    streamingReason: "",
    showReasoning: true,
    placeholder: "",
    disabled: false,
    virtualThreshold: 200,
  },
);

// Emits
interface Emits {
  (e: "send", content: string, files: File[]): void;
  (e: "select-conversation", id: string): void;
  (e: "new-conversation"): void;
  (e: "delete-conversation", id: string): void;
  (e: "select-model", model: string): void;
  (e: "logout"): void;
  (e: "settings"): void;
  (e: "regenerate", messageId: string): void;
  /** R15：切换某条消息的显示版本（消费方通常转交 `useChat().switchVersion`） */
  (e: "switch-version", messageId: string, index: number): void;
  /** R13：`status === "error"` 的消息原地重跑（复用同一条消息 id，不新增消息） */
  (e: "retry", messageId: string): void;
  /** R14：批准挂起的工具调用（消费方通常转交 `useChat().approve`） */
  (e: "approve", messageId: string, toolCallId: string): void;
  /** R14：拒绝挂起的工具调用（消费方通常转交 `useChat().reject`） */
  (e: "reject", messageId: string, toolCallId: string): void;
  (e: "edit-message", messageId: string): void;
  (e: "edit-message-commit", messageId: string, text: string): void;
  (e: "stop"): void;
  (e: "toggle-sidebar"): void;
  (e: "permissions"): void;
  (e: "usage"): void;
  (e: "selection-action", action: "ask" | "edit" | "explain", text: string): void;
  (e: "delete-messages", ids: string[]): void;
  (e: "export-messages", format: "json" | "markdown", payload: string): void;
}

const emit = defineEmits<Emits>();

// R10 会话上下文：向内部消息子组件提供 streaming / model / size，
// 避免逐层透传 props。子组件用 useChatContext() 读取，无祖先时返回 null。
provide(YD_CHAT_KEY, {
  streaming: computed(() => props.streaming ?? false),
  model: computed(() => props.model ?? ""),
  size: computed(() => props.size ?? "medium"),
});

// Refs
const inputValue = ref("");
const conversationRef = ref<InstanceType<typeof YdConversation>>();
const attachedFiles = ref<File[]>([]);

// 选区浮动工具条（I1）
const rootRef = ref<HTMLElement>();
const selectionState = ref<{ text: string; top: number; left: number } | null>(null);
let selectionRaf = 0;

function focusInputEl() {
  const el = rootRef.value?.querySelector("textarea");
  if (el) (el as HTMLTextAreaElement).focus();
}

function updateSelection() {
  const sel = window.getSelection();
  const range = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
  if (!sel || sel.isCollapsed || !range) {
    selectionState.value = null;
    return;
  }
  const text = sel.toString().trim();
  const container = conversationRef.value?.$el as HTMLElement | undefined;
  if (!text || !container || !container.contains(range.commonAncestorContainer)) {
    selectionState.value = null;
    return;
  }
  const rect = range.getBoundingClientRect();
  selectionState.value = {
    text,
    top: rect.top - 44,
    left: rect.left + rect.width / 2,
  };
}

function onSelectionChange() {
  if (selectionRaf) return;
  selectionRaf = requestAnimationFrame(() => {
    selectionRaf = 0;
    updateSelection();
  });
}

/**
 * 选区工具条动作：只派发事件，不代为发送。
 * 由消费方在 `selection-action` 中决定如何处置，避免"组件自动发送 + 父级再发送"造成重复消息。
 * `edit` 例外地回填输入框并聚焦（纯 UI 便利，不产生消息）。
 */
function onSelectionAction(action: "ask" | "edit" | "explain") {
  const text = selectionState.value?.text ?? "";
  if (action === "edit") {
    inputValue.value = text;
    focusInputEl();
  }
  emit("selection-action", action, text);
  selectionState.value = null;
  window.getSelection()?.removeAllRanges();
}

// ⌘K / ⌘↵ / Esc 快捷键体系（I9）
useChatKeymap({
  focusInput: focusInputEl,
  send: () => handleSend(inputValue.value, attachedFiles.value),
  escape: () => {
    selectionState.value = null;
    window.getSelection()?.removeAllRanges();
  },
});

onMounted(() => document.addEventListener("selectionchange", onSelectionChange));
onUnmounted(() => {
  document.removeEventListener("selectionchange", onSelectionChange);
  if (selectionRaf) cancelAnimationFrame(selectionRaf);
});

// Computed
const classes = computed(
  () => `${ns.b()} ${ns.m(props.size)} ${props.layout === "workspace" ? ns.m("workspace") : ""}`,
);

const sidebarStyle = computed(() => {
  const width =
    typeof props.sidebarWidth === "number" ? `${props.sidebarWidth}px` : props.sidebarWidth;
  return { width };
});

const allMessages = computed(() => {
  const msgs = [...props.messages];
  if (props.streaming && (props.streamingContent || props.streamingReason)) {
    const last = msgs[msgs.length - 1];
    // 流式中最后一条 assistant 的内容/推理由 streamingContent/streamingReason
    // 单向承载（useChat 会同步累积），若直接在末尾追加占位会与真实消息重复渲染。
    // 因此就地转换为占位消息（id 固定为 'streaming' 以命中流式渲染分支）。
    if (last && last.role === "assistant") {
      msgs[msgs.length - 1] = {
        ...last,
        id: "streaming",
        content: props.streamingContent,
        reasoning: props.streamingReason,
      };
    } else {
      msgs.push({
        id: "streaming",
        role: "assistant",
        content: props.streamingContent,
        reasoning: props.streamingReason,
      });
    }
  }
  return msgs;
});

const displayPlaceholder = computed(() => props.placeholder || t("chatPage.inputPlaceholder"));

// 用户头像兜底：取用户名首字母
const userInitial = computed(() => {
  const name = props.userInfo?.name || "";
  return name.charAt(0).toUpperCase();
});

// Watchers
// followScroll 是流式热路径：streamingContent / streamingReason 每个 token 都变，
// nextTick 里读 scrollHeight 会强制回流。rAF 合帧 + 去重：同一帧的多次触发只做一次。
let followFrame: number | null = null;
function followScroll() {
  if (followFrame !== null) return;
  followFrame = requestAnimationFrame(() => {
    followFrame = null;
    nextTick(() => {
      conversationRef.value?.followIfAtBottom();
    });
  });
}

// 仅关注「消息条数」与「最后一条 id」：新消息/删除消息触发跟随，
// 避免流式输出时对全量 id 序列做 O(n) 拼接。
watch(() => {
  const list = allMessages.value;
  return list.length ? `${list.length}:${list[list.length - 1]!.id}` : "0";
}, followScroll);
// 流式内容增量（id 不变、条数不变）单独监听
watch(() => props.streamingContent, followScroll);
// 流式推理增量同样需要跟随，否则展开推理期间停留在旧位置
watch(() => props.streamingReason, followScroll);

// Methods
function handleSend(message: string, files: File[]) {
  if (props.disabled || props.streaming) return;
  emit("send", message, files);
  inputValue.value = "";
  attachedFiles.value = [];
}

function handleNewConversation() {
  emit("new-conversation");
}

function handleWelcomeSelect(text: string) {
  handleSend(text, []);
}

function handleSelectConversation(id: string) {
  emit("select-conversation", id);
}

function handleDeleteConversation(id: string) {
  emit("delete-conversation", id);
}

function handleRegenerate(messageId: string) {
  emit("regenerate", messageId);
}

function handleStop() {
  emit("stop");
}

/* ── R13 多模态分片与消息状态 ── */

/** 消息的图片分片 */
function imagePartsOf(msg: Message) {
  return getMessageImageParts(msg.content);
}

/** 消息的文件分片 */
function filePartsOf(msg: Message) {
  return getMessageFileParts(msg.content);
}

/** 消息生命周期状态（缺省时按 error 推导） */
function statusOf(msg: Message) {
  return getMessageStatus(msg);
}

/** 消息正文文本（分片内容的投影） */
function textOf(msg: Message) {
  return getMessageText(msg.content);
}

/* ── R14 工具调用与审批 ── */

/** 消息内的工具调用链（无则为空数组，模板里据此决定是否渲染容器） */
function toolCallsOf(msg: Message): AiToolCall[] {
  return msg.toolCalls ?? [];
}

/**
 * 该工具调用是否正处于「等待用户审批」。
 *
 * 必须同时满足「消息挂起点指向它」与「自身仍是 approval 态」：
 * 上游若只发了 `requiresApproval` 却没给 `id`，`useChat` 无法回灌决议，
 * 此时不该在 UI 上露出无效的批准 / 拒绝按钮。
 */
function isApprovalPending(msg: Message, tool: AiToolCall): boolean {
  return tool.status === "approval" && !!msg.interrupt && msg.interrupt.toolCallId === tool.id;
}

/**
 * `AiToolCall.output` 是 `unknown`（后端返回什么都有可能），
 * 收敛到 YdToolCall 能渲染的形态：字符串原样，对象透传，其余 String 化。
 */
function toolOutputOf(tool: AiToolCall): Record<string, unknown> | string | undefined {
  const output = tool.output;
  if (output === undefined || output === null) return undefined;
  if (typeof output === "string") return output;
  if (typeof output === "object") return output as Record<string, unknown>;
  return String(output);
}

/**
 * 只对真正挂起的工具调用派发事件，避免消费方收到 `toolCallId === undefined`
 * 的无效事件（那会让 `useChat().approve()` 静默什么都不做）。
 */
function handleToolApprove(msg: Message, tool: AiToolCall) {
  if (!isApprovalPending(msg, tool) || !tool.id) return;
  emit("approve", msg.id, tool.id);
}

function handleToolReject(msg: Message, tool: AiToolCall) {
  if (!isApprovalPending(msg, tool) || !tool.id) return;
  emit("reject", msg.id, tool.id);
}

/* ── R15 多版本回答 ── */

/** 消息的版本总数（无 `versions` 时视为 1，即不渲染切换器） */
function versionCountOf(msg: Message) {
  return getMessageVersionCount(msg);
}

/** 消息当前活动版本下标（越界 / 非数一律夹取） */
function activeVersionOf(msg: Message) {
  return getActiveVersionIndex(msg);
}

/** 取某条消息的根节点，供滚动锚定使用 */
function messageEl(id: string): HTMLElement | null {
  const root = rootRef.value;
  if (!root) return null;
  const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id;
  return root.querySelector<HTMLElement>(`[data-message-id="${escaped}"]`);
}

/**
 * 切换消息版本（R15）并**保持视口锚点**。
 *
 * 直接 `emit` 让消费方改数据的话，浏览器只会保住 `scrollTop` 不变：
 * 一旦被切的那条消息**上方**高度发生变化（多轮对话里很常见），
 * 整个视口就被推移，用户读到的位置会跳走。
 * 这里先量锚点 `top`、改完再按位移校正 `scrollTop`，把这条消息钉在原地。
 */
async function handleSwitchVersion(msg: Message, index: number) {
  if (props.streaming) return;
  const switchNow = () => emit("switch-version", msg.id, index);
  const conversation = conversationRef.value;
  // ⚠️ 不要写成 `await conversationRef.value?.preserveScroll(anchor, switchNow)`：
  // 一旦消费方替换 / stub 掉 YdConversation（没有该方法），可选链会短路，
  // 回调永不执行 —— 表现为「点了切换但什么都没发生」，且完全静默。
  if (!conversation?.preserveScroll) {
    switchNow();
    return;
  }
  await conversation.preserveScroll(messageEl(msg.id), switchNow);
}

/**
 * size prop 已收敛为 ComponentSize 联合类型，此处仅做默认值兜底，
 * 供 YdAttachmentPreview / YdToolCall 等强类型子组件复用。
 */
const childSize = computed<ComponentSize>(() => props.size ?? "medium");

// I3 用户消息内联编辑 / 分支
const editingId = ref<string | null>(null);
const editDraft = ref("");

function startEdit(msg: Message) {
  editingId.value = msg.id;
  // content 可能是分片数组（多模态），编辑态只取文本投影
  editDraft.value = getMessageText(msg.content);
}

function commitEdit(id: string) {
  emit("edit-message-commit", id, editDraft.value);
  editingId.value = null;
  editDraft.value = "";
}

function cancelEdit() {
  editingId.value = null;
  editDraft.value = "";
}

// 消息多选 / 批量删除 / 导出
const selectMode = ref(false);
const selectedIds = ref<string[]>([]);
const selectedCount = computed(() => selectedIds.value.length);
const allSelected = computed(
  () => allMessages.value.length > 0 && selectedIds.value.length === allMessages.value.length,
);

function toggleSelectMode() {
  selectMode.value = !selectMode.value;
  if (!selectMode.value) selectedIds.value = [];
}

function toggleSelect(id: string) {
  const idx = selectedIds.value.indexOf(id);
  if (idx >= 0) selectedIds.value.splice(idx, 1);
  else selectedIds.value.push(id);
}

function isSelected(id: string): boolean {
  return selectedIds.value.includes(id);
}

function toggleSelectAll() {
  selectedIds.value = allSelected.value ? [] : allMessages.value.map((m) => m.id);
}

function deleteSelected() {
  if (selectedIds.value.length === 0) return;
  emit("delete-messages", [...selectedIds.value]);
  selectedIds.value = [];
}

/** 导出所选消息为 JSON / Markdown 文本 */
function serializeSelected(format: "json" | "markdown"): string {
  const picked = allMessages.value.filter((m) => selectedIds.value.includes(m.id));
  if (format === "json") {
    return JSON.stringify(
      picked.map((m) => ({ role: m.role, content: getMessageText(m.content) })),
      null,
      2,
    );
  }
  return picked
    .map((m) => `## ${m.role === "user" ? "User" : "Assistant"}\n\n${getMessageText(m.content)}`)
    .join("\n\n");
}

function exportSelected(format: "json" | "markdown") {
  if (selectedIds.value.length === 0) return;
  emit("export-messages", format, serializeSelected(format));
}

// I4 回到底部浮钮可见性
const isAtBottom = ref(true);
function handleConversationScroll() {
  isAtBottom.value = conversationRef.value?.getIsAtBottom() ?? true;
  virtual.onScroll();
}

// 长对话虚拟滚动（性能）：消息数超过阈值时窗口化渲染
//
// ⚠️⚠️ `keys` 必须「身份稳定」：只在 id 序列**真的变化**时才产出新数组。
//
// 朴素写法 `computed(() => allMessages.value.map((m) => m.id))` 会在**任意**
// 消息字段变化时（含流式 token 只改最后一条的正文）重建整个数组 —— 因为
// `map` 每次返回新数组，而 `useChatScrollVirtual` 的 `prefix` 前缀和通过
// `heightAt(i) → keys.value[i]` 间接依赖 `keys`，于是 **每个 token 都全量重算
// O(n) 前缀和**，一次 n 条的流式输出累计 O(n²)。
//
// 修法：把 id 序列拼成字符串做结构比较，只有拼接结果不同才返回新数组。
// 流式追加/修改正文时 id 序列不变 → 返回同一个数组引用 → `prefix` 不失效。
const messageKeys = computed(() => allMessages.value.map((m) => m.id).join("\u0000"));
let cachedKeys: string[] = [];
let cachedKeysSignature = "";
const stableMessageKeys = computed(() => {
  // 只依赖 messageKeys（它自己依赖 allMessages）：签名不变就不换引用。
  const signature = messageKeys.value;
  if (signature !== cachedKeysSignature) {
    cachedKeysSignature = signature;
    cachedKeys = signature === "" ? [] : signature.split("\u0000");
  }
  return cachedKeys;
});
const virtual = useChatScrollVirtual({
  count: computed(() => allMessages.value.length),
  keys: stableMessageKeys,
  container: computed(() => (conversationRef.value?.$el as HTMLElement) ?? null),
});
const useVirtualEnabled = computed(
  () =>
    (props.virtualThreshold ?? 0) > 0 && allMessages.value.length > (props.virtualThreshold ?? 0),
);
const renderMessages = computed(() =>
  useVirtualEnabled.value
    ? allMessages.value.slice(virtual.startIndex.value, virtual.endIndex.value + 1)
    : allMessages.value,
);
// R9 消息行入场动画：按 id 一次性标记；虚拟滚动窗口外重挂载不重播（防滚动闪烁）
//
// ⚠️ 这里**必须**是「显式副作用 + 响应式 ref」，不能写成 computed。
//
// 历史实现把标记写进 computed 的求值过程（`if (!set.has(id)) { set.add(id); ... }`），
// 也就是「读一下这个 computed 就改了状态」。computed 被 Vue 缓存、只在依赖失效时重算，
// 于是**求值时机决定了返回值**：
//   - SSR 首次求值 → 全部消息都算「新入场」（拿到 --enter）
//   - 客户端 hydration 再次求值 → 集合已被上一轮填满 → 返回空集（没有 --enter）
// 两端类名不一致 → `Hydration class mismatch on .yd-chat-page__message`。
//
// 现在改成只管**比较**、把写入放进 watch 的 effect 里：求值纯函数，时机不再影响结果。
// `enteredMessageIds` 只在 watch 里推进，读的时候永远看到稳定值。
//
// ⚠️ 每轮都要**整体替换**（而不是「有新增才更新」）：`--enter` 是一次性标记，
// 第二轮没有新行时必须清空，否则旧标记会一直留在 DOM 上（用例
// 「同 id 重渲染不重播入场」钉的就是这条）。
const enteredMessageIds = new Set<string>();
const enteringMessageIds = ref<Set<string>>(new Set());
watch(
  renderMessages,
  (messages) => {
    const fresh = new Set<string>();
    for (const msg of messages) {
      if (!enteredMessageIds.has(msg.id)) {
        enteredMessageIds.add(msg.id);
        fresh.add(msg.id);
      }
    }
    enteringMessageIds.value = fresh;
  },
  { immediate: true },
);
const listStyle = computed(() =>
  useVirtualEnabled.value
    ? { paddingTop: `${virtual.topPad.value}px`, paddingBottom: `${virtual.bottomPad.value}px` }
    : {},
);
function onItemRef(el: unknown, index: number) {
  if (useVirtualEnabled.value) {
    virtual.bindItem(virtual.startIndex.value + index, el as HTMLElement | null);
  }
}

// 启用虚拟滚动时启动 ResizeObserver 动态测量（内容变化自动更新高度缓存）
watch(useVirtualEnabled, (enabled) => {
  if (enabled) {
    virtual.startObserving((i) => {
      const container = conversationRef.value?.$el as HTMLElement | undefined;
      return container?.querySelector<HTMLElement>(`[data-yd-virtual-index="${i}"]`) ?? null;
    });
  } else {
    virtual.stopObserving();
  }
});

// 切换会话时记忆 / 恢复滚动位置
watch(
  () => props.currentConversationId,
  (next, prev) => {
    if (prev) virtual.savePosition(prev);
    nextTick(() => {
      if (next) virtual.restorePosition(next);
    });
  },
);

function scrollToBottom() {
  conversationRef.value?.scrollToBottom();
}

// 初始/切换会话时定位到底部，展示最新消息
onMounted(() => {
  nextTick(() => {
    conversationRef.value?.scrollToBottom();
  });
});

defineExpose({ scrollToBottom });
</script>

<template>
  <div ref="rootRef" :class="classes">
    <!-- Header -->
    <header :class="ns.e('header')">
      <div :class="ns.e('header-left')">
        <button
          v-if="showSidebar"
          type="button"
          :class="ns.e('menu-btn')"
          :aria-label="t('chatPage.toggleSidebar')"
          @click="$emit('toggle-sidebar')"
        >
          <YdIcon name="menu" :size="18" />
        </button>
        <h1 :class="ns.e('title')">{{ title }}</h1>
      </div>

      <div :class="ns.e('header-actions')">
        <button
          v-if="allMessages.length > 0"
          type="button"
          :class="cn(ns.e('header-btn'), { [ns.is('active')]: selectMode })"
          :aria-label="t('chatPage.selectMode')"
          :title="selectMode ? t('chatPage.exitSelectMode') : t('chatPage.selectMode')"
          :aria-pressed="selectMode"
          @click="toggleSelectMode"
        >
          <YdIcon name="list-checks" :size="16" />
        </button>
      </div>

      <!-- 头部右侧扩展区：可由消费者插入模型选择 / 用户菜单等 -->
      <div v-if="$slots['header-right']" :class="ns.e('header-right')">
        <slot name="header-right" />
      </div>
    </header>

    <!-- Main Content -->
    <div :class="ns.e('main')">
      <!-- Sidebar -->
      <aside v-if="showSidebar" :class="ns.e('sidebar')" :style="sidebarStyle">
        <!-- R10：会话列表改用 YdConversationSidebar（消灭手写列表重复）；底部用户区经 footer 插槽保留 -->
        <YdConversationSidebar
          :class="ns.e('conversations')"
          :conversations="conversations"
          :current-conversation-id="currentConversationId"
          :new-chat-label="t('chatPage.newChat')"
          @select="handleSelectConversation"
          @new-conversation="handleNewConversation"
          @delete="handleDeleteConversation"
        />

        <!-- 侧栏底部用户区 -->
        <div :class="ns.e('sidebar-footer')">
          <div :class="ns.e('user-area')">
            <div :class="ns.e('user-avatar')">
              <img v-if="userInfo.avatar" :src="userInfo.avatar" alt="" />
              <span v-else :class="ns.e('user-avatar-fallback')">{{ userInitial }}</span>
            </div>
            <div :class="ns.e('user-info')">
              <div :class="ns.e('user-name')">{{ userInfo.name || t("chatPage.anonymous") }}</div>
            </div>
            <div :class="ns.e('user-actions')">
              <button
                type="button"
                :class="ns.e('user-btn')"
                :aria-label="t('chatPage.settings')"
                :title="t('chatPage.settings')"
                @click="$emit('settings')"
              >
                <YdIcon name="settings" :size="16" />
              </button>
              <button
                type="button"
                :class="ns.e('user-btn')"
                :aria-label="t('chatPage.logout')"
                :title="t('chatPage.logout')"
                @click="$emit('logout')"
              >
                <YdIcon name="logout" :size="18" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      <!-- Chat Area -->
      <main :class="ns.e('content')">
        <!-- Messages -->
        <!--
          消息列表是本页**唯一**的读屏播报源（`YdConversation` 自带 role="log" +
          aria-relevant="additions"）。

          ⚠️ 这里原本是 `:aria-live="streaming ? 'off' : 'polite'"`，靠「流式期关掉、
          结束后打开」来防刷屏 —— 但**切换 aria-live 的取值并不会播报已有内容**，
          播报只在区域生效**之后**发生的变化上触发，所以那句本意是想在结束时播报一次、
          实际什么都没播。

          现在改用 `aria-busy`：流式期为 true（辅助技术会等更新结束再整体播报），
          结束时翻回 false，正好是「结束后播报一次」。`aria-live` 保持 polite，
          新消息照常播报。
        -->
        <YdConversation
          ref="conversationRef"
          :class="ns.e('messages')"
          :hide-scroll-button="true"
          :aria-busy="streaming"
          @scroll="handleConversationScroll"
        >
          <!-- Welcome Screen (可由 #welcome 插槽完全接管，:select 用于触发发送) -->
          <slot
            v-if="$slots.welcome && allMessages.length === 0"
            name="welcome"
            :select="handleWelcomeSelect"
          />
          <YdChatWelcome
            v-else-if="allMessages.length === 0"
            :title="t('chatPage.welcomeTitle')"
            :description="t('chatPage.welcomeDesc')"
            :suggestions="[
              t('chatPage.suggestion1'),
              t('chatPage.suggestion2'),
              t('chatPage.suggestion3'),
            ]"
            @select="handleWelcomeSelect"
          />

          <!-- Message List -->
          <template v-else>
            <!-- 自定义消息渲染：消费者可通过 #message 完全接管单条消息的行布局与内容 -->
            <!-- 批量操作栏 -->
            <div v-if="selectMode" :class="ns.e('select-bar')">
              <label :class="ns.e('select-all')">
                <input type="checkbox" :checked="allSelected" @change="toggleSelectAll" />
                <span>{{ t("chatPage.selectAll") }}</span>
              </label>
              <span :class="ns.e('select-count')">
                {{ t("chatPage.selectedCount", { count: selectedCount }) }}
              </span>
              <div :class="ns.e('select-actions')">
                <YdButton
                  size="small"
                  :disabled="selectedCount === 0"
                  @click="exportSelected('markdown')"
                >
                  {{ t("chatPage.exportMarkdown") }}
                </YdButton>
                <YdButton
                  size="small"
                  :disabled="selectedCount === 0"
                  @click="exportSelected('json')"
                >
                  {{ t("chatPage.exportJson") }}
                </YdButton>
                <YdButton
                  size="small"
                  variant="error"
                  :disabled="selectedCount === 0"
                  @click="deleteSelected"
                >
                  {{ t("chatPage.deleteSelected") }}
                </YdButton>
              </div>
            </div>

            <div :class="ns.e('list')" :style="listStyle">
              <template v-for="(msg, index) in renderMessages" :key="msg.id">
                <slot v-if="$slots.message" name="message" :message="msg" :index="index" />
                <div
                  v-else
                  :ref="(el) => onItemRef(el, index)"
                  :data-message-id="msg.id"
                  :class="[
                    ns.e('message'),
                    ns.em('message', msg.role),
                    {
                      [ns.is('selected')]: selectMode && isSelected(msg.id),
                      [ns.em('message', 'enter')]: enteringMessageIds.has(msg.id),
                    },
                  ]"
                >
                  <!-- 多选复选框 -->
                  <label v-if="selectMode" :class="ns.e('select-box')">
                    <input
                      type="checkbox"
                      :checked="isSelected(msg.id)"
                      :aria-label="
                        t('chatPage.selectMessage', {
                          preview: getMessageText(msg.content).slice(0, 60),
                        })
                      "
                      @change="toggleSelect(msg.id)"
                    />
                  </label>

                  <!-- R10：头像 + 气泡统一由 YdChatBubble 承载（compact 变体对齐会话流视觉）
                       show-timestamp/show-name 关闭；头像仍为 sparkles 图标（角色由 --role 修饰类驱动） -->
                  <YdChatBubble
                    :role="msg.role"
                    variant="compact"
                    :show-avatar="msg.role === 'assistant'"
                    :avatar-size="32"
                    :show-timestamp="false"
                    :show-name="false"
                    :class="ns.e('message-content')"
                  >
                    <!-- Reasoning Display -->
                    <YdReasoning
                      v-if="showReasoning && msg.reasoning"
                      :content="msg.reasoning"
                      :collapsible="true"
                      :streaming="streaming && msg.id === 'streaming'"
                      :label="t('chatPage.thinkingLabel')"
                    />

                    <!-- 内联编辑态（I3，仅用户消息） -->
                    <template v-if="editingId === msg.id">
                      <textarea
                        :class="ns.e('edit-input')"
                        v-model="editDraft"
                        :aria-label="t('chatPage.editMessage')"
                        @keydown.enter.exact.prevent="commitEdit(msg.id)"
                      />
                      <div :class="ns.e('edit-actions')">
                        <YdButton size="small" @click="commitEdit(msg.id)">
                          {{ t("chatPage.sendBranch") }}
                        </YdButton>
                        <YdButton
                          size="small"
                          variant="text"
                          :class="ns.e('edit-cancel')"
                          @click="cancelEdit"
                        >
                          {{ t("chatPage.cancelEdit") }}
                        </YdButton>
                      </div>
                    </template>

                    <!-- 只读态 -->
                    <template v-else>
                      <!-- R10 细粒度插槽：允许只替换气泡正文，保留外层行结构/头像/多选 -->
                      <slot
                        v-if="$slots['message-content']"
                        name="message-content"
                        :message="msg"
                        :index="index"
                      />
                      <template v-else>
                        <!-- R14 工具调用与审批：挂在正文之上。
                             审批卡必须显眼——若排在长正文之后，用户很可能根本看不到确认入口。
                             复用 YdToolCall 自带的 approval 态 UI（盾牌图标 + 批准/拒绝按钮），
                             挂起时默认展开，否则按钮藏在折叠区里等于没有。 -->
                        <div v-if="toolCallsOf(msg).length" :class="ns.e('tool-calls')">
                          <div v-if="msg.interrupt" :class="ns.e('approval-hint')" role="status">
                            <YdIcon name="shield" :size="14" />
                            <span>{{ t("chatPage.approvalRequired") }}</span>
                          </div>
                          <YdToolCall
                            v-for="(tool, toolIndex) in toolCallsOf(msg)"
                            :key="tool.id ?? `tool-${toolIndex}`"
                            :tool-name="tool.name"
                            :status="tool.status ?? 'pending'"
                            :index="toolIndex + 1"
                            :subtitle="
                              isApprovalPending(msg, tool) ? (tool.approvalReason ?? '') : ''
                            "
                            :input="tool.arguments"
                            :output="toolOutputOf(tool)"
                            :error="tool.error ?? ''"
                            :size="childSize"
                            :default-expanded="isApprovalPending(msg, tool)"
                            @approve="handleToolApprove(msg, tool)"
                            @reject="handleToolReject(msg, tool)"
                          />
                        </div>

                        <!-- R13 多模态：图片分片（正文之上） -->
                        <div v-if="imagePartsOf(msg).length" :class="ns.e('media')">
                          <img
                            v-for="(image, imageIndex) in imagePartsOf(msg)"
                            :key="`image-${imageIndex}`"
                            :class="ns.e('media-image')"
                            :src="image.url"
                            :alt="image.alt || image.name || t('chatPage.imageAlt')"
                            loading="lazy"
                            decoding="async"
                          />
                        </div>

                        <!-- R13 多模态：文件分片（正文之下，复用 YdAttachmentPreview card 变体） -->
                        <div v-if="filePartsOf(msg).length" :class="ns.e('attachments')">
                          <YdAttachmentPreview
                            v-for="(file, fileIndex) in filePartsOf(msg)"
                            :key="`file-${fileIndex}`"
                            variant="card"
                            :name="file.name"
                            :url="file.url"
                            :file-size="file.size"
                            :type="file.mimeType"
                            :size="childSize"
                            :removable="false"
                          />
                        </div>

                        <template v-if="msg.id === 'streaming' && streaming">
                          <YdStreamingMarkdown :content="textOf(msg)" :streaming="true" />
                          <span :class="ns.e('streaming-cursor')" aria-hidden="true"></span>
                        </template>
                        <YdMarkdown
                          v-else
                          :model-value="textOf(msg)"
                          :editable="false"
                          :show-toolbar="false"
                        />

                        <!-- R13 状态 UI：失败可原地重试 / 已中止标记 -->
                        <div v-if="statusOf(msg) === 'error'" :class="ns.e('error')" role="alert">
                          <YdIcon name="error-circle" :size="14" />
                          <span :class="ns.e('error-text')">
                            {{ msg.error || t("chatPage.errorFallback") }}
                          </span>
                          <YdButton
                            size="small"
                            :class="ns.e('error-retry')"
                            @click="$emit('retry', msg.id)"
                          >
                            {{ t("chatPage.retry") }}
                          </YdButton>
                        </div>
                        <div v-else-if="statusOf(msg) === 'aborted'" :class="ns.e('aborted')">
                          <YdIcon name="alert-circle" :size="14" />
                          <span>{{ t("chatPage.aborted") }}</span>
                        </div>
                      </template>
                    </template>

                    <!-- R10 细粒度插槽：允许只替换操作区，保留正文渲染 -->
                    <template #actions>
                      <slot
                        v-if="$slots['message-actions']"
                        name="message-actions"
                        :message="msg"
                        :index="index"
                        :regenerate="() => handleRegenerate(msg.id)"
                        :edit="() => $emit('edit-message', msg.id)"
                        :start-edit="() => startEdit(msg)"
                        :version-count="versionCountOf(msg)"
                        :version-index="activeVersionOf(msg)"
                        :switch-version="(i: number) => handleSwitchVersion(msg, i)"
                      />
                      <template v-else>
                        <!-- Message Actions -->
                        <YdMessageActions
                          v-if="msg.role === 'assistant'"
                          :content="textOf(msg)"
                          :show-edit="true"
                          :version-count="versionCountOf(msg)"
                          :version-index="activeVersionOf(msg)"
                          :versions-disabled="streaming"
                          @copy="() => {}"
                          @regenerate="handleRegenerate(msg.id)"
                          @edit="$emit('edit-message', msg.id)"
                          @version-change="(i) => handleSwitchVersion(msg, i)"
                        />
                        <!-- R15：用户消息同样可能有多版本（编辑重发形成分支树），
                             但用户消息不走 YdMessageActions（没有复制 / 重新生成），
                             这里给一个同款 `< 2/3 >` 紧凑切换器。 -->
                        <template v-else-if="versionCountOf(msg) > 1">
                          <button
                            type="button"
                            :class="ns.e('version-nav')"
                            :disabled="streaming || activeVersionOf(msg) <= 0"
                            :aria-label="t('messageActions.previousVersion')"
                            @click="handleSwitchVersion(msg, activeVersionOf(msg) - 1)"
                          >
                            <YdIcon name="chevron-left" :size="14" />
                          </button>
                          <span :class="ns.e('version-count')" aria-live="polite">
                            {{ activeVersionOf(msg) + 1 }}/{{ versionCountOf(msg) }}
                          </span>
                          <button
                            type="button"
                            :class="ns.e('version-nav')"
                            :disabled="streaming || activeVersionOf(msg) >= versionCountOf(msg) - 1"
                            :aria-label="t('messageActions.nextVersion')"
                            @click="handleSwitchVersion(msg, activeVersionOf(msg) + 1)"
                          >
                            <YdIcon name="chevron-right" :size="14" />
                          </button>
                        </template>
                        <button
                          v-if="msg.role === 'user'"
                          type="button"
                          :class="ns.e('edit-trigger')"
                          :title="t('chatPage.editMessage')"
                          @click="startEdit(msg)"
                        >
                          <YdIcon name="edit" :size="14" />
                        </button>
                      </template>
                    </template>
                  </YdChatBubble>
                </div>
              </template>
            </div>
          </template>

          <!-- Streaming Indicator -->
          <div v-if="streaming && !streamingContent" :class="ns.e('loading')">
            <YdAiLoader
              variant="dots"
              :text="t('chatPage.thinking')"
              :aria-label="t('chatPage.thinking')"
            />
          </div>
        </YdConversation>

        <!-- 回到底部浮钮（I4）：仅当用户离开底部时浮现 -->
        <Transition name="yd-chat-fade">
          <button
            v-show="!isAtBottom"
            type="button"
            :class="ns.e('scroll-fab')"
            :aria-label="t('chatPage.backToBottom')"
            @click="scrollToBottom"
          >
            <YdIcon name="chevronDown" :size="20" />
          </button>
        </Transition>

        <!-- 选区浮动工具条（I1）：固定在视口，避免被消息区 overflow 裁剪 -->
        <Teleport to="body">
          <div
            v-if="selectionState"
            :class="ns.e('selection-toolbar')"
            :style="{ top: `${selectionState.top}px`, left: `${selectionState.left}px` }"
            role="toolbar"
            :aria-label="t('chatPage.selectionActions')"
          >
            <button
              type="button"
              :class="ns.e('selection-btn')"
              :title="t('chatPage.selectionAsk')"
              @click="onSelectionAction('ask')"
            >
              <YdIcon name="message-circle" :size="14" />
              <span>{{ t("chatPage.selectionAsk") }}</span>
            </button>
            <button
              type="button"
              :class="ns.e('selection-btn')"
              :title="t('chatPage.selectionEdit')"
              @click="onSelectionAction('edit')"
            >
              <YdIcon name="edit" :size="14" />
              <span>{{ t("chatPage.selectionEdit") }}</span>
            </button>
            <button
              type="button"
              :class="ns.e('selection-btn')"
              :title="t('chatPage.selectionExplain')"
              @click="onSelectionAction('explain')"
            >
              <YdIcon name="sparkles" :size="14" />
              <span>{{ t("chatPage.selectionExplain") }}</span>
            </button>
          </div>
        </Teleport>

        <!-- Composer：大输入框，底部工具行（模型 / 权限 / 用量）一体化 -->
        <div :class="ns.e('composer')">
          <YdPromptInput
            v-model="inputValue"
            v-model:files="attachedFiles"
            :placeholder="displayPlaceholder"
            :disabled="disabled"
            :streaming="streaming"
            :allow-attachments="!streaming"
            @submit="handleSend"
            @stop="handleStop"
          >
            <template #toolbar>
              <div v-if="showModelSelector" :class="ns.e('toolbar-left')">
                <YdModelSelector
                  :model-value="model"
                  :options="models.map((m) => ({ label: m, value: m }))"
                  size="small"
                  @update:model-value="$emit('select-model', $event)"
                />
              </div>

              <div :class="ns.e('toolbar-right')">
                <button
                  type="button"
                  :class="ns.e('toolbar-btn')"
                  :aria-label="t('chatPage.permissions')"
                  :title="t('chatPage.permissions')"
                  @click="$emit('permissions')"
                >
                  <YdIcon name="shield" :size="16" />
                  <span>{{ t("chatPage.permissions") }}</span>
                </button>
                <button
                  type="button"
                  :class="ns.e('toolbar-btn')"
                  :aria-label="t('chatPage.usage')"
                  :title="t('chatPage.usage')"
                  @click="$emit('usage')"
                >
                  <YdIcon name="bar-chart" :size="16" />
                  <span>{{ t("chatPage.usage") }}</span>
                </button>
              </div>
            </template>
          </YdPromptInput>

          <div :class="ns.e('composer-hint')">
            <span>{{ t("chatPage.inputHint") }}</span>
            <span :class="ns.e('keymap-hint')">{{ t("chatPage.keymapHint") }}</span>
          </div>
        </div>
      </main>

      <!-- Workspace panel (双栏工作区)：右侧渲染 Artifact / 预览 -->
      <aside v-if="layout === 'workspace'" :class="ns.e('workspace')">
        <slot name="workspace" />
      </aside>
    </div>
  </div>
</template>
