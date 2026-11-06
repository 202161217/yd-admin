<template>
  <div class="yd-pg-chat" :data-theme="theme">
    <YdChatPage
      title="AI Chat"
      :model="selectedModel"
      :models="availableModels"
      :show-model-selector="true"
      show-sidebar
      :sidebar-width="260"
      :conversations="conversations"
      :current-conversation-id="currentChatId"
      :messages="messages"
      :streaming="isStreaming"
      :user-info="{ name: 'User', avatar: '' }"
      :show-reasoning="true"
      show-usage
      @send="handleSend"
      @select-conversation="selectChat"
      @new-conversation="createNewChat"
      @delete-conversation="deleteChat"
      @select-model="(m: string) => (selectedModel = m)"
      @stop="cancelStream"
      @permissions="handlePermissions"
      @usage="handleUsage"
      @settings="handleSettings"
      @logout="handleLogout"
      @delete-messages="handleDeleteMessages"
      @export-messages="handleExportMessages"
      @retry="handleRetry"
      @approve="handleApprove"
      @reject="handleReject"
      @switch-version="handleSwitchVersion"
      @edit-message-commit="handleEditCommit"
      @regenerate="(id: string) => chat.regenerate(id)"
    >
      <!-- 头部右侧：主题切换 + 用户菜单（替代原先手写 header） -->
      <template #header-right>
        <button
          class="yd-pg-chat__theme-toggle"
          :title="`当前主题: ${theme}`"
          :aria-label="`切换主题，当前: ${theme}`"
          @click="toggleTheme"
        >
          <span v-if="theme === 'light'">🌙</span>
          <span v-else>☀️</span>
        </button>
        <div class="yd-pg-chat__user-menu" @click="showUserMenu = !showUserMenu">
          <YdAvatar :size="32">
            <span>U</span>
          </YdAvatar>
          <span class="yd-pg-chat__user-name">User</span>
          <YdIcon name="chevronDown" :size="16" />
        </div>
        <div v-if="showUserMenu" class="yd-pg-chat__user-dropdown">
          <div class="yd-pg-chat__user-dropdown-item" @click="handleSettings">
            <YdIcon name="user" :size="16" />个人中心
          </div>
          <div class="yd-pg-chat__user-dropdown-item" @click="handleSettings">
            <YdIcon name="settings" :size="16" />设置
          </div>
          <div class="yd-pg-chat__user-dropdown-divider"></div>
          <div
            class="yd-pg-chat__user-dropdown-item yd-pg-chat__user-dropdown-item--danger"
            @click="handleLogout"
          >
            <YdIcon name="logout" :size="16" />退出登录
          </div>
        </div>
      </template>

      <!-- 欢迎区：由 #welcome 插槽接管，保留 Agent 工作流演示 -->
      <template #welcome="{ select }">
        <div class="yd-pg-chat__welcome-screen">
          <div class="yd-pg-chat__welcome-icon">
            <YdIcon name="sparkles" :size="56" />
          </div>
          <h2 class="yd-pg-chat__welcome-title">你好，我是 AI 助手</h2>
          <p class="yd-pg-chat__welcome-desc">我可以帮助你回答问题、撰写内容、编写代码等。</p>
          <YdSuggestion
            :suggestions="welcomeSuggestions"
            @select="(item: SuggestionItem) => select(item.text)"
          />
          <div class="yd-pg-chat__workflow-demo">
            <h3 class="yd-pg-chat__demo-title">Agent 工作流示例</h3>
            <YdAgentStatusBar
              status="running"
              title="正在执行多步任务"
              :current-step="3"
              :total-steps="4"
              :progress="75"
              :duration="4500"
              :tokens="850"
              show-stop
              @stop="stopAgent"
            />
            <div class="yd-pg-chat__ai-chips">
              <YdKnowledgeChip label="产品知识库" :context-usage="35" />
              <YdKnowledgeChip label="企业文档库" :context-usage="72" tone="warning" />
            </div>
            <YdAgentWorkflow :steps="demoWorkflowSteps" :collapsible="true" />
          </div>
        </div>
      </template>

      <!--
        消息区：用 #message 插槽演示「自定义消息渲染」。`YdChatMessage` 直接吃
        `AiChatMessage`（P1 起单一契约），无需任何字段收窄 —— ChatPage 的 messages
        元素本身就是 AiChatMessage。行容器仍由 ChatPage 提供，插槽只接管行内内容。
      -->
      <template #message="{ message }">
        <YdChatMessage
          :message="message"
          :streaming="message.status === 'streaming'"
          :show-timestamp="true"
          show-usage
          @retry="handleRetry"
          @approve="handleApprove"
          @reject="handleReject"
        />
      </template>
    </YdChatPage>

    <!-- 浮动停止按钮 -->
    <Transition name="fade">
      <div v-if="isStreaming" class="yd-pg-chat__floating-stop">
        <YdStopButton label="停止生成" @stop="cancelStream" />
      </div>
    </Transition>
  </div>
</template>
<script setup lang="ts">
import { ref, computed, watch } from "vue";
import {
  useChat,
  toAiFileItems,
  type AiChatMessage,
  type AiMessagePart,
  type AiChatStreamChunk,
  type AiChatStreamRequest,
  type WorkflowStep,
  type SuggestionItem,
} from "yd-admin";

// Theme
const theme = ref<"light" | "dark">("light");
function toggleTheme() {
  theme.value = theme.value === "light" ? "dark" : "light";
}

// Model
const selectedModel = ref("gpt-4");
const availableModels = ["gpt-4", "gpt-4o-mini", "deepseek-v3"];

// User Menu
const showUserMenu = ref(false);

/**
 * 会话（demo 自有概念，不属于组件库 API）。
 *
 * `useChat` 只管**当前会话**的消息列表；切换会话时把该会话的消息灌进去。
 * 这样 `useChat` 不必知道「多会话」这层业务语义。
 */
interface Conversation {
  id: string;
  title: string;
  messages: AiChatMessage[];
  createdAt: Date;
}

let uid = 0;
function nextId(): string {
  return `m${++uid}`;
}

/** 被 mock 成流式输出的固定回复（含代码块） */
const MOCK_REPLY = [
  "这是一个**模拟的 AI 回复**。我是来自 `yd-admin` 组件库的 AI 助手。",
  "",
  "当前演示覆盖三组最近补齐的能力：",
  "",
  "- **多模态**：`content` 为分片数组时，图片渲染在正文之上、文件在正文之下",
  "- **工具审批**：`toolCalls` 带 `requiresApproval` 时挂起，等你在卡片上批准 / 拒绝",
  "- **多版本**：`regenerate` 不删旧回答，而是在同一条消息上追加版本，可来回切换",
  "",
  "```js",
  "console.log('hello yd-admin');",
  "```",
].join("\n");

/**
 * mock 流式请求：把固定回复切成 chunk 吐出。
 *
 * 这里**刻意走 `AiChatStreamChunk` 的完整协议**（text / reasoning / tool_call /
 * sources / token），而不是只吐字符串 —— 只吐字符串的话，`useChat` 的工具调用、
 * 来源、用量三条累积路径在 demo 里永远跑不到。
 *
 * 需要审批的那一轮：吐一个 `requiresApproval` 的 tool_call 后由 `useChat` 挂起；
 * 用户点批准 / 拒绝后，`useChat` 会**再次调用本函数**（`resume` 缺省复用 `request`），
 * 此时消息上已有 `toolCalls`，据 `resumed` 跳过工具调用、继续吐剩余内容。
 */
function createMockRequest(): AiChatStreamRequest {
  return async function* ({ messages, signal }) {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    const userText = typeof lastUser?.content === "string" ? lastUser.content : "";
    const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
    // 审批续跑时 toolCalls 已带决议结果 → 这是第二段流，跳过工具调用
    const resumed = (lastAssistant?.toolCalls?.length ?? 0) > 0;

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, ms);
        signal.addEventListener("abort", () => {
          clearTimeout(timer);
          resolve();
        });
      });

    // 1. 推理增量
    for (const piece of ["用户", "提出了", "一个问题，", "我通过检索上下文", "组织回答。"]) {
      if (signal.aborted) return;
      yield { type: "reasoning", content: piece } as AiChatStreamChunk;
      await sleep(40);
    }

    // 2. 工具调用（仅第一段流；「删除」类问题要求审批）
    if (!resumed) {
      const needsApproval = userText.includes("删除");
      yield {
        type: "tool_call",
        id: `tool-${nextId()}`,
        name: needsApproval ? "deleteFiles" : "searchDocs",
        arguments: needsApproval ? { paths: ["src/old.ts", "src/legacy.ts"] } : { query: userText },
        status: needsApproval ? "approval" : "success",
        requiresApproval: needsApproval,
        approvalReason: needsApproval ? "将删除 2 个文件，此操作不可撤销" : undefined,
      } as AiChatStreamChunk;
      await sleep(60);
    }

    // 3. 正文增量
    for (let i = 0; i < MOCK_REPLY.length; i += 12) {
      if (signal.aborted) return;
      yield { type: "text", content: MOCK_REPLY.slice(i, i + 12) } as AiChatStreamChunk;
      await sleep(25);
    }

    // 4. 引用来源
    yield {
      type: "sources",
      items: [
        { title: "yd-admin 组件库", url: "https://example.com/yd-admin" },
        { title: "useChat 文档", url: "https://example.com/use-chat" },
      ],
    } as AiChatStreamChunk;

    // 5. token 用量
    yield {
      type: "token",
      usage: { input: 128, output: MOCK_REPLY.length, total: 128 + MOCK_REPLY.length },
    } as AiChatStreamChunk;
  };
}

const chat = useChat({ request: createMockRequest() });
const { messages, isStreaming, send, stop, retry, switchVersion, editMessage, approve, reject } =
  chat;

/**
 * 会话列表。前两条预置历史消息，用来演示「历史消息」也能渲染推理 / 来源 / 多模态 /
 * 错误态 —— `useChat` 只负责新消息，历史由消费方经 `setMessages()` 灌入。
 */
const conversations = ref<Conversation[]>([
  {
    id: "1",
    title: "如何学习 Vue 3？",
    createdAt: new Date("2024-01-15"),
    messages: [
      {
        id: nextId(),
        role: "user",
        content: "如何学习 Vue 3？",
        status: "complete",
        createdAt: Date.now(),
      },
      {
        id: nextId(),
        role: "assistant",
        content:
          "学习 Vue 3 可以按以下路径：\n\n1. **组合式 API** —— `setup` + `ref` / `computed`\n2. **响应式原理** —— `Proxy` 与依赖收集\n3. **生态** —— Vue Router / Pinia / Vite\n\n先写一个 TodoList，再读官方文档的「深入响应式系统」一章。",
        status: "complete",
        reasoning: "用户想要系统的学习路径，应该给出可执行的顺序而不是罗列 API。",
        createdAt: Date.now(),
        sources: [
          { title: "Vue 3 官方文档", url: "https://vuejs.org" },
          { title: "Vue 3 教程", url: "https://vue3js.cn" },
        ],
        usage: { input: 42, output: 96, total: 138 },
      },
    ],
  },
  {
    id: "2",
    title: "多模态消息演示",
    createdAt: new Date("2024-01-14"),
    messages: [
      {
        id: nextId(),
        role: "user",
        content: [
          { type: "text", text: "帮我看看这张图和这份规格书" },
          {
            type: "image",
            url: "https://picsum.photos/seed/yd/480/240",
            alt: "示例折线图",
            name: "chart.png",
          },
          {
            type: "file",
            name: "spec.pdf",
            url: "https://example.com/spec.pdf",
            size: 248_320,
            mimeType: "application/pdf",
          },
        ] as AiMessagePart[],
        status: "complete",
        createdAt: Date.now(),
      },
      {
        id: nextId(),
        role: "assistant",
        content: "已收到图片与规格书。图片是一张折线图，规格书共 12 页，主要描述接口约定。",
        status: "complete",
        createdAt: Date.now(),
      },
    ],
  },
  {
    id: "3",
    title: "失败与重试演示",
    createdAt: new Date("2024-01-13"),
    messages: [
      {
        id: nextId(),
        role: "user",
        content: "查询今天的天气",
        status: "complete",
        createdAt: Date.now(),
      },
      {
        id: nextId(),
        role: "assistant",
        content: "",
        status: "error",
        error: "上游服务超时（504），可点击「重试」原地重跑",
        createdAt: Date.now(),
      },
    ],
  },
]);

/**
 * 初始不选中任何会话 → 首屏展示欢迎区（含 Agent 工作流演示）。
 * 预置的三条历史会话在侧栏里，点开即可看到多模态 / 错误重试 / 多版本的样例。
 */
const currentChatId = ref<string | undefined>(undefined);
const currentChat = computed(() => conversations.value.find((c) => c.id === currentChatId.value));

/**
 * 当前会话 ↔ `useChat` 消息列表 同步（**显式**，不用 watcher）。
 *
 * 为什么不用 `watch(currentChatId, ...)`：`setMessages()` 内部先调 `stop()`，
 * 而「首屏发送自动建会话」也会改 `currentChatId` —— 用 watcher 会在 send 刚开始时
 * 把流式状态复位（表现为停止按钮不出现、流被截断）。显式调用把这个时序依赖
 * 变成调用点上的可见顺序：只在**用户切换会话**时灌消息，新建会话不碰 `useChat`。
 */
function loadConversation(id: string | undefined) {
  const target = conversations.value.find((c) => c.id === id);
  chat.setMessages(target ? [...target.messages] : []);
}

/** `useChat` 的消息变化写回当前会话（否则切走再切回会丢） */
watch(
  messages,
  (next) => {
    const target = currentChat.value;
    if (target) target.messages = [...next];
  },
  { deep: true },
);

const welcomeSuggestions: SuggestionItem[] = [
  { text: "如何学习 Vue 3？", value: "如何学习 Vue 3？" },
  { text: "帮我删除两个旧文件", value: "帮我删除两个旧文件" },
  { text: "JavaScript 数组方法有哪些？", value: "JavaScript 数组方法有哪些？" },
  { text: "帮我解释什么是 REST API", value: "帮我解释什么是 REST API" },
];

// Demo workflow steps
const demoWorkflowSteps: WorkflowStep[] = [
  {
    id: "1",
    title: "分析用户意图",
    description: "理解用户问题并制定回答策略",
    status: "success",
    summary: "已识别：Vue 3 学习路径",
    duration: 1200,
    tokens: 150,
  },
  {
    id: "2",
    title: "检索相关知识",
    description: "从知识库中检索相关信息",
    status: "success",
    summary: "检索到 5 条相关结果",
    duration: 800,
    tokens: 200,
    input: { query: "Vue 3 学习路径", topK: 5 },
    output: { sources: ["Vue 3 官方文档", "Vue 3 教程"] },
  },
  {
    id: "3",
    title: "生成回答",
    description: "基于检索结果生成结构化回答",
    status: "running",
    statusLabel: "生成中",
    duration: 2500,
    tokens: 500,
    children: [
      { id: "3-1", title: "生成大纲", status: "success", summary: "3 个章节", duration: 500 },
      { id: "3-2", title: "填充内容", status: "running", duration: 2000 },
    ],
  },
  {
    id: "4",
    title: "并行校验",
    description: "并行执行内容审查与格式检查",
    mode: "parallel",
    status: "pending",
    summary: "等待并行任务",
    children: [
      { id: "4-1", title: "内容审查", status: "pending", mode: "parallel" },
      { id: "4-2", title: "格式检查", status: "pending", mode: "parallel" },
      { id: "4-3", title: "引用校验", status: "pending", mode: "parallel" },
    ],
  },
];

// Methods
function createNewChat() {
  const conversation: Conversation = {
    id: Date.now().toString(),
    title: "新对话",
    createdAt: new Date(),
    messages: [],
  };
  conversations.value.unshift(conversation);
  currentChatId.value = conversation.id;
  // 新会话是空的：显式清空 useChat（不要用 watcher，见 loadConversation 的说明）
  loadConversation(conversation.id);
}

function selectChat(id: string) {
  if (id === currentChatId.value) return;
  currentChatId.value = id;
  loadConversation(id);
  showUserMenu.value = false;
}

function deleteChat(id: string) {
  const index = conversations.value.findIndex((c) => c.id === id);
  if (index > -1) {
    conversations.value.splice(index, 1);
    if (currentChatId.value === id) {
      const next = conversations.value[0]?.id;
      currentChatId.value = next;
      loadConversation(next);
    }
  }
}

/**
 * 发送消息：`YdChatPage` 只派发事件，接线由消费方决定。
 * 附件经 `toAiFileItems` 归一成 `AiFileItem[]`，由 `useChat` 按 mimeType 归入分片。
 */
async function handleSend(message: string, files: File[] = []) {
  if (!message.trim() || isStreaming.value) return;

  if (!currentChat.value) createNewChat();
  const target = currentChat.value;
  if (!target) return;

  // 首条消息更新会话标题
  const userCount = target.messages.filter((m) => m.role === "user").length;
  if (userCount === 0) {
    target.title = message.length > 20 ? `${message.slice(0, 20)}...` : message;
  }

  await send(message, { files: toAiFileItems(files) });
}

/** 停止生成（保留已收到的内容，消息转 `aborted`） */
function cancelStream() {
  stop();
}

/** 重试失败的 assistant 消息（原地重跑，复用同一条消息 id） */
function handleRetry(messageId: string) {
  retry(messageId);
}

/** 切换消息显示版本（R15） */
function handleSwitchVersion(messageId: string, index: number) {
  switchVersion(messageId, index);
}

/** 内联编辑提交：作为新分支发送（R15 单层分支树） */
function handleEditCommit(messageId: string, text: string) {
  editMessage(messageId, text);
}

/** 批准挂起的工具调用（R14） */
function handleApprove(_messageId: string, toolCallId: string) {
  approve(toolCallId);
}

/** 拒绝挂起的工具调用（R14） */
function handleReject(_messageId: string, toolCallId: string) {
  reject(toolCallId, "用户拒绝");
}

// Demo: 停止 agent 运行（示例中仅演示交互）
function stopAgent() {
  console.debug("Agent execution stopped");
}

function handlePermissions() {
  console.debug("open permissions");
}
function handleUsage() {
  console.debug("open usage");
}
function handleSettings() {
  showUserMenu.value = false;
  console.debug("open settings");
}
function handleLogout() {
  showUserMenu.value = false;
  console.debug("logout");
}

// 多选：批量删除所选消息
function handleDeleteMessages(ids: string[]) {
  const target = currentChat.value;
  if (!target) return;
  const set = new Set(ids);
  chat.setMessages(target.messages.filter((m) => !set.has(m.id)));
}

// 多选：导出所选消息为 JSON / Markdown
function handleExportMessages(format: "json" | "markdown", payload: string) {
  const ext = format === "json" ? "json" : "md";
  const blob = new Blob([payload], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `chat-export.${ext}`;
  link.click();
  URL.revokeObjectURL(url);
}

/** 供测试 / 调试访问内部状态 */
defineExpose({ handleSend, cancelStream, chat });
</script>

<style scoped>
.yd-pg-chat {
  position: relative;
  height: 100vh;
}

.yd-pg-chat .yd-chat-page {
  height: 100%;
}

/* 头部主题切换按钮 */
.yd-pg-chat__theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin-right: 4px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--yd-color-text-primary, #333);
  font-size: 16px;
  cursor: pointer;
  transition: background 150ms;
}

.yd-pg-chat__theme-toggle:hover {
  background: var(--yd-color-bg-tertiary, #f0f0f0);
}

/* 头部用户菜单 */
.yd-pg-chat__user-menu {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 150ms;
  color: var(--yd-color-text-primary, #333);
}

.yd-pg-chat__user-menu:hover {
  background: var(--yd-color-bg-tertiary, #f0f0f0);
}

.yd-pg-chat__user-name {
  font-size: 14px;
}

.yd-pg-chat__user-dropdown {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 40px;
  z-index: 100;
  min-width: 180px;
  background: var(--yd-color-bg-secondary, #fff);
  border: 1px solid var(--yd-color-border, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.yd-pg-chat__user-dropdown-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  font-size: 14px;
  color: var(--yd-color-text-primary, #333);
  cursor: pointer;
  transition: background 150ms;
}

.yd-pg-chat__user-dropdown-item:hover {
  background: var(--yd-color-bg-tertiary, #f5f5f5);
}

.yd-pg-chat__user-dropdown-item--danger {
  color: var(--yd-color-error-500, #ef4444);
}

.yd-pg-chat__user-dropdown-divider {
  height: 1px;
  background: var(--yd-color-border, #e5e5e5);
  margin: 4px 0;
}

/* 欢迎区 */
.yd-pg-chat__welcome-screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px;
}

.yd-pg-chat__welcome-icon {
  color: var(--yd-color-primary, #3b82f6);
  margin-bottom: 20px;
}

.yd-pg-chat__welcome-title {
  font-size: 24px;
  font-weight: 600;
  color: var(--yd-color-text-primary, #333);
  margin: 0 0 8px;
}

.yd-pg-chat__welcome-desc {
  font-size: 14px;
  color: var(--yd-color-text-secondary, #666);
  margin: 0 0 28px;
}

/* Workflow Demo */
.yd-pg-chat__workflow-demo {
  margin-top: 40px;
  padding: 24px;
  background: var(--yd-color-bg-secondary, #fff);
  border-radius: 12px;
  border: 1px solid var(--yd-color-border-light, #e8e8e8);
  max-width: 600px;
  width: 100%;
}

.yd-pg-chat__demo-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--yd-color-text-primary, #333);
  margin: 0 0 16px;
  text-align: center;
}

.yd-pg-chat__workflow-demo .yd-agent-status-bar {
  margin-bottom: 12px;
}

.yd-pg-chat__ai-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}

/* 浮动停止按钮 */
.yd-pg-chat__floating-stop {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  z-index: 20;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  border-radius: var(--yd-radius-md, 8px);
}

.fade-enter-active,
.fade-leave-active {
  transition:
    opacity 150ms ease,
    transform 150ms ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(6px);
}
</style>
