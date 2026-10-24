<template>
  <div class="ai-demo">
    <section class="ai-demo-block">
      <h4 class="ai-demo-title">Artifacts 生成式画布</h4>
      <YdArtifactsPanel :artifacts="artifacts" />
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">ThoughtChain 思维链</h4>
      <YdThoughtChain :items="thoughts" title="推理过程" />
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">Mermaid 图表</h4>
      <YdMermaid code="graph TD; A[需求] --> B[方案]; B --> C[实现]" />
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">FileManager 文件管理器</h4>
      <YdFileManager :data="files" style="height: 280px" />
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">GenerativeUI 工具可交互 UI</h4>
      <YdGenerativeUi :calls="toolCalls" />
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">InlineCitation 行内引用</h4>
      <p style="line-height: 2">
        根据最新研究
        <YdInlineCitation
          :index="citations[0].index"
          :title="citations[0].title"
          :summary="citations[0].summary"
          :url="citations[0].url"
        />
        与构建工具对比
        <YdInlineCitation
          :index="citations[1].index"
          :title="citations[1].title"
          :summary="citations[1].summary"
          :url="citations[1].url"
        />
        ，可以得出明确的结论（悬停或聚焦可预览来源卡片）。
      </p>
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">KnowledgeChip 知识库占用</h4>
      <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center">
        <YdKnowledgeChip
          v-for="c in chips"
          :key="c.label"
          :label="c.label"
          :context-usage="c.contextUsage"
          :used-tokens="c.usedTokens"
          :context-length="c.contextLength"
          :tone="c.tone"
          clickable
        />
      </div>
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">AgentStatusBar 智能体执行状态</h4>
      <div style="display: flex; flex-direction: column; gap: 12px">
        <YdAgentStatusBar
          v-for="(s, i) in statusBars"
          :key="i"
          :status="s.status"
          :title="s.title"
          :status-label="s.statusLabel"
          :progress="s.progress"
          :current-step="s.currentStep"
          :total-steps="s.totalSteps"
          :duration="s.duration"
          :tokens="s.tokens"
        />
      </div>
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">ConversationSidebar 会话侧边栏</h4>
      <YdConversationSidebar
        :conversations="conversations"
        :current-conversation-id="activeConversation"
        show-timestamp
        style="
          max-width: 280px;
          border: 1px solid var(--yd-border-color, #eee);
          border-radius: 8px;
          padding: 8px;
        "
        @select="activeConversation = $event"
      />
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">Mention @ 提及</h4>
      <YdMention
        v-model="mentionValue"
        :options="mentionOptions"
        placeholder="输入 @ 提及成员"
        style="max-width: 320px"
      />
      <p style="color: var(--yd-text-secondary); font-size: 12px">当前值：{{ mentionValue }}</p>
    </section>

    <section class="ai-demo-block">
      <h4 class="ai-demo-title">VoiceInput 语音输入</h4>
      <YdVoiceInput :transcribe="true" />
      <p style="color: var(--yd-text-secondary); font-size: 12px">
        点击麦克风开始录音（需浏览器麦克风权限；不支持时自动降级为纯语音条）。
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import {
  YdArtifactsPanel,
  YdThoughtChain,
  YdMermaid,
  YdFileManager,
  YdGenerativeUi,
  YdInlineCitation,
  YdKnowledgeChip,
  YdAgentStatusBar,
  YdConversationSidebar,
  YdMention,
  YdVoiceInput,
} from "yd-admin";
import { ref } from "vue";
import type { ArtifactItem } from "../../../src/components/data-display/artifact/types";
import type { ThoughtNode } from "../../../src/components/base/thought-chain/types";
import type { FileItem } from "../../../src/components/base/file-manager/types";
import type { AiToolCall } from "../../../src/composables/use-chat";
import type { ConversationSidebarItem } from "../../../src/components/base/conversation-sidebar/conversation-sidebar.vue";
import type { MentionOption } from "../../../src/components/base/mention/types";
import type { StepStatus } from "../../../src/components/base/agent-workflow/types";

const artifacts: ArtifactItem[] = [
  {
    id: "a1",
    title: "Counter.vue",
    type: "code",
    language: "vue",
    content:
      '\u003cscript setup>\nconst n = ref(0)\n\u003c/script>\n<template><button @click="n++">{{ n }}</button></template>',
  },
  {
    id: "m1",
    title: "README",
    type: "markdown",
    content: "# 示例\n\n这是一个 **Artifact** 文档。",
  },
  {
    id: "h1",
    title: "Preview",
    type: "html",
    content: "<h1 style='padding:16px'>HTML 沙箱预览</h1>",
  },
];

const thoughts: ThoughtNode[] = [
  {
    id: "1",
    title: "分析需求",
    status: "success",
    children: [
      { id: "1-1", title: "拆解任务", status: "running" },
      { id: "1-2", title: "检索资料", status: "pending" },
    ],
  },
  { id: "2", title: "生成代码", status: "error" },
];

const files: FileItem[] = [
  {
    id: "f1",
    name: "src",
    type: "folder",
    children: [
      { id: "f1-1", name: "index.ts", type: "file", size: 120 },
      { id: "f1-2", name: "app.vue", type: "file", size: 340 },
    ],
  },
  { id: "f2", name: "readme.md", type: "file", size: 80 },
];

const toolCalls: AiToolCall[] = [
  { name: "search", arguments: { q: "vue" }, status: "success", output: "3 results" },
  {
    name: "unknown-tool",
    arguments: { a: 1 },
    status: "running",
  },
];

// —— 以下为新增的「扩展 AI 组件」演示数据 ——
const citations = [
  { index: 1, title: "Vue 官方文档", summary: "组合式 API 与响应式系统", url: "https://vuejs.org" },
  { index: 2, title: "Vite 文档", summary: "下一代前端构建工具", url: "https://vitejs.dev" },
] as const;

const chips: Array<{
  label: string;
  contextUsage?: number;
  usedTokens?: number;
  contextLength?: number;
  tone?: "default" | "accent" | "success" | "warning";
}> = [
  { label: "通用知识库", contextUsage: 42 },
  { label: "代码仓库", usedTokens: 38000, contextLength: 128 },
  { label: "论文库", tone: "success", contextUsage: 12 },
  { label: "私有文档", tone: "warning", contextUsage: 86 },
];

const statusBars: Array<{
  status: StepStatus;
  title: string;
  statusLabel?: string;
  progress?: number;
  currentStep?: number;
  totalSteps?: number;
  duration?: number;
  tokens?: number;
}> = [
  {
    status: "running",
    title: "正在分析需求",
    progress: 60,
    currentStep: 2,
    totalSteps: 4,
    duration: 3200,
    tokens: 2560,
  },
  {
    status: "success",
    title: "生成完成",
    currentStep: 4,
    totalSteps: 4,
    duration: 8600,
    tokens: 5120,
  },
  { status: "error", title: "执行失败", statusLabel: "已重试", duration: 1200, tokens: 128 },
];

const conversations: ConversationSidebarItem[] = [
  { id: "c1", title: "周五的站会纪要", updatedAt: Date.now() - 1000 * 60 * 3 },
  { id: "c2", title: "Q4 增长方案", updatedAt: Date.now() - 1000 * 60 * 60 * 2 },
  { id: "c3", title: "API 设计评审", updatedAt: Date.now() - 1000 * 60 * 60 * 24 },
];
const activeConversation = ref("c1");

const mentionValue = ref("");
const mentionOptions: MentionOption[] = [
  { value: "alice", label: "Alice（产品）" },
  { value: "bob", label: "Bob（研发）" },
  { value: "carol", label: "Carol（设计）" },
];
</script>

<style scoped>
.ai-demo {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-lg);
}

.ai-demo-block {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-md);
}

.ai-demo-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--yd-text-default);
}
</style>
