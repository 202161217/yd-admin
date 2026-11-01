// Main component
export { default as YdFlowChart } from "./flow-chart.vue";

// Child components
export { default as FlowNodeRenderer } from "./components/flow-node.vue";
export { default as FlowConnectionRenderer } from "./components/flow-connection.vue";
export { default as FlowToolbar } from "./components/flow-toolbar.vue";
export { default as StencilPanel } from "./components/stencil-panel.vue";
export { default as FlowMinimap } from "./components/flow-minimap.vue";
export { default as FlowLayoutSwitcher } from "./components/flow-layout-switcher.vue";
export { default as InlineEditOverlay } from "./components/inline-edit-overlay.vue";
export { default as FlowPropertyPanel } from "./components/flow-property-panel.vue";
export { default as FlowStatusBar } from "./components/flow-status-bar.vue";
export { default as ShortcutHelpOverlay } from "./components/shortcut-help-overlay.vue";
export { default as FlowToast } from "./components/flow-toast.vue";
export { default as FlowNodeTooltip } from "./components/flow-node-tooltip.vue";
export { default as FlowGroup } from "./components/flow-group.vue";

// Types
export type {
  FlowNode,
  FlowConnection,
  NodeType,
  GatewayType,
  BranchType,
  LayoutDirection,
  LayoutType,
  LayoutConfig,
  PortPosition,
  PortShape,
  PortGroupLayout,
  FlowPort,
  PortGroup,
  FlowContextMenuKey,
  FlowExportOptions,
  MinimapConfig,
  StencilGroup,
  StencilNode,
  ClipboardOptions,
  ForceLayoutConfig,
  CircularLayoutConfig,
  FlowData,
  FlowGroup as FlowGroupType,
  VirtualRenderConfig,
  KeyboardShortcut,
  ValidationSeverity,
  ValidationTarget,
  NodeValidationRuleType,
  ConnectionValidationRuleType,
  GraphValidationRuleType,
  // ⚠️ 别名：table/types.ts 也定义了 `ValidationRule`（表单校验规则，语义完全不同）。
  // 两者都经 data-display/index.ts 的 `export *` 汇入根 barrel，同名会让类型
  // **静默不可用**（TS 不报错）。flow-chart 是较新的一方，按 AGENTS.md 指引改名；
  // 内部 `flow-chart.vue` 仍用原名，不受影响。
  ValidationRule as FlowValidationRule,
  ValidationIssue,
  ValidationResult,
  FlowAnimationConfig,
  FlowParticleConfig,
} from "./types";

// Custom node rendering registry
export { registerNode, getRegisteredNode, clearRegisteredNodes } from "./register-node";
export type { RegisteredNodeRenderer, CustomNodeScope } from "./register-node";

// Migration utilities
export { migrateFlowData, CURRENT_SCHEMA_VERSION } from "./migrate-flow-data";

// Approval flow preset (R5)
export {
  APPROVAL_NODE_TYPES,
  isApprovalNodeType,
  isStartNode,
  isEndNode,
  createApprovalStencilGroups,
  registerApprovalNodeRenderers,
  createApprovalFlowRules,
  applyApprovalInstanceState,
} from "./approval";
export type { ApprovalNodeType } from "./approval";
export type {
  ApproverAssignee,
  ApprovalAssigneeOption,
  ApprovalAssigneeOptions,
  ApprovalApproverConfig,
  ApprovalNodeConfig,
  ApprovalNodeState,
  ApprovalEdgeState,
  ApprovalInstanceState,
} from "./types";

// Layout & Routing
export { useLayout, findRoots, findLeaves, hasCycle } from "./use-layout";
export { useBezierRoute } from "./use-bezier-route";
export { useOrthogonalRoute } from "./use-orthogonal-route";

// Core interaction
export { useSelection } from "./use-selection";
export { useHistory } from "./use-history";
export { useClipboard } from "./use-clipboard";
export { useInlineEdit } from "./use-inline-edit";
export { useCreateConnection } from "./use-create-connection";
export { useKeyboardShortcuts } from "./use-keyboard-shortcuts";
export { useContextMenu } from "./use-context-menu";

// Rendering & display
export { useMinimap } from "./use-minimap";
export { useSnapline } from "./use-snapline";
export { useGridSnap } from "./use-grid-snap";
export { useVirtualRender } from "./use-virtual-render";
export { useFlowAnimation } from "./use-flow-animation";
export { useConnectionRender, gatewaySymbolPath } from "./use-connection-render";

// Features
export { useStencil } from "./use-stencil";
export { useExport } from "./use-export";
export { useJsonSerializer } from "./use-json-serializer";
export { useForceLayout } from "./use-force-layout";
export { useCircularLayout } from "./use-circular-layout";
export { useGroup } from "./use-group";
export { useAlignment } from "./use-alignment";
export { useDataValidation, createDefaultRules } from "./use-data-validation";

// Routing enhancements
export { manhattanRoute, manhattanRouteBatch } from "./use-manhattan-router";
export { computeJumpoverPaths } from "./use-jumpover";

// Orchestration composables (used by flow-chart.vue)
export { useCanvasEvents } from "./use-canvas-events";
export { useNodeInteraction } from "./use-node-interaction";
export { useDragResize } from "./use-drag-resize";
export { useSearch } from "./use-search";
export { useFlowShortcuts } from "./use-flow-shortcuts";
export { useFlowLayouts } from "./use-flow-layouts";
export { useFlowSerialization } from "./use-flow-serialization";
export { useToast } from "./use-toast";

// Utilities
export {
  clientToSvg,
  clientToWorld,
  worldToClient,
  svgRootToWorld,
  worldToSvgRoot,
  IDENTITY_TRANSFORM,
  animatedTransition,
  getContainerSize,
  computeFitToView,
  getNodeWidth,
  getNodeHeight,
  getNodeBounds,
  getNodeCenter,
  getLayoutNodeDimensions,
  getPortPosition,
  computeBoundingBox,
  resolveNodePorts,
  computePortAbsolutePosition,
  getClosestPort,
  canPortsConnect,
  computeExitEntry,
} from "./utils";
export type { RoutePoint, NodeBounds, WorldTransform } from "./utils";
