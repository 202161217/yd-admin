import type { MaybeRefOrGetter } from "vue";

export type NodeType =
  | "rect"
  | "diamond"
  | "circle"
  | "terminal"
  | "gateway"
  | "ellipse"
  | "polygon"
  | "image"
  | "html"
  // 允许任意自定义节点类型（配合 registerNode / `#node-{type}` 插槽）。
  // `string & {}` 用于避免该联合类型在 strict 模式下折叠为 string 造成的问题，
  // 同时保留 Builtin 类型的自动补全提示。
  | (string & {});
export type GatewayType = "xor" | "and" | "or";
export type BranchType = "true" | "false" | "default";

/**
 * Layout direction for auto-layout algorithm
 */
export type LayoutDirection = "TB" | "LR" | "BT" | "RL";

/**
 * Layout algorithm type.
 */
export type LayoutType = "tree" | "dag" | "force" | "circular" | "radial";

/**
 * Layout configuration
 */
export interface LayoutConfig {
  /** Layout direction: TB=top-bottom, LR=left-right */
  direction?: LayoutDirection;
  /** Node width for layout calculation */
  nodeWidth?: number;
  /** Node height for layout calculation */
  nodeHeight?: number;
  /** Horizontal spacing between nodes */
  rankSpacing?: number;
  /** Vertical spacing between nodes */
  nodeSpacing?: number;
  /** Padding around the graph */
  padding?: number;
}

/**
 * Port position on a node
 */
export type PortPosition = "top" | "right" | "bottom" | "left";

/**
 * Port shape type
 */
export type PortShape = "circle" | "rect" | "diamond";

/**
 * Port group layout strategy
 */
export type PortGroupLayout = "packed" | "distribute";

/**
 * Port definition for node connections
 */
export interface FlowPort {
  /** Unique port ID */
  id: string;
  /** Port position on the node */
  position: PortPosition;
  /** Port label (optional) */
  label?: string;
  /** Whether port is visible */
  visible?: boolean;
  /** Port shape (default: circle) */
  shape?: PortShape;
  /** Port size in pixels (default: 6) */
  size?: number;
  /** Port fill color */
  color?: string;
  /** Port stroke color */
  strokeColor?: string;
  /** Group this port belongs to */
  group?: string;
  /** Maximum number of connections allowed (0 = unlimited) */
  maxConnections?: number;
  /** Whether this port can be a connection source */
  canSource?: boolean;
  /** Whether this port can be a connection target */
  canTarget?: boolean;
}

/**
 * Port group configuration — controls layout and connection rules for a group of ports
 */
export interface PortGroup {
  /** Unique group ID */
  id: string;
  /** Which side of the node this group is on */
  position: PortPosition;
  /** Layout strategy: 'packed' = stack from edge, 'distribute' = spread evenly */
  layout?: PortGroupLayout;
  /** Port shape default for this group */
  shape?: PortShape;
  /** Max connections for the entire group (0 = unlimited) */
  maxConnections?: number;
  /** Whether all ports in this group can be sources */
  canSource?: boolean;
  /** Whether all ports in this group can be targets */
  canTarget?: boolean;
  /** Port label prefix (ports get labeled as prefix + index) */
  labelPrefix?: string;
  /** Number of ports to auto-generate in this group */
  count?: number;
  /** Spacing between ports in pixels (default: 12) */
  spacing?: number;
}

export interface FlowNode {
  id: string;
  label: string;
  type?: NodeType;
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  color?: string;
  borderColor?: string;
  icon?: string;
  /** Gateway subtype — only applies when type="gateway" */
  gatewayType?: GatewayType;
  /** Port definitions for this node (manual port placement) */
  ports?: FlowPort[];
  /** Port group definitions — auto-generates ports with layout rules */
  portGroups?: PortGroup[];
  /** Whether node is draggable (default: true in edit mode) */
  draggable?: boolean;
  /** Whether node is selectable */
  selectable?: boolean;
  /** Rotation angle in degrees (0-360) */
  rotation?: number;
  /** Image URL (only used when type="image") */
  imageUrl?: string;
  /** Custom polygon points as flat array [x1,y1,x2,y2,...] (only used when type="polygon") */
  polygonPoints?: number[];
  /** HTML content string (only used when type="html") — rendered via foreignObject */
  htmlContent?: string;
  /** Optional description shown in tooltip */
  description?: string;
  /** Custom data attached to node */
  data?: Record<string, unknown>;
  /** 审批流配置（审批预设层 R5）——语义节点（start/approver/cc/end 等）的领域配置，
   *  由应用侧流程引擎解释执行，库内仅承载定义与校验 */
  approval?: ApprovalNodeConfig;
}

/** 审批人规则——由应用侧流程引擎按 type/value 解释（如：指定人/角色/直属上级/表单字段） */
export interface ApproverAssignee {
  /** 规则类型：user=指定用户 role=角色 leader=直属上级 formField=表单字段 */
  type: "user" | "role" | "leader" | "formField";
  /** 规则值：用户 ID / 角色 code / 表单字段名等 */
  value: string;
  /** 展示名（可选，用于面板/运行态展示） */
  label?: string;
}

/** 审批人选项（开放协议）：应用侧传入时面板把自由输入升级为下拉选择 */
export interface ApprovalAssigneeOption {
  /** 选项值（写入 assignee.value） */
  value: string;
  /** 选项展示名（写入 assignee.label） */
  label: string;
}

/** 审批人选项集：按规则类型分组，缺省类型维持自由输入 */
export interface ApprovalAssigneeOptions {
  /** 可选的指定用户清单 */
  users?: ApprovalAssigneeOption[];
  /** 可选的角色清单 */
  roles?: ApprovalAssigneeOption[];
}

/** 审批节点配置（type="approver"） */
export interface ApprovalApproverConfig {
  /** 审批人规则（有序，前置规则优先） */
  assignees: ApproverAssignee[];
  /** 多人审批方式：any=或签（一人通过） all=会签（全员通过） sequential=依次审批 */
  mode?: "any" | "all" | "sequential";
  /** 驳回动作：toEnd=直接结束 toStart=退回发起 toPrev=退回上一步 */
  rejectAction?: "toEnd" | "toStart" | "toPrev";
  /** 超时（小时）——超时策略由应用侧引擎执行 */
  timeoutHours?: number;
}

/** 审批节点实例运行态（R5 Phase 2 运行态渲染契约）——由应用侧引擎回填 */
export type ApprovalNodeState = "pending" | "running" | "approved" | "rejected" | "skipped";

/** 审批连线实例运行态 */
export type ApprovalEdgeState = "passed" | "rejected";

/** 一次审批实例的运行态快照（键为节点/连线 ID） */
export interface ApprovalInstanceState {
  nodes?: Record<string, ApprovalNodeState>;
  edges?: Record<string, ApprovalEdgeState>;
}

/** 审批节点领域配置（挂在 FlowNode.approval，按节点 type 取用对应子配置） */
export interface ApprovalNodeConfig {
  /** 审批人配置（type="approver"） */
  approver?: ApprovalApproverConfig;
  /** 抄送人配置（type="cc"） */
  cc?: ApproverAssignee[];
  /** 审批说明/备注 */
  description?: string;
  /** 实例运行态（由 applyApprovalInstanceState 回填，编辑器场景不设置） */
  state?: ApprovalNodeState;
}

export interface FlowConnection {
  id: string;
  from: string;
  to: string;
  /** Source port ID (for multi-port nodes) */
  fromPort?: string;
  /** Target port ID (for multi-port nodes) */
  toPort?: string;
  label?: string;
  dashed?: boolean;
  color?: string;
  /** Semantic branch type — helps routing & visual distinction */
  branchType?: BranchType;
  /** 审批流条件表达式（R5）：挂在条件分支出边上，表达式语义由应用侧引擎定义与求值 */
  condition?: string;
  /** 审批流分支优先级（R5）：数值越小优先级越高，用于互斥分支排序 */
  priority?: number;
  /** Connection style: 'bezier' | 'orthogonal' | 'straight' | 'manhattan' */
  style?: "bezier" | "orthogonal" | "straight" | "manhattan";
  /** Whether connection is animated */
  animated?: boolean;
  /** Jumpover style: show arc at crossing points ('smooth' for smooth arc, 'arc' for semicircular) */
  jumpover?: boolean | "smooth" | "arc";
}

/**
 * Context menu item for flow chart
 */
export interface FlowContextMenuKey {
  /** Node context menu */
  node?: string;
  /** Connection context menu */
  connection?: string;
  /** Canvas context menu */
  canvas?: string;
}

/**
 * Export options
 *
 * ⚠️ 格式由导出方法名决定（`exportPng` / `exportSvg` / `exportJpeg`），
 * 本接口不含 `format` 字段 —— 早期曾声明过，但全库从不读取。
 */
export interface FlowExportOptions {
  /** Background color */
  backgroundColor?: string;
  /** Pixel ratio for raster export（有限且 > 0，否则回落 2） */
  pixelRatio?: number;
  /** Quality for JPEG (0-1)（钳到 [0,1]，`NaN` 回落 0.92） */
  quality?: number;
  /** Padding around content（有限且 >= 0，否则回落 40；`0` = 紧贴内容） */
  padding?: number;
}

/**
 * Minimap configuration
 */
export interface MinimapConfig {
  /** Minimap width */
  width?: number;
  /** Minimap height */
  height?: number;
  /** Viewport indicator color */
  viewportColor?: string;
  /** Node color in minimap */
  nodeColor?: string;
  /**
   * Whether the viewport indicator can be dragged to pan the canvas. Default: true.
   * When `false`, clicking the minimap still navigates; only dragging is disabled.
   */
  draggable?: boolean;
}

/**
 * Stencil group — a category of draggable node templates
 */
export interface StencilGroup {
  /** Unique group ID */
  id: string;
  /** Group display name */
  label: string;
  /** Node templates in this group */
  nodes: StencilNode[];
  /** Whether group is collapsible (default: true) */
  collapsible?: boolean;
  /** Whether group is initially collapsed */
  collapsed?: boolean;
}

/**
 * Stencil node template — a preset that can be dragged onto the canvas
 */
export interface StencilNode {
  /** Template ID (used as prefix for generated node IDs) */
  id: string;
  /** Display label */
  label: string;
  /** Node type */
  type?: NodeType;
  /** Default width */
  width?: number;
  /** Default height */
  height?: number;
  /** Default radius (for circle nodes) */
  radius?: number;
  /** Default color */
  color?: string;
  /** Default icon */
  icon?: string;
  /** Gateway subtype */
  gatewayType?: GatewayType;
  /** Custom data attached to template */
  data?: Record<string, unknown>;
}

/**
 * Clipboard options
 */
export interface ClipboardOptions {
  /** Maximum items in clipboard (default: 50) */
  maxItems?: number;
  /** Whether to copy connections between selected nodes */
  copyConnections?: boolean;
  /** Offset for pasted nodes (default: 20) */
  pasteOffset?: number;
}

/**
 * Force layout configuration
 */
export interface ForceLayoutConfig {
  /** Width of the layout area */
  width?: number;
  /** Height of the layout area */
  height?: number;
  /** Charge force strength (negative = repulsion, default: -300) */
  chargeStrength?: number;
  /** Link distance (default: 100) */
  linkDistance?: number;
  /** Center gravity (0-1, default: 0.1) */
  centerGravity?: number;
  /** Velocity decay (0-1, default: 0.4) */
  velocityDecay?: number;
  /** Maximum iterations (default: 300) */
  maxIterations?: number;
  /** Convergence threshold (default: 0.01) */
  alphaThreshold?: number;
}

/**
 * Circular/radial layout configuration
 *
 * 注意：此处没有 `direction` —— 放射布局的「方向」由 `startAngle` 完整表达，
 * 该字段曾在此声明但从未被读取（配任何值输出逐字节相同）。
 */
export interface CircularLayoutConfig {
  /** Radius of the outer ring (auto-calculated if not provided) */
  radius?: number;
  /** Minimum spacing between nodes (default: 100) */
  nodeSpacing?: number;
  /** Start angle in radians (default: -PI/2, top) */
  startAngle?: number;
}

// ─── Phase 3: Deep Integration ───────────────────────────────────────

/**
 * Serialized flow data — portable format for import/export
 */
export interface FlowData {
  /** Schema version for migration */
  version: number;
  /** Flow metadata */
  meta?: {
    name?: string;
    description?: string;
    createdAt?: string;
    updatedAt?: string;
    author?: string;
  };
  /** All nodes in the flow */
  nodes: FlowNode[];
  /** All connections in the flow */
  connections: FlowConnection[];
  /** Groups (Phase 3) */
  groups?: FlowGroup[];
  /** Viewport state for restoring view */
  viewport?: {
    zoom: number;
    panX: number;
    panY: number;
  };
}

/**
 * Node group — logical container for related nodes
 */
export interface FlowGroup {
  /** Unique group ID */
  id: string;
  /** Group label */
  label: string;
  /** IDs of nodes in this group */
  nodeIds: string[];
  /** Bounding box (auto-calculated or manual) */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** Whether group is collapsed (hides member nodes) */
  collapsed?: boolean;
  /** Group color */
  color?: string;
  /** Group border color */
  borderColor?: string;
  /** Padding inside group bounds */
  padding?: number;
  /** Custom data */
  data?: Record<string, unknown>;
}

/**
 * Virtual rendering configuration
 *
 * 字段接受 ref / getter：这些配置常随交互状态变化（如阈值随虚拟化开关切换），
 * 实现侧一律 `toValue()` 按次读取，启动时解构会让变更失效。
 */
export interface VirtualRenderConfig {
  /** Extra buffer around viewport (px, default: 200) */
  buffer?: MaybeRefOrGetter<number>;
  /** Enable virtual rendering when node count exceeds this threshold (default: 200) */
  threshold?: MaybeRefOrGetter<number>;
  /** Enable spatial grid indexing for O(1) lookups (default: true for 500+ nodes) */
  spatialIndex?: MaybeRefOrGetter<boolean>;
  /** Grid cell size for spatial index (default: 300) */
  gridSize?: MaybeRefOrGetter<number>;
}

/**
 * Keyboard shortcut definition
 */
export interface KeyboardShortcut {
  /** Unique key for this shortcut */
  key: string;
  /** Key combination, e.g. "ctrl+a", "shift+arrowup" */
  combo: string;
  /** Human-readable description */
  description: string;
  /** Handler function */
  handler: () => void;
  /** Whether shortcut is enabled */
  enabled?: boolean;
}

// ─── Data Validation ────────────────────────────────────────────────

/**
 * Validation severity level
 */
export type ValidationSeverity = "error" | "warning" | "info";

/**
 * Validation target type
 */
export type ValidationTarget = "node" | "connection" | "graph";

/**
 * Built-in node validation rule types
 */
export type NodeValidationRuleType =
  | "required-label"
  | "valid-position"
  | "valid-size"
  | "valid-connections"
  | "no-overlap"
  | "custom";

/**
 * Built-in connection validation rule types
 */
export type ConnectionValidationRuleType =
  | "valid-endpoints"
  | "no-self-connection"
  | "no-duplicate"
  | "max-connections"
  | "custom";

/**
 * Built-in graph validation rule types
 */
export type GraphValidationRuleType =
  | "no-orphan-nodes"
  | "no-cycles"
  | "connected-graph"
  | "custom";

/**
 * Base validation rule interface
 */
export interface BaseValidationRule {
  /** Unique rule ID */
  id: string;
  /** Human-readable rule name */
  name: string;
  /** Whether rule is enabled */
  enabled?: boolean;
  /** Severity when validation fails */
  severity?: ValidationSeverity;
  /** Custom error message */
  message?: string;
}

/**
 * Node validation rule
 */
export interface NodeValidationRule extends BaseValidationRule {
  target: "node";
  /** Rule type (built-in or custom) */
  ruleType: NodeValidationRuleType;
  /** Custom validation function (when ruleType="custom") */
  validate?: (node: FlowNode, nodes: FlowNode[], connections: FlowConnection[]) => boolean;
  /** Node type filter — only validate nodes of these types */
  nodeTypes?: NodeType[];
}

/**
 * Connection validation rule
 */
export interface ConnectionValidationRule extends BaseValidationRule {
  target: "connection";
  ruleType: ConnectionValidationRuleType;
  validate?: (conn: FlowConnection, nodes: FlowNode[], connections: FlowConnection[]) => boolean;
  /** Max connections per node (for "max-connections" rule) */
  maxConnections?: number;
}

/**
 * Graph-level validation rule
 */
export interface GraphValidationRule extends BaseValidationRule {
  target: "graph";
  ruleType: GraphValidationRuleType;
  validate?: (nodes: FlowNode[], connections: FlowConnection[]) => boolean;
}

/**
 * Union of all validation rule types
 */
export type ValidationRule = NodeValidationRule | ConnectionValidationRule | GraphValidationRule;

/**
 * A single validation error/warning
 */
export interface ValidationIssue {
  /** Rule that was violated */
  ruleId: string;
  /** Severity */
  severity: ValidationSeverity;
  /** Human-readable error message */
  message: string;
  /** Target type */
  target: ValidationTarget;
  /** Target ID (node ID or connection ID) */
  targetId?: string;
}

/**
 * Complete validation result
 */
export interface ValidationResult {
  /** Whether all validations passed */
  valid: boolean;
  /** All issues found */
  issues: ValidationIssue[];
  /** Issues grouped by target ID */
  issuesByTarget: Map<string, ValidationIssue[]>;
  /** Count by severity */
  errorCount: number;
  warningCount: number;
  infoCount: number;
}

/**
 * Flow animation configuration
 *
 * 供 `useFlowAnimation` 使用；`YdFlowChart` 组件仅渲染粒子部分（见 {@link FlowParticleConfig}），
 * 连线描绘动画需消费者自行用 `computeDrawClips()` 接入自己的连线渲染层。
 */
export interface FlowAnimationConfig {
  /** Enable particle animation on connections */
  particle?: boolean;
  /** Progress advanced per frame, as a fraction of the path (default: 0.008, i.e. one loop in ~125 frames) */
  particleSpeed?: number;
  /** Particle radius in px (default: 4) */
  particleSize?: number;
  /** Particle color */
  particleColor?: string;
  /** Enable connection draw animation on mount */
  connectionDraw?: boolean;
  /** Connection draw duration in ms (default: 500); 0 draws instantly */
  connectionDrawDuration?: number;
}

/**
 * `YdFlowChart` 的 `animationConfig` prop 类型：组件内置渲染层实际支持的粒子动画项。
 *
 * 刻意不含 `connectionDraw*` —— 组件的连线由内置渲染层绘制，描绘动画从未接入，
 * 用 Pick 收窄可让误传在编译期报错，而不是运行时静默无效。
 */
export type FlowParticleConfig = Pick<
  FlowAnimationConfig,
  "particle" | "particleSpeed" | "particleSize" | "particleColor"
>;
