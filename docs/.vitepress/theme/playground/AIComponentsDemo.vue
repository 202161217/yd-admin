<template>
  <div class="yd-pg-ai-demo">
    <p class="yd-pg-ai-demo-intro">
      一次完整的 Agent 对话旅程：欢迎 → 推理与流式回答 → 工具调用与审批 → 产物画布 →
      用量结算。每个区段都是可独立使用的组件，串起来即 AI 应用骨架。
    </p>

    <!-- ① 会话入口：侧栏 + 欢迎屏 -->
    <section class="yd-pg-ai-demo-block">
      <h4 class="yd-pg-ai-demo-title">① 会话入口 · ConversationSidebar + ChatWelcome</h4>
      <div class="yd-pg-ai-demo-row">
        <YdConversationSidebar
          :conversations="conversations"
          :current-conversation-id="activeConversation"
          show-timestamp
          class="yd-pg-ai-demo-sidebar"
          @select="activeConversation = $event"
        />
        <YdChatWelcome
          class="yd-pg-ai-demo-welcome"
          title="早上好"
          description="我是你的研发助手，可以从知识库检索、改代码、跑工具。"
          :suggestions="suggestions"
          @select="onSuggestion"
        />
      </div>
    </section>

    <!-- ② 推理与流式回答 -->
    <section class="yd-pg-ai-demo-block">
      <h4 class="yd-pg-ai-demo-title">
        ② 推理与流式回答 · Reasoning + StreamingMarkdown + Sources
      </h4>
      <div class="yd-pg-ai-demo-answer">
        <YdReasoning :content="reasoningText" label="思考过程" :duration="3200" />
        <YdStreamingMarkdown :content="answerText" final />
        <YdSources :sources="sources" collapsible />
      </div>
    </section>

    <!-- ③ 工具调用与审批 -->
    <section class="yd-pg-ai-demo-block">
      <h4 class="yd-pg-ai-demo-title">
        ③ 工具调用与审批 · ToolCall + McpPanel（useChatTools 桥接）
      </h4>
      <div class="yd-pg-ai-demo-row">
        <div class="yd-pg-ai-demo-tools">
          <YdToolCall
            tool-name="mcp__fs__read"
            status="approval"
            input="{ path: 'src/composables/use-chat.ts' }"
            default-expanded
          />
          <YdToolCall
            tool-name="mcp__web__search"
            status="success"
            input="{ q: 'vue' }"
            output="{ hits: 3 }"
          />
        </div>
        <YdMcpPanel
          v-model="enabledTools"
          :tools="mcpTools"
          title="MCP 工具"
          class="yd-pg-ai-demo-mcp"
          @toggle="onToggleTool"
        />
      </div>
      <p class="yd-pg-ai-demo-hint">
        启用的工具经 <code>useChatTools.registerTool(name, mcp.callTool)</code> 注册为本地执行器；
        审批通过后自动执行并把结果回灌给模型。
      </p>
    </section>

    <!-- ④ 产物画布 -->
    <section class="yd-pg-ai-demo-block">
      <h4 class="yd-pg-ai-demo-title">
        ④ 产物画布 · ArtifactsPanel（HTML 产物现带 刷新/新窗 工具栏）
      </h4>
      <YdArtifactsPanel v-model="activeArtifact" :artifacts="artifacts" />
    </section>

    <!-- ⑤ 用量结算 -->
    <section class="yd-pg-ai-demo-block">
      <h4 class="yd-pg-ai-demo-title">⑤ 用量结算 · AiUsagePanel + TokenCounter</h4>
      <div class="yd-pg-ai-demo-row">
        <YdAiUsagePanel
          :messages="usageMessages"
          model="glm-4"
          :price-per-1k-tokens="0.02"
          currency="CNY"
          class="yd-pg-ai-demo-usage"
        />
        <YdTokenCounter
          :count="2380"
          :context-length="128"
          show-estimate
          :price-per-1k-tokens="0.02"
        />
      </div>
    </section>

    <!-- ⑥ 执行进度 -->
    <section class="yd-pg-ai-demo-block">
      <h4 class="yd-pg-ai-demo-title">⑥ 执行进度 · AgentWorkflow + AgentStatusBar</h4>
      <YdAgentWorkflow :steps="workflowSteps" collapsible />
      <YdAgentStatusBar
        status="running"
        title="正在应用修改"
        :progress="72"
        :current-step="3"
        :total-steps="4"
        :duration="5600"
        :tokens="2380"
        show-stop
        @stop="onStop"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import type { ArtifactItem } from "../../../../src/components/data-display/artifact/types";
import type { McpTool } from "../../../../src/composables/use-mcp";
import type { AiChatMessage } from "../../../../src/types/ai-message";
import type { ConversationSidebarItem } from "../../../../src/components/base/conversation-sidebar/conversation-sidebar.vue";
import type { WorkflowStep } from "../../../../src/components/base/agent-workflow/types";

/* ① 会话入口 */
const conversations: ConversationSidebarItem[] = [
  { id: "c1", title: "周五的站会纪要", updatedAt: Date.now() - 1000 * 60 * 3 },
  { id: "c2", title: "Q4 增长方案", updatedAt: Date.now() - 1000 * 60 * 60 * 2 },
  { id: "c3", title: "useChat 审批链路评审", updatedAt: Date.now() - 1000 * 60 * 60 * 24 },
];
const activeConversation = ref("c1");
const suggestions = [
  "帮我审一遍 use-chat 的审批协议",
  "把 MCP 工具接入我的 agent",
  "生成分页组件的用法示例",
];
function onSuggestion(text: string) {
  // 演示：真实场景把文本填入输入框并发送
  void text;
}

/* ② 推理与流式回答 */
const reasoningText =
  "用户要的是审批链路的风险点。先看 suspendForApproval 的挂起位置：审批 Promise 在 consumeStream 循环内 await，\n所以 stop() 必须同时 resolve 决策（按拒绝收尾），否则 run-loop 永久停住——这是第一处风险。\n其次决议落库：decision 通过 applyToolDecision 写回 toolCalls，而本地累积数组必须从消息重新同步，\n否则后续分片会用 approval 态旧数组覆盖决议结果——第二处风险。";
const answerText =
  "### 审批链路评审结论\n\n两处风险点已定位：\n\n1. **挂起收尾**：`stop()` 会把 pending 决议按「拒绝」收尾，避免永久挂起；\n2. **决议同步**：审批决议后从消息重读 `toolCalls`，保证后续分片不覆盖决议。\n\n```ts\nconst decision = await new Promise<AiToolDecision>((resolve) => {\n  pendingDecision = { toolCallId, resolve };\n});\n```\n\n其余链路（回灌 / 版本切换保护）无阻塞问题。";
const sources = [
  {
    title: "use-chat.ts · suspendForApproval",
    url: "/src/composables/use-chat.ts",
    snippet: "审批 Promise 与决策回灌",
  },
  {
    title: "use-chat-tools.ts · 审批接线",
    url: "/src/composables/use-chat-tools.ts",
    snippet: "本地执行器结果经 approve(result) 回灌",
  },
];

/* ③ 工具与审批 */
const mcpTools: McpTool[] = [
  { name: "mcp__fs__read", description: "读取工作区文件内容" },
  { name: "mcp__web__search", description: "联网检索资料" },
  { name: "mcp__git__diff", description: "查看未提交变更" },
];
const enabledTools = ref<string[]>(["mcp__fs__read"]);
function onToggleTool(name: string, enabled: boolean) {
  // 真实场景：registerTool / unregisterTool
  void name;
  void enabled;
}

/* ④ 产物画布 */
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
    id: "h1",
    title: "预览",
    type: "html",
    content: "<h1 style='padding:16px'>HTML 沙箱预览（右上角可刷新 / 新窗打开）</h1>",
  },
];
const activeArtifact = ref("a1");

/* ⑤ 用量结算 */
const usageMessages = [
  { id: "m1", role: "user", content: "帮我审一遍审批协议" },
  { id: "m2", role: "assistant", content: "…", usage: { input: 1200, output: 800 } },
  { id: "m3", role: "assistant", content: "…", usage: { input: 60, output: 320 } },
] as unknown as AiChatMessage[];

/* ⑥ 执行进度 */
const workflowSteps: WorkflowStep[] = [
  { id: "s1", title: "解析诉求", status: "success", duration: 1200, tokens: 210 },
  { id: "s2", title: "检索代码上下文", status: "success", duration: 3400, tokens: 1450 },
  { id: "s3", title: "应用修改", status: "running", mode: "parallel", duration: 1000, tokens: 720 },
];
function onStop() {
  // 演示：真实场景调 useChat.stop()
}
</script>

<style scoped>
.yd-pg-ai-demo {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-lg);
}

.yd-pg-ai-demo-intro {
  margin: 0;
  font-size: 13px;
  color: var(--yd-text-secondary);
}

.yd-pg-ai-demo-block {
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-md);
}

.yd-pg-ai-demo-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--yd-text-default);
}

.yd-pg-ai-demo-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--yd-spacing-md);
  align-items: flex-start;
}

.yd-pg-ai-demo-sidebar {
  max-width: 280px;
  flex: 0 0 280px;
  border: 1px solid var(--yd-border-color);
  border-radius: 8px;
  padding: 8px;
}

.yd-pg-ai-demo-welcome {
  flex: 1 1 320px;
}

.yd-pg-ai-demo-answer > * + * {
  margin-top: var(--yd-spacing-md);
}

.yd-pg-ai-demo-tools {
  flex: 1 1 320px;
  display: flex;
  flex-direction: column;
  gap: var(--yd-spacing-sm);
}

.yd-pg-ai-demo-mcp {
  flex: 0 0 300px;
}

.yd-pg-ai-demo-hint {
  margin: 0;
  font-size: 12px;
  color: var(--yd-text-secondary);
}

.yd-pg-ai-demo-hint code {
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--yd-color-bg-tertiary);
}

.yd-pg-ai-demo-usage {
  flex: 1 1 360px;
}
</style>
