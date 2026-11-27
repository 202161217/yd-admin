// 从已删除的 apps/demo 演示区提取（该工程已于 2026-11-06 移除，交互预览由 playground 承担）
// Yd* component imports removed — registered globally via VitePress theme/index.ts
// 6 demo child component imports removed
// onMounted anchor-scroll block removed (Playground doesn't use anchor nav)
// All top-level const/function/let → export for section components to import

import { ref, computed, watch } from "vue";
import {
  Message,
  Notification,
  useFontSize,
  createApprovalStencilGroups,
  createApprovalFlowRules,
  registerApprovalNodeRenderers,
  applyApprovalInstanceState,
} from "yd-admin";
import type {
  FontSize,
  CalendarEvent,
  FlowNode,
  FlowConnection,
  StencilGroup,
  ContextMenuItem,
  MenuItem,
  MenuRenderItem,
  CrudPageFilter,
  TabItem,
  TableRow,
  UploadFile,
} from "yd-admin";
import type { Column } from "../../../../src/components/data-display/table/types";
import type { CalendarDay } from "../../../../src/components/base/calendar/types";

// 类型：barrel 未透出 Column / SuggestionItem，按 demo 既有约定走深路径
// CalendarDay 在根 barrel 会与 composables 的同名声明静默冲突（见 base/index.ts 注释），故走深路径

// Demo data refs
export const inputNumberValue = ref(50);
export const pinInputValue = ref("");
export const calendarValue = ref("");

// AgentWorkflow 状态操作反馈

// Copilot 悬浮助手：内置组合 / popover / 插槽模式

// SourcePanel 来源面板 demo 数据

// Calendar demo events
/** 取 YYYY-MM-DD（noUncheckedIndexedAccess 下 split 结果可能 undefined，需兜底） */
export function toDateStr(offsetDays = 0): string {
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

// CrudPage data

// FlowChart data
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

// 非 autoFit 验收区：节点铺在 1:1 视口之外，必须缩放/平移才看得全；对角连线互相交叉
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

// ── Approval flow preset demo（R5）──
registerApprovalNodeRenderers();

export const approvalStencilGroups = computed(() => createApprovalStencilGroups());
export const approvalRules = computed(() => createApprovalFlowRules());

// 审批人选项源（开放协议）：应用侧从组织架构/角色接口取数后传入，面板把规则值升级为下拉；
// 不传则该类型维持自由输入——组件库不绑定任何后端协议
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

// 属性面板会就地写回节点/连线，需传入响应式数组编辑效果才可见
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

// 运行态：经装饰器回填实例状态后传入（切回编辑态即原始数据）
export const APPROVAL_INSTANCE = {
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

// SchemaForm data

// LoadingBar state
export const loadingBarPercent = ref(60);
export const loadingBarStatus = ref<"normal" | "success" | "error">("normal");

// ContextMenu state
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

// AI ChatBubble data

// ===== ChatPage 深度交互演示 =====

/** 选区工具条动作：ask 直接提问，explain 追加解释指令，edit 已由组件回填输入框 */

// Artifacts 版本对比演示

// PromptInput

// Conversation 为纯 slot 容器，消息由子节点提供（见 #conversation 段）

// Reasoning data

// CodeBlock data

// R7b：default slot 代码源（mustache 表达式保留换行）

// R7c：Markdown 代码块接管示例

// R7d：shiki 高亮引擎示例（懒加载 optional peer，双主题 CSS 变量产物）

// Markdown data

// StreamingText data

// Suggestion data（SuggestionItem 必填 text，value 为选项值）

// Sources data

// ModelSelector data
export const selectedModel = ref("gpt-4o");

// Theme（明暗 + 企业主题），统一由 ConfigProvider 注入
export const theme = ref<"light" | "dark" | "corporate">("light");
export function toggleTheme() {
  const themes: ("light" | "dark" | "corporate")[] = ["light", "dark", "corporate"];
  const idx = themes.indexOf(theme.value);
  // noUncheckedIndexedAccess：取模索引仍视为可能 undefined，回落到首个主题
  theme.value = themes[(idx + 1) % themes.length] ?? "light";
}

// 同步 data-theme 到 <html>，使 body 背景色随主题切换
watch(theme, (val) => {
  document.documentElement.setAttribute("data-theme", val);
});

// 书写方向（RTL 演示）：ConfigProvider 会同步到 <html dir>，
// 这样 Teleport 到 body 的浮层也能拿到方向。
export const textDirection = ref<"ltr" | "rtl">("ltr");

const { fontSize, setFontSize } = useFontSize();
export const sizeOptions: FontSize[] = ["mini", "small", "medium", "large"];
export function cycleSize() {
  const idx = sizeOptions.indexOf(fontSize.value);
  // noUncheckedIndexedAccess：取模索引仍视为可能 undefined，回落到首个尺寸
  setFontSize(sizeOptions[(idx + 1) % sizeOptions.length] ?? "medium");
}

// Input state
export const inputDefault = ref("");
export const inputBordered = ref("");
export const inputFilled = ref("");
export const inputUnderlined = ref("");
export const inputClearable = ref("");
export const inputPassword = ref("");
export const inputWordLimit = ref("");

// Select state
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

// TreeSelect state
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

// ColorPicker state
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

// Switch state
export const switchXS = ref(false);
export const switchSM = ref(true);
export const switchMD = ref(false);
export const switchLG = ref(true);
export const switchActive = ref(true);
export const switchInactive = ref(false);

// Checkbox state
export const checkbox1 = ref(false);
export const checkbox2 = ref(true);
export const checkbox3 = ref(false);

// Radio state
export const radioValue = ref("a");

// Tag state
export const visibleTags = ref(["Vue", "TypeScript", "Vite", "Tailwind"]);
export function removeTag(tag: string) {
  visibleTags.value = visibleTags.value.filter((t) => t !== tag);
}

// Form state

// Login state

// Modal state
export const modalVisible = ref(false);
export const modalVisible2 = ref(false);

// Drawer state
export const drawerLeft = ref(false);
export const drawerRight = ref(false);
export const drawerTop = ref(false);
export const drawerBottom = ref(false);

// Tree state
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
      {
        key: "a-2",
        title: "package.json",
        prefixIcon: "⚙️",
        suffixText: "config",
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

export const treeContextMenuItems: ContextMenuItem[] = [
  { key: "add", label: "新增子节点", icon: "➕" },
  { key: "edit", label: "编辑节点", icon: "✏️" },
  { key: "delete", label: "删除节点", icon: "🗑️" },
  { key: "sep1", separator: true },
  { key: "copy", label: "复制节点", icon: "📋" },
  { key: "paste", label: "粘贴为子节点", icon: "📌" },
];

export const lastContextMenuNode = ref<{ title: string; key: string } | null>(null);

export function handleTreeContextmenu(_event: MouseEvent, node: { title: string; key: string }) {
  lastContextMenuNode.value = { title: node.title, key: node.key };
}

export const treeSlotNodes = [
  {
    key: "s-1",
    title: "设计资源",
    isNew: true,
    children: [
      { key: "s-1-1", title: "图标库", isNew: true },
      { key: "s-1-2", title: "配色方案" },
      { key: "s-1-3", title: "字体资源" },
    ],
  },
  {
    key: "s-2",
    title: "开发工具",
    children: [
      { key: "s-2-1", title: "代码生成器", isNew: true },
      { key: "s-2-2", title: "API 调试" },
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
  {
    key: "c-2",
    title: "部门 B",
    prefixIcon: "🏢",
    suffixText: "2 人",
    children: [
      { key: "c-2-1", title: "赵六", prefixIcon: "👤", suffixText: "设计" },
      { key: "c-2-2", title: "孙七", prefixIcon: "👤", suffixText: "产品" },
    ],
  },
];

// Menu state for image demo
export const menuActiveImage = ref("");

// Table state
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

// Large table data for virtual scroll demo
export function generateLargeTableData(
  count: number,
): { name: string; age: number; city: string; role: string }[] {
  const cities = ["北京", "上海", "深圳", "广州", "杭州", "成都", "武汉", "南京"];
  const roles = [
    "前端工程师",
    "后端工程师",
    "UI 设计师",
    "产品经理",
    "测试工程师",
    "运维工程师",
    "数据分析师",
  ];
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

// Table header & content alignment demo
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
export const headerAlignData = [
  { name: "张三", age: 28, city: "北京", role: "前端工程师" },
  { name: "李四", age: 32, city: "上海", role: "后端工程师" },
  { name: "王五", age: 25, city: "深圳", role: "UI 设计师" },
  { name: "赵六", age: 30, city: "广州", role: "产品经理" },
  { name: "孙七", age: 27, city: "杭州", role: "测试工程师" },
];

// Auto-generated columns centering demo
export const autoColumnsMode = ref<"normal" | "virtual" | "radio">("normal");
export const autoColumnsTableColumns = ref([
  { title: "姓名", key: "name", width: "120px" },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "城市", key: "city", width: "100px" },
  { title: "职位", key: "role", width: "120px", align: "right" as const },
]);

watch(headerAlignMode, (val) => {
  console.debug("[headerAlign] header mode changed to:", val);
  console.debug(
    "[headerAlign] columns:",
    headerAlignColumns.value.map((c) => ({
      key: c.key,
      headerAlign: c.headerAlign,
      align: c.align,
    })),
  );
});
watch(contentAlignMode, (val) => {
  console.debug("[headerAlign] content mode changed to:", val);
});

// Table edit demo data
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

// Table action column demo data
export const tableActionData = [
  { id: 1, name: "张三", age: 28, city: "北京", role: "前端工程师" },
  { id: 2, name: "李四", age: 32, city: "上海", role: "后端工程师" },
  { id: 3, name: "王五", age: 25, city: "深圳", role: "UI 设计师" },
  { id: 4, name: "赵六", age: 30, city: "广州", role: "产品经理" },
  { id: 5, name: "孙七", age: 27, city: "杭州", role: "测试工程师" },
];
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

// Table fixed action column demo data
export const tableFixedActionData = Array.from({ length: 15 }, (_, i) => ({
  id: i + 1,
  name: `用户 ${i + 1}`,
  age: 20 + (i % 30),
  city: ["北京", "上海", "广州", "深圳", "杭州"][i % 5],
  role: ["前端工程师", "后端工程师", "UI 设计师", "产品经理", "测试工程师"][i % 5],
  email: `user${i + 1}@example.com`,
}));
export const tableFixedActionColumns = [
  { title: "姓名", key: "name", width: "100px", fixed: "left" as const },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "城市", key: "city", width: "100px" },
  { title: "职位", key: "role", width: "120px" },
  { title: "邮箱", key: "email", width: "180px" },
  { title: "电话", key: "phone", width: "140px" },
  { title: "部门", key: "department", width: "120px" },
  {
    title: "操作",
    key: "action",
    width: "200px",
    fixed: "right" as const,
    align: "center" as const,
    slots: { default: "action" },
  },
];
export function handleTableAction(action: string, row: TableRow) {
  Notification.info({ title: action, message: `对用户 "${String(row.name)}" 执行${action}操作` });
}

// Menu state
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

// Breadcrumb state
export const breadcrumbItems = [
  { label: "首页", to: "/" },
  { label: "组件库", to: "/components" },
  { label: "演示页面" },
];

// Message
/** Message / Notification 共用的四种语义类型，用于按 key 分派到对应静态方法 */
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

// Notification
export const notificationPayloads: Record<MessageType, { title: string; message: string }> = {
  info: { title: "通知", message: "这是一条普通通知" },
  success: { title: "成功", message: "操作已成功完成" },
  warning: { title: "警告", message: "请注意，这是一个警告通知" },
  error: { title: "错误", message: "操作失败，请检查后重试" },
};

export function showNotification(type: MessageType) {
  Notification[type](notificationPayloads[type]);
}

// Textarea state
export const textareaValue = ref("");
export const textareaAutosize = ref("");
export const textareaLimit = ref("");

// InputNumber state
export const inputNum1 = ref(50);
export const inputNum2 = ref(3.5);
export const inputNum3 = ref(100);

// New P1/P2 component state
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
  { label: "Svelte", value: "svelte" },
  { label: "Solid", value: "solid" },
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

// Large tree data for virtual scroll demo
export function generateLargeTreeData(
  count: number,
): { key: string; title: string; children?: { key: string; title: string }[] }[] {
  const nodes = [];
  for (let i = 1; i <= count; i++) {
    nodes.push({
      key: String(i),
      title: `节点 ${i}`,
      children:
        i <= count / 2
          ? [
              { key: `${i}-1`, title: `子节点 ${i}-1` },
              { key: `${i}-2`, title: `子节点 ${i}-2` },
            ]
          : undefined,
    });
  }
  return nodes;
}
export const largeTreeNodes = generateLargeTreeData(500);
export const dropdownItems = [
  { label: "操作 1", key: "op1" },
  { label: "操作 2", key: "op2" },
  { label: "操作 3", key: "op3", disabled: true },
];
/**
 * YdDropdown 的 `select` 载荷（只用到了 `label`）。
 *
 * ⚠️ 两处约束，改这里之前先读：
 *   1. `DropdownItem` 目前**未从包根导出**，所以这里按实际用到的字段结构化声明；
 *      字段名若在组件侧漂移，这里的赋值会立刻报类型错（不是静默漂移）。
 *   2. **不要把这个处理器改回模板内联箭头** `@select="(item) => Notification.info(...)"`。
 *      `vue-tsc` 3.3.13 的 `@vue/language-core` 对「**导入的绑定** + 显式内联箭头」
 *      会生成 `Notification.value`（把 `setup-maybe-ref` 一律当 ref 解包），
 *      而 `Notification` 是普通对象 → 报 TS2339。运行时用 `_unref()`，是正确的，
 *      纯属该版本的类型侧假阳性。判据见 memory/2026-10-13.md 的 A/B/C/D/E 探针。
 */
export function handleDropdownSelect(item: { label: string }) {
  Notification.info(`选择了: ${item.label}`);
}
export const stepsItems = [
  { title: "步骤 1", description: "描述信息" },
  { title: "步骤 2", description: "描述信息" },
  { title: "步骤 3", description: "描述信息" },
];
export const stepsCurrent = ref(0);

export const stepperItems = [
  { title: "填写信息", description: "请填写基本信息" },
  { title: "确认订单", description: "请确认订单内容" },
  { title: "支付完成", description: "支付并完成交易" },
];
export const stepperCurrent = ref(0);

// Tabs state - multiple tabs for different styles
export const tabItems = [
  {
    label: "用户管理",
    key: "users",
    closable: true,
    description: "管理系统用户账号、权限分配和用户数据统计",
  },
  {
    label: "配置管理",
    key: "config",
    closable: true,
    description: "配置系统全局参数、主题、通知规则等",
  },
  {
    label: "角色管理",
    key: "role",
    closable: true,
    description: "管理系统角色、角色权限和菜单访问控制",
  },
  {
    label: "任务管理",
    key: "task",
    closable: true,
    description: "管理系统定时任务、执行日志和任务调度",
  },
];
export const tabItemsWithIcon = [
  {
    label: "用户",
    key: "users",
    icon: "👤",
    description: "管理系统用户账号、权限分配和用户数据统计",
  },
  { label: "配置", key: "config", icon: "⚙️", description: "配置系统全局参数、主题、通知规则等" },
  { label: "角色", key: "role", icon: "🎭", description: "管理系统角色、角色权限和菜单访问控制" },
  { label: "任务", key: "task", icon: "📋", description: "管理系统定时任务、执行日志和任务调度" },
];
export const longTabItems = [
  ...tabItems,
  { label: "订单管理", key: "order", closable: true },
  { label: "商品管理", key: "product", closable: true },
  { label: "报表管理", key: "report", closable: true },
  { label: "库存管理", key: "stock", closable: true },
  { label: "物流管理", key: "logistics", closable: true },
];
export const activeTab = ref("users");
export const activeTab2 = ref("users");
export const activeTab3 = ref("users");
export const activeTab4 = ref("users");
export const activeTab5 = ref("users");
export const activeTab6 = ref("users");
export const activeTab7 = ref("users");
export const activeTab8 = ref("users");
export const activeTab9 = ref("users");

// Editable tabs demo - interactive closable list with a pinned (non-closable) tab
export const editableActiveTab = ref("dashboard");
export const editableTabList = ref([
  { key: "home", label: "首页", closable: false, description: "固定标签，不可关闭" },
  { key: "dashboard", label: "仪表盘", closable: true },
  { key: "users", label: "用户管理", closable: true },
  { key: "config", label: "配置管理", closable: true },
  { key: "role", label: "角色管理", closable: true },
]);

// Menu with sub-menus for waterfall demo
export const menuItemsWithSub = [
  { label: "仪表盘", key: "dashboard", icon: "📊" },
  {
    label: "用户管理",
    key: "users",
    icon: "👥",
    children: [
      { label: "用户列表", key: "users-list" },
      { label: "用户角色", key: "users-role" },
      { label: "权限设置", key: "users-perm" },
      { label: "用户分组", key: "users-group" },
      { label: "操作日志", key: "users-log" },
      { label: "导入导出", key: "users-import" },
    ],
  },
  {
    label: "内容管理",
    key: "content",
    icon: "📝",
    children: [
      {
        label: "文章管理",
        key: "content-article",
        children: [
          { label: "文章列表", key: "content-article-list" },
          { label: "分类管理", key: "content-article-cat" },
          { label: "标签管理", key: "content-article-tag" },
          { label: "评论管理", key: "content-article-comment" },
          { label: "草稿管理", key: "content-article-draft" },
          { label: "回收站", key: "content-article-trash" },
        ],
      },
      {
        label: "媒体管理",
        key: "content-media",
        children: [
          { label: "图片库", key: "content-media-img" },
          { label: "视频库", key: "content-media-video" },
          { label: "文件库", key: "content-media-file" },
        ],
      },
      {
        label: "专题管理",
        key: "content-topic",
        children: [
          { label: "专题列表", key: "content-topic-list" },
          { label: "专题模板", key: "content-topic-tpl" },
        ],
      },
      {
        label: "互动管理",
        key: "content-interactive",
        children: [
          { label: "评论管理", key: "content-comment" },
          { label: "问卷调查", key: "content-survey" },
          { label: "投票管理", key: "content-vote" },
          { label: "留言管理", key: "content-message" },
        ],
      },
      {
        label: "运营管理",
        key: "content-operation",
        children: [
          { label: "广告管理", key: "content-ad" },
          { label: "公告管理", key: "content-notice" },
          { label: "友情链接", key: "content-link" },
        ],
      },
      {
        label: "安全管理",
        key: "content-security",
        children: [
          { label: "敏感词库", key: "content-sensitive" },
          { label: "内容审核", key: "content-audit" },
        ],
      },
      {
        label: "发布管理",
        key: "content-publish",
        children: [
          { label: "定时发布", key: "content-schedule" },
          { label: "发布记录", key: "content-publish-log" },
          { label: "版本管理", key: "content-version" },
        ],
      },
      {
        label: "栏目管理",
        key: "content-column",
        children: [
          { label: "栏目列表", key: "content-column-list" },
          { label: "栏目排序", key: "content-column-sort" },
        ],
      },
      {
        label: "模板管理",
        key: "content-template",
        children: [
          { label: "页面模板", key: "content-tpl-page" },
          { label: "组件模板", key: "content-tpl-component" },
          { label: "样式管理", key: "content-tpl-style" },
        ],
      },
      {
        label: "标签管理",
        key: "content-tag",
        children: [
          { label: "标签列表", key: "content-tag-list" },
          { label: "标签合并", key: "content-tag-merge" },
        ],
      },
      {
        label: "分类管理",
        key: "content-category",
        children: [
          { label: "分类列表", key: "content-cat-list" },
          { label: "分类排序", key: "content-cat-sort" },
        ],
      },
      {
        label: "搜索管理",
        key: "content-search",
        children: [
          { label: "搜索配置", key: "content-search-config" },
          { label: "搜索词统计", key: "content-search-stats" },
          { label: "搜索结果优化", key: "content-search-optimize" },
        ],
      },
      {
        label: "推荐管理",
        key: "content-recommend",
        children: [
          { label: "热门推荐", key: "content-rec-hot" },
          { label: "编辑推荐", key: "content-rec-editor" },
        ],
      },
      {
        label: "置顶管理",
        key: "content-top",
        children: [
          { label: "置顶列表", key: "content-top-list" },
          { label: "置顶规则", key: "content-top-rule" },
        ],
      },
      {
        label: "推送管理",
        key: "content-push",
        children: [
          { label: "消息推送", key: "content-push-msg" },
          { label: "邮件推送", key: "content-push-email" },
          { label: "短信推送", key: "content-push-sms" },
        ],
      },
      {
        label: "统计管理",
        key: "content-stats",
        children: [
          { label: "访问统计", key: "content-stats-visit" },
          { label: "阅读统计", key: "content-stats-read" },
        ],
      },
      {
        label: "备份管理",
        key: "content-backup",
        children: [
          { label: "数据备份", key: "content-backup-data" },
          { label: "数据恢复", key: "content-backup-restore" },
        ],
      },
      {
        label: "导入管理",
        key: "content-import",
        children: [
          { label: "Excel 导入", key: "content-import-excel" },
          { label: "CSV 导入", key: "content-import-csv" },
        ],
      },
      {
        label: "导出管理",
        key: "content-export",
        children: [
          { label: "PDF 导出", key: "content-export-pdf" },
          { label: "Word 导出", key: "content-export-word" },
        ],
      },
      {
        label: "缓存管理",
        key: "content-cache",
        children: [
          { label: "缓存清理", key: "content-cache-clear" },
          { label: "缓存配置", key: "content-cache-config" },
        ],
      },
      {
        label: "队列管理",
        key: "content-queue",
        children: [
          { label: "任务队列", key: "content-queue-task" },
          { label: "失败重试", key: "content-queue-retry" },
        ],
      },
      {
        label: "日志管理",
        key: "content-log",
        children: [
          { label: "操作日志", key: "content-log-action" },
          { label: "系统日志", key: "content-log-system" },
        ],
      },
      {
        label: "权限管理",
        key: "content-perm",
        children: [
          { label: "角色管理", key: "content-perm-role" },
          { label: "权限分配", key: "content-perm-assign" },
        ],
      },
      {
        label: "通知管理",
        key: "content-notify",
        children: [
          { label: "系统通知", key: "content-notify-system" },
          { label: "用户通知", key: "content-notify-user" },
        ],
      },
      {
        label: "举报管理",
        key: "content-report",
        children: [
          { label: "举报列表", key: "content-report-list" },
          { label: "举报处理", key: "content-report-handle" },
        ],
      },
      {
        label: "反馈管理",
        key: "content-feedback",
        children: [
          { label: "用户反馈", key: "content-feedback-user" },
          { label: "反馈回复", key: "content-feedback-reply" },
        ],
      },
      {
        label: "客服管理",
        key: "content-service",
        children: [
          { label: "在线客服", key: "content-service-online" },
          { label: "工单管理", key: "content-service-ticket" },
        ],
      },
      {
        label: "会员管理",
        key: "content-member",
        children: [
          { label: "会员等级", key: "content-member-level" },
          { label: "会员权益", key: "content-member-benefit" },
        ],
      },
      {
        label: "积分管理",
        key: "content-point",
        children: [
          { label: "积分规则", key: "content-point-rule" },
          { label: "积分记录", key: "content-point-record" },
        ],
      },
      {
        label: "活动管理",
        key: "content-activity",
        children: [
          { label: "活动列表", key: "content-activity-list" },
          { label: "活动报名", key: "content-activity-signup" },
        ],
      },
      {
        label: "优惠券管理",
        key: "content-coupon",
        children: [
          { label: "优惠券列表", key: "content-coupon-list" },
          { label: "发放记录", key: "content-coupon-send" },
        ],
      },
      {
        label: "红包管理",
        key: "content-redpacket",
        children: [
          { label: "红包列表", key: "content-redpacket-list" },
          { label: "领取记录", key: "content-redpacket-take" },
        ],
      },
      {
        label: "邀请管理",
        key: "content-invite",
        children: [
          { label: "邀请码管理", key: "content-invite-code" },
          { label: "邀请记录", key: "content-invite-record" },
        ],
      },
      {
        label: "分享管理",
        key: "content-share",
        children: [
          { label: "分享统计", key: "content-share-stats" },
          { label: "分享配置", key: "content-share-config" },
        ],
      },
      {
        label: "收藏管理",
        key: "content-favorite",
        children: [
          { label: "收藏列表", key: "content-favorite-list" },
          { label: "收藏统计", key: "content-favorite-stats" },
        ],
      },
      {
        label: "浏览管理",
        key: "content-browse",
        children: [
          { label: "浏览记录", key: "content-browse-record" },
          { label: "浏览统计", key: "content-browse-stats" },
        ],
      },
      {
        label: "下载管理",
        key: "content-download",
        children: [
          { label: "下载列表", key: "content-download-list" },
          { label: "下载统计", key: "content-download-stats" },
        ],
      },
      {
        label: "上传管理",
        key: "content-upload",
        children: [
          { label: "上传记录", key: "content-upload-record" },
          { label: "上传配置", key: "content-upload-config" },
        ],
      },
      {
        label: "存储管理",
        key: "content-storage",
        children: [
          { label: "存储空间", key: "content-storage-space" },
          { label: "存储配置", key: "content-storage-config" },
        ],
      },
      {
        label: "CDN管理",
        key: "content-cdn",
        children: [
          { label: "CDN配置", key: "content-cdn-config" },
          { label: "CDN统计", key: "content-cdn-stats" },
        ],
      },
      {
        label: "域名管理",
        key: "content-domain",
        children: [
          { label: "域名列表", key: "content-domain-list" },
          { label: "域名解析", key: "content-domain-dns" },
        ],
      },
      {
        label: "SSL管理",
        key: "content-ssl",
        children: [
          { label: "证书管理", key: "content-ssl-cert" },
          { label: "证书续签", key: "content-ssl-renew" },
        ],
      },
      {
        label: "防火墙管理",
        key: "content-firewall",
        children: [
          { label: "规则配置", key: "content-firewall-rule" },
          { label: "拦截记录", key: "content-firewall-log" },
        ],
      },
      {
        label: "监控管理",
        key: "content-monitor",
        children: [
          { label: "服务监控", key: "content-monitor-service" },
          { label: "告警配置", key: "content-monitor-alert" },
        ],
      },
      {
        label: "性能管理",
        key: "content-performance",
        children: [
          { label: "性能分析", key: "content-perf-analysis" },
          { label: "优化建议", key: "content-perf-suggest" },
        ],
      },
      {
        label: "版本管理",
        key: "content-version-mgr",
        children: [
          { label: "版本列表", key: "content-version-list" },
          { label: "版本对比", key: "content-version-compare" },
        ],
      },
      {
        label: "灰度管理",
        key: "content-gray",
        children: [
          { label: "灰度发布", key: "content-gray-release" },
          { label: "灰度策略", key: "content-gray-strategy" },
        ],
      },
      {
        label: "回滚管理",
        key: "content-rollback",
        children: [
          { label: "回滚记录", key: "content-rollback-record" },
          { label: "回滚配置", key: "content-rollback-config" },
        ],
      },
      {
        label: "审计管理",
        key: "content-audit-mgr",
        children: [
          { label: "审计日志", key: "content-audit-log" },
          { label: "审计报告", key: "content-audit-report" },
        ],
      },
    ],
  },
  {
    label: "商品管理",
    key: "product",
    icon: "🛒",
    children: [
      {
        label: "商品列表",
        key: "product-list",
        children: [
          { label: "全部商品", key: "product-all" },
          { label: "上架商品", key: "product-online" },
          { label: "下架商品", key: "product-offline" },
        ],
      },
      {
        label: "分类管理",
        key: "product-cat",
        children: [
          { label: "一级分类", key: "product-cat-1" },
          { label: "二级分类", key: "product-cat-2" },
        ],
      },
      { label: "品牌管理", key: "product-brand" },
      { label: "规格管理", key: "product-spec" },
      { label: "库存管理", key: "product-stock" },
    ],
  },
  {
    label: "订单管理",
    key: "order",
    icon: "📦",
    children: [
      { label: "订单列表", key: "order-list" },
      { label: "退款管理", key: "order-refund" },
      { label: "发货管理", key: "order-ship" },
      { label: "发票管理", key: "order-invoice" },
    ],
  },
  {
    label: "系统设置",
    key: "settings",
    icon: "⚙️",
    children: [
      {
        label: "基础设置",
        key: "settings-basic",
        children: [
          { label: "站点信息", key: "settings-site" },
          { label: "SEO 设置", key: "settings-seo" },
          { label: "备案信息", key: "settings-icp" },
        ],
      },
      {
        label: "安全设置",
        key: "settings-security",
        children: [
          { label: "登录安全", key: "settings-login" },
          { label: "数据加密", key: "settings-encrypt" },
          { label: "IP 白名单", key: "settings-ip" },
        ],
      },
      { label: "通知设置", key: "settings-notification" },
      { label: "备份恢复", key: "settings-backup" },
      { label: "操作日志", key: "settings-log" },
    ],
  },
  {
    label: "数据分析",
    key: "analytics",
    icon: "📈",
    children: [
      { label: "访问统计", key: "analytics-visit" },
      { label: "用户画像", key: "analytics-user" },
      { label: "转化分析", key: "analytics-convert" },
      { label: "报表导出", key: "analytics-report" },
      { label: "实时监控", key: "analytics-monitor" },
    ],
  },
  {
    label: "外观设置",
    key: "appearance",
    icon: "🎨",
    children: [
      {
        label: "主题设置",
        key: "appearance-theme",
        children: [
          { label: "主题色", key: "appearance-theme-color" },
          { label: "圆角风格", key: "appearance-theme-radius" },
        ],
      },
      {
        label: "快捷键设置",
        key: "appearance-shortcut",
        children: [{ label: "全局快捷键", key: "appearance-shortcut-global" }],
      },
    ],
  },
  { label: "消息中心", key: "message", icon: "💬" },
  { label: "帮助中心", key: "help", icon: "❓" },
];

// Menu state
export const menuActiveBadge = ref("");

// Menu with images for image style demo (3-level structure)
export const menuItemsWithImage = [
  {
    label: "采购管理",
    key: "procurement",
    icon: "🛒",
    children: [
      {
        label: "供应商管理",
        key: "suppliers",
        children: [
          { label: "供应商列表", key: "supplier-list" },
          { label: "新增供应商", key: "supplier-add" },
          { label: "供应商评价", key: "supplier-rating" },
          { label: "合同管理", key: "supplier-contract" },
        ],
      },
      {
        label: "采购订单",
        key: "purchase-orders",
        children: [
          { label: "订单列表", key: "order-list" },
          { label: "新建订单", key: "order-create" },
          { label: "订单审批", key: "order-approve" },
          { label: "入库记录", key: "order-warehouse" },
        ],
      },
      {
        label: "库存管理",
        key: "inventory",
        children: [
          { label: "库存查询", key: "inventory-query" },
          { label: "库存预警", key: "inventory-alert" },
          { label: "出入库记录", key: "inventory-log" },
          { label: "盘点管理", key: "inventory-check" },
        ],
      },
    ],
  },
  {
    label: "销售管理",
    key: "sales",
    icon: "💰",
    children: [
      {
        label: "客户管理",
        key: "customers",
        children: [
          { label: "客户列表", key: "customer-list" },
          { label: "新增客户", key: "customer-add" },
          { label: "客户分类", key: "customer-type" },
          { label: "客户跟进", key: "customer-follow" },
        ],
      },
      {
        label: "销售订单",
        key: "sales-orders",
        children: [
          { label: "订单列表", key: "sales-order-list" },
          { label: "新建订单", key: "sales-order-create" },
          { label: "订单跟踪", key: "sales-order-track" },
          { label: "发票管理", key: "sales-invoice" },
        ],
      },
      {
        label: "售后服务",
        key: "after-sales",
        children: [
          { label: "售后工单", key: "ticket-list" },
          { label: "退换货处理", key: "returns" },
          { label: "投诉处理", key: "complaints" },
          { label: "客户回访", key: "visits" },
        ],
      },
    ],
  },
  {
    label: "项目管理",
    key: "projects",
    icon: "📋",
    children: [
      {
        label: "项目列表",
        key: "project-list",
        children: [
          { label: "我负责的", key: "my-projects" },
          { label: "我参与的", key: "joined-projects" },
          { label: "全部项目", key: "all-projects" },
          { label: "已归档", key: "archived-projects" },
        ],
      },
      {
        label: "任务管理",
        key: "tasks",
        children: [
          { label: "我的任务", key: "my-tasks" },
          { label: "指派任务", key: "assigned-tasks" },
          { label: "任务看板", key: "task-board" },
          { label: "任务统计", key: "task-stats" },
        ],
      },
      {
        label: "团队管理",
        key: "team",
        children: [
          { label: "成员管理", key: "team-members" },
          { label: "角色权限", key: "team-roles" },
          { label: "部门管理", key: "team-dept" },
          { label: "考勤记录", key: "team-attendance" },
        ],
      },
    ],
  },
  {
    label: "系统设置",
    key: "settings",
    icon: "⚙️",
    children: [
      {
        label: "基本设置",
        key: "basic-settings",
        children: [
          { label: "企业信息", key: "company-info" },
          { label: "Logo设置", key: "logo-settings" },
          { label: "主题配置", key: "theme-settings" },
          { label: "语言设置", key: "language-settings" },
        ],
      },
      {
        label: "用户管理",
        key: "user-management",
        children: [
          { label: "用户列表", key: "user-list" },
          { label: "角色管理", key: "role-list" },
          { label: "权限配置", key: "permission-config" },
          { label: "操作日志", key: "operation-log" },
        ],
      },
      {
        label: "系统维护",
        key: "system-maintenance",
        children: [
          { label: "数据备份", key: "data-backup" },
          { label: "日志清理", key: "log-cleanup" },
          { label: "性能监控", key: "performance" },
          { label: "安全设置", key: "security-settings" },
        ],
      },
    ],
  },
];

// Menu with varied content lengths for waterfall demo
export const menuItemsWithVariedContent = [
  {
    label: "内容管理",
    key: "content",
    icon: "📝",
    children: [
      {
        label: "文章管理",
        key: "articles",
        children: [
          { label: "全部文章", key: "all-articles" },
          { label: "写文章", key: "write-article" },
          { label: "草稿箱", key: "drafts" },
          { label: "分类管理", key: "categories" },
          { label: "标签管理", key: "tags" },
          { label: "回收站", key: "trash" },
        ],
      },
      {
        label: "多媒体",
        key: "media",
        children: [
          { label: "图片库", key: "images" },
          { label: "视频库", key: "videos" },
        ],
      },
      {
        label: "评论管理",
        key: "comments",
        children: [{ label: "全部评论", key: "all-comments" }],
      },
      {
        label: "页面管理",
        key: "pages",
        children: [
          { label: "静态页面", key: "static-pages" },
          { label: "模板管理", key: "page-templates" },
          { label: "页面发布", key: "page-publish" },
        ],
      },
      {
        label: "内容审核",
        key: "review",
        children: [
          { label: "待审核", key: "pending-review" },
          { label: "审核历史", key: "review-history" },
        ],
      },
      {
        label: "栏目管理",
        key: "columns",
        children: [
          { label: "栏目列表", key: "column-list" },
          { label: "栏目排序", key: "column-sort" },
          { label: "栏目模板", key: "column-templates" },
        ],
      },
      {
        label: "专题管理",
        key: "topics",
        children: [
          { label: "专题列表", key: "topic-list" },
          { label: "创建专题", key: "create-topic" },
          { label: "专题模板", key: "topic-templates" },
        ],
      },
      {
        label: "广告管理",
        key: "advertisements",
        children: [
          { label: "广告位管理", key: "ad-slots" },
          { label: "广告内容", key: "ad-content" },
          { label: "投放计划", key: "ad-schedule" },
        ],
      },
      {
        label: "友情链接",
        key: "friend-links",
        children: [
          { label: "链接列表", key: "link-list" },
          { label: "链接分类", key: "link-categories" },
          { label: "申请审核", key: "link-approval" },
        ],
      },
      {
        label: "公告管理",
        key: "announcements",
        children: [
          { label: "公告列表", key: "announcement-list" },
          { label: "发布公告", key: "publish-announcement" },
          { label: "公告历史", key: "announcement-history" },
        ],
      },
      {
        label: "问卷管理",
        key: "surveys",
        children: [
          { label: "问卷列表", key: "survey-list" },
          { label: "创建问卷", key: "create-survey" },
          { label: "数据统计", key: "survey-stats" },
        ],
      },
      {
        label: "表单管理",
        key: "forms",
        children: [
          { label: "表单列表", key: "form-list" },
          { label: "创建表单", key: "create-form" },
          { label: "提交记录", key: "form-submissions" },
          { label: "字段管理", key: "form-fields" },
        ],
      },
      {
        label: "知识库",
        key: "knowledge-base",
        children: [
          { label: "知识分类", key: "kb-categories" },
          { label: "知识条目", key: "kb-entries" },
          { label: "热门搜索", key: "kb-hot-search" },
        ],
      },
      {
        label: "下载中心",
        key: "downloads",
        children: [
          { label: "文件列表", key: "download-files" },
          { label: "分类管理", key: "download-categories" },
          { label: "下载统计", key: "download-stats" },
        ],
      },
      {
        label: "话题广场",
        key: "forum-topics",
        children: [
          { label: "话题列表", key: "forum-topic-list" },
          { label: "热门话题", key: "forum-hot-topics" },
          { label: "话题审核", key: "forum-topic-review" },
        ],
      },
      {
        label: "举报管理",
        key: "reports",
        children: [
          { label: "待处理举报", key: "pending-reports" },
          { label: "举报历史", key: "report-history" },
          { label: "举报规则", key: "report-rules" },
        ],
      },
      {
        label: "敏感词库",
        key: "sensitive-words",
        children: [
          { label: "词库列表", key: "word-list" },
          { label: "词库分类", key: "word-categories" },
          { label: "导入导出", key: "word-import-export" },
        ],
      },
      {
        label: "版本管理",
        key: "content-versions",
        children: [
          { label: "版本列表", key: "version-list" },
          { label: "版本对比", key: "version-diff" },
          { label: "版本回滚", key: "version-rollback" },
        ],
      },
      {
        label: "转载管理",
        key: "reposts",
        children: [
          { label: "转载来源", key: "repost-sources" },
          { label: "转载记录", key: "repost-records" },
          { label: "授权管理", key: "repost-licenses" },
        ],
      },
      {
        label: "投票管理",
        key: "polls",
        children: [
          { label: "投票列表", key: "poll-list" },
          { label: "创建投票", key: "create-poll" },
          { label: "投票结果", key: "poll-results" },
        ],
      },
      {
        label: "内容推荐",
        key: "recommendations",
        children: [
          { label: "推荐位管理", key: "rec-slots" },
          { label: "推荐规则", key: "rec-rules" },
          { label: "推荐效果", key: "rec-analytics" },
        ],
      },
      {
        label: "版权管理",
        key: "copyright",
        children: [
          { label: "版权声明", key: "copyright-claims" },
          { label: "侵权记录", key: "copyright-violations" },
          { label: "授权协议", key: "copyright-licenses" },
        ],
      },
    ],
  },
  {
    label: "数据分析",
    key: "analytics",
    icon: "📊",
    children: [
      {
        label: "实时数据",
        key: "realtime",
        children: [
          { label: "实时访客", key: "visitors" },
          { label: "实时流量", key: "traffic" },
          { label: "在线用户", key: "online" },
          { label: "热门页面", key: "hot-pages" },
          { label: "来源分析", key: "sources" },
        ],
      },
      {
        label: "报表中心",
        key: "reports",
        children: [
          { label: "日报", key: "daily-report" },
          { label: "周报", key: "weekly-report" },
          { label: "月报", key: "monthly-report" },
        ],
      },
      {
        label: "用户画像",
        key: "profiles",
        children: [
          { label: "用户属性", key: "user-attributes" },
          { label: "行为分析", key: "behavior" },
          { label: "留存分析", key: "retention" },
          { label: "漏斗分析", key: "funnel" },
          { label: "路径分析", key: "path-analysis" },
          { label: "用户分群", key: "segments" },
          { label: "人群洞察", key: "insights" },
          { label: "预测模型", key: "prediction" },
        ],
      },
      {
        label: "A/B实验",
        key: "ab-test",
        children: [
          { label: "实验管理", key: "experiments" },
          { label: "实验结果", key: "experiment-results" },
        ],
      },
      {
        label: "数据概览",
        key: "overview",
        children: [
          { label: "核心指标", key: "core-metrics" },
          { label: "趋势看板", key: "trend-dashboard" },
          { label: "数据地图", key: "data-map" },
        ],
      },
      {
        label: "事件分析",
        key: "events",
        children: [
          { label: "事件看板", key: "event-dashboard" },
          { label: "自定义事件", key: "custom-events" },
          { label: "事件流", key: "event-flow" },
        ],
      },
      {
        label: "转化分析",
        key: "conversion",
        children: [
          { label: "转化漏斗", key: "conv-funnel" },
          { label: "转化归因", key: "attribution" },
          { label: "转化路径", key: "conv-path" },
        ],
      },
      {
        label: "留存分析",
        key: "retention-analytics",
        children: [
          { label: "新增留存", key: "new-retention" },
          { label: "活跃留存", key: "active-retention" },
          { label: "功能留存", key: "feature-retention" },
        ],
      },
      {
        label: "分布分析",
        key: "distribution",
        children: [
          { label: "属性分布", key: "attr-distribution" },
          { label: "事件分布", key: "event-distribution" },
          { label: "频次分布", key: "freq-distribution" },
        ],
      },
      {
        label: "归因分析",
        key: "attribution-analysis",
        children: [
          { label: "渠道归因", key: "channel-attribution" },
          { label: "触点归因", key: "touchpoint-attribution" },
          { label: "营销归因", key: "marketing-attribution" },
        ],
      },
      {
        label: "页面分析",
        key: "page-analytics",
        children: [
          { label: "页面热力图", key: "heatmap" },
          { label: "页面流转", key: "page-flow" },
          { label: "页面性能", key: "page-performance" },
          { label: "落地页分析", key: "landing-pages" },
        ],
      },
      {
        label: "渠道分析",
        key: "channel-analysis",
        children: [
          { label: "渠道对比", key: "channel-compare" },
          { label: "渠道质量", key: "channel-quality" },
          { label: "渠道ROI", key: "channel-roi" },
        ],
      },
      {
        label: "广告分析",
        key: "ad-analytics",
        children: [
          { label: "投放效果", key: "ad-performance" },
          { label: "创意分析", key: "creative-analysis" },
          { label: "受众分析", key: "audience-analysis" },
        ],
      },
      {
        label: "推送分析",
        key: "push-analytics",
        children: [
          { label: "推送效果", key: "push-performance" },
          { label: "推送触达", key: "push-delivery" },
          { label: "推送转化", key: "push-conversion" },
        ],
      },
      {
        label: "错误监控",
        key: "error-monitor",
        children: [
          { label: "JS异常", key: "js-errors" },
          { label: "接口异常", key: "api-errors" },
          { label: "资源加载", key: "resource-errors" },
          { label: "崩溃分析", key: "crash-analysis" },
        ],
      },
      {
        label: "性能监控",
        key: "performance",
        children: [
          { label: "加载性能", key: "load-performance" },
          { label: "接口性能", key: "api-performance" },
          { label: "渲染性能", key: "render-performance" },
        ],
      },
      {
        label: "智能预警",
        key: "alerts",
        children: [
          { label: "预警规则", key: "alert-rules" },
          { label: "预警记录", key: "alert-history" },
          { label: "预警通知", key: "alert-notifications" },
        ],
      },
      {
        label: "数据看板",
        key: "dashboards",
        children: [
          { label: "我的看板", key: "my-dashboards" },
          { label: "共享看板", key: "shared-dashboards" },
          { label: "模板市场", key: "dashboard-templates" },
        ],
      },
      {
        label: "数据管理",
        key: "data-management",
        children: [
          { label: "数据接入", key: "data-integration" },
          { label: "数据质量", key: "data-quality" },
          { label: "元数据管理", key: "metadata" },
          { label: "数据字典", key: "data-dictionary" },
        ],
      },
      {
        label: "API服务",
        key: "api-service",
        children: [
          { label: "数据查询", key: "data-query" },
          { label: "数据导出", key: "data-export" },
          { label: "Webhook", key: "webhook" },
        ],
      },
      {
        label: "对比分析",
        key: "comparison",
        children: [
          { label: "版本对比", key: "version-compare" },
          { label: "时段对比", key: "period-compare" },
          { label: "群组对比", key: "group-compare" },
        ],
      },
    ],
  },
  {
    label: "系统监控",
    key: "monitor",
    icon: "🖥️",
    children: [
      {
        label: "服务器监控",
        key: "servers",
        children: [{ label: "CPU", key: "cpu" }],
      },
      {
        label: "服务状态",
        key: "services",
        children: [
          { label: "API 服务", key: "api" },
          { label: "数据库", key: "database" },
          { label: "缓存", key: "cache" },
          { label: "消息队列", key: "queue" },
        ],
      },
      {
        label: "告警管理",
        key: "alerts",
        children: [
          { label: "告警规则", key: "alert-rules" },
          { label: "告警记录", key: "alert-records" },
          { label: "告警联系人", key: "alert-contacts" },
        ],
      },
      {
        label: "日志管理",
        key: "logs",
        children: [
          { label: "操作日志", key: "operation-logs" },
          { label: "登录日志", key: "login-logs" },
        ],
      },
      {
        label: "性能分析",
        key: "performance",
        children: [
          { label: "响应时间", key: "response-time" },
          { label: "吞吐量", key: "throughput" },
          { label: "错误率", key: "error-rate" },
        ],
      },
      {
        label: "网络监控",
        key: "network",
        children: [
          { label: "带宽使用", key: "bandwidth" },
          { label: "连接数", key: "connections" },
          { label: "流量统计", key: "traffic-stats" },
        ],
      },
      {
        label: "磁盘监控",
        key: "disk",
        children: [
          { label: "磁盘空间", key: "disk-space" },
          { label: "IO 读写", key: "disk-io" },
          { label: "挂载点", key: "mount-points" },
        ],
      },
      {
        label: "内存监控",
        key: "memory",
        children: [
          { label: "内存使用率", key: "memory-usage" },
          { label: "交换分区", key: "swap" },
          { label: "内存泄漏", key: "memory-leak" },
        ],
      },
      {
        label: "进程管理",
        key: "processes",
        children: [
          { label: "进程列表", key: "process-list" },
          { label: "僵尸进程", key: "zombie-processes" },
          { label: "资源占用排行", key: "resource-ranking" },
        ],
      },
      {
        label: "定时任务",
        key: "cron",
        children: [
          { label: "任务列表", key: "cron-list" },
          { label: "执行记录", key: "cron-logs" },
          { label: "失败重试", key: "cron-retry" },
        ],
      },
      {
        label: "数据备份",
        key: "backup",
        children: [
          { label: "备份任务", key: "backup-tasks" },
          { label: "备份记录", key: "backup-records" },
          { label: "恢复管理", key: "backup-restore" },
        ],
      },
      {
        label: "安全审计",
        key: "security-audit",
        children: [
          { label: "漏洞扫描", key: "vuln-scan" },
          { label: "安全事件", key: "security-events" },
          { label: "合规检查", key: "compliance" },
        ],
      },
      {
        label: "容器监控",
        key: "containers",
        children: [
          { label: "容器列表", key: "container-list" },
          { label: "镜像管理", key: "images" },
          { label: "编排状态", key: "orchestration" },
        ],
      },
      {
        label: "证书管理",
        key: "certificates",
        children: [
          { label: "SSL 证书", key: "ssl-certs" },
          { label: "到期提醒", key: "cert-expiry" },
          { label: "证书签发", key: "cert-issuance" },
        ],
      },
      {
        label: "配置管理",
        key: "config-mgmt",
        children: [
          { label: "配置版本", key: "config-versions" },
          { label: "变更历史", key: "config-changes" },
          { label: "配置回滚", key: "config-rollback" },
          { label: "灰度发布", key: "config-canary" },
        ],
      },
      {
        label: "接口监控",
        key: "api-monitor",
        children: [
          { label: "接口健康", key: "api-health" },
          { label: "限流统计", key: "rate-limit" },
          { label: "熔断状态", key: "circuit-breaker" },
        ],
      },
      {
        label: "依赖服务",
        key: "dependencies",
        children: [
          { label: "第三方服务", key: "third-party" },
          { label: "服务拓扑", key: "topology" },
          { label: "依赖检测", key: "dep-check" },
        ],
      },
      {
        label: "部署管理",
        key: "deployment",
        children: [
          { label: "发布记录", key: "deploy-records" },
          { label: "回滚操作", key: "deploy-rollback" },
          { label: "环境管理", key: "environments" },
        ],
      },
      {
        label: "资源配额",
        key: "quotas",
        children: [
          { label: "配额分配", key: "quota-allocation" },
          { label: "使用统计", key: "quota-usage" },
          { label: "超限告警", key: "quota-alerts" },
        ],
      },
      {
        label: "链路追踪",
        key: "tracing",
        children: [
          { label: "调用链", key: "call-chain" },
          { label: "慢查询", key: "slow-queries" },
          { label: "跨服务追踪", key: "cross-service" },
        ],
      },
      {
        label: "数据大盘",
        key: "dashboards",
        children: [
          { label: "实时大屏", key: "realtime-screen" },
          { label: "历史趋势", key: "trends" },
          { label: "自定义看板", key: "custom-board" },
        ],
      },
    ],
  },
  {
    label: "配置中心",
    key: "config",
    icon: "⚙️",
    children: [
      {
        label: "基础配置",
        key: "base",
        children: [{ label: "站点设置", key: "site" }],
      },
      {
        label: "高级配置",
        key: "advanced",
        children: [
          { label: "权限设置", key: "permissions" },
          { label: "集成配置", key: "integrations" },
        ],
      },
      {
        label: "邮件配置",
        key: "email",
        children: [
          { label: "SMTP设置", key: "smtp" },
          { label: "邮件模板", key: "email-templates" },
          { label: "发送记录", key: "email-records" },
        ],
      },
      {
        label: "安全配置",
        key: "security",
        children: [
          { label: "IP白名单", key: "ip-whitelist" },
          { label: "密码策略", key: "password-policy" },
        ],
      },
      {
        label: "支付配置",
        key: "payment",
        children: [
          { label: "支付通道", key: "payment-channels" },
          { label: "退款规则", key: "refund-rules" },
          { label: "对账设置", key: "reconciliation" },
        ],
      },
      {
        label: "存储配置",
        key: "storage",
        children: [
          { label: "OSS设置", key: "oss" },
          { label: "CDN配置", key: "cdn" },
          { label: "文件限制", key: "file-limits" },
        ],
      },
      {
        label: "短信配置",
        key: "sms",
        children: [
          { label: "短信通道", key: "sms-channels" },
          { label: "签名管理", key: "sms-signatures" },
          { label: "模板管理", key: "sms-templates" },
        ],
      },
      {
        label: "日志配置",
        key: "logging",
        children: [
          { label: "日志级别", key: "log-levels" },
          { label: "日志保留", key: "log-retention" },
          { label: "审计日志", key: "audit-logs" },
        ],
      },
      {
        label: "缓存配置",
        key: "cache",
        children: [
          { label: "Redis设置", key: "redis" },
          { label: "缓存策略", key: "cache-policy" },
          { label: "缓存清理", key: "cache-purge" },
        ],
      },
      {
        label: "通知配置",
        key: "notification",
        children: [
          { label: "推送通道", key: "push-channels" },
          { label: "通知模板", key: "notification-templates" },
          { label: "免打扰设置", key: "dnd-rules" },
        ],
      },
      {
        label: "任务调度",
        key: "scheduler",
        children: [
          { label: "定时任务", key: "cron-jobs" },
          { label: "任务日志", key: "task-logs" },
          { label: "失败重试", key: "retry-policy" },
        ],
      },
      {
        label: "数据字典",
        key: "data-dict",
        children: [
          { label: "字典类型", key: "dict-types" },
          { label: "字典数据", key: "dict-data" },
          { label: "字典缓存", key: "dict-cache" },
        ],
      },
      {
        label: "国际化配置",
        key: "i18n",
        children: [
          { label: "语言管理", key: "languages" },
          { label: "翻译词条", key: "translations" },
          { label: "区域设置", key: "locale-settings" },
        ],
      },
      {
        label: "接口配置",
        key: "api",
        children: [
          { label: "接口限流", key: "api-rate-limit" },
          { label: "接口文档", key: "api-docs" },
          { label: "接口鉴权", key: "api-auth" },
        ],
      },
      {
        label: "水印配置",
        key: "watermark",
        children: [
          { label: "页面水印", key: "page-watermark" },
          { label: "文档水印", key: "doc-watermark" },
        ],
      },
      {
        label: "功能开关",
        key: "feature-flags",
        children: [
          { label: "开关列表", key: "flags-list" },
          { label: "灰度策略", key: "gray-rules" },
          { label: "开关日志", key: "flags-logs" },
        ],
      },
      {
        label: "地区配置",
        key: "region",
        children: [
          { label: "省市区管理", key: "area-tree" },
          { label: "邮编规则", key: "zip-rules" },
        ],
      },
      {
        label: "打印配置",
        key: "print",
        children: [
          { label: "打印模板", key: "print-templates" },
          { label: "打印机管理", key: "printers" },
          { label: "打印记录", key: "print-records" },
        ],
      },
      {
        label: "SEO配置",
        key: "seo",
        children: [
          { label: "元信息设置", key: "meta-settings" },
          { label: "站点地图", key: "sitemap" },
          { label: "robots配置", key: "robots" },
        ],
      },
      {
        label: "消息队列",
        key: "mq",
        children: [
          { label: "队列管理", key: "queue-manage" },
          { label: "死信队列", key: "dlq" },
          { label: "消费组", key: "consumer-groups" },
        ],
      },
      {
        label: "监控配置",
        key: "monitor",
        children: [
          { label: "告警规则", key: "alert-rules" },
          { label: "健康检查", key: "health-check" },
          { label: "指标采集", key: "metrics" },
        ],
      },
    ],
  },
  {
    label: "财务管理",
    key: "finance",
    icon: "💰",
    children: [
      {
        label: "资金管理",
        key: "funds",
        children: [
          { label: "账户总览", key: "account-overview" },
          { label: "资金流水", key: "cash-flow" },
          { label: "银行对账", key: "bank-reconciliation" },
          { label: "资金预测", key: "fund-forecast" },
          { label: "资金调拨", key: "fund-transfer" },
          { label: "资金归集", key: "fund-pooling" },
          { label: "对外付款", key: "outbound-payment" },
        ],
      },
      {
        label: "预算管理",
        key: "budget",
        children: [
          { label: "预算编制", key: "budget-plan" },
          { label: "预算执行", key: "budget-exec" },
        ],
      },
      {
        label: "税务管理",
        key: "tax",
        children: [{ label: "纳税申报", key: "tax-filing" }],
      },
      {
        label: "应收管理",
        key: "receivable",
        children: [
          { label: "应收账款", key: "accounts-receivable" },
          { label: "收款计划", key: "collection-plan" },
          { label: "收款核销", key: "collection-writeoff" },
          { label: "账龄分析", key: "aging-analysis" },
        ],
      },
      {
        label: "应付管理",
        key: "payable",
        children: [
          { label: "应付账款", key: "accounts-payable" },
          { label: "付款计划", key: "payment-plan" },
          { label: "付款审批", key: "payment-approval" },
          { label: "付款核销", key: "payment-writeoff" },
        ],
      },
      {
        label: "费用管理",
        key: "expense",
        children: [
          { label: "费用报销", key: "expense-reimbursement" },
          { label: "费用标准", key: "expense-standard" },
          { label: "费用分析", key: "expense-analysis" },
        ],
      },
      {
        label: "发票管理",
        key: "invoice",
        children: [
          { label: "销项发票", key: "output-invoice" },
          { label: "进项发票", key: "input-invoice" },
          { label: "发票验真", key: "invoice-verify" },
          { label: "发票勾选", key: "invoice-select" },
        ],
      },
      {
        label: "固定资产",
        key: "fixed-asset",
        children: [
          { label: "资产登记", key: "asset-register" },
          { label: "资产折旧", key: "asset-depreciation" },
          { label: "资产盘点", key: "asset-inventory" },
          { label: "资产处置", key: "asset-disposal" },
        ],
      },
      {
        label: "成本管理",
        key: "cost",
        children: [
          { label: "成本归集", key: "cost-collection" },
          { label: "成本分摊", key: "cost-allocation" },
          { label: "成本分析", key: "cost-analysis" },
        ],
      },
      {
        label: "总账管理",
        key: "general-ledger",
        children: [
          { label: "凭证管理", key: "voucher-manage" },
          { label: "凭证审核", key: "voucher-audit" },
          { label: "期末结账", key: "period-close" },
          { label: "科目余额", key: "account-balance" },
        ],
      },
      {
        label: "报表中心",
        key: "report",
        children: [
          { label: "资产负债表", key: "balance-sheet" },
          { label: "利润表", key: "income-statement" },
          { label: "现金流量表", key: "cashflow-statement" },
        ],
      },
      {
        label: "合同财务",
        key: "contract-finance",
        children: [
          { label: "合同收款", key: "contract-receipt" },
          { label: "合同付款", key: "contract-payment" },
          { label: "合同结算", key: "contract-settlement" },
        ],
      },
      {
        label: "薪酬管理",
        key: "payroll",
        children: [
          { label: "工资核算", key: "salary-calc" },
          { label: "社保公积金", key: "social-insurance" },
          { label: "个税计算", key: "individual-tax" },
          { label: "工资发放", key: "salary-payment" },
        ],
      },
      {
        label: "往来对账",
        key: "intercompany",
        children: [
          { label: "客户对账", key: "customer-reconciliation" },
          { label: "供应商对账", key: "vendor-reconciliation" },
          { label: "内部对账", key: "internal-reconciliation" },
        ],
      },
      {
        label: "票据管理",
        key: "bill",
        children: [
          { label: "应收票据", key: "receivable-bill" },
          { label: "应付票据", key: "payable-bill" },
          { label: "票据贴现", key: "bill-discount" },
        ],
      },
      {
        label: "财务审批",
        key: "finance-approval",
        children: [
          { label: "报销审批", key: "reimburse-approval" },
          { label: "付款审批", key: "finance-payment-approval" },
          { label: "借款审批", key: "loan-approval" },
        ],
      },
      {
        label: "项目核算",
        key: "project-accounting",
        children: [
          { label: "项目收入", key: "project-revenue" },
          { label: "项目成本", key: "project-cost" },
          { label: "项目利润", key: "project-profit" },
        ],
      },
      {
        label: "经营分析",
        key: "business-analysis",
        children: [
          { label: "收入分析", key: "revenue-analysis" },
          { label: "利润分析", key: "profit-analysis" },
          { label: "指标监控", key: "kpi-monitor" },
          { label: "预警管理", key: "early-warning" },
        ],
      },
      {
        label: "融资管理",
        key: "financing",
        children: [
          { label: "贷款管理", key: "loan-manage" },
          { label: "授信管理", key: "credit-manage" },
          { label: "利息计算", key: "interest-calc" },
        ],
      },
      {
        label: "保证金管理",
        key: "deposit",
        children: [
          { label: "保证金收付", key: "deposit-payment" },
          { label: "保证金台账", key: "deposit-ledger" },
          { label: "保证金到期", key: "deposit-maturity" },
        ],
      },
      {
        label: "财务设置",
        key: "finance-setting",
        children: [
          { label: "会计科目", key: "accounting-subject" },
          { label: "核算规则", key: "accounting-rule" },
          { label: "币种汇率", key: "currency-rate" },
          { label: "财务期间", key: "fiscal-period" },
        ],
      },
    ],
  },
  {
    label: "人力资源",
    key: "hr",
    icon: "👥",
    children: [
      {
        label: "组织架构",
        key: "org",
        children: [
          { label: "部门管理", key: "departments" },
          { label: "岗位管理", key: "positions" },
          { label: "编制管理", key: "headcount" },
        ],
      },
      {
        label: "员工管理",
        key: "employees",
        children: [
          { label: "员工档案", key: "profiles" },
          { label: "入职管理", key: "onboarding" },
          { label: "离职管理", key: "offboarding" },
          { label: "员工变动", key: "transfers" },
        ],
      },
      {
        label: "考勤管理",
        key: "attendance",
        children: [
          { label: "打卡记录", key: "punch-records" },
          { label: "请假审批", key: "leave" },
          { label: "加班管理", key: "overtime" },
          { label: "出差管理", key: "travel" },
          { label: "排班管理", key: "scheduling" },
          { label: "考勤统计", key: "attendance-stats" },
        ],
      },
      {
        label: "薪酬福利",
        key: "payroll",
        children: [{ label: "工资管理", key: "salary" }],
      },
      {
        label: "招聘管理",
        key: "recruitment",
        children: [
          { label: "招聘需求", key: "recruit-requests" },
          { label: "职位发布", key: "job-postings" },
          { label: "简历管理", key: "resumes" },
          { label: "面试安排", key: "interviews" },
        ],
      },
      {
        label: "培训管理",
        key: "training",
        children: [
          { label: "培训计划", key: "training-plans" },
          { label: "课程管理", key: "courses" },
          { label: "培训记录", key: "training-records" },
        ],
      },
      {
        label: "绩效管理",
        key: "performance",
        children: [
          { label: "考核模板", key: "perf-templates" },
          { label: "绩效考核", key: "perf-reviews" },
          { label: "绩效结果", key: "perf-results" },
        ],
      },
      {
        label: "社保公积金",
        key: "social-insurance",
        children: [
          { label: "社保缴纳", key: "social-payments" },
          { label: "公积金管理", key: "housing-fund" },
          { label: "参保变更", key: "insurance-changes" },
        ],
      },
      {
        label: "福利管理",
        key: "benefits",
        children: [
          { label: "福利方案", key: "benefit-plans" },
          { label: "福利发放", key: "benefit-distributions" },
          { label: "节日福利", key: "holiday-benefits" },
        ],
      },
      {
        label: "合同管理",
        key: "contracts",
        children: [
          { label: "劳动合同", key: "labor-contracts" },
          { label: "续签管理", key: "contract-renewals" },
          { label: "到期提醒", key: "contract-expiry" },
        ],
      },
      {
        label: "档案管理",
        key: "archives",
        children: [
          { label: "人事档案", key: "hr-archives" },
          { label: "证书管理", key: "certificates" },
          { label: "文档借阅", key: "doc-borrow" },
        ],
      },
      {
        label: "奖惩管理",
        key: "rewards-penalties",
        children: [
          { label: "奖励记录", key: "reward-records" },
          { label: "处罚记录", key: "penalty-records" },
          { label: "申诉管理", key: "appeals" },
        ],
      },
      {
        label: "人才盘点",
        key: "talent-review",
        children: [
          { label: "人才画像", key: "talent-profiles" },
          { label: "九宫格评估", key: "nine-box" },
          { label: "继任计划", key: "succession" },
        ],
      },
      {
        label: "员工关怀",
        key: "employee-care",
        children: [
          { label: "满意度调查", key: "satisfaction-survey" },
          { label: "心理辅导", key: "counseling" },
          { label: "关怀活动", key: "care-activities" },
        ],
      },
      {
        label: "人事审批",
        key: "hr-approvals",
        children: [
          { label: "转正审批", key: "probation-approval" },
          { label: "调岗审批", key: "transfer-approval" },
          { label: "离职审批", key: "resign-approval" },
        ],
      },
      {
        label: "报表统计",
        key: "hr-reports",
        children: [
          { label: "人员统计", key: "headcount-stats" },
          { label: "流动分析", key: "turnover-analysis" },
          { label: "薪酬报表", key: "payroll-reports" },
        ],
      },
      {
        label: "制度管理",
        key: "policies",
        children: [
          { label: "规章制度", key: "regulations" },
          { label: "员工手册", key: "handbook" },
          { label: "制度发布", key: "policy-publish" },
        ],
      },
      {
        label: "外籍管理",
        key: "foreign-staff",
        children: [
          { label: "签证管理", key: "visa-management" },
          { label: "工作许可", key: "work-permits" },
          { label: "居留管理", key: "residence" },
        ],
      },
      {
        label: "劳动合规",
        key: "labor-compliance",
        children: [
          { label: "合规检查", key: "compliance-checks" },
          { label: "风险预警", key: "risk-alerts" },
          { label: "劳动争议", key: "labor-disputes" },
        ],
      },
      {
        label: "预算管理",
        key: "hr-budget",
        children: [
          { label: "人力预算", key: "headcount-budget" },
          { label: "薪酬预算", key: "salary-budget" },
          { label: "预算执行", key: "budget-execution" },
        ],
      },
      {
        label: "自助服务",
        key: "self-service",
        children: [
          { label: "证明开具", key: "cert-issuance" },
          { label: "信息变更", key: "info-changes" },
          { label: "工资条", key: "pay-slips" },
          { label: "年假查询", key: "annual-leave" },
        ],
      },
    ],
  },
];

// Menu with badges for badge demo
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
      { label: "评论通知", key: "noti-comment", badge: 0 },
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
      { label: "日程提醒", key: "todo-schedule", badge: 1, badgeType: "info" },
      { label: "已过期", key: "todo-expired", badge: 0 },
    ],
  },
  {
    label: "订单管理",
    key: "order",
    icon: "📦",
    badge: 28,
    badgeType: "success",
    children: [
      { label: "待付款", key: "order-pending", badge: 5, badgeType: "warning" },
      { label: "待发货", key: "order-ship", badge: 8, badgeType: "danger" },
      { label: "待收货", key: "order-receive", badge: 10, badgeType: "info" },
      { label: "已完成", key: "order-done", badge: 5, badgeType: "success" },
    ],
  },
  {
    label: "库存预警",
    key: "stock",
    icon: "⚠️",
    badge: 3,
    badgeType: "danger",
    children: [
      { label: "缺货商品", key: "stock-out", badge: 1, badgeType: "danger" },
      { label: "库存不足", key: "stock-low", badge: 2, badgeType: "warning" },
      { label: "库存充足", key: "stock-enough", badge: 0 },
    ],
  },
  {
    label: "报表统计",
    key: "report",
    icon: "📊",
    children: [
      { label: "销售报表", key: "report-sales" },
      { label: "流量分析", key: "report-traffic" },
      { label: "用户统计", key: "report-user" },
    ],
  },
  {
    label: "系统设置",
    key: "settings",
    icon: "⚙️",
    children: [
      { label: "基础设置", key: "settings-basic" },
      { label: "高级设置", key: "settings-advanced" },
    ],
  },
];

// Enhanced component state
export const selectSearch = ref("");
export const selectMulti = ref<string[]>([]);
export const selectGroup = ref("");
export const selectGroupOptions = [
  {
    label: "热门城市",
    options: [
      { label: "北京", value: "bj" },
      { label: "上海", value: "sh" },
      { label: "广州", value: "gz" },
    ],
  },
  {
    label: "其他城市",
    options: [
      { label: "深圳", value: "sz" },
      { label: "杭州", value: "hz" },
    ],
  },
];

export const tableColumnsEnhanced = [
  { title: "姓名", key: "name", width: "100px", fixed: "left" as const },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "城市", key: "city" },
  { title: "职位", key: "role" },
  { title: "邮箱", key: "email" },
];

export const treeLazyNodes = [
  { key: "lazy-1", title: "懒加载节点 1", isLeaf: false },
  { key: "lazy-2", title: "懒加载节点 2", isLeaf: false },
];

export async function treeLoadFunction(node: { key: string; title: string }) {
  return new Promise<{ key: string; title: string }[]>((resolve) => {
    setTimeout(() => {
      resolve([
        { key: `${node.key}-child-1`, title: `${node.title} - 子节点 1` },
        { key: `${node.key}-child-2`, title: `${node.title} - 子节点 2` },
      ]);
    }, 500);
  });
}

// Upload state — 用组件官方类型（自建同形字面量会漏 uid/size，TS2322）
export const uploadFiles = ref<UploadFile[]>([]);

// Cascader multi state
export const cascaderMultiValue = ref<string[][]>([]);

// DatePicker states
export const monthPickerValue = ref("");
export const yearPickerValue = ref("");

// Image preview state
export const imagePreviewUrls = [
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Zoe",
  "https://api.dicebear.com/7.x/avataaars/svg?seed=Jack",
];

// Virtual scroll table state
export const virtualTableColumns = [
  { title: "ID", key: "id", width: "60px" },
  { title: "姓名", key: "name", width: "100px" },
  { title: "年龄", key: "age", width: "80px", align: "center" as const },
  { title: "城市", key: "city" },
  { title: "职位", key: "role" },
  { title: "邮箱", key: "email" },
];
export const virtualTableData = Array.from({ length: 50000 }, (_, i) => ({
  id: i + 1,
  name: `用户${i + 1}`,
  age: 20 + (i % 40),
  city: ["北京", "上海", "广州", "深圳", "杭州", "成都", "武汉", "南京", "重庆", "西安"][i % 10],
  role: ["前端工程师", "后端工程师", "设计师", "产品经理", "测试工程师", "运维工程师"][i % 6],
  email: `user${i + 1}@example.com`,
}));

export const anchorItems = [
  { title: "基本介绍", href: "#basic" },
  {
    title: "组件列表",
    href: "#components",
    children: [
      { title: "基础组件", href: "#base" },
      { title: "表单组件", href: "#form" },
    ],
  },
  { title: "使用指南", href: "#guide" },
];

// New component state
export const dateRangeValue = ref<[string, string]>(["", ""]);
export const checkboxGroupValue = ref<string[]>(["a"]);
export const checkboxGroupOptions = [
  { label: "选项 A", value: "a" },
  { label: "选项 B", value: "b" },
  { label: "选项 C", value: "c" },
];
export const radioGroupValue = ref("a");
export const radioGroupOptions = [
  { label: "选项 A", value: "a" },
  { label: "选项 B", value: "b" },
  { label: "选项 C", value: "c" },
];
export const transferValue = ref<string[]>(["1", "3"]);
export const transferData = [
  { label: "选项 1", value: "1" },
  { label: "选项 2", value: "2" },
  { label: "选项 3", value: "3" },
  { label: "选项 4", value: "4" },
  { label: "选项 5", value: "5" },
];

// Layout state
export const layoutCollapsed = ref(false);
export const layoutActiveKey = ref("dashboard");
export const layoutActiveTab = ref("home");
export const layoutMenuItems: MenuItem[] = [
  // — 仪表盘：有前缀图标 + 6字长标签 —
  {
    key: "dashboard",
    label: "仪表盘",
    icon: "📊",
    children: [
      {
        key: "dash-overview",
        label: "数据概览",
        children: [
          { key: "dash-overview-realtime", label: "实时数据监控" },
          { key: "dash-overview-trend", label: "趋势分析图" },
          { key: "dash-overview-compare", label: "同比环比对比" },
          { key: "dash-overview-ranking", label: "排行榜数据" },
          { key: "dash-overview-alert", label: "异常预警列表" },
          { key: "dash-overview-export", label: "数据导出报表" },
          { key: "dash-overview-custom", label: "自定义看板" },
          { key: "dash-overview-share", label: "看板分享设置" },
          { key: "dash-overview-history", label: "历史数据查询" },
          { key: "dash-overview-refresh", label: "自动刷新配置" },
        ],
      },
      {
        key: "dash-charts",
        label: "图表配置",
        children: [
          { key: "dash-charts-line", label: "折线图配置" },
          { key: "dash-charts-bar", label: "柱状图配置" },
          { key: "dash-charts-pie", label: "饼图配置" },
          { key: "dash-charts-scatter", label: "散点图配置" },
          { key: "dash-charts-radar", label: "雷达图配置" },
          { key: "dash-charts-funnel", label: "漏斗图配置" },
          { key: "dash-charts-gauge", label: "仪表盘配置" },
          { key: "dash-charts-map", label: "地图配置" },
          { key: "dash-charts-treemap", label: "矩形树图配置" },
          { key: "dash-charts-sankey", label: "桑基图配置" },
        ],
      },
      {
        key: "dash-reports",
        label: "报表管理",
        children: [
          { key: "dash-reports-daily", label: "日报生成" },
          { key: "dash-reports-weekly", label: "周报生成" },
          { key: "dash-reports-monthly", label: "月报生成" },
          { key: "dash-reports-quarterly", label: "季报生成" },
          { key: "dash-reports-yearly", label: "年报生成" },
          { key: "dash-reports-custom", label: "自定义报表" },
          { key: "dash-reports-schedule", label: "定时报表推送" },
          { key: "dash-reports-template", label: "报表模板管理" },
          { key: "dash-reports-history", label: "历史报表查询" },
          { key: "dash-reports-download", label: "报表下载中心" },
        ],
      },
    ],
  },
  // — 内容管理：有前缀图标 + 内容管理 —
  {
    key: "content",
    label: "内容管理",
    icon: "📝",
    children: [
      {
        key: "content-articles",
        label: "文章管理",
        children: [
          { key: "content-articles-list", label: "文章列表" },
          { key: "content-articles-publish", label: "发布文章" },
          { key: "content-articles-draft", label: "草稿箱" },
          { key: "content-articles-review", label: "审核中" },
          { key: "content-articles-recycle", label: "回收站" },
          { key: "content-articles-category", label: "分类管理" },
          { key: "content-articles-tag", label: "标签管理" },
          { key: "content-articles-batch", label: "批量操作" },
          { key: "content-articles-import", label: "文章导入" },
          { key: "content-articles-export", label: "文章导出" },
        ],
      },
      {
        key: "content-media",
        label: "媒体库",
        children: [
          { key: "content-media-images", label: "图片管理" },
          { key: "content-media-videos", label: "视频管理" },
          { key: "content-media-audio", label: "音频管理" },
          { key: "content-media-docs", label: "文档管理" },
          { key: "content-media-upload", label: "批量上传" },
          { key: "content-media-compress", label: "图片压缩" },
          { key: "content-media-watermark", label: "水印设置" },
          { key: "content-media-cdn", label: "CDN配置" },
          { key: "content-media-space", label: "存储空间" },
          { key: "content-media-recycle", label: "媒体回收站" },
        ],
      },
      {
        key: "content-comments",
        label: "评论管理",
        children: [
          { key: "content-comments-pending", label: "待审核" },
          { key: "content-comments-approved", label: "已通过" },
          { key: "content-comments-rejected", label: "已拒绝" },
          { key: "content-comments-spam", label: "垃圾评论" },
          { key: "content-comments-keywords", label: "关键词过滤" },
          { key: "content-comments-blacklist", label: "黑名单管理" },
          { key: "content-comments-reply", label: "自动回复" },
          { key: "content-comments-notify", label: "通知设置" },
          { key: "content-comments-stats", label: "评论统计" },
          { key: "content-comments-export", label: "评论导出" },
        ],
      },
    ],
  },
  // — 订单管理：有前缀图标 + 订单管理 —
  {
    key: "orders",
    label: "订单管理",
    icon: "📦",
    children: [
      {
        key: "orders-list",
        label: "订单列表",
        children: [
          { key: "orders-list-all", label: "全部订单" },
          { key: "orders-list-pending", label: "待付款" },
          { key: "orders-list-paid", label: "已付款" },
          { key: "orders-list-shipped", label: "已发货" },
          { key: "orders-list-completed", label: "已完成" },
          { key: "orders-list-cancelled", label: "已取消" },
          { key: "orders-list-refunding", label: "退款中" },
          { key: "orders-list-refunded", label: "已退款" },
          { key: "orders-list-closed", label: "已关闭" },
          { key: "orders-list-export", label: "订单导出" },
        ],
      },
      {
        key: "orders-refund",
        label: "退款管理",
        children: [
          { key: "orders-refund-pending", label: "待审核退款" },
          { key: "orders-refund-approved", label: "已审核退款" },
          { key: "orders-refund-processing", label: "退款处理中" },
          { key: "orders-refund-completed", label: "退款完成" },
          { key: "orders-refund-rejected", label: "退款拒绝" },
          { key: "orders-refund-rules", label: "退款规则" },
          { key: "orders-refund-auto", label: "自动退款" },
          { key: "orders-refund-appeal", label: "退款申诉" },
          { key: "orders-refund-stats", label: "退款统计" },
          { key: "orders-refund-export", label: "退款导出" },
        ],
      },
      {
        key: "orders-logistics",
        label: "物流管理",
        children: [
          { key: "orders-logistics-tracking", label: "物流跟踪" },
          { key: "orders-logistics-companies", label: "物流公司" },
          { key: "orders-logistics-templates", label: "运费模板" },
          { key: "orders-logistics-areas", label: "配送区域" },
          { key: "orders-logistics-rules", label: "配送规则" },
          { key: "orders-logistics-auto", label: "自动发货" },
          { key: "orders-logistics-print", label: "电子面单" },
          { key: "orders-logistics-batch", label: "批量发货" },
          { key: "orders-logistics-stats", label: "物流统计" },
          { key: "orders-logistics-complaints", label: "物流投诉" },
        ],
      },
    ],
  },
  // — 用户管理：有前缀图标 + 3字短标签 —
  {
    key: "users",
    label: "用户管理",
    icon: "👥",
    children: [
      {
        key: "users-list",
        label: "用户列表",
        children: [
          { key: "users-list-all", label: "全部用户" },
          { key: "users-list-active", label: "活跃用户" },
          { key: "users-list-inactive", label: "不活跃用户" },
          { key: "users-list-banned", label: "封禁用户" },
          { key: "users-list-vip", label: "VIP用户" },
          { key: "users-list-new", label: "新注册用户" },
          { key: "users-list-export", label: "用户导出" },
          { key: "users-list-import", label: "用户导入" },
          { key: "users-list-search", label: "高级搜索" },
          { key: "users-list-stats", label: "用户统计" },
        ],
      },
      {
        key: "users-roles",
        label: "角色管理",
        children: [
          { key: "users-roles-list", label: "角色列表" },
          { key: "users-roles-create", label: "创建角色" },
          { key: "users-roles-permissions", label: "权限配置" },
          { key: "users-roles-assign", label: "分配用户" },
          { key: "users-roles-template", label: "角色模板" },
          { key: "users-roles-import", label: "导入角色" },
          { key: "users-roles-export", label: "导出角色" },
          { key: "users-roles-history", label: "变更历史" },
          { key: "users-roles-audit", label: "权限审计" },
          { key: "users-roles-stats", label: "角色统计" },
        ],
      },
      {
        key: "users-profile",
        label: "用户详情",
        children: [
          { key: "users-profile-basic", label: "基本信息" },
          { key: "users-profile-security", label: "安全设置" },
          { key: "users-profile-activity", label: "活动记录" },
          { key: "users-profile-orders", label: "订单记录" },
          { key: "users-profile-points", label: "积分记录" },
          { key: "users-profile-coupons", label: "优惠券" },
          { key: "users-profile-address", label: "收货地址" },
          { key: "users-profile-preferences", label: "偏好设置" },
          { key: "users-profile-feedback", label: "反馈记录" },
          { key: "users-profile-ban", label: "封禁操作" },
        ],
      },
    ],
  },
  // — 数据分析：有前缀图标 + 数据分析 —
  {
    key: "analytics",
    label: "数据分析",
    icon: "📈",
    children: [
      {
        key: "analytics-overview",
        label: "数据概览",
        children: [
          { key: "analytics-overview-realtime", label: "实时数据" },
          { key: "analytics-overview-daily", label: "日报数据" },
          { key: "analytics-overview-weekly", label: "周报数据" },
          { key: "analytics-overview-monthly", label: "月报数据" },
          { key: "analytics-overview-yearly", label: "年报数据" },
          { key: "analytics-overview-compare", label: "对比分析" },
          { key: "analytics-overview-trend", label: "趋势分析" },
          { key: "analytics-overview-forecast", label: "预测分析" },
          { key: "analytics-overview-export", label: "数据导出" },
          { key: "analytics-overview-custom", label: "自定义报表" },
        ],
      },
      {
        key: "analytics-users",
        label: "用户分析",
        children: [
          { key: "analytics-users-uv", label: "UV分析" },
          { key: "analytics-users-pv", label: "PV分析" },
          { key: "analytics-users-retention", label: "留存分析" },
          { key: "analytics-users-flow", label: "流量来源" },
          { key: "analytics-users-behavior", label: "行为路径" },
          { key: "analytics-users-portrait", label: "用户画像" },
          { key: "analytics-users-lifecycle", label: "生命周期" },
          { key: "analytics-users-churn", label: "流失分析" },
          { key: "analytics-users-value", label: "价值分析" },
          { key: "analytics-users-segment", label: "用户分群" },
        ],
      },
      {
        key: "analytics-business",
        label: "业务分析",
        children: [
          { key: "analytics-business-sales", label: "销售分析" },
          { key: "analytics-business-product", label: "商品分析" },
          { key: "analytics-business-order", label: "订单分析" },
          { key: "analytics-business-revenue", label: "营收分析" },
          { key: "analytics-business-profit", label: "利润分析" },
          { key: "analytics-business-conversion", label: "转化分析" },
          { key: "analytics-business-funnel", label: "漏斗分析" },
          { key: "analytics-business-cohort", label: "队列分析" },
          { key: "analytics-business-abtest", label: "A/B测试" },
          { key: "analytics-business-custom", label: "自定义分析" },
        ],
      },
    ],
  },
  // — 站内消息：有后缀 extra 标签 —
  {
    key: "messages",
    label: "站内消息",
    icon: "💬",
    extra: "new",
    badge: 12,
    children: [
      {
        key: "messages-inbox",
        label: "收件箱",
        children: [
          { key: "messages-inbox-all", label: "全部消息" },
          { key: "messages-inbox-unread", label: "未读消息" },
          { key: "messages-inbox-important", label: "重要消息" },
          { key: "messages-inbox-system", label: "系统通知" },
          { key: "messages-inbox-order", label: "订单消息" },
          { key: "messages-inbox-promotion", label: "促销消息" },
          { key: "messages-inbox-follow", label: "关注消息" },
          { key: "messages-inbox-comment", label: "评论消息" },
          { key: "messages-inbox-like", label: "点赞消息" },
          { key: "messages-inbox-share", label: "分享消息" },
        ],
      },
      {
        key: "messages-sent",
        label: "已发送",
        children: [
          { key: "messages-sent-all", label: "全部已发送" },
          { key: "messages-sent-success", label: "发送成功" },
          { key: "messages-sent-failed", label: "发送失败" },
          { key: "messages-sent-pending", label: "发送中" },
          { key: "messages-sent-scheduled", label: "定时发送" },
          { key: "messages-sent-draft", label: "草稿箱" },
          { key: "messages-sent-template", label: "消息模板" },
          { key: "messages-sent-batch", label: "批量发送" },
          { key: "messages-sent-history", label: "发送历史" },
          { key: "messages-sent-stats", label: "发送统计" },
        ],
      },
      {
        key: "messages-settings",
        label: "消息设置",
        children: [
          { key: "messages-settings-notify", label: "通知设置" },
          { key: "messages-settings-email", label: "邮件设置" },
          { key: "messages-settings-sms", label: "短信设置" },
          { key: "messages-settings-push", label: "推送设置" },
          { key: "messages-settings-wechat", label: "微信设置" },
          { key: "messages-settings-webhook", label: "Webhook设置" },
          { key: "messages-settings-frequency", label: "频率限制" },
          { key: "messages-settings-keywords", label: "关键词过滤" },
          { key: "messages-settings-blacklist", label: "黑名单" },
          { key: "messages-settings-whitelist", label: "白名单" },
        ],
      },
    ],
  },
  // — 任务中心：有后缀 extra 标签 —
  {
    key: "tasks",
    label: "任务中心",
    icon: "✅",
    extra: "进行中",
    children: [
      {
        key: "tasks-list",
        label: "任务列表",
        children: [
          { key: "tasks-list-all", label: "全部任务" },
          { key: "tasks-list-pending", label: "待处理" },
          { key: "tasks-list-processing", label: "处理中" },
          { key: "tasks-list-completed", label: "已完成" },
          { key: "tasks-list-cancelled", label: "已取消" },
          { key: "tasks-list-overdue", label: "已逾期" },
          { key: "tasks-list-my", label: "我的任务" },
          { key: "tasks-list-assigned", label: "指派给我" },
          { key: "tasks-list-created", label: "我创建的" },
          { key: "tasks-list-followed", label: "我关注的" },
        ],
      },
      {
        key: "tasks-create",
        label: "创建任务",
        children: [
          { key: "tasks-create-simple", label: "简单任务" },
          { key: "tasks-create-detailed", label: "详细任务" },
          { key: "tasks-create-recurring", label: "周期任务" },
          { key: "tasks-create-template", label: "从模板创建" },
          { key: "tasks-create-import", label: "批量导入" },
          { key: "tasks-create-assign", label: "指派成员" },
          { key: "tasks-create-deadline", label: "设置截止时间" },
          { key: "tasks-create-priority", label: "设置优先级" },
          { key: "tasks-create-tags", label: "添加标签" },
          { key: "tasks-create-attachments", label: "添加附件" },
        ],
      },
      {
        key: "tasks-stats",
        label: "任务统计",
        children: [
          { key: "tasks-stats-overview", label: "统计概览" },
          { key: "tasks-stats-member", label: "成员统计" },
          { key: "tasks-stats-project", label: "项目统计" },
          { key: "tasks-stats-type", label: "类型统计" },
          { key: "tasks-stats-priority", label: "优先级统计" },
          { key: "tasks-stats-time", label: "工时统计" },
          { key: "tasks-stats-trend", label: "趋势分析" },
          { key: "tasks-stats-export", label: "报表导出" },
          { key: "tasks-stats-compare", label: "对比分析" },
          { key: "tasks-stats-custom", label: "自定义报表" },
        ],
      },
    ],
  },
  // — 权限管理配置：无图标（显示首字符占位）+ 长标签 —
  {
    key: "permissions",
    label: "权限管理配置",
    children: [
      {
        key: "permissions-roles",
        label: "角色管理",
        children: [
          { key: "permissions-roles-list", label: "角色列表" },
          { key: "permissions-roles-create", label: "创建角色" },
          { key: "permissions-roles-edit", label: "编辑角色" },
          { key: "permissions-roles-delete", label: "删除角色" },
          { key: "permissions-roles-assign", label: "分配权限" },
          { key: "permissions-roles-users", label: "关联用户" },
          { key: "permissions-roles-template", label: "角色模板" },
          { key: "permissions-roles-copy", label: "复制角色" },
          { key: "permissions-roles-import", label: "导入角色" },
          { key: "permissions-roles-export", label: "导出角色" },
        ],
      },
      {
        key: "permissions-modules",
        label: "模块权限",
        children: [
          { key: "permissions-modules-dashboard", label: "仪表盘权限" },
          { key: "permissions-modules-content", label: "内容权限" },
          { key: "permissions-modules-orders", label: "订单权限" },
          { key: "permissions-modules-users", label: "用户权限" },
          { key: "permissions-modules-analytics", label: "分析权限" },
          { key: "permissions-modules-settings", label: "设置权限" },
          { key: "permissions-modules-system", label: "系统权限" },
          { key: "permissions-modules-api", label: "API权限" },
          { key: "permissions-modules-data", label: "数据权限" },
          { key: "permissions-modules-report", label: "报表权限" },
        ],
      },
      {
        key: "permissions-audit",
        label: "权限审计",
        children: [
          { key: "permissions-audit-logs", label: "审计日志" },
          { key: "permissions-audit-changes", label: "权限变更" },
          { key: "permissions-audit-access", label: "访问记录" },
          { key: "permissions-audit-login", label: "登录日志" },
          { key: "permissions-audit-operation", label: "操作日志" },
          { key: "permissions-audit-security", label: "安全审计" },
          { key: "permissions-audit-compliance", label: "合规检查" },
          { key: "permissions-audit-report", label: "审计报告" },
          { key: "permissions-audit-alert", label: "异常告警" },
          { key: "permissions-audit-export", label: "日志导出" },
        ],
      },
    ],
  },
  // — 系统操作日志审计：无图标（显示首字符占位）+ 长标签 —
  {
    key: "operation-logs",
    label: "系统操作日志审计",
    children: [
      {
        key: "operation-logs-list",
        label: "日志列表",
        children: [
          { key: "operation-logs-list-all", label: "全部日志" },
          { key: "operation-logs-list-login", label: "登录日志" },
          { key: "operation-logs-list-operation", label: "操作日志" },
          { key: "operation-logs-list-error", label: "错误日志" },
          { key: "operation-logs-list-system", label: "系统日志" },
          { key: "operation-logs-list-api", label: "API日志" },
          { key: "operation-logs-list-database", label: "数据库日志" },
          { key: "operation-logs-list-security", label: "安全日志" },
          { key: "operation-logs-list-performance", label: "性能日志" },
          { key: "operation-logs-list-export", label: "日志导出" },
        ],
      },
      {
        key: "operation-logs-search",
        label: "日志查询",
        children: [
          { key: "operation-logs-search-keyword", label: "关键词搜索" },
          { key: "operation-logs-search-time", label: "时间范围" },
          { key: "operation-logs-search-user", label: "用户筛选" },
          { key: "operation-logs-search-module", label: "模块筛选" },
          { key: "operation-logs-search-level", label: "级别筛选" },
          { key: "operation-logs-search-type", label: "类型筛选" },
          { key: "operation-logs-search-ip", label: "IP筛选" },
          { key: "operation-logs-search-advanced", label: "高级搜索" },
          { key: "operation-logs-search-save", label: "保存搜索" },
          { key: "operation-logs-search-history", label: "搜索历史" },
        ],
      },
      {
        key: "operation-logs-analysis",
        label: "日志分析",
        children: [
          { key: "operation-logs-analysis-trend", label: "趋势分析" },
          { key: "operation-logs-analysis-distribution", label: "分布分析" },
          { key: "operation-logs-analysis-anomaly", label: "异常检测" },
          { key: "operation-logs-analysis-correlation", label: "关联分析" },
          { key: "operation-logs-analysis-performance", label: "性能分析" },
          { key: "operation-logs-analysis-security", label: "安全分析" },
          { key: "operation-logs-analysis-user", label: "用户行为" },
          { key: "operation-logs-analysis-system", label: "系统健康" },
          { key: "operation-logs-analysis-report", label: "分析报告" },
          { key: "operation-logs-analysis-export", label: "报告导出" },
        ],
      },
    ],
  },
  // — 备份：无图标（显示首字符占位）+ 短标签 —
  {
    key: "backup",
    label: "备份",
    children: [
      {
        key: "backup-list",
        label: "备份列表",
        children: [
          { key: "backup-list-all", label: "全部备份" },
          { key: "backup-list-database", label: "数据库备份" },
          { key: "backup-list-files", label: "文件备份" },
          { key: "backup-list-config", label: "配置备份" },
          { key: "backup-list-auto", label: "自动备份" },
          { key: "backup-list-manual", label: "手动备份" },
          { key: "backup-list-incremental", label: "增量备份" },
          { key: "backup-list-full", label: "全量备份" },
          { key: "backup-list-differential", label: "差异备份" },
          { key: "backup-list-compressed", label: "压缩备份" },
        ],
      },
      {
        key: "backup-restore",
        label: "恢复管理",
        children: [
          { key: "backup-restore-list", label: "可恢复列表" },
          { key: "backup-restore-preview", label: "恢复预览" },
          { key: "backup-restore-database", label: "数据库恢复" },
          { key: "backup-restore-files", label: "文件恢复" },
          { key: "backup-restore-config", label: "配置恢复" },
          { key: "backup-restore-selective", label: "选择性恢复" },
          { key: "backup-restore-history", label: "恢复历史" },
          { key: "backup-restore-verify", label: "恢复验证" },
          { key: "backup-restore-rollback", label: "回滚操作" },
          { key: "backup-restore-log", label: "恢复日志" },
        ],
      },
      {
        key: "backup-schedule",
        label: "定时任务",
        children: [
          { key: "backup-schedule-list", label: "任务列表" },
          { key: "backup-schedule-create", label: "创建任务" },
          { key: "backup-schedule-edit", label: "编辑任务" },
          { key: "backup-schedule-delete", label: "删除任务" },
          { key: "backup-schedule-enable", label: "启用任务" },
          { key: "backup-schedule-disable", label: "禁用任务" },
          { key: "backup-schedule-history", label: "执行历史" },
          { key: "backup-schedule-logs", label: "执行日志" },
          { key: "backup-schedule-alerts", label: "告警设置" },
          { key: "backup-schedule-notify", label: "通知设置" },
        ],
      },
    ],
  },
  // — 草稿箱：无图标（显示首字符占位）+ 短标签 —
  {
    key: "drafts",
    label: "草稿箱",
    children: [
      {
        key: "drafts-articles",
        label: "文章草稿",
        children: [
          { key: "drafts-articles-all", label: "全部草稿" },
          { key: "drafts-articles-autosave", label: "自动保存" },
          { key: "drafts-articles-manual", label: "手动保存" },
          { key: "drafts-articles-template", label: "从模板创建" },
          { key: "drafts-articles-import", label: "导入草稿" },
          { key: "drafts-articles-export", label: "导出草稿" },
          { key: "drafts-articles-delete", label: "删除草稿" },
          { key: "drafts-articles-recover", label: "恢复草稿" },
          { key: "drafts-articles-version", label: "版本管理" },
          { key: "drafts-articles-collaborate", label: "协作编辑" },
        ],
      },
      {
        key: "drafts-comments",
        label: "评论草稿",
        children: [
          { key: "drafts-comments-all", label: "全部评论草稿" },
          { key: "drafts-comments-pending", label: "待发布" },
          { key: "drafts-comments-scheduled", label: "定时发布" },
          { key: "drafts-comments-draft", label: "草稿中" },
          { key: "drafts-comments-edit", label: "编辑草稿" },
          { key: "drafts-comments-delete", label: "删除草稿" },
          { key: "drafts-comments-recover", label: "恢复草稿" },
          { key: "drafts-comments-template", label: "评论模板" },
          { key: "drafts-comments-batch", label: "批量操作" },
          { key: "drafts-comments-export", label: "导出草稿" },
        ],
      },
      {
        key: "drafts-messages",
        label: "消息草稿",
        children: [
          { key: "drafts-messages-all", label: "全部消息草稿" },
          { key: "drafts-messages-email", label: "邮件草稿" },
          { key: "drafts-messages-sms", label: "短信草稿" },
          { key: "drafts-messages-push", label: "推送草稿" },
          { key: "drafts-messages-wechat", label: "微信草稿" },
          { key: "drafts-messages-template", label: "消息模板" },
          { key: "drafts-messages-schedule", label: "定时发送" },
          { key: "drafts-messages-batch", label: "批量发送" },
          { key: "drafts-messages-history", label: "发送历史" },
          { key: "drafts-messages-stats", label: "发送统计" },
        ],
      },
    ],
  },
  // — 系统设置：父级有图标，子级有图标 —
  {
    key: "settings",
    label: "系统设置",
    icon: "⚙️",
    extra: "10",
    children: [
      {
        key: "settings-basic",
        label: "基础设置",
        badge: 3,
        children: [
          { key: "settings-basic-site", label: "站点设置" },
          { key: "settings-basic-logo", label: "Logo设置" },
          { key: "settings-basic-favicon", label: "Favicon设置" },
          { key: "settings-basic-colors", label: "主题颜色" },
          { key: "settings-basic-fonts", label: "字体设置" },
          { key: "settings-basic-layout", label: "布局设置" },
          { key: "settings-basic-language", label: "语言设置" },
          { key: "settings-basic-timezone", label: "时区设置" },
          { key: "settings-basic-currency", label: "货币设置" },
          { key: "settings-basic-seo", label: "SEO设置" },
        ],
      },
      {
        key: "settings-security",
        label: "安全设置与权限",
        children: [
          { key: "settings-security-password", label: "密码策略" },
          { key: "settings-security-2fa", label: "双因素认证" },
          { key: "settings-security-captcha", label: "验证码设置" },
          { key: "settings-security-ip", label: "IP白名单" },
          { key: "settings-security-rate", label: "频率限制" },
          { key: "settings-security-session", label: "会话管理" },
          { key: "settings-security-ssl", label: "SSL证书" },
          { key: "settings-security-firewall", label: "防火墙" },
          { key: "settings-security-audit", label: "安全审计" },
          { key: "settings-security-alerts", label: "安全告警" },
        ],
      },
      {
        key: "settings-notification",
        label: "通知设置",
        children: [
          { key: "settings-notification-email", label: "邮件通知" },
          { key: "settings-notification-sms", label: "短信通知" },
          { key: "settings-notification-push", label: "推送通知" },
          { key: "settings-notification-wechat", label: "微信通知" },
          { key: "settings-notification-webhook", label: "Webhook通知" },
          { key: "settings-notification-frequency", label: "频率控制" },
          { key: "settings-notification-templates", label: "通知模板" },
          { key: "settings-notification-queue", label: "队列管理" },
          { key: "settings-notification-logs", label: "通知日志" },
          { key: "settings-notification-stats", label: "通知统计" },
        ],
      },
    ],
  },
  // — 开发工具：父级无图标，子级有图标 —
  {
    key: "development",
    label: "开发工具",
    children: [
      {
        key: "development-api",
        label: "API接口文档",
        badge: 2,
        children: [
          { key: "development-api-list", label: "接口列表" },
          { key: "development-api-test", label: "接口测试" },
          { key: "development-api-mock", label: "Mock数据" },
          { key: "development-api-swagger", label: "Swagger文档" },
          { key: "development-api-postman", label: "Postman集合" },
          { key: "development-api-version", label: "版本管理" },
          { key: "development-api-auth", label: "认证配置" },
          { key: "development-api-rate", label: "限流设置" },
          { key: "development-api-monitor", label: "API监控" },
          { key: "development-api-logs", label: "调用日志" },
        ],
      },
      {
        key: "development-components",
        label: "组件库文档",
        children: [
          { key: "development-components-list", label: "组件列表" },
          { key: "development-components-button", label: "Button按钮" },
          { key: "development-components-input", label: "Input输入框" },
          { key: "development-components-select", label: "Select选择器" },
          { key: "development-components-table", label: "Table表格" },
          { key: "development-components-form", label: "Form表单" },
          { key: "development-components-modal", label: "Modal弹窗" },
          { key: "development-components-toast", label: "Toast提示" },
          { key: "development-components-loading", label: "Loading加载" },
          { key: "development-components-icon", label: "Icon图标" },
        ],
      },
      {
        key: "development-changelog",
        label: "更新日志",
        children: [
          { key: "development-changelog-latest", label: "最新版本" },
          { key: "development-changelog-history", label: "历史版本" },
          { key: "development-changelog-breaking", label: "破坏性变更" },
          { key: "development-changelog-deprecated", label: "已弃用" },
          { key: "development-changelog-migration", label: "迁移指南" },
          { key: "development-changelog-roadmap", label: "路线图" },
          { key: "development-changelog-contributors", label: "贡献者" },
          { key: "development-changelog-acknowledgments", label: "致谢" },
          { key: "development-changelog-license", label: "开源协议" },
          { key: "development-changelog-support", label: "支持渠道" },
        ],
      },
    ],
  },
];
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

// Notification state
export const notificationCount = ref(12);
export const showNotificationDrawer = ref(false);
export const notificationItems = [
  {
    id: 1,
    type: "system",
    icon: "🛡️",
    title: "系统维护通知",
    content: "系统将于今晚 23:00-02:00 进行维护升级，届时将暂停服务。",
    time: "5 分钟前",
    unread: true,
  },
  {
    id: 2,
    type: "order",
    icon: "📦",
    title: "订单提醒",
    content: "您有 3 笔订单待处理，请及时查看并确认。",
    time: "30 分钟前",
    unread: true,
  },
  {
    id: 3,
    type: "user",
    icon: "💬",
    title: "用户消息",
    content: "用户「张三」提交了新的工单。#TKT-2024-0891",
    time: "1 小时前",
    unread: true,
  },
  {
    id: 4,
    type: "approval",
    icon: "✅",
    title: "审批待办",
    content: "您有一个审批申请待处理，请尽快完成审批。",
    time: "2 小时前",
    unread: true,
  },
  {
    id: 5,
    type: "system",
    icon: "🔔",
    title: "版本更新",
    content: "yd-admin v0.1.17 已发布，新增 ChatPage 等 AI 组件。",
    time: "昨天",
    unread: false,
  },
  {
    id: 6,
    type: "order",
    icon: "📊",
    title: "周报提醒",
    content: "本周数据报告已生成，请查看团队业绩概览。",
    time: "昨天",
    unread: false,
  },
  {
    id: 7,
    type: "user",
    icon: "⭐",
    title: "新功能上线",
    content: "AI 对话组件已集成，可在 ChatPage 中体验智能对话。",
    time: "3 天前",
    unread: false,
  },
];

// Sidebar Advanced Features - Searchable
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
export function handleSearchableMenuClick(key: string) {
  // YdLayoutSidebar 是「单向 prop + 语义事件」组件（无 update:activeKey 通道），
  // 想实现双向效果必须像这里一样在事件里回写 ref。
  searchableActiveKey.value = key;
  console.debug("Searchable menu click:", key);
}

// Sidebar Advanced Features - Permission
export const permCollapsed = ref(false);
export const permActiveKey = ref("dashboard");
export const currentRole = ref("admin" as "admin" | "editor" | "viewer");
// Static permission menu items - demo shows different roles
export const permissionMenuItems = [
  { key: "dashboard", label: "仪表盘", icon: "📊", roles: ["admin", "editor", "viewer"] },
  {
    key: "products",
    label: "商品管理",
    icon: "🛍️",
    roles: ["admin", "editor"],
  },
  {
    key: "orders",
    label: "订单管理",
    icon: "📦",
    roles: ["admin", "editor"],
  },
  {
    key: "analytics",
    label: "数据分析",
    icon: "📈",
    roles: ["admin", "editor"],
  },
  { key: "settings", label: "系统设置", icon: "⚙️", roles: ["admin"] },
];
export function handlePermMenuClick(key: string) {
  console.debug("Permission menu click:", key);
}
export function toggleUserRole() {
  const roles: Array<"admin" | "editor" | "viewer"> = ["admin", "editor", "viewer"];
  const idx = roles.indexOf(currentRole.value);
  // noUncheckedIndexedAccess：取模索引仍视为可能 undefined，回落到首个角色
  currentRole.value = roles[(idx + 1) % roles.length] ?? "admin";
}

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
  if (!movedTab) return; // noUncheckedIndexedAccess：越界时不处理
  tabs.splice(to, 0, movedTab);
  layoutTabs.value = tabs;
  Notification.info({ title: "标签排序", message: `标签已重新排序` });
}

export function handleLayoutUserCommand(command: string) {
  if (command === "logout") {
    Notification.success({ title: "退出登录", message: "正在退出登录..." });
  } else {
    Notification.info({ title: "用户操作", message: `执行: ${command}` });
  }
}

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

// Smooth scroll to section when clicking nav links

// FilterCriteria data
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
  {
    type: "checkbox",
    field: "tags",
    label: "标签",
    options: [
      { label: "重要", value: "important" },
      { label: "紧急", value: "urgent" },
      { label: "普通", value: "normal" },
    ],
  },
  {
    type: "radio",
    field: "priority",
    label: "优先级",
    options: [
      { label: "高", value: "high" },
      { label: "中", value: "medium" },
      { label: "低", value: "low" },
    ],
  },
];
export const filterValues = ref<Record<string, unknown>>({});
export function handleFilterQuery(params: Record<string, unknown>) {
  Notification.success({ title: "查询", message: `筛选参数: ${JSON.stringify(params)}` });
}
export function handleFilterReset() {
  Notification.info({ title: "已重置", message: "筛选条件已重置" });
}
