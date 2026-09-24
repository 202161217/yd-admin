/**
 * 审批流预设层（R5）——在通用图核心之上的审批流语义包。
 *
 * 架构定位（见 .omo/plans/remaining-optimization-plan.md R5）：
 * - 通用核心保持零依赖、无领域语义；本文件以「预设」形式提供审批流能力：
 *   1. 语义节点类型（start/approver/cc/condition/parallel/end）+ 语义渲染器
 *   2. 语义化 stencil 调色板
 *   3. 流程结构校验规则集（唯一开始/可达结束/条件表达式完备等）
 * - 节点领域配置（审批人/会签/超时/条件表达式）仅承载定义，解释与执行
 *   归应用侧流程引擎（Flowable/Camunda/自研）。
 * - 语义节点 type 为普通字符串（NodeType 联合已开放自定义字符串），
 *   渲染走 registerNode 注册表，配置挂 FlowNode.approval —— 均为可选扩展，
 *   不用预设时核心行为零变化。
 */
import { h } from "vue";
import type { VNode } from "vue";
import type {
  FlowNode,
  FlowConnection,
  StencilGroup,
  ValidationRule,
  ApprovalInstanceState,
} from "./types";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { registerNode } from "./register-node";

/** 审批流语义节点类型集合 */
export const APPROVAL_NODE_TYPES = [
  "start",
  "approver",
  "cc",
  "condition",
  "parallel",
  "end",
] as const;

export type ApprovalNodeType = (typeof APPROVAL_NODE_TYPES)[number];

/** 判断节点类型是否为审批流语义类型 */
export function isApprovalNodeType(type: string | undefined): boolean {
  return !!type && (APPROVAL_NODE_TYPES as readonly string[]).includes(type);
}

/** 判断节点是否为发起节点 */
export function isStartNode(node: FlowNode): boolean {
  return node.type === "start";
}

/** 判断节点是否为结束节点 */
export function isEndNode(node: FlowNode): boolean {
  return node.type === "end";
}

/* ══════════════════════════════════════════════════════════════════════
   语义 stencil 调色板
   ══════════════════════════════════════════════════════════════════════ */

/**
 * 生成审批流语义调色板。模板仅携带语义 type 与默认几何，拖入画布后
 * 由 registerApprovalNodeRenderers 注册的渲染器呈现语义外观。
 */
export function createApprovalStencilGroups(): StencilGroup[] {
  const { t } = useI18nSafe();
  return [
    {
      id: "approval-nodes",
      label: t("approvalFlow.paletteLabel"),
      nodes: [
        { id: "start", label: t("approvalFlow.start"), type: "start", width: 120, height: 40 },
        {
          id: "approver",
          label: t("approvalFlow.approver"),
          type: "approver",
          width: 160,
          height: 48,
        },
        { id: "cc", label: t("approvalFlow.cc"), type: "cc", width: 160, height: 40 },
        {
          id: "condition",
          label: t("approvalFlow.condition"),
          type: "condition",
          width: 120,
          height: 80,
        },
        {
          id: "parallel",
          label: t("approvalFlow.parallel"),
          type: "parallel",
          width: 60,
          height: 60,
        },
        { id: "end", label: t("approvalFlow.end"), type: "end", width: 120, height: 40 },
      ],
    },
  ];
}

/* ══════════════════════════════════════════════════════════════════════
   语义渲染器（SVG VNode，渲染在画布 <g> 上下文内）
   ══════════════════════════════════════════════════════════════════════ */

const ACCENT: Record<ApprovalNodeType, string> = {
  start: "var(--yd-color-success-500, #22c55e)",
  approver: "var(--yd-color-primary-500, #3b82f6)",
  cc: "var(--yd-color-info-500, #3b82f6)",
  condition: "var(--yd-color-warning-500, #f59e0b)",
  parallel: "var(--yd-color-muted-fg, #6b7280)",
  end: "var(--yd-color-danger-500, #ef4444)",
};

/** 截断文本（SVG text 无 CSS 溢出，按字符近似截断） */
function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** 实例运行态颜色（R5 Phase 2 运行态渲染契约） */
const STATE_COLOR: Record<string, string> = {
  pending: "var(--yd-color-fg-subtle, #9ca3af)",
  running: "var(--yd-color-primary-500, #3b82f6)",
  approved: "var(--yd-color-success-500, #22c55e)",
  rejected: "var(--yd-color-danger-500, #ef4444)",
  skipped: "var(--yd-color-fg-subtle, #9ca3af)",
};

/** 运行中节点主描边加重 */
function mainStroke(node: FlowNode): number {
  return node.approval?.state === "running" ? 2.5 : 1.5;
}

/** 实例状态角标（右上角状态圆点；approved/rejected 带符号） */
function statusBadge(node: FlowNode, w: number): VNode | null {
  const state = node.approval?.state;
  if (!state) return null;
  const color = STATE_COLOR[state] ?? STATE_COLOR.pending!;
  const badge: VNode[] = [h("circle", { cx: w - 10, cy: 10, r: 5.5, fill: color })];
  if (state === "approved" || state === "rejected") {
    badge.push(
      h(
        "text",
        {
          x: w - 10,
          y: 10.5,
          "text-anchor": "middle",
          "dominant-baseline": "middle",
          fill: "var(--yd-flow-chart-on-signal, #fff)",
          "font-size": 7,
          "font-weight": 700,
        },
        state === "approved" ? "✓" : "✕",
      ),
    );
  }
  return h("g", badge);
}

/** 审批人配置摘要（第二行文本）：「张三, 李四 · 会签」 */
function approverSummary(node: FlowNode, t: (key: string) => string): string {
  const cfg = node.approval?.approver;
  if (!cfg || cfg.assignees.length === 0) return "";
  const names = cfg.assignees
    .map((a) => a.label || a.value)
    .slice(0, 2)
    .join(", ");
  const more = cfg.assignees.length > 2 ? `+${cfg.assignees.length - 2}` : "";
  const modeText =
    cfg.mode === "any"
      ? t("approvalFlow.summaryModeAny")
      : cfg.mode === "sequential"
        ? t("approvalFlow.summaryModeSequential")
        : cfg.mode === "all"
          ? t("approvalFlow.summaryModeAll")
          : "";
  return truncate(`${names}${more}${modeText ? ` · ${modeText}` : ""}`, 18);
}

/** 通用语义节点渲染：圆角卡片 + 类别左侧色条 + 标签（+ 摘要行） */
function renderApprovalCard(node: FlowNode, accent: string, subline?: string): VNode {
  const w = node.width || 160;
  const hgt = node.height || 48;
  const cx = w / 2;
  const cy = hgt / 2;
  const children: VNode[] = [
    h("rect", {
      x: 1,
      y: 1,
      width: w - 2,
      height: hgt - 2,
      rx: 8,
      fill: "var(--yd-color-bg-elevated, #fff)",
      stroke: accent,
      "stroke-width": mainStroke(node),
    }),
    h("rect", { x: 1, y: 8, width: 3, height: hgt - 16, rx: 1.5, fill: accent }),
    h(
      "text",
      {
        x: cx + 2,
        y: subline ? cy - 4 : cy,
        "text-anchor": "middle",
        "dominant-baseline": "middle",
        fill: "var(--yd-color-fg, #111827)",
        "font-size": 12,
        "font-weight": 600,
      },
      truncate(node.label, 10),
    ),
  ];
  if (subline) {
    children.push(
      h(
        "text",
        {
          x: cx + 2,
          y: cy + 10,
          "text-anchor": "middle",
          "dominant-baseline": "middle",
          fill: "var(--yd-color-muted-fg, #6b7280)",
          "font-size": 10,
        },
        subline,
      ),
    );
  }
  const badge = statusBadge(node, w);
  if (badge) children.push(badge);
  return h("g", children);
}

/** 胶囊渲染（开始/结束） */
function renderApprovalPill(node: FlowNode, accent: string): VNode {
  const w = node.width || 120;
  const hgt = node.height || 40;
  const children: VNode[] = [
    h("rect", {
      x: 1,
      y: 1,
      width: w - 2,
      height: hgt - 2,
      rx: (hgt - 2) / 2,
      fill: "var(--yd-color-bg-elevated, #fff)",
      stroke: accent,
      "stroke-width": mainStroke(node),
    }),
    h("circle", { cx: w / 2 - 28, cy: hgt / 2, r: 4, fill: accent }),
    h(
      "text",
      {
        x: w / 2 + 6,
        y: hgt / 2,
        "text-anchor": "middle",
        "dominant-baseline": "middle",
        fill: "var(--yd-color-fg, #111827)",
        "font-size": 12,
        "font-weight": 600,
      },
      truncate(node.label, 10),
    ),
  ];
  const badge = statusBadge(node, w);
  if (badge) children.push(badge);
  return h("g", children);
}

/** 条件分支渲染：菱形 + 标签 */
function renderCondition(node: FlowNode): VNode {
  const w = node.width || 120;
  const hgt = node.height || 80;
  const pts = `${w / 2},1 ${w - 1},${hgt / 2} ${w / 2},${hgt - 1} 1,${hgt / 2}`;
  const children: VNode[] = [
    h("polygon", {
      points: pts,
      fill: "var(--yd-color-bg-elevated, #fff)",
      stroke: ACCENT.condition,
      "stroke-width": mainStroke(node),
    }),
    h(
      "text",
      {
        x: w / 2,
        y: hgt / 2,
        "text-anchor": "middle",
        "dominant-baseline": "middle",
        fill: "var(--yd-color-fg, #111827)",
        "font-size": 11,
        "font-weight": 600,
      },
      truncate(node.label, 8),
    ),
  ];
  const badge = statusBadge(node, w);
  if (badge) children.push(badge);
  return h("g", children);
}

/** 并行网关渲染：圆 + 十字 */
function renderParallel(node: FlowNode): VNode {
  const w = node.width || 60;
  const hgt = node.height || 60;
  const cx = w / 2;
  const cy = hgt / 2;
  const r = Math.min(w, hgt) / 2 - 4;
  return h("g", [
    h("circle", {
      cx,
      cy,
      r,
      fill: "var(--yd-color-bg-elevated, #fff)",
      stroke: ACCENT.parallel,
      "stroke-width": 1.5,
    }),
    h("path", {
      d: `M ${cx - r * 0.6} ${cy} L ${cx + r * 0.6} ${cy} M ${cx} ${cy - r * 0.6} L ${cx} ${
        cy + r * 0.6
      }`,
      stroke: ACCENT.parallel,
      "stroke-width": 2,
      "stroke-linecap": "round",
    }),
  ]);
}

/**
 * 注册审批流语义节点渲染器（幂等：重复注册覆盖同名 type）。
 * 优先级遵循组件自定义渲染约定：#node-{type} 插槽 > 本注册表 > 内置模板，
 * 因此应用侧仍可用插槽覆写任意语义节点外观。
 */
export function registerApprovalNodeRenderers(): void {
  const { t } = useI18nSafe();
  registerNode("start", ({ node }) => renderApprovalPill(node, ACCENT.start));
  registerNode("end", ({ node }) => renderApprovalPill(node, ACCENT.end));
  registerNode("approver", ({ node }) =>
    renderApprovalCard(node, ACCENT.approver, approverSummary(node, t)),
  );
  registerNode("cc", ({ node }) => {
    const cc = node.approval?.cc ?? [];
    const names = cc
      .map((a) => a.label || a.value)
      .slice(0, 2)
      .join(", ");
    const subline =
      cc.length > 0
        ? truncate(`${names}${cc.length > 2 ? `+${cc.length - 2}` : ""}`, 18)
        : undefined;
    return renderApprovalCard(node, ACCENT.cc, subline);
  });
  registerNode("condition", ({ node }) => renderCondition(node));
  registerNode("parallel", ({ node }) => renderParallel(node));
}

/* ══════════════════════════════════════════════════════════════════════
   流程结构校验规则集
   ══════════════════════════════════════════════════════════════════════ */

/**
 * 审批流结构校验规则。全部为 custom 规则（复用内置三级校验框架）：
 * - 节点级：审批节点必须配置审批人、抄送节点建议配置抄送人
 * - 连线级：条件分支必须带表达式（default 分支除外）、发起节点无入边、结束节点无出边
 * - 图级：有且仅有一个开始节点、必须存在结束节点、全部节点自开始可达
 */
export function createApprovalFlowRules(): ValidationRule[] {
  const { t } = useI18nSafe();

  return [
    {
      id: "approval-approver-config",
      name: t("approvalFlow.ruleApproverConfig"),
      target: "node",
      ruleType: "custom",
      severity: "error",
      nodeTypes: ["approver"],
      message: t("approvalFlow.ruleApproverConfig"),
      validate: (node) =>
        Array.isArray(node.approval?.approver?.assignees) &&
        node.approval!.approver!.assignees.length > 0,
    },
    {
      id: "approval-cc-config",
      name: t("approvalFlow.ruleCcConfig"),
      target: "node",
      ruleType: "custom",
      severity: "warning",
      nodeTypes: ["cc"],
      message: t("approvalFlow.ruleCcConfig"),
      validate: (node) => Array.isArray(node.approval?.cc) && node.approval!.cc!.length > 0,
    },
    {
      id: "approval-condition-required",
      name: t("approvalFlow.ruleConditionRequired"),
      target: "connection",
      ruleType: "custom",
      severity: "error",
      message: t("approvalFlow.ruleConditionRequired"),
      validate: (conn: FlowConnection, nodes: FlowNode[]) => {
        const from = nodes.find((n) => n.id === conn.from);
        if (!from || from.type !== "condition") return true;
        if (conn.branchType === "default") return true;
        return !!(conn.condition && conn.condition.trim().length > 0);
      },
    },
    {
      id: "approval-start-no-incoming",
      name: t("approvalFlow.ruleStartNoIncoming"),
      target: "connection",
      ruleType: "custom",
      severity: "error",
      message: t("approvalFlow.ruleStartNoIncoming"),
      validate: (conn: FlowConnection, nodes: FlowNode[]) => {
        const to = nodes.find((n) => n.id === conn.to);
        return !to || to.type !== "start";
      },
    },
    {
      id: "approval-end-no-outgoing",
      name: t("approvalFlow.ruleEndNoOutgoing"),
      target: "connection",
      ruleType: "custom",
      severity: "error",
      message: t("approvalFlow.ruleEndNoOutgoing"),
      validate: (conn: FlowConnection, nodes: FlowNode[]) => {
        const from = nodes.find((n) => n.id === conn.from);
        return !from || from.type !== "end";
      },
    },
    {
      id: "approval-unique-start",
      name: t("approvalFlow.ruleUniqueStart"),
      target: "graph",
      ruleType: "custom",
      severity: "error",
      message: t("approvalFlow.ruleUniqueStart"),
      validate: (nodes: FlowNode[]) => nodes.filter((n) => n.type === "start").length === 1,
    },
    {
      id: "approval-has-end",
      name: t("approvalFlow.ruleHasEnd"),
      target: "graph",
      ruleType: "custom",
      severity: "error",
      message: t("approvalFlow.ruleHasEnd"),
      validate: (nodes: FlowNode[]) => nodes.some((n) => n.type === "end"),
    },
    {
      id: "approval-reachable-from-start",
      name: t("approvalFlow.ruleReachable"),
      target: "graph",
      ruleType: "custom",
      severity: "error",
      message: t("approvalFlow.ruleReachable"),
      validate: (nodes: FlowNode[], connections: FlowConnection[]) => {
        const starts = nodes.filter((n) => n.type === "start");
        if (starts.length === 0) return false;
        const adjacency = new Map<string, string[]>();
        for (const conn of connections) {
          const list = adjacency.get(conn.from) ?? [];
          list.push(conn.to);
          adjacency.set(conn.from, list);
        }
        const visited = new Set<string>();
        const queue = starts.map((n) => n.id);
        while (queue.length > 0) {
          const id = queue.shift()!;
          if (visited.has(id)) continue;
          visited.add(id);
          for (const next of adjacency.get(id) ?? []) {
            if (!visited.has(next)) queue.push(next);
          }
        }
        return nodes.every((n) => visited.has(n.id));
      },
    },
  ];
}

/* ══════════════════════════════════════════════════════════════════════
   运行态渲染契约（R5 Phase 2）
   ══════════════════════════════════════════════════════════════════════ */

/** 连线运行态默认呈现：通过=成功色，驳回=危险色+虚线（应用可用自己的映射覆盖） */
const EDGE_STATE_STYLE: Record<string, { color: string; dashed?: boolean }> = {
  passed: { color: "var(--yd-color-success-500, #22c55e)" },
  rejected: { color: "var(--yd-color-danger-500, #ef4444)", dashed: true },
};

/** 复制审批配置里的规则数组与元素，避免装饰结果与源图数据共享可变对象 */
function cloneApprovalConfig(cfg: FlowNode["approval"]): FlowNode["approval"] {
  if (!cfg) return cfg;
  return {
    ...cfg,
    ...(cfg.approver
      ? {
          approver: {
            ...cfg.approver,
            assignees: cfg.approver.assignees.map((a) => ({ ...a })),
          },
        }
      : {}),
    ...(cfg.cc ? { cc: cfg.cc.map((a) => ({ ...a })) } : {}),
  };
}

/**
 * 把一次审批实例的运行态装饰到图数据上（不可变，返回新数组）。
 *
 * 用法：应用侧从引擎拿到实例状态后，经本函数装饰再作为 `:nodes` / `:connections`
 * 传入组件——语义渲染器会呈现运行中描边加重与状态角标，连线按通过/驳回着色。
 * 编辑态不调用本函数即无任何运行态表现。
 */
export function applyApprovalInstanceState(
  nodes: FlowNode[],
  connections: FlowConnection[],
  state: ApprovalInstanceState,
): { nodes: FlowNode[]; connections: FlowConnection[] } {
  const nodeState = state.nodes ?? {};
  const edgeState = state.edges ?? {};
  return {
    nodes: nodes.map((n) => {
      const s = nodeState[n.id];
      if (!s) return n;
      return { ...n, approval: { ...cloneApprovalConfig(n.approval), state: s } };
    }),
    connections: connections.map((c) => {
      const s = edgeState[c.id];
      if (!s) return c;
      const style = EDGE_STATE_STYLE[s];
      if (!style) return c;
      return { ...c, color: style.color, dashed: style.dashed ?? c.dashed };
    }),
  };
}
