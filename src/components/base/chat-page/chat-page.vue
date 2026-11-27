<script setup lang="ts">
import "./chat-page.css";
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useChatKeymap } from "../../../composables/use-chat-keymap";
import { useChatScrollVirtual } from "../../../composables/use-chat-scroll-virtual";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { cn } from "../../../utils/core";
import type { ComponentSize } from "../../../types";
import type { AiChatMessage } from "../../../composables/use-chat";
import {
  getActiveVersionIndex,
  getMessageText,
  getMessageVersionCount,
} from "../../../composables/use-chat";

defineOptions({ name: "YdChatPage" });

const ns = useNamespace("yd-chat-page");
const { t } = useI18nSafe();

import YdButton from "../button/button.vue";
import YdIcon from "../icon/icon.vue";
import YdChatMessage from "../chat-message/chat-message.vue";
import YdModelSelector from "../model-selector/model-selector.vue";
import YdConversation from "../conversation/conversation.vue";
import YdPromptInput from "../prompt-input/prompt-input.vue";
import YdChatWelcome from "../chat-welcome/chat-welcome.vue";
import YdMessageActions from "../message-actions/message-actions.vue";
import YdAiLoader from "../ai-loader/ai-loader.vue";
import YdConversationSidebar from "../conversation-sidebar/conversation-sidebar.vue";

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
    /**
     * 是否在消息下方渲染 token 用量（`message.usage.total`）。
     *
     * 默认关闭：`useChat` 的 `token` 增量会为每条 assistant 消息写入 `usage`，
     * 逐条挂计数会把正文淹没。需要时（如成本敏感场景）显式开启。
     */
    showUsage?: boolean;
  }>(),
  {
    size: undefined,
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
    showUsage: false,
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
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const models = computed<string[]>(() => props.models ?? []);
const messages = computed<Message[]>(() => props.messages ?? []);
const conversations = computed<Conversation[]>(() => props.conversations ?? []);
const userInfo = computed<{ name: string; avatar: string }>(
  () => props.userInfo ?? { name: "", avatar: "" },
);

onMounted(() => document.addEventListener("selectionchange", onSelectionChange));
onUnmounted(() => {
  document.removeEventListener("selectionchange", onSelectionChange);
  if (selectionRaf) cancelAnimationFrame(selectionRaf);
});

// Computed
const classes = computed(
  () =>
    `${ns.b()} ${ns.m(childSize.value)} ${props.layout === "workspace" ? ns.m("workspace") : ""}`,
);

const sidebarStyle = computed(() => {
  const raw = props.sidebarWidth;
  /**
   * ⚠️ 数字分支必须校验有限性（第九十一轮）：`sidebarWidth: NaN` 会渲染成
   * `style="width: NaNpx"`，而 Vue 是走 `setAttribute("style", …)`（不是 CSSOM
   * 的 `style.width = …`，后者会直接拒绝非法值），实测 computed width 变成空串 ——
   * 侧边栏丢失宽度，在 `flex: none` 下按内容收缩，整个 workspace 布局塌陷。
   * 非法值回落默认 280；`string` 分支原样透传（`"50%"` / `"min(280px, 30vw)"`
   * 这类合法 CSS 无法在 JS 侧判定，交给浏览器）。
   */
  if (typeof raw === "number") {
    return { width: Number.isFinite(raw) ? `${raw}px` : "280px" };
  }
  return { width: raw };
});

const allMessages = computed(() => {
  const msgs = [...messages.value];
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

/**
 * 「思考中」加载指示器是否显示。
 *
 * 条件是「正在流式」且**还没有任何可见正文**：要么还没有 assistant 消息，
 * 要么末条 assistant 的正文 / 推理都是空的。这样两种用法都正确：
 * - 老用法（`streamingContent` prop 承载）：内容一到就收起；
 * - 接 `useChat`（内容直接写进消息）：同样在首个 token 到达时收起。
 */
const showStreamingIndicator = computed(() => {
  if (!props.streaming) return false;
  const list = allMessages.value;
  const last = list[list.length - 1];
  if (!last || last.role !== "assistant") return true;
  return !getMessageText(last.content).trim() && !last.reasoning?.trim();
});

// 用户头像兜底：取用户名首字母
const userInitial = computed(() => {
  const name = userInfo.value?.name || "";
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

/* ── R13/R14 消息渲染辅助 ──
 *
 * ⚠️ 多模态分片 / 状态推导 / 工具调用与审批的渲染**已整体下沉到 YdChatMessage**
 * （P2：单一富消息实现）。这里只剩页面自身还要用的两个投影函数：
 *   - `textOf`：批量导出（Markdown/JSON）需要正文文本；
 *   - `versionCountOf` / `activeVersionOf`：版本切换器是**页面级操作**，
 *     渲染在 `#actions` 插槽里，因此仍由页面读取。
 * 删掉的那批（`imagePartsOf` / `filePartsOf` / `statusOf` / `toolCallsOf` /
 * `isApprovalPending` / `toolOutputOf` / `handleToolApprove` / `handleToolReject`）
 * 与 `YdChatMessage` 内的实现逐字重复，是两份实现漂移的温床。
 */

/** 消息正文文本（分片内容的投影） */
function textOf(msg: Message) {
  return getMessageText(msg.content);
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
 * 供 `YdChatMessage`（其内部再传给气泡 / 工具调用 / 附件卡）复用。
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

/**
 * ⚠️ 编辑框是 `<textarea>`：中文/日文/韩文输入法用 Enter 确认候选词时，
 * 浏览器派发的 keydown 依然带 `key === "Enter"`。旧写法直接 `commitEdit`，
 * 结果是「输入 `nihao`，按 Enter 选词 → 消息被提交成半截拼音并退出编辑态」。
 * `isComposing` 是标准判定；`keyCode === 229` 兜底个别旧版 IME / 浏览器。
 */
function handleEditEnter(event: KeyboardEvent, id: string) {
  if (event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  commitEdit(id);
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
//
// ⚠️ 必须 `immediate: true`：恢复的历史会话挂载时 `messages` 就已经超过
// `virtualThreshold`（默认 200），`useVirtualEnabled` 首次求值即为 true，
// 不带 immediate 的 watch 只在**变化时**触发 —— 观察器永远不创建，流式输出 /
// 图片加载导致的行高变化全部量不到，虚拟窗口按挂载时的过期高度计算。
// 与 `use-table-virtual.ts` 的容器 watch 同口径（那里也带 immediate 并注明理由）。
// `startObserving` 只存 resolver + `new ResizeObserver`，不读 DOM，setup 期调用安全。
watch(
  useVirtualEnabled,
  (enabled) => {
    if (enabled) {
      virtual.startObserving((i) => {
        const container = conversationRef.value?.$el as HTMLElement | undefined;
        return container?.querySelector<HTMLElement>(`[data-yd-virtual-index="${i}"]`) ?? null;
      });
    } else {
      virtual.stopObserving();
    }
  },
  { immediate: true },
);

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
          type="button"
          v-if="allMessages.length > 0"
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
                <input
                  type="checkbox"
                  :checked="allSelected"
                  :indeterminate="selectedCount > 0 && !allSelected"
                  @change="toggleSelectAll"
                />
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
                <!--
                  行容器**必须无条件渲染**：它承载虚拟滚动测量点（`onItemRef`）、
                  滚动锚定定位（`data-message-id`）、选中态与入场动画。

                  ⚠️ 历史写法是 `<slot v-if="$slots.message">` 与 `<div v-else>` 互斥，
                  于是**一旦用 `#message` 接管渲染**，上面四项全部静默失效：
                    - `virtual.bindItem` 不再被调用 → 高度全按 120px 估算，窗口算错；
                    - `data-yd-virtual-index` 由 `bindItem` 写入，缺失 → ResizeObserver
                      的 resolver 全部返回 null，动态测量彻底停摆；
                    - `data-message-id` 缺失 → `messageEl()` 恒 null → 切版本时
                      `preserveScroll` 空转，视口跳走；
                    - `is-selected` / `--enter` 缺失 → 多选高亮与入场动画消失。
                  现在插槽只接管**行内内容**，行容器始终是组件自有的。
                -->
                <div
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
                  <!-- 自定义消息渲染：接管行内内容；`selected` / `selectable` 供自绘选中 UI -->
                  <slot
                    v-if="$slots.message"
                    name="message"
                    :message="msg"
                    :index="index"
                    :selected="isSelected(msg.id)"
                    :selectable="selectMode"
                  />
                  <template v-else>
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

                    <!--
                      R10/P2：单条消息的渲染整体交给 YdChatMessage（唯一富消息实现）。
                      chat-page 只负责**行容器**（虚拟滚动测量点 / 滚动锚定 / 选中态 /
                      入场动画）与**页面级操作**（多选、内联编辑、版本切换、编辑入口），
                      后者经 #actions 插槽注入。
                    -->
                    <YdChatMessage
                      :message="msg"
                      :streaming="streaming && msg.id === 'streaming'"
                      :show-reasoning="showReasoning"
                      :show-usage="showUsage"
                      variant="compact"
                      :size="childSize"
                      :show-avatar="msg.role === 'assistant'"
                      :avatar-size="32"
                      :show-timestamp="false"
                      :show-name="false"
                      :class="ns.e('message-content')"
                      @retry="$emit('retry', $event)"
                      @approve="(id, toolCallId) => $emit('approve', id, toolCallId)"
                      @reject="(id, toolCallId) => $emit('reject', id, toolCallId)"
                    >
                      <!-- 内联编辑态（I3）：只替换正文，保留工具 / 图片 / 文件 / 状态条 -->
                      <template v-if="editingId === msg.id" #content>
                        <textarea
                          :class="ns.e('edit-input')"
                          v-model="editDraft"
                          :aria-label="t('chatPage.editMessage')"
                          @keydown.enter.exact="handleEditEnter($event, msg.id)"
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

                      <!-- R10 细粒度插槽：整体接管正文区，保留气泡外壳与操作区 -->
                      <template v-else-if="$slots['message-content']" #body>
                        <slot name="message-content" :message="msg" :index="index" />
                      </template>

                      <!-- R10 细粒度插槽：操作区 -->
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
                              :disabled="
                                streaming || activeVersionOf(msg) >= versionCountOf(msg) - 1
                              "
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
                    </YdChatMessage>
                  </template>
                </div>
              </template>
            </div>
          </template>

          <!--
            Streaming Indicator（「思考中」三点加载）。

            ⚠️ 判据是「流式中**且还没有任何可见正文**」，不是「`streamingContent` 为空」。
            后者只在「流式内容由 `streamingContent` prop 单向承载」的老用法下成立；
            接 `useChat` 时内容直接写进消息本身（`useChat` 会同步累积到末条
            assistant 消息），`streamingContent` 恒为空 —— 用旧判据会让加载指示器
            在整个流式期间一直显示，压在真实正文上方。
          -->
          <div v-if="showStreamingIndicator" :class="ns.e('loading')">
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
