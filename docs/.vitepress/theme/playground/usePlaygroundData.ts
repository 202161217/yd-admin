import { ref, computed, onMounted, watch } from "vue";

import {
  Message,
  Notification,
  useFontSize,
  type FontSize,
  type CalendarEvent,
  type FlowNode,
  type FlowConnection,
  type StencilGroup,
  type ContextMenuItem,
  type MenuItem,
  type MenuRenderItem,
  type FormRules,
  type CrudPageFilter,
  type CrudPageAction,
  type SourceItem,
  type TabItem,
  type TableRow,
  type UploadFile,
  createApprovalStencilGroups,
  createApprovalFlowRules,
  registerApprovalNodeRenderers,
  applyApprovalInstanceState,
} from "../../../../src";

import type { Column } from "../../../../src/components/data-display/table/types";
import type { CalendarDay } from "../../../../src/components/base/calendar/types";

// ==================== Theme & Font ====================
export const theme = ref<"light" | "dark" | "corporate">("light");
const { fontSize, setFontSize } = useFontSize();
export { fontSize };
export const textDirection = ref<"ltr" | "rtl">("ltr");

// ==================== Basic Refs ====================
export const inputNumberValue = ref(50);
export const pinInputValue = ref("");
export const calendarValue = ref("");
export const inputValue = ref("");

export const showChatDemo = ref(false);

// ==================== AgentWorkflow ====================
export const workflowFeedback = ref("");
export function showWorkflowAction(action: string) {
  workflowFeedback.value = `触发事件：${action}`;
  window.setTimeout(() => {
    if (workflowFeedback.value.startsWith("触发事件：")) workflowFeedback.value = "";
  }, 2600);
}

// ==================== Copilot ====================
export const copilotOpen = ref(false);
export const copilotPopover = ref(false);
export const copilotSlot = ref(false);
export const copilotFeedback = ref("");
export const copilotMessages = [
  { id: "cp-1", role: "user" as const, content: "帮我把这段 SQL 优化一下" },
  {
    id: "cp-2",
    role: "assistant" as const,
    content:
      "可以。建议把 `month = 本月` 改成范围条件，让索引可用：\n\n```sql\nWHERE created_at >= :start AND created_at < :end\n```",
  },
];
export function handleCopilotSend(content: string) {
  copilotFeedback.value = `Copilot 收到：${content}`;
  window.setTimeout(() => {
    if (copilotFeedback.value.startsWith("Copilot 收到：")) copilotFeedback.value = "";
  }, 2600);
}

// ==================== SourcePanel ====================
export const sourcePanelVisible = ref(false);
export const sourcePanelSources: SourceItem[] = [
  {
    title: "AI 大模型发展白皮书",
    url: "https://example.com/whitepaper",
    snippet: "本白皮书系统梳理了大语言模型在知识问答、推理与多模态方向的技术演进路径。",
  },
  {
    title: "检索增强生成（RAG）实践指南",
    url: "https://example.com/rag-guide",
    snippet: "介绍如何将外部知识库与生成式模型结合，以提升回答的事实准确性。",
  },
  {
    title: "企业级智能助手落地案例",
    url: "https://example.com/case-study",
    snippet: "围绕企业知识库问答场景，分享部署、评估与迭代的经验总结。",
  },
];

// ==================== Calendar ====================
function toDateStr(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
}
export const calendarEvents = ref<CalendarEvent[]>([
  {
    id: 1,
    date: toDateStr(),
    title: "团队周会",
    startTime: "10:00",
    endTime: "11:30",
    type: "event",
    color: "#3b82f6",
  },
  {
    id: 2,
    date: toDateStr(),
    title: "完成需求文档",
    startTime: "14:00",
    endTime: "16:00",
    type: "todo",
    color: "#f59e0b",
    completed: false,
  },
  {
    id: 3,
    date: toDateStr(),
    title: "提交代码审查",
    type: "deadline",
    color: "#ef4444",
  },
  {
    id: 8,
    date: toDateStr(),
    title: "午餐",
    startTime: "12:00",
    endTime: "13:00",
    type: "event",
    color: "#8b5cf6",
  },
  {
    id: 4,
    date: toDateStr(1),
    title: "产品评审会",
    startTime: "09:30",
    endTime: "10:30",
    type: "event",
    color: "#3b82f6",
  },
  {
    id: 5,
    date: toDateStr(1),
    title: "更新设计稿",
    type: "todo",
    color: "#f59e0b",
    completed: true,
  },
  {
    id: 6,
    date: toDateStr(2),
    title: "发布 v2.0 版本",
    startTime: "16:00",
    type: "deadline",
    color: "#ef4444",
  },
  {
    id: 7,
    date: toDateStr(3),
    title: "用户反馈跟进",
    type: "reminder",
    color: "#10b981",
  },
]);

export function handleCalendarEventClick(event: CalendarEvent, day: CalendarDay) {
  Notification.info({
    title: "事件点击",
    message: `点击了: ${event.title} (${day.key})`,
  });
}

export function handleCalendarShowMore(day: CalendarDay, events: CalendarEvent[]) {
  Notification.info({
    title: "查看更多",
    message: `${day.key} 还有 ${events.length} 个事件`,
  });
}

export function handleUploadChange(file: { name: string; status?: string }) {
  console.info("[Upload] Changed:", file.name, file.status);
}

export function handleCaptchaChange(code: string) {
  Notification.success({ title: "验证码已更新", message: `验证码: ${code}` });
}

// ==================== CrudPage ====================
export const crudFilters: CrudPageFilter[] = [
  { type: "input", field: "keyword", label: "关键词", showCheckbox: true },
  {
    type: "select",
    field: "status",
    label: "状态",
    showCheckbox: true,
    options: [
      { label: "启用", value: "enabled" },
      { label: "禁用", value: "disabled" },
    ],
  },
];
export const crudColumns: Column[] = [
  { title: "姓名", key: "name", sortable: true },
  { title: "邮箱", key: "email" },
  { title: "状态", key: "status" },
];
export const crudActions: CrudPageAction[] = [
  {
    text: "新增",
    variant: "primary",
    onClick: () => Notification.success({ title: "新增", message: "新增操作" }),
  },
  {
    text: "编辑",
    variant: "warning",
    onClick: () => Notification.success({ title: "编辑", message: "编辑操作" }),
  },
];
export const crudData = [
  { name: "张三", email: "zhangsan@example.com", status: "启用" },
  { name: "李四", email: "lisi@example.com", status: "禁用" },
];
export const crudTotal = 2;

// ==================== FlowChart ====================
export const flowChartNodes = ref<FlowNode[]>([
  { id: "1", type: "start", label: "开始", x: 50, y: 20, width: 80, height: 40, color: "#e6f7ff" },
  {
    id: "2",
    type: "process",
    label: "数据采集",
    x: 50,
    y: 90,
    width: 100,
    height: 40,
    color: "#f6ffed",
  },
  {
    id: "3",
    type: "decision",
    label: "是否有效?",
    x: 50,
    y: 160,
    width: 100,
    height: 40,
    color: "#fff7e6",
  },
  {
    id: "4",
    type: "process",
    label: "数据处理",
    x: 30,
    y: 240,
    width: 100,
    height: 40,
    color: "#f6ffed",
  },
  {
    id: "5",
    type: "process",
    label: "错误记录",
    x: 180,
    y: 240,
    width: 100,
    height: 40,
    color: "#fff1f0",
  },
  {
    id: "6",
    type: "gateway",
    label: "路由分发",
    x: 50,
    y: 320,
    width: 100,
    height: 40,
    color: "#f9f0ff",
  },
  {
    id: "7",
    type: "process",
    label: "存入数据库",
    x: 20,
    y: 400,
    width: 100,
    height: 40,
    color: "#e6f7ff",
  },
  {
    id: "8",
    type: "process",
    label: "发送通知",
    x: 150,
    y: 400,
    width: 100,
    height: 40,
    color: "#e6fffb",
  },
  { id: "9", type: "end", label: "结束", x: 80, y: 480, width: 80, height: 40, color: "#f0f0f0" },
]);
export const flowChartConnections = ref<FlowConnection[]>([
  { id: "c1", from: "1", to: "2", label: "启动" },
  { id: "c2", from: "2", to: "3", label: "校验" },
  { id: "c3", from: "3", to: "4", label: "有效" },
  { id: "c4", from: "3", to: "5", label: "无效" },
  { id: "c5", from: "4", to: "6", label: "处理完成" },
  { id: "c6", from: "5", to: "6", label: "记录完成" },
  { id: "c7", from: "6", to: "7", label: "存储" },
  { id: "c8", from: "6", to: "8", label: "通知" },
  { id: "c9", from: "7", to: "9", label: "完成" },
  { id: "c10", from: "8", to: "9", label: "完成" },
]);

export const freeTransformNodes = ref([
  { id: "f1", type: "start", label: "开始", x: 40, y: 40, width: 110, height: 44 },
  { id: "f2", type: "rect", label: "风控", x: 420, y: 40, width: 130, height: 56 },
  { id: "f3", type: "rect", label: "结算", x: 40, y: 340, width: 130, height: 56 },
  { id: "f4", type: "end", label: "结束", x: 420, y: 340, width: 110, height: 44 },
]);
export const freeTransformConnections = ref([
  { id: "fc1", from: "f1", to: "f4", label: "对角 A", jumpover: true },
  { id: "fc2", from: "f2", to: "f3", label: "对角 B", jumpover: "arc" as const },
  { id: "fc3", from: "f1", to: "f2", label: "不开跳线" },
]);

// ==================== Approval Flow ====================
registerApprovalNodeRenderers();

export const approvalStencilGroups = computed(() => createApprovalStencilGroups());
export const approvalRules = computed(() => createApprovalFlowRules());

export const approvalAssigneeOptions = {
  users: [
    { value: "u-1001", label: "张伟（工程）" },
    { value: "u-1002", label: "李娜（财务）" },
    { value: "u-1003", label: "王强（采购）" },
  ],
  roles: [
    { value: "dept-manager", label: "部门经理" },
    { value: "director", label: "总监" },
    { value: "finance", label: "财务" },
    { value: "hr", label: "人力资源" },
  ],
};

export const approvalNodes = ref<FlowNode[]>([
  { id: "s", type: "start", label: "发起申请", x: 60, y: 10, width: 120, height: 40 },
  {
    id: "a1",
    type: "approver",
    label: "主管审批",
    x: 40,
    y: 90,
    width: 160,
    height: 48,
    approval: {
      approver: {
        assignees: [
          { type: "leader", value: "supervisor", label: "直属上级" },
          { type: "role", value: "dept-manager", label: "部门经理" },
        ],
        mode: "all",
        rejectAction: "toStart",
        timeoutHours: 24,
      },
    },
  },
  { id: "c1", type: "condition", label: "金额判断", x: 60, y: 180, width: 120, height: 80 },
  {
    id: "a2",
    type: "approver",
    label: "总监审批",
    x: 0,
    y: 300,
    width: 160,
    height: 48,
    approval: {
      approver: { assignees: [{ type: "role", value: "director", label: "总监" }], mode: "any" },
    },
  },
  {
    id: "cc1",
    type: "cc",
    label: "抄送财务",
    x: 200,
    y: 300,
    width: 160,
    height: 40,
    approval: { cc: [{ type: "role", value: "finance", label: "财务" }] },
  },
  { id: "p1", type: "parallel", label: "并行归档", x: 90, y: 400, width: 60, height: 60 },
  { id: "e", type: "end", label: "流程结束", x: 65, y: 500, width: 120, height: 40 },
]);

export const approvalConnections = ref<FlowConnection[]>([
  { id: "ac1", from: "s", to: "a1" },
  { id: "ac2", from: "a1", to: "c1" },
  {
    id: "ac3",
    from: "c1",
    to: "a2",
    condition: "amount > 5000",
    priority: 1,
    branchType: "true",
    label: "大额",
  },
  { id: "ac4", from: "c1", to: "cc1", branchType: "default", label: "默认" },
  { id: "ac5", from: "a2", to: "p1" },
  { id: "ac6", from: "cc1", to: "p1" },
  { id: "ac7", from: "p1", to: "e" },
]);

const APPROVAL_INSTANCE = {
  nodes: { s: "approved", a1: "approved", c1: "running", a2: "pending", cc1: "pending" },
  edges: { ac1: "passed", ac2: "passed" },
} as const;

export const approvalRuntimeOn = ref(false);
export const approvalRuntimeState = computed(() =>
  approvalRuntimeOn.value
    ? applyApprovalInstanceState(approvalNodes.value, approvalConnections.value, APPROVAL_INSTANCE)
    : { nodes: approvalNodes.value, connections: approvalConnections.value },
);
export const approvalRuntimeNodes = computed(() => approvalRuntimeState.value.nodes);
export const approvalRuntimeConnections = computed(() => approvalRuntimeState.value.connections);

export const flowChartStencilGroups: StencilGroup[] = [
  {
    id: "basic",
    label: "基础节点",
    nodes: [
      { id: "process", label: "处理", type: "process", width: 120, height: 60, color: "#f6ffed" },
      { id: "decision", label: "判断", type: "decision", width: 120, height: 60, color: "#fff7e6" },
      { id: "start", label: "开始", type: "start", width: 80, height: 40, color: "#e6f7ff" },
      { id: "end", label: "结束", type: "end", width: 80, height: 40, color: "#f0f0f0" },
    ],
  },
  {
    id: "gateway",
    label: "网关节点",
    nodes: [
      {
        id: "gateway-xor",
        label: "异或网关",
        type: "gateway",
        width: 100,
        height: 60,
        color: "#f9f0ff",
        gatewayType: "xor",
      },
      {
        id: "gateway-and",
        label: "并行网关",
        type: "gateway",
        width: 100,
        height: 60,
        color: "#f9f0ff",
        gatewayType: "and",
      },
    ],
  },
  {
    id: "io",
    label: "IO 节点",
    nodes: [
      { id: "input", label: "输入", type: "terminal", width: 100, height: 50, color: "#e6fffb" },
      { id: "output", label: "输出", type: "terminal", width: 100, height: 50, color: "#fff1f0" },
    ],
  },
];

// ==================== SchemaForm ====================
export const schemaFormSchema = [
  { type: "input", name: "username", label: "用户名", placeholder: "请输入用户名", required: true },
  { type: "input", name: "email", label: "邮箱", placeholder: "请输入邮箱" },
  {
    type: "select",
    name: "city",
    label: "城市",
    options: [
      { label: "北京", value: "beijing" },
      { label: "上海", value: "shanghai" },
    ],
  },
];

// ==================== LoadingBar ====================
export const loadingBarPercent = ref(60);
export const loadingBarStatus = ref<"normal" | "success" | "error">("normal");

// ==================== ContextMenu ====================
export const contextMenuItems: ContextMenuItem[] = [
  { key: "copy", label: "复制", icon: "📋" },
  { key: "paste", label: "粘贴", icon: "📌" },
  { key: "separator1", separator: true },
  { key: "delete", label: "删除", icon: "🗑️", disabled: true },
];
export const contextMenuVisible = ref(false);
export const contextMenuX = ref(0);
export const contextMenuY = ref(0);
export function handleContextMenu(e: MouseEvent) {
  e.preventDefault();
  contextMenuX.value = e.clientX;
  contextMenuY.value = e.clientY;
  contextMenuVisible.value = true;
}

// ==================== AI Chat ====================
export const chatBubbleMsg = ref("这是一条 AI 回复消息，包含一些演示内容。");

interface DemoChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export const chatPageConversationId = ref("c1");
export const chatPageConversations = ref([
  { id: "c1", title: "Vue 3 组合式 API 讨论" },
  { id: "c2", title: "性能优化笔记" },
]);
export const chatPageMessages = ref<DemoChatMessage[]>([
  { id: "m1", role: "user", content: "帮我把这段循环改成组合式 API 的写法。" },
  {
    id: "m2",
    role: "assistant",
    content:
      "好的，使用 `setup()` 与 `ref`/`computed` 改写后：\n\n```ts\nconst count = ref(0);\nconst double = computed(() => count.value * 2);\n```\n\n这样逻辑按关注点组织，复用时直接抽取为 composable 即可。",
  },
  { id: "m3", role: "user", content: "如果要在多个组件复用呢？" },
  {
    id: "m4",
    role: "assistant",
    content: "把逻辑抽到 `useCounter.ts` 并导出即可，组件内 `import { useCounter }` 后调用。",
  },
]);
let demoMessageSeq = 100;

export function handleChatSend(content: string) {
  const text = content.trim();
  if (!text) return;
  chatPageMessages.value.push({ id: `m${demoMessageSeq++}`, role: "user", content: text });
  chatPageMessages.value.push({
    id: `m${demoMessageSeq++}`,
    role: "assistant",
    content: `收到：「${text}」。这是演示环境下的模拟回复。`,
  });
}

export function handleChatSelectionAction(action: "ask" | "edit" | "explain", text: string) {
  if (action === "edit") return;
  const payload =
    action === "explain" ? `请解释以下内容：\n\n> ${text}\n` : `> ${text}\n\n请针对以上内容回答。`;
  handleChatSend(payload);
}

export function handleChatNewConversation() {
  const id = `c${Date.now()}`;
  chatPageConversations.value.unshift({ id, title: "新对话" });
  chatPageConversationId.value = id;
  chatPageMessages.value = [];
}

export function handleChatDeleteConversation(id: string) {
  chatPageConversations.value = chatPageConversations.value.filter((c) => c.id !== id);
}

export function handleChatDeleteMessages(ids: string[]) {
  const set = new Set(ids);
  chatPageMessages.value = chatPageMessages.value.filter((m) => !set.has(m.id));
}

export function handleChatExport(format: "json" | "markdown", payload: string) {
  const ext = format === "json" ? "json" : "md";
  const blob = new Blob([payload], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `chat-export.${ext}`;
  link.click();
  URL.revokeObjectURL(url);
}

// ==================== Artifacts ====================
export const artifactActiveId = ref("a1");
export const demoArtifacts = ref([
  {
    id: "a1",
    title: "useCounter.ts",
    type: "code" as const,
    language: "ts",
    content: "export function useCounter() {\n  const count = ref(0);\n  return { count };\n}",
    versions: [
      "export function useCounter() {\n  const count = ref(0);\n  return { count };\n}",
      "export function useCounter(initial = 0) {\n  const count = ref(initial);\n  const inc = () => count.value++;\n  return { count, inc };\n}",
      "export function useCounter(initial = 0) {\n  const count = ref(initial);\n  const double = computed(() => count.value * 2);\n  const inc = () => count.value++;\n  const reset = () => (count.value = initial);\n  return { count, double, inc, reset };\n}",
    ],
  },
  {
    id: "a2",
    title: "说明文档",
    type: "markdown" as const,
    content: "# useCounter\n\n一个可复用的计数器 composable。",
  },
]);

// ==================== PromptInput ====================
export const promptInputText = ref("");

// ==================== Reasoning ====================
export const reasoningContent = ref("我正在分析用户的问题，考虑可能的解决方案...");

// ==================== CodeBlock ====================
export const codeBlockCode = `function hello() {\n  console.log("Hello World");\n}`;
export const codeBlockDemoCode = [
  "interface User {",
  "  id: number;",
  "  name: string;",
  "  email: string;",
  "}",
  "",
  "async function fetchUsers(): Promise<User[]> {",
  '  const res = await fetch("/api/users");',
  "  if (!res.ok) throw new Error(`HTTP ${res.status}`);",
  "  return res.json();",
  "}",
].join("\n");

// ==================== Markdown ====================
export const markdownContent = ref(`# Markdown 预览示例

这是一个 **Markdown** 组件的预览演示。

## 功能特性

- 支持 GFM 语法
- 代码高亮显示
- 表格渲染
- 任务列表

## 代码示例

\`\`\`typescript
interface User {
  id: number;
  name: string;
  role: 'admin' | 'user';
}

const user: User = { id: 1, name: 'Admin', role: 'admin' };
console.log(\`Hello, \${user.name}!\`);
\`\`\`

## 表格

| 组件 | 类型 | 说明 |
| ---- | ---- | ---- |
| Button | 基础 | 按钮组件 |
| Input | 基础 | 输入框组件 |
| Table | 展示 | 表格组件 |

## 任务列表

- [x] 已完成任务
- [ ] 待办任务
- [ ] 另一个任务

## Mermaid 图表

\`\`\`mermaid
graph LR;
  A[开始] --> B{判断}
  B -->|是| C[完成]
  B -->|否| A
\`\`\`

> 这是一段引用文字，用于展示 Markdown 的引用语法效果。
`);

// ==================== StreamingText ====================
export const streamingTextContent = ref("这是流式输出的文本演示内容。");

// ==================== ModelSelector ====================
export const modelItems = [
  {
    label: "GPT-4o",
    value: "gpt-4o",
    provider: "openai",
    description: "多模态旗舰模型，均衡的速度与推理能力",
    meta: { context_length: 128, json_mode: true, function_calling: true },
  },
  {
    label: "Claude Sonnet 4",
    value: "claude-sonnet-4",
    provider: "anthropic",
    description: "长上下文与代码任务表现突出",
    meta: { context_length: 200, function_calling: true },
  },
];
export const selectedModel = ref("gpt-4o");

// ==================== Suggestion ====================
export const suggestionItems = [
  { text: "如何配置路由？", value: "route" },
  { text: "如何使用组件？", value: "component" },
];

// ==================== Sources ====================
export const sourceItems: SourceItem[] = [
  { title: "Vue 官网", url: "https://vuejs.org" },
  { title: "Vite 文档", url: "https://vitejs.dev" },
];

// ==================== Toggle helpers ====================
export function toggleTheme() {
  const themes: ("light" | "dark" | "corporate")[] = ["light", "dark", "corporate"];
  const idx = themes.indexOf(theme.value);
  theme.value = themes[(idx + 1) % themes.length] ?? "light";
}

watch(theme, (val) => {
  document.documentElement.setAttribute("data-theme", val);
});

export function toggleDirection() {
  textDirection.value = textDirection.value === "rtl" ? "ltr" : "rtl";
}

export const sizeOptions: FontSize[] = ["mini", "small", "medium", "large"];
export const sizeLabels: Record<FontSize, string> = {
  mini: "迷你",
  small: "小号",
  medium: "默认",
  large: "大号",
};
export function cycleSize() {
  const idx = sizeOptions.indexOf(fontSize.value);
  const newSize = sizeOptions[(idx + 1) % sizeOptions.length] ?? "medium";
  setFontSize(newSize);
}

// ==================== Input states ====================
export const inputDefault = ref("");
export const inputBordered = ref("");
export const inputFilled = ref("");
export const inputUnderlined = ref("");
export const inputClearable = ref("");
export const inputPassword = ref("");
export const inputWordLimit = ref("");

// ==================== Select ====================
export const selectDefault = ref("");
export const selectFilled = ref("");
export const selectLabeled = ref("");
export const selectOptions = [
  { label: "北京", value: "beijing" },
  { label: "上海", value: "shanghai" },
  { label: "广州", value: "guangzhou" },
  { label: "深圳", value: "shenzhen" },
  { label: "杭州", value: "hangzhou", disabled: true },
];

// ==================== TreeSelect ====================
export const treeSelectSingle = ref("");
export const treeSelectMultiple = ref<string[]>([]);
export const treeSelectSearch = ref<string[]>([]);
export const treeData = [
  {
    key: "company",
    title: "总公司",
    children: [
      { key: "Beijing", title: "北京分公司" },
      { key: "Shanghai", title: "上海分公司" },
      { key: "Guangzhou", title: "广州分公司" },
    ],
  },
  {
    key: "branch",
    title: "分公司",
    children: [
      { key: "Shenzhen", title: "深圳分公司" },
      { key: "Hangzhou", title: "杭州分公司" },
      { key: "Chengdu", title: "成都分公司" },
    ],
  },
];

// ==================== ColorPicker ====================
export const colorPickerValue = ref("#1890ff");
export const colorPickerAlpha = ref("rgba(24, 144, 255, 0.5)");
export const colorPickerPreset = ref("#52c41a");
export const predefinedColors = [
  "#f5222d",
  "#fa541c",
  "#fadb14",
  "#52c41a",
  "#13c2c2",
  "#1890ff",
  "#722ed1",
  "#eb2f96",
];

// ==================== Switch ====================
export const switchXS = ref(false);
export const switchSM = ref(true);
export const switchMD = ref(false);
export const switchLG = ref(true);
export const switchActive = ref(true);
export const switchInactive = ref(false);

// ==================== Checkbox / Radio ====================
export const checkbox1 = ref(false);
export const checkbox2 = ref(true);
export const checkbox3 = ref(false);
export const radioValue = ref("a");

// ==================== Tag ====================
export const visibleTags = ref(["Vue", "TypeScript", "Vite", "Tailwind"]);
export function removeTag(tag: string) {
  visibleTags.value = visibleTags.value.filter((t) => t !== tag);
}

// ==================== Form ====================
export const formData = ref({ username: "", email: "", city: "", bio: "" });
export const formRules: FormRules = {
  username: [{ required: true, message: "请输入用户名", trigger: "blur" }],
  email: [{ type: "email", message: "请输入有效的邮箱地址", trigger: "blur" }],
};
export function handleFormSubmit() {
  Notification.success({ title: "提交成功", message: "表单已成功提交" });
}

// ==================== Login ====================
export const loginLoading = ref(false);
export const loginError = ref("");
export const loginLoading2 = ref(false);
export const loginError2 = ref("");
export const loginLoading3 = ref(false);
export const loginError3 = ref("");
export const loginLoading4 = ref(false);
export const loginError4 = ref("");

interface LoginSubmitData {
  username?: string;
  phone?: string;
  password?: string;
  code?: string;
}

export function handleLogin(data: LoginSubmitData) {
  loginLoading.value = true;
  loginError.value = "";
  setTimeout(() => {
    loginLoading.value = false;
    Notification.success({
      title: "登录成功",
      message: `欢迎回来，${data.username || data.phone}`,
    });
  }, 1500);
}

export function handleSendCode(phone: string) {
  Notification.info({ title: "验证码已发送", message: `验证码已发送至 ${phone}` });
}

export function handleLoginCentered(data: LoginSubmitData) {
  loginLoading2.value = true;
  loginError2.value = "";
  setTimeout(() => {
    loginLoading2.value = false;
    Notification.success({
      title: "登录成功 (Default)",
      message: `欢迎回来，${data.username || data.phone}`,
    });
  }, 1500);
}

// ==================== Modal / Drawer ====================
export const modalVisible = ref(false);
export const modalVisible2 = ref(false);
export const drawerLeft = ref(false);
export const drawerRight = ref(false);
export const drawerTop = ref(false);
export const drawerBottom = ref(false);

// ==================== Tree ====================
export const treeBasicNodes = [
  {
    key: "1",
    title: "前端技术",
    children: [
      {
        key: "1-1",
        title: "Vue 生态",
        children: [
          { key: "1-1-1", title: "Vue 3" },
          { key: "1-1-2", title: "Vite" },
          { key: "1-1-3", title: "Pinia" },
        ],
      },
      {
        key: "1-2",
        title: "React 生态",
        children: [
          { key: "1-2-1", title: "React 18" },
          { key: "1-2-2", title: "Next.js" },
        ],
      },
    ],
  },
  {
    key: "2",
    title: "后端技术",
    children: [
      { key: "2-1", title: "Node.js" },
      { key: "2-2", title: "Python" },
      { key: "2-3", title: "Go" },
    ],
  },
];

export const treeIconNodes = [
  {
    key: "a",
    title: "项目根目录",
    prefixIcon: "🏠",
    suffixText: "root",
    children: [
      {
        key: "a-1",
        title: "src",
        prefixIcon: "📁",
        suffixText: "dir",
        children: [
          { key: "a-1-1", title: "main.ts", prefixIcon: "📄", suffixText: "ts" },
          { key: "a-1-2", title: "App.vue", prefixIcon: "📄", suffixText: "vue" },
        ],
      },
    ],
  },
];

export const treeMenuNodes = [
  {
    key: "m-1",
    title: "用户管理",
    prefixIcon: "👥",
    children: [
      { key: "m-1-1", title: "用户列表", prefixIcon: "📋" },
      { key: "m-1-2", title: "角色管理", prefixIcon: "🔑" },
    ],
  },
  {
    key: "m-2",
    title: "系统设置",
    prefixIcon: "⚙️",
    children: [
      { key: "m-2-1", title: "基础设置", prefixIcon: "🔧" },
      { key: "m-2-2", title: "安全设置", prefixIcon: "🔒" },
    ],
  },
];

export const treeCheckboxNodes = [
  {
    key: "c-1",
    title: "部门 A",
    prefixIcon: "🏢",
    suffixText: "3 人",
    children: [
      { key: "c-1-1", title: "张三", prefixIcon: "👤", suffixText: "前端" },
      { key: "c-1-2", title: "李四", prefixIcon: "👤", suffixText: "后端" },
      { key: "c-1-3", title: "王五", prefixIcon: "👤", suffixText: "测试" },
    ],
  },
];

export const treeNodes = [
  {
    key: "1",
    title: "根节点 1",
    children: [
      { key: "1-1", title: "子节点 1-1" },
      { key: "1-2", title: "子节点 1-2", children: [{ key: "1-2-1", title: "子节点 1-2-1" }] },
    ],
  },
  { key: "2", title: "根节点 2" },
];

// ==================== Table ====================
export const tableColumns: Column[] = [
  { title: "姓名", key: "name", sortable: true, width: "120px" },
  { title: "年龄", key: "age", sortable: true, align: "center", width: "80px" },
  { title: "城市", key: "city", sortable: true },
  { title: "职位", key: "role" },
];
export const tableData = [
  { name: "张三", age: 28, city: "北京", role: "前端工程师" },
  { name: "李四", age: 32, city: "上海", role: "后端工程师" },
  { name: "王五", age: 25, city: "深圳", role: "UI 设计师" },
  { name: "赵六", age: 30, city: "广州", role: "产品经理" },
  { name: "孙七", age: 27, city: "杭州", role: "测试工程师" },
];

export function generateLargeTableData(count: number) {
  const cities = ["北京", "上海", "深圳", "广州", "杭州", "成都", "武汉", "南京"];
  const roles = ["前端工程师", "后端工程师", "UI 设计师", "产品经理", "测试工程师", "运维工程师"];
  const data: { name: string; age: number; city: string; role: string }[] = [];
  for (let i = 1; i <= count; i++) {
    data.push({
      name: `用户 ${i}`,
      age: 20 + (i % 50),
      city: cities[i % cities.length] ?? "",
      role: roles[i % roles.length] ?? "",
    });
  }
  return data;
}
export const largeTableData = generateLargeTableData(1000);

export const headerAlignMode = ref<"left" | "center" | "right">("center");
export const contentAlignMode = ref<"left" | "center" | "right" | "">("");
export const headerAlignColumns = computed(() => [
  {
    title: "姓名",
    key: "name",
    headerAlign: headerAlignMode.value,
    align: contentAlignMode.value || undefined,
    width: "120px",
  },
  {
    title: "年龄",
    key: "age",
    headerAlign: headerAlignMode.value,
    align: (contentAlignMode.value || "right") as "left" | "center" | "right",
    width: "80px",
  },
  {
    title: "城市",
    key: "city",
    headerAlign: headerAlignMode.value,
    align: contentAlignMode.value || undefined,
  },
  {
    title: "职位",
    key: "role",
    headerAlign: headerAlignMode.value,
    align: contentAlignMode.value || undefined,
  },
]);
export const headerAlignData = [...tableData];

export const tableEditData = ref([
  { id: 1, name: "张三", age: 28, city: "北京", role: "前端工程师" },
  { id: 2, name: "李四", age: 32, city: "上海", role: "后端工程师" },
  { id: 3, name: "王五", age: 25, city: "深圳", role: "UI 设计师" },
  { id: 4, name: "赵六", age: 30, city: "广州", role: "产品经理" },
  { id: 5, name: "孙七", age: 27, city: "杭州", role: "测试工程师" },
]);
export const tableEditColumns = [
  { title: "姓名", key: "name", editable: true, editor: "input" as const, width: "120px" },
  {
    title: "年龄",
    key: "age",
    editable: true,
    editor: "number" as const,
    width: "100px",
    align: "center" as const,
  },
  {
    title: "城市",
    key: "city",
    editable: true,
    editor: "select" as const,
    editorOptions: {
      options: [
        { label: "北京", value: "北京" },
        { label: "上海", value: "上海" },
        { label: "深圳", value: "深圳" },
        { label: "广州", value: "广州" },
        { label: "杭州", value: "杭州" },
      ],
    },
    width: "120px",
  },
  { title: "职位", key: "role", editable: true, editor: "input" as const },
];
export function handleTableEdit(row: TableRow, column: Column, value: unknown, oldValue: unknown) {
  const rowId = row.id;
  tableEditData.value = tableEditData.value.map((r) =>
    r.id === rowId ? { ...r, [column.key]: value } : r,
  );
  Notification.success({
    title: "编辑成功",
    message: `${column.title} 已从 "${String(oldValue)}" 修改为 "${String(value)}"`,
  });
}

export const tableActionData = [...tableData];
export const tableActionColumns = [
  { title: "姓名", key: "name", width: "120px" },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "城市", key: "city" },
  { title: "职位", key: "role" },
  {
    title: "操作",
    key: "action",
    width: "220px",
    align: "center" as const,
    slots: { default: "action" },
  },
];
export function handleTableAction(action: string, row: TableRow) {
  Notification.info({ title: action, message: `对用户 "${String(row.name)}" 执行${action}操作` });
}

// ==================== Menu / Breadcrumb ====================
export const menuActive = ref("dashboard");
export const menuActive2 = ref("dashboard");
export const menuItems = [
  { label: "仪表盘", key: "dashboard", icon: "📊" },
  { label: "用户管理", key: "users", icon: "👥" },
  {
    label: "系统设置",
    key: "settings",
    icon: "⚙️",
    children: [
      { label: "基础设置", key: "settings-basic" },
      { label: "安全设置", key: "settings-security" },
      { label: "通知设置", key: "settings-notification" },
    ],
  },
  { label: "数据分析", key: "analytics", icon: "📈" },
];

export const breadcrumbItems = [
  { label: "首页", to: "/" },
  { label: "组件库", to: "/components" },
  { label: "演示页面" },
];

// ==================== Message / Notification ====================
type MessageType = "info" | "success" | "warning" | "error";
export const messageTexts: Record<MessageType, string> = {
  info: "这是一条信息提示",
  success: "操作成功完成",
  warning: "请注意，这是一个警告",
  error: "操作失败，请重试",
};
export function showMessage(type: MessageType) {
  Message[type](messageTexts[type]);
}
export const notificationPayloads: Record<MessageType, { title: string; message: string }> = {
  info: { title: "通知", message: "这是一条普通通知" },
  success: { title: "成功", message: "操作已成功完成" },
  warning: { title: "警告", message: "请注意，这是一个警告通知" },
  error: { title: "错误", message: "操作失败，请检查后重试" },
};
export function showNotification(type: MessageType) {
  Notification[type](notificationPayloads[type]);
}

// ==================== Other form states ====================
export const textareaValue = ref("");
export const textareaAutosize = ref("");
export const textareaLimit = ref("");
export const inputNum1 = ref(50);
export const inputNum2 = ref(3.5);
export const inputNum3 = ref(100);
export const rateValue = ref(3);
export const sliderValue = ref(40);
export const datePickerValue = ref("");
export const timePickerValue = ref("");
export const autoCompleteValue = ref("");
export const autoCompleteOptions = [
  { label: "Vue", value: "vue" },
  { label: "Vite", value: "vite" },
  { label: "React", value: "react" },
  { label: "Angular", value: "angular" },
];
export const cascaderValue = ref<string[]>([]);
export const cascaderOptions = [
  {
    label: "浙江",
    value: "zj",
    children: [
      {
        label: "杭州",
        value: "hz",
        children: [
          { label: "西湖区", value: "xh" },
          { label: "余杭区", value: "yh" },
        ],
      },
      {
        label: "宁波",
        value: "nb",
        children: [
          { label: "海曙区", value: "hs" },
          { label: "江北区", value: "jb" },
        ],
      },
    ],
  },
  {
    label: "江苏",
    value: "js",
    children: [
      {
        label: "南京",
        value: "nj",
        children: [
          { label: "玄武区", value: "xw" },
          { label: "秦淮区", value: "qh" },
        ],
      },
    ],
  },
];
export const paginationCurrent = ref(1);
export const paginationSize = ref(10);
export const collapseActive = ref(["item1"]);
export const collapseItems = [
  { key: "item1", title: "折叠面板 1", content: "这是折叠面板 1 的内容" },
  { key: "item2", title: "折叠面板 2", content: "这是折叠面板 2 的内容" },
  { key: "item3", title: "折叠面板 3", content: "这是折叠面板 3 的内容" },
];
export const timelineItems = [
  { label: "2024-01-01", description: "项目启动", color: "primary" },
  { label: "2024-02-01", description: "需求评审完成", color: "success" },
  { label: "2024-03-01", description: "开发阶段", color: "" },
  { label: "2024-04-01", description: "测试阶段", color: "warning" },
];
export const listData = [
  { title: "列表项 1", description: "这是列表项 1 的描述" },
  { title: "列表项 2", description: "这是列表项 2 的描述" },
  { title: "列表项 3", description: "这是列表项 3 的描述" },
];
export const dropdownItems = [
  { label: "操作 1", key: "op1" },
  { label: "操作 2", key: "op2" },
  { label: "操作 3", key: "op3", disabled: true },
];

// ==================== Layout ====================
export const layoutCollapsed = ref(false);
export const layoutActiveKey = ref("dashboard");
export const layoutActiveTab = ref("home");
export const layoutTabs = ref<TabItem[]>([
  { key: "home", label: "首页", closable: false, description: "返回系统首页" },
  { key: "dashboard", label: "仪表盘", closable: true, description: "查看系统数据统计" },
  { key: "users", label: "用户管理", closable: true, description: "管理系统用户账号" },
  { key: "content", label: "内容管理", closable: true, description: "管理发布的内容" },
  { key: "orders", label: "订单管理", closable: true, description: "处理客户订单" },
  { key: "products", label: "商品管理", closable: true, description: "管理商品库存" },
  { key: "analytics", label: "数据分析", closable: true, description: "查看数据报告" },
  { key: "settings", label: "系统设置", closable: true, description: "配置系统参数" },
  { key: "logs", label: "操作日志", closable: true, description: "审计操作记录" },
  { key: "backup", label: "备份恢复", closable: true, description: "数据备份与恢复" },
]);
export const layoutUserInfo = {
  name: "Admin",
  avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Admin",
  role: "管理员",
};

// Simplified layout menu
export const layoutMenuItems: MenuItem[] = [
  {
    key: "dashboard",
    label: "仪表盘",
    icon: "📊",
    children: [
      { key: "dash-overview", label: "数据概览" },
      { key: "dash-charts", label: "图表配置" },
      { key: "dash-reports", label: "报表管理" },
    ],
  },
  {
    key: "content",
    label: "内容管理",
    icon: "📝",
    children: [
      { key: "content-articles", label: "文章管理" },
      { key: "content-media", label: "媒体库" },
      { key: "content-comments", label: "评论管理" },
    ],
  },
  {
    key: "orders",
    label: "订单管理",
    icon: "📦",
    children: [
      { key: "orders-list", label: "订单列表" },
      { key: "orders-refund", label: "退款管理" },
    ],
  },
  {
    key: "users",
    label: "用户管理",
    icon: "👥",
    children: [
      { key: "users-list", label: "用户列表" },
      { key: "users-roles", label: "角色管理" },
    ],
  },
  {
    key: "analytics",
    label: "数据分析",
    icon: "📈",
    children: [
      { key: "analytics-overview", label: "数据概览" },
      { key: "analytics-users", label: "用户分析" },
      { key: "analytics-business", label: "业务分析" },
    ],
  },
  {
    key: "settings",
    label: "系统设置",
    icon: "⚙️",
    extra: "10",
    children: [
      { key: "settings-basic", label: "基础设置" },
      { key: "settings-security", label: "安全设置" },
      { key: "settings-notification", label: "通知设置" },
    ],
  },
];

export function handleLayoutMenuClick(key: string) {
  layoutActiveKey.value = key;
  Notification.info({ title: "菜单点击", message: `点击了菜单: ${key}` });
}

export function handleLayoutTabChange(key: string) {
  layoutActiveTab.value = key;
  Notification.info({ title: "标签切换", message: `切换到: ${key}` });
}

export function handleLayoutTabReorder(payload: { from: number; to: number }) {
  const { from, to } = payload;
  const tabs = [...layoutTabs.value];
  const [movedTab] = tabs.splice(from, 1);
  if (!movedTab) return;
  tabs.splice(to, 0, movedTab);
  layoutTabs.value = tabs;
  Notification.info({ title: "标签排序", message: "标签已重新排序" });
}

export function handleLayoutUserCommand(command: string) {
  if (command === "logout") {
    Notification.success({ title: "退出登录", message: "正在退出登录..." });
  } else {
    Notification.info({ title: "用户操作", message: `执行: ${command}` });
  }
}

// ==================== Notification drawer ====================
export const notificationCount = ref(12);
export const showNotificationDrawer = ref(false);
export const notificationItems = [
  {
    id: 1,
    type: "system",
    icon: "🛡️",
    title: "系统维护通知",
    content: "系统将于今晚 23:00-02:00 进行维护升级",
    time: "5 分钟前",
    unread: true,
  },
  {
    id: 2,
    type: "order",
    icon: "📦",
    title: "订单提醒",
    content: "您有 3 笔订单待处理",
    time: "30 分钟前",
    unread: true,
  },
  {
    id: 3,
    type: "user",
    icon: "💬",
    title: "用户消息",
    content: "用户「张三」提交了新的工单",
    time: "1 小时前",
    unread: true,
  },
  {
    id: 4,
    type: "approval",
    icon: "✅",
    title: "审批待办",
    content: "您有一个审批申请待处理",
    time: "2 小时前",
    unread: true,
  },
  {
    id: 5,
    type: "system",
    icon: "🔔",
    title: "版本更新",
    content: "yd-admin v0.1.17 已发布",
    time: "昨天",
    unread: false,
  },
  {
    id: 6,
    type: "order",
    icon: "📊",
    title: "周报提醒",
    content: "本周数据报告已生成",
    time: "昨天",
    unread: false,
  },
  {
    id: 7,
    type: "user",
    icon: "⭐",
    title: "新功能上线",
    content: "AI 对话组件已集成",
    time: "3 天前",
    unread: false,
  },
];

export function handleNotificationClick() {
  showNotificationDrawer.value = true;
}

export function handleNotificationItemClick(item: (typeof notificationItems)[0]) {
  if (item.unread) {
    item.unread = false;
    notificationCount.value = Math.max(0, notificationCount.value - 1);
  }
  Notification.info({ title: item.title, message: item.content });
}

export function handleMarkAllRead() {
  notificationItems.forEach((item) => {
    item.unread = false;
  });
  notificationCount.value = 0;
  Notification.success({ title: "已全部标记为已读", message: "" });
}

// ==================== Searchable / Permission sidebar ====================
export const searchableCollapsed = ref(false);
export const searchableActiveKey = ref("dashboard");
export const searchableMenuItems = [
  { key: "dashboard", label: "仪表盘", icon: "📊" },
  { key: "users", label: "用户管理", icon: "👥" },
  { key: "products", label: "商品管理", icon: "🛍️" },
  { key: "orders", label: "订单管理", icon: "📦" },
  {
    key: "settings",
    label: "系统设置",
    icon: "⚙️",
    children: [
      { key: "basic", label: "基础设置" },
      { key: "security", label: "安全设置" },
      { key: "notification", label: "通知设置" },
      { key: "backup", label: "备份恢复" },
    ],
  },
  {
    key: "analytics",
    label: "数据分析",
    icon: "📈",
    children: [
      { key: "traffic", label: "流量分析" },
      { key: "sales", label: "销售数据" },
      { key: "reports", label: "报表导出" },
    ],
  },
];

export const permCollapsed = ref(false);
export const permActiveKey = ref("dashboard");
export const currentRole = ref<"admin" | "editor" | "viewer">("admin");
export const permissionMenuItems = [
  { key: "dashboard", label: "仪表盘", icon: "📊", roles: ["admin", "editor", "viewer"] },
  { key: "products", label: "商品管理", icon: "🛍️", roles: ["admin", "editor"] },
  { key: "orders", label: "订单管理", icon: "📦", roles: ["admin", "editor"] },
  { key: "analytics", label: "数据分析", icon: "📈", roles: ["admin", "editor"] },
  { key: "settings", label: "系统设置", icon: "⚙️", roles: ["admin"] },
];
export function toggleUserRole() {
  const roles: Array<"admin" | "editor" | "viewer"> = ["admin", "editor", "viewer"];
  const idx = roles.indexOf(currentRole.value);
  currentRole.value = roles[(idx + 1) % roles.length] ?? "admin";
}

// ==================== Steps / Stepper / Tabs ====================
export const stepsCurrent = ref(0);
export const stepperCurrent = ref(0);
export const activeTab = ref("users");
export const activeTab2 = ref("users");
export const activeTab3 = ref("users");
export const activeTab4 = ref("users");
export const activeTab5 = ref("users");
export const activeTab6 = ref("users");
export const activeTab7 = ref("users");
export const activeTab8 = ref("users");
export const activeTab9 = ref("users");
export const editableActiveTab = ref("dashboard");

// ==================== Upload ====================
export const uploadFiles = ref<UploadFile[]>([]);

// ==================== Image preview ====================
export const imagePreviewUrls = [
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Zoe",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Jack",
];

// ==================== Menu badges ====================
export const menuItemsWithBadge: MenuRenderItem[] = [
  {
    label: "消息通知",
    key: "notification",
    icon: "🔔",
    badge: 12,
    badgeType: "danger",
    children: [
      { label: "系统消息", key: "noti-system", badge: 5, badgeType: "primary" },
      { label: "用户消息", key: "noti-user", badge: 3, badgeType: "warning" },
      { label: "订单提醒", key: "noti-order", badge: "99+", badgeType: "danger" },
    ],
  },
  {
    label: "待办事项",
    key: "todo",
    icon: "📋",
    badge: 7,
    badgeType: "warning",
    children: [
      { label: "审批等待", key: "todo-approve", badge: 2, badgeType: "danger" },
      { label: "任务提醒", key: "todo-task", badge: 4, badgeType: "warning" },
    ],
  },
];

// ==================== FilterCriteria ====================
export const filterConfig: CrudPageFilter[] = [
  { type: "input", field: "keyword", label: "关键词", placeholder: "请输入关键词" },
  {
    type: "select",
    field: "status",
    label: "状态",
    options: [
      { label: "启用", value: "enabled" },
      { label: "禁用", value: "disabled" },
    ],
  },
  { type: "date", field: "date", label: "日期" },
  { type: "daterange", field: "dateRange", label: "日期范围" },
];
export const filterValues = ref<Record<string, unknown>>({});
export function handleFilterQuery(params: Record<string, unknown>) {
  Notification.success({ title: "查询", message: `筛选参数: ${JSON.stringify(params)}` });
}
export function handleFilterReset() {
  Notification.info({ title: "已重置", message: "筛选条件已重置" });
}

// ==================== onMounted ====================
onMounted(() => {
  document.documentElement.setAttribute("data-theme", theme.value);
});
