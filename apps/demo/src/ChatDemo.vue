<template>
  <div class="chat-demo" :data-theme="theme">
    <YdChatPage
      title="AI Chat"
      :model="selectedModel"
      :models="availableModels"
      :show-model-selector="true"
      show-sidebar
      :sidebar-width="260"
      :conversations="conversations"
      :current-conversation-id="currentChatId"
      :messages="currentChat?.messages || []"
      :streaming="isLoading"
      :streaming-content="streamingContent"
      :streaming-reason="streamingReason"
      :user-info="{ name: 'User', avatar: '' }"
      :show-reasoning="true"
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
    >
      <!-- 头部右侧：主题切换 + 用户菜单（替代原先手写 header） -->
      <template #header-right>
        <button
          class="theme-toggle"
          :title="`当前主题: ${theme}`"
          :aria-label="`切换主题，当前: ${theme}`"
          @click="toggleTheme"
        >
          <span v-if="theme === 'light'">🌙</span>
          <span v-else>☀️</span>
        </button>
        <div class="user-menu" @click="showUserMenu = !showUserMenu">
          <YdAvatar :size="32">
            <span>U</span>
          </YdAvatar>
          <span class="user-name">User</span>
          <YdIcon name="chevronDown" :size="16" />
        </div>
        <div v-if="showUserMenu" class="user-dropdown">
          <div class="user-dropdown-item" @click="handleSettings">
            <YdIcon name="user" :size="16" />个人中心
          </div>
          <div class="user-dropdown-item" @click="handleSettings">
            <YdIcon name="settings" :size="16" />设置
          </div>
          <div class="user-dropdown-divider"></div>
          <div class="user-dropdown-item user-dropdown-item--danger" @click="handleLogout">
            <YdIcon name="logout" :size="16" />退出登录
          </div>
        </div>
      </template>

      <!-- 欢迎区：由 #welcome 插槽接管，保留 Agent 工作流演示 -->
      <template #welcome="{ select }">
        <div class="welcome-screen">
          <div class="welcome-icon">
            <YdIcon name="sparkles" :size="56" />
          </div>
          <h2 class="welcome-title">你好，我是 AI 助手</h2>
          <p class="welcome-desc">我可以帮助你回答问题、撰写内容、编写代码等。</p>
          <YdSuggestion
            :suggestions="welcomeSuggestions"
            @select="(item) => select(item.text)"
          />
          <div class="workflow-demo">
            <h3 class="demo-title">Agent 工作流示例</h3>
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
            <div class="ai-chips">
              <YdKnowledgeChip label="产品知识库" :context-usage="35" />
              <YdKnowledgeChip label="企业文档库" :context-usage="72" tone="warning" />
            </div>
            <YdAgentWorkflow :steps="demoWorkflowSteps" :collapsible="true" />
          </div>
        </div>
      </template>

      <!-- 消息区：复用库内 YdChatMessage 渲染富消息（推理 / 正文 / 代码块 / 来源 / 工具调用 / 反馈） -->
      <!-- #message 插槽给到的是 ChatPage 内部消息类型；此处按 YdChatMessage 的 prop 契约做一次收窄 -->
      <template #message="{ message }">
        <YdChatMessage
          :role="toChatMessageRole(message.role)"
          :content="toMessageText(message.content)"
          :reasoning="message.reasoning"
          :sources="message.sources"
          :tool-calls="toChatMessageToolCalls(message.toolCalls)"
          :streaming="message.id === 'streaming'"
          :show-avatar="true"
          :show-timestamp="true"
        />
      </template>
    </YdChatPage>

    <!-- 浮动停止按钮 -->
    <Transition name="fade">
      <div v-if="isLoading" class="floating-stop">
        <YdStopButton label="停止生成" @stop="cancelStream" />
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import {
  YdChatPage,
  YdChatMessage,
  YdIcon,
  YdAvatar,
  YdSuggestion,
  YdStopButton,
  YdAgentWorkflow,
  YdAgentStatusBar,
  YdKnowledgeChip,
  type WorkflowStep,
  type ChatMessageToolCall,
} from "../../../src";
// 类型：barrel 未透出 SuggestionItem，按 demo 既有约定走深路径
import type { SuggestionItem } from "../../../src/components/base/suggestion/suggestion.vue";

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

// Conversation state
interface Source {
  title: string;
  url: string;
}
interface ToolCall {
  id: string;
  name: string;
  status: "pending" | "running" | "success" | "error" | "approval";
  input?: unknown;
  output?: unknown;
  duration?: number;
}
interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  reasoningLabel?: string;
  code?: string;
  language?: string;
  sources?: Source[];
  toolCalls?: ToolCall[];
  timestamp?: Date;
}
interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
}

let uid = 0;
function nextId(): string {
  return `m${++uid}`;
}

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
        timestamp: new Date("2024-01-15 10:00:00"),
      },
      {
        id: nextId(),
        role: "assistant",
        content: "学习 Vue 3 可以按照以下步骤进行：",
        reasoning: "用户想要学习 Vue 3，我应该提供一个系统的学习路径...",
        reasoningLabel: "思考中",
        timestamp: new Date("2024-01-15 10:00:01"),
        sources: [
          { title: "Vue 3 官方文档", url: "https://vuejs.org" },
          { title: "Vue 3 教程", url: "https://vue3js.cn" },
        ],
      },
    ],
  },
  {
    id: "2",
    title: "Python 爬虫示例",
    createdAt: new Date("2024-01-14"),
    messages: [
      {
        id: nextId(),
        role: "user",
        content: "给我一个 Python 爬虫示例",
        timestamp: new Date("2024-01-14 15:00:00"),
      },
      {
        id: nextId(),
        role: "assistant",
        content: "这是一个简单的 Python 爬虫示例：",
        code: `import requests
from bs4 import BeautifulSoup

url = "https://example.com"
response = requests.get(url)
soup = BeautifulSoup(response.text, 'html.parser')

# 提取所有标题
titles = soup.find_all('h1')
for title in titles:
    print(title.text)`,
        language: "python",
        timestamp: new Date("2024-01-14 15:00:01"),
      },
    ],
  },
  {
    id: "3",
    title: "JavaScript 数组方法",
    createdAt: new Date("2024-01-13"),
    messages: [
      {
        id: nextId(),
        role: "user",
        content: "JavaScript 数组有哪些常用方法？",
        timestamp: new Date("2024-01-13 09:00:00"),
      },
      {
        id: nextId(),
        role: "assistant",
        content:
          "JavaScript 数组常用方法包括：\n\n- `map()` - 映射\n- `filter()` - 过滤\n- `reduce()` - 归约\n- `forEach()` - 遍历\n- `find()` - 查找",
        timestamp: new Date("2024-01-13 09:00:01"),
      },
    ],
  },
]);

// ChatPage 的 currentConversationId 是 string | undefined，不用 null
const currentChatId = ref<string | undefined>(undefined);
const isLoading = ref(false);
const streamingContent = ref("");
const streamingReason = ref("");
const streamCancelled = ref(false);

const currentChat = computed(() => conversations.value.find((c) => c.id === currentChatId.value));

const welcomeSuggestions: SuggestionItem[] = [
  { text: "如何学习 Vue 3？", value: "如何学习 Vue 3？" },
  { text: "用 Python 写一个爬虫", value: "用 Python 写一个爬虫" },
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
/**
 * #message 插槽收到的消息来自 ChatPage 内部类型，与 YdChatMessage 的 prop 契约不完全重合，
 * 这里集中做收窄转换，避免在模板里散落 as 断言。
 */
function toChatMessageRole(role: string): "user" | "assistant" | "system" {
  return role === "user" || role === "assistant" || role === "system" ? role : "assistant";
}
function toMessageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === "object" && "text" in part
          ? String((part as { text?: unknown }).text ?? "")
          : "",
      )
      .join("");
  }
  return "";
}
const TOOL_CALL_STATUSES = ["pending", "running", "success", "error", "approval"] as const;
type SafeToolCallStatus = (typeof TOOL_CALL_STATUSES)[number];

function toToolCallStatus(status: unknown): SafeToolCallStatus | undefined {
  return TOOL_CALL_STATUSES.find((s) => s === status);
}

function toChatMessageToolCalls(toolCalls: unknown): ChatMessageToolCall[] | undefined {
  if (!Array.isArray(toolCalls)) return undefined;
  return toolCalls.map((tc) => {
    const call = (tc ?? {}) as Record<string, unknown>;
    return {
      name: String(call.name ?? ""),
      status: toToolCallStatus(call.status),
      input: call.input as Record<string, unknown> | string | undefined,
    };
  });
}

function createNewChat() {
  const chat: Conversation = {
    id: Date.now().toString(),
    title: "新对话",
    createdAt: new Date(),
    messages: [],
  };
  conversations.value.unshift(chat);
  currentChatId.value = chat.id;
}

function selectChat(id: string) {
  currentChatId.value = id;
  showUserMenu.value = false;
}

function deleteChat(id: string) {
  const index = conversations.value.findIndex((c) => c.id === id);
  if (index > -1) {
    conversations.value.splice(index, 1);
    if (currentChatId.value === id) {
      currentChatId.value = conversations.value[0]?.id;
    }
  }
}

function ensureChat() {
  if (!currentChatId.value) createNewChat();
  const chat = currentChat.value;
  return chat || null;
}

function handleSend(message: string, _files: File[] = []) {
  if (!message.trim() || isLoading.value) return;

  const chat = ensureChat();
  if (!chat) return;

  // 追加用户消息
  chat.messages.push({ id: nextId(), role: "user", content: message, timestamp: new Date() });

  // 首条消息更新会话标题
  const userCount = chat.messages.filter((m) => m.role === "user").length;
  if (userCount === 1) {
    chat.title = message.slice(0, 20) + (message.length > 20 ? "..." : "");
  }

  // 开始模拟流式回复
  isLoading.value = true;
  streamingContent.value = "";
  streamingReason.value = "";
  streamCancelled.value = false;

  const responseText =
    "这是一个**模拟的 AI 回复**。我是来自 `yd-admin` 组件库的 AI 助手，可以使用我们新开发的 AI 组件来构建智能对话界面。\n\n- 流式输出\n- 代码高亮\n- 引用来源\n\n```js\nconsole.log('hello yd-admin');\n```";

  void (async () => {
    for (let i = 0; i <= responseText.length; i++) {
      await new Promise((resolve) => setTimeout(resolve, 30));
      if (streamCancelled.value) break;
      streamingContent.value = responseText.slice(0, i);
    }

    if (!streamCancelled.value) {
      chat.messages.push({
        id: nextId(),
        role: "assistant",
        content: responseText,
        reasoning: "用户提出一个问题，我通过检索上下文并组织结构化回答来满足需求。",
        reasoningLabel: "思考中",
        timestamp: new Date(),
        sources: [{ title: "yd-admin 组件库", url: "https://example.com/yd-admin" }],
      });
    }

    isLoading.value = false;
    streamingContent.value = "";
    streamingReason.value = "";
  })();
}

function cancelStream() {
  streamCancelled.value = true;
  isLoading.value = false;
  streamingContent.value = "";
}

// Demo: 停止 agent 运行（示例中仅演示交互）
function stopAgent() {
  console.log("Agent execution stopped");
}

function handlePermissions() {
  console.log("open permissions");
}
function handleUsage() {
  console.log("open usage");
}
function handleSettings() {
  showUserMenu.value = false;
  console.log("open settings");
}
function handleLogout() {
  showUserMenu.value = false;
  console.log("logout");
}

// 多选：批量删除所选消息
function handleDeleteMessages(ids: string[]) {
  const chat = currentChat.value;
  if (!chat) return;
  const set = new Set(ids);
  chat.messages = chat.messages.filter((m) => !set.has(m.id));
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
</script>

<style scoped>
.chat-demo {
  position: relative;
  height: 100vh;
}

.chat-demo .yd-chat-page {
  height: 100%;
}

/* 头部主题切换按钮 */
.theme-toggle {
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

.theme-toggle:hover {
  background: var(--yd-color-bg-tertiary, #f0f0f0);
}

/* 头部用户菜单 */
.user-menu {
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

.user-menu:hover {
  background: var(--yd-color-bg-tertiary, #f0f0f0);
}

.user-name {
  font-size: 14px;
}

.user-dropdown {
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

.user-dropdown-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  font-size: 14px;
  color: var(--yd-color-text-primary, #333);
  cursor: pointer;
  transition: background 150ms;
}

.user-dropdown-item:hover {
  background: var(--yd-color-bg-tertiary, #f5f5f5);
}

.user-dropdown-item--danger {
  color: var(--yd-color-error-500, #ef4444);
}

.user-dropdown-divider {
  height: 1px;
  background: var(--yd-color-border, #e5e5e5);
  margin: 4px 0;
}

/* 欢迎区 */
.welcome-screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px;
}

.welcome-icon {
  color: var(--yd-color-primary, #3b82f6);
  margin-bottom: 20px;
}

.welcome-title {
  font-size: 24px;
  font-weight: 600;
  color: var(--yd-color-text-primary, #333);
  margin: 0 0 8px;
}

.welcome-desc {
  font-size: 14px;
  color: var(--yd-color-text-secondary, #666);
  margin: 0 0 28px;
}

/* Workflow Demo */
.workflow-demo {
  margin-top: 40px;
  padding: 24px;
  background: var(--yd-color-bg-secondary, #fff);
  border-radius: 12px;
  border: 1px solid var(--yd-color-border-light, #e8e8e8);
  max-width: 600px;
  width: 100%;
}

.demo-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--yd-color-text-primary, #333);
  margin: 0 0 16px;
  text-align: center;
}

.workflow-demo .yd-agent-status-bar {
  margin-bottom: 12px;
}

.ai-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}

/* 浮动停止按钮 */
.floating-stop {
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
