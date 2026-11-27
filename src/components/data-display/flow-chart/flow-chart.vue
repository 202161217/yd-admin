<template>
  <div
    :class="flowChartClasses"
    :style="{ width: canvasWidth + 'px', height: canvasHeight + 'px' }"
    tabindex="0"
    @keydown="handleKeydown"
    @contextmenu.prevent="handleCanvasContextMenu"
  >
    <!-- Unified Toolbar (replaces zoom controls + export controls) -->
    <FlowToolbar
      v-if="showToolbar"
      :zoom="zoom"
      :can-undo="history.canUndo.value"
      :can-redo="history.canRedo.value"
      :is-exporting="isExporting"
      :selected-count="selection.selectedNodeIds.value.size"
      :routing-style="activeRoutingStyle"
      :grid-snap="isGridSnapEnabled"
      :show-snapline="isSnaplineEnabled"
      :is-fullscreen="isFullscreen"
      :show-arrow="showArrow"
      :show-minimap="showMinimap"
      :search-query="searchQuery"
      :search-match-count="searchMatchIds.length"
      :show-json-export="showJsonExport"
      :copyable="_copyable"
      @undo="handleUndo"
      @redo="handleRedo"
      @zoom-in="zoomIn"
      @zoom-out="zoomOut"
      @fit-view="fitView"
      @export="handleToolbarExport"
      @import="handleJsonImport"
      @align="alignSelectedNodes"
      @routing-change="handleRoutingChange"
      @toggle-grid-snap="toggleGridSnap"
      @toggle-snapline="toggleSnapline"
      @fit-selected="fitSelected"
      @delete-selected="handleDeleteSelected"
      @group-selected="handleGroupSelected"
      @ungroup-selected="handleUngroupSelected"
      @toggle-fullscreen="toggleFullscreen"
      @toggle-arrow="toggleArrow"
      @toggle-minimap="toggleMinimapToolbar"
      @update:search-query="handleSearchQueryUpdate"
      @search-next="handleSearchNext"
      @search-prev="handleSearchPrev"
      @zoom-set="handleZoomSet"
      @copy="handleToolbarCopy"
      @paste="handleToolbarPaste"
      @show-shortcut-help="showShortcutHelp = !showShortcutHelp"
    />

    <!-- Stencil panel (drag-and-drop node creation) -->
    <StencilPanel
      v-if="showStencil"
      :groups="stencilGroups"
      @drag-start="handleStencilDragStart"
      @drop="handleStencilDrop"
    />

    <!-- Layout switcher (when editable + autoLayout) -->
    <FlowLayoutSwitcher
      v-if="autoLayout && _editable"
      :model-value="layoutType"
      @update:model-value="handleLayoutSwitch"
    />

    <svg
      ref="svgRef"
      :width="props.autoFit ? '100%' : svgDisplayWidth"
      :height="props.autoFit ? '100%' : svgDisplayHeight"
      :viewBox="svgViewBox"
      :preserveAspectRatio="props.autoFit ? 'xMidYMid meet' : undefined"
      :class="[
        e('svg'),
        { panning: isPanning },
        { 'creating-connection': createConnection.state.value.active },
      ]"
      @wheel="handleWheel"
      @mousedown="handleSvgMouseDown"
      @mousemove="handleSvgMouseMove"
      @mouseup="handleSvgMouseUp"
      @dblclick="handleSvgDblClick"
      @mouseleave="handleSvgMouseUp"
      @touchstart.passive="handleTouchStart"
      @touchmove="handleTouchMove"
      @touchend="handleTouchEnd"
    >
      <defs>
        <marker
          :id="`${uid}-arrowhead`"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill="var(--yd-color-border, #d9d9d9)" />
        </marker>
        <marker
          :id="`${uid}-arrowhead-animated`"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill="var(--yd-color-primary-500, #3b82f6)" />
        </marker>
        <!-- Dot grid pattern -->
        <pattern
          :id="`${uid}-grid`"
          :width="gridSize"
          :height="gridSize"
          patternUnits="userSpaceOnUse"
        >
          <circle
            :cx="gridSize / 2"
            :cy="gridSize / 2"
            r="0.8"
            fill="var(--yd-flow-chart-border, #e5e6eb)"
            opacity="0.5"
          />
        </pattern>
      </defs>

      <g :transform="props.autoFit ? undefined : `translate(${panX}, ${panY}) scale(${zoom})`">
        <!-- Canvas dot grid background -->
        <rect
          v-if="isGridSnapEnabled"
          :x="-10000"
          :y="-10000"
          width="20000"
          height="20000"
          :fill="`url(#${uid}-grid)`"
          :class="e('canvas-grid')"
        />

        <!-- Group backgrounds (rendered behind nodes) -->
        <g v-if="_groupable" :class="e('groups')">
          <FlowGroup
            v-for="group in groupInstance.groups.value"
            :key="group.id"
            :group="group"
            @toggle-collapse="(id: string) => groupInstance.toggleCollapse(id)"
          />
        </g>

        <!-- Connections -->
        <g :class="e('connections')">
          <!-- Temp connection being created -->
          <path
            v-if="createConnection.state.value.active && createConnection.tempConnectionPath.value"
            :d="createConnection.tempConnectionPath.value"
            stroke="var(--yd-color-primary-500, #3b82f6)"
            stroke-width="2"
            fill="none"
            stroke-dasharray="6 3"
            :class="e('temp-connection')"
          />
          <!-- Endpoint being reconnected -->
          <path
            v-if="reconnectState.active"
            :d="reconnectPreviewPath"
            stroke="var(--yd-color-primary-500, #3b82f6)"
            stroke-width="2"
            fill="none"
            stroke-dasharray="6 3"
            :class="e('reconnect-preview')"
          />
          <FlowConnectionRenderer
            v-for="(conn, cIndex) in displayConnections"
            :key="conn.id || cIndex"
            :conn="conn"
            :render-data="connectionRenderData[cIndex]"
            :is-selected="selection.isConnectionSelected(conn.id)"
            :show-arrow="showArrow"
            :has-branch-marker="branchFromNodes.has(conn.from)"
            :uid="uid"
            :editable="_editable"
            :validation-severity="getConnectionValidationSeverity(conn.id)"
            :edge-slot="edgeSlot"
            @connection-click="handleConnectionClick"
            @connection-dblclick="handleConnectionDblClick"
            @connection-context-menu="handleConnectionContextMenu"
            @reconnect-start="handleReconnectStart"
          />
        </g>

        <!-- Nodes -->
        <g :class="e('nodes')">
          <FlowNodeRenderer
            v-for="(node, nIndex) in displayNodes"
            :key="node.id || nIndex"
            :node="node"
            :is-selected="selection.isNodeSelected(node.id)"
            :is-connection-target="
              connectionTargetNodeId === node.id &&
              createConnection.state.value.active &&
              node.id !== createConnection.state.value.fromNodeId
            "
            :is-search-match="searchMatchIds.includes(node.id)"
            :is-search-active="
              searchMatchIndex >= 0 && searchMatchIds[searchMatchIndex] === node.id
            "
            :editable="_editable"
            :connectable="_connectable"
            :single-selected="selection.selectedNodeIds.value.size === 1"
            :search-query="searchQuery"
            :diamond-points-map="diamondPointsMap"
            :validation-severity="getNodeValidationSeverity(node.id)"
            :node-slots="nodeCustomSlots"
            @node-mousedown="handleNodeMouseDown"
            @node-mouseenter="handleNodeMouseEnter"
            @node-mouseleave="handleNodeMouseLeave"
            @node-click="handleNodeClick"
            @node-dblclick="handleNodeDblClick"
            @node-context-menu="handleNodeContextMenu"
            @port-mousedown="handlePortMouseDown"
            @resize-mousedown="handleResizeMouseDown"
            @rotation-mousedown="handleRotationMouseDown"
          />
        </g>

        <!-- Snapline guides (world coords: must follow the pan/zoom transform) -->
        <g v-if="isSnaplineEnabled && snapline.snapLines.value.length > 0" :class="e('snaplines')">
          <line
            v-for="(line, idx) in snapline.snapLines.value"
            :key="idx"
            :x1="line.type === 'vertical' ? line.position : line.start"
            :y1="line.type === 'vertical' ? line.start : line.position"
            :x2="line.type === 'vertical' ? line.position : line.end"
            :y2="line.type === 'vertical' ? line.end : line.position"
            stroke="var(--yd-color-primary-500, #3b82f6)"
            stroke-width="1"
            stroke-dasharray="4 2"
            vector-effect="non-scaling-stroke"
            :class="e('snapline')"
          />
        </g>

        <!-- Particle animation (world coords: travels along connection paths) -->
        <g v-if="flowAnimation.isAnimating.value" :class="e('particles')">
          <circle
            v-for="p in flowAnimation.particlePositions.value"
            :key="p.connectionId + '-' + p.x"
            :cx="p.x"
            :cy="p.y"
            :r="p.size"
            :fill="p.color"
            :class="e('particle')"
          />
        </g>
      </g>

      <!-- Rubber band selection rectangle -->
      <rect
        v-if="isSelectionBoxActive && selectionBox"
        :x="Math.min(selectionBox.startX, selectionBox.endX)"
        :y="Math.min(selectionBox.startY, selectionBox.endY)"
        :width="Math.abs(selectionBox.endX - selectionBox.startX)"
        :height="Math.abs(selectionBox.endY - selectionBox.startY)"
        fill="var(--yd-flow-chart-primary-light)"
        stroke="var(--yd-flow-chart-primary, #3b82f6)"
        stroke-width="1"
        stroke-dasharray="4 2"
        :class="e('selection-box')"
      />
    </svg>

    <!-- Inline edit overlay -->
    <InlineEditOverlay
      :edit-state="inlineEdit.editState.value"
      @update:value="(v: string) => (inlineEdit.editState.value.value = v)"
      @keydown="handleInlineEditKeydown"
      @confirm="inlineEdit.confirmEdit()"
    />

    <!-- Minimap -->
    <FlowMinimap
      v-if="showMinimap"
      :nodes="nodesRef"
      :result="minimapResult"
      :config="minimapConfigValue"
      @mousedown="handleMinimapMouseDown"
      @navigate="handleMinimapNavigate"
      @drag="handleMinimapDrag"
    />

    <!-- Property Panel (right sidebar) -->
    <FlowPropertyPanel
      v-if="showPropertyPanel && (propertyPanelNode || propertyPanelConnection)"
      :selected-node="propertyPanelNode"
      :selected-connection="propertyPanelConnection"
      :validation-issues="allValidationIssues"
      :approval-assignee-options="approvalAssigneeOptions"
      @close="closePropertyPanel"
      @update:selectedNode="handlePropertyPanelUpdateNode"
      @update:selectedConnection="handlePropertyPanelUpdateConnection"
    />

    <!-- Node tooltip -->
    <FlowNodeTooltip
      :visible="nodeTooltip.visible"
      :x="nodeTooltip.x"
      :y="nodeTooltip.y"
      :node="nodeTooltip.node"
    />

    <!-- Context Menu -->
    <YdContextMenu
      :visible="contextMenuState.visible"
      :x="contextMenuState.x"
      :y="contextMenuState.y"
      :items="contextMenuState.items"
      @select="handleContextMenuSelect"
      @update:visible="handleContextMenuVisibleChange"
    />

    <!-- Toast notifications -->
    <FlowToast :toasts="toasts ?? []" />

    <!-- Status bar (bottom-left) -->
    <FlowStatusBar
      v-if="showToolbar"
      :zoom="zoom"
      :node-count="displayNodes.length"
      :connection-count="displayConnections.length"
      :selected-count="selection.selectedNodeIds.value.size"
      :is-virtual-rendering="virtualRender.isActive.value"
    />

    <!-- Keyboard shortcut help overlay -->
    <ShortcutHelpOverlay :visible="showShortcutHelp" @close="showShortcutHelp = false" />
  </div>
</template>

<script setup lang="ts">
import "./flow-chart.css";
import {
  computed,
  ref,
  watch,
  onMounted,
  onUnmounted,
  useSlots,
  toValue,
  useId,
  type Slot,
} from "vue";
import { onEvent } from "../../../utils/event-registry";
import { cn } from "../../../utils/core";
import {
  animatedTransition,
  getContainerSize,
  computeFitToView,
  computeBoundingBox,
  IDENTITY_TRANSFORM,
  clientToWorld,
  getNodeX,
  getNodeY,
  getNodeWidth,
  getNodeHeight,
  type WorldTransform,
} from "./utils";
import { useNamespace } from "../../../composables/use-namespace";
import YdContextMenu from "../../feedback/context-menu/context-menu.vue";
import StencilPanel from "./components/stencil-panel.vue";
import FlowLayoutSwitcher from "./components/flow-layout-switcher.vue";
import FlowMinimap from "./components/flow-minimap.vue";
import FlowToolbar from "./components/flow-toolbar.vue";
import FlowPropertyPanel from "./components/flow-property-panel.vue";
import InlineEditOverlay from "./components/inline-edit-overlay.vue";
import ShortcutHelpOverlay from "./components/shortcut-help-overlay.vue";
import FlowStatusBar from "./components/flow-status-bar.vue";
import FlowNodeRenderer from "./components/flow-node.vue";
import FlowConnectionRenderer from "./components/flow-connection.vue";
import type {
  FlowNode,
  FlowConnection,
  LayoutConfig,
  MinimapConfig,
  StencilNode,
  FlowData,
  FlowParticleConfig,
  ApprovalAssigneeOptions,
  StencilGroup,
  ValidationRule,
} from "./types";
import type { ContextMenuItem } from "../../feedback/context-menu/types";
import { useLayout } from "./use-layout";
import { useBezierRoute } from "./use-bezier-route";
import { useMinimap } from "./use-minimap";
import { useContextMenu } from "./use-context-menu";
import { useExport } from "./use-export";
import { useSelection } from "./use-selection";
import { useHistory } from "./use-history";
import { useSnapline } from "./use-snapline";
import { useGridSnap } from "./use-grid-snap";
import { useInlineEdit } from "./use-inline-edit";
import { useCreateConnection } from "./use-create-connection";
import { useStencil } from "./use-stencil";
import { useClipboard } from "./use-clipboard";
import { useForceLayout } from "./use-force-layout";
import { useCircularLayout } from "./use-circular-layout";
import {
  useVirtualRender,
  type ViewportBounds,
  type VirtualRenderConfig,
} from "./use-virtual-render";
import { useGroup } from "./use-group";
import { useJsonSerializer } from "./use-json-serializer";
import { useFlowAnimation } from "./use-flow-animation";
import { useSearch } from "./use-search";
import FlowToast from "./components/flow-toast.vue";
import { useToast } from "./use-toast";
import { useConnectionRender } from "./use-connection-render";
import { useFlowShortcuts } from "./use-flow-shortcuts";
import { useFlowLayouts } from "./use-flow-layouts";
import { useFlowSerialization } from "./use-flow-serialization";
import { useAlignment } from "./use-alignment";
import { useCanvasEvents } from "./use-canvas-events";
import { useNodeInteraction } from "./use-node-interaction";
import { useDragResize } from "./use-drag-resize";
import FlowNodeTooltip from "./components/flow-node-tooltip.vue";
import FlowGroup from "./components/flow-group.vue";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useDataValidation } from "./use-data-validation";

defineOptions({ name: "YdFlowChart" });

const slots = useSlots();

/**
 * Public custom render slots (kebab-case + explicit, per §9.9):
 * - `#node-{kebab-case(type)}` scoped slots — custom node rendering.
 * - `#edge` scoped slot — custom connection rendering.
 * Only these are forwarded to the sub-renderers (no implicit full passthrough).
 */
defineSlots<{
  /** Custom `#edge` connection render slot (scope: connection + raw start/end points). */
  edge?: (props: {
    connection: FlowConnection;
    start: { x: number; y: number };
    end: { x: number; y: number };
  }) => unknown;
  /**
   * Dynamic `#node-{kebab-case(type)}` custom node render slots. Declared as a
   * string index so the dynamic slot-name contract is explicit (see §9.9);
   * each slot receives `{ node, selected, editable }` as its scope.
   */
  [key: string]: unknown;
}>();

/** Custom `#node-{kebab-type}` scoped slots forwarded to node renderers. */
const nodeCustomSlots = computed<Record<string, Slot>>(() => {
  const map: Record<string, Slot> = {};
  for (const key of Object.keys(slots)) {
    if (key.startsWith("node-") && typeof slots[key] === "function") {
      map[key] = slots[key] as Slot;
    }
  }
  return map;
});

/** Custom `#edge` scoped slot forwarded to connection renderers. */
const edgeSlot = computed<Slot | undefined>(() =>
  typeof slots.edge === "function" ? (slots.edge as Slot) : undefined,
);

const { b, e, m } = useNamespace("yd-flow-chart");
const { t } = useI18nSafe();

const uid = useId();

interface Props {
  nodes?: FlowNode[];
  connections?: FlowConnection[];
  width?: number | string;
  height?: number | string;
  readonly?: boolean;
  /** Auto-fit SVG viewBox to node bounding box */
  autoFit?: boolean;
  /** Enable mouse-wheel zoom */
  zoomable?: boolean;
  /** Enable click-drag pan */
  pannable?: boolean;
  /** Show unified toolbar */
  showToolbar?: boolean;
  minZoom?: number;
  maxZoom?: number;
  /** Enable auto-layout (top-to-bottom by default) */
  autoLayout?: boolean;
  /** Layout direction: TB=top-bottom, LR=left-right */
  layoutDirection?: "TB" | "LR" | "BT" | "RL";
  /** Connection routing style: bezier | orthogonal | straight | manhattan */
  routingStyle?: "bezier" | "orthogonal" | "straight" | "manhattan";
  /** Show minimap overlay */
  minimap?: boolean;
  /** Node context menu items (merged with defaults) */
  nodeMenuItems?: ContextMenuItem[];
  /** Connection context menu items */
  connectionMenuItems?: ContextMenuItem[];
  /** Canvas context menu items */
  canvasMenuItems?: ContextMenuItem[];
  /** Minimap configuration */
  minimapConfig?: MinimapConfig;
  /** Layout configuration */
  layoutConfig?: LayoutConfig;
  /** Enable editable mode (drag, select, delete, create connections) */
  editable?: boolean;
  /** Enable grid snap during drag */
  gridSnap?: boolean;
  /** Grid size in pixels for grid snap */
  gridSize?: number;
  /** Show snapline alignment guides during drag */
  showSnapline?: boolean;
  /** Whether creating connections by dragging ports is allowed */
  connectable?: boolean;
  /** Show stencil panel for drag-and-drop node creation */
  showStencil?: boolean;
  /** Stencil groups (node templates organized by category) */
  stencilGroups?: StencilGroup[];
  /** Active layout type for switching between layouts */
  layoutType?: "tree" | "dag" | "circular";
  /** Whether clipboard operations (Ctrl+C/V/X) are enabled */
  copyable?: boolean;
  /** Maximum items in clipboard history */
  clipboardMaxItems?: number;
  /** Whether virtual rendering for large graphs is enabled */
  virtualized?: boolean;
  /**
   * 虚拟渲染调参（buffer / threshold / spatialIndex / gridSize）。
   * 未显式给 `threshold` 时沿用 `virtualized` 语义：开启则节点数达到 200 启用，关闭则等效永不启用。
   */
  virtualRenderConfig?: VirtualRenderConfig;
  /** Whether node grouping is enabled */
  groupable?: boolean;
  /** 连线动画配置（粒子）：连线描绘动画仅在 `useFlowAnimation().computeDrawClips` 层提供，内置连线渲染不消费 */
  animationConfig?: FlowParticleConfig;
  /** Custom validation rules (built-in defaults used when omitted) */
  validationRules?: ValidationRule[];
  /** Export JSON button visible */
  showJsonExport?: boolean;
  /** 审批人/抄送人选项源（审批预设开放协议）：传入对应类型清单时属性面板规则值升级为下拉选择，
   *  缺省维持自由输入；值语义仍由应用侧流程引擎解释 */
  approvalAssigneeOptions?: ApprovalAssigneeOptions;
}

const props = withDefaults(defineProps<Props>(), {
  nodes: () => [],
  connections: () => [],
  width: 800,
  height: 600,
  readonly: false,
  autoFit: false,
  zoomable: undefined,
  pannable: undefined,
  showToolbar: true,
  minZoom: 0.2,
  maxZoom: 5,
  autoLayout: false,
  layoutDirection: "TB",
  routingStyle: "bezier",
  minimap: false,
  nodeMenuItems: () => [],
  connectionMenuItems: () => [],
  canvasMenuItems: () => [],
  minimapConfig: () => ({}),
  layoutConfig: () => ({}),
  editable: undefined,
  gridSnap: undefined,
  gridSize: 20,
  showSnapline: undefined,
  connectable: undefined,
  showStencil: false,
  stencilGroups: () => [],
  layoutType: "tree",
  copyable: undefined,
  clipboardMaxItems: 50,
  virtualized: undefined,
  groupable: undefined,
  animationConfig: () => ({}),
  validationRules: () => [],
  showJsonExport: false,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const nodes = computed<FlowNode[]>(() => props.nodes ?? []);
const connections = computed<FlowConnection[]>(() => props.connections ?? []);

// ── Boolean switch defaults resolution ─────────────────────────────────────
// 这些开关在 withDefaults 里刻意留 undefined：布尔 prop 必须能区分「未传」与「显式传 false」，
// 出厂默认统一收敛在下方的 `??` 末位。
const _zoomable = computed(() => props.zoomable ?? true);
const _pannable = computed(() => props.pannable ?? true);
const _editable = computed(() => props.editable ?? false);
const _gridSnap = computed(() => props.gridSnap ?? true);
const _showSnapline = computed(() => props.showSnapline ?? true);
const _connectable = computed(() => props.connectable ?? true);
const _copyable = computed(() => props.copyable ?? true);
const _virtualized = computed(() => props.virtualized ?? true);
const _groupable = computed(() => props.groupable ?? false);

const emit = defineEmits<{
  /** 图数据变更通知：支持 `v-model:nodes` / `v-model:connections` */
  "update:nodes": [nodes: FlowNode[]];
  "update:connections": [connections: FlowConnection[]];
  "node-click": [node: FlowNode];
  "position-change": [nodeId: string, x: number, y: number];
  "node-drag-start": [node: FlowNode];
  "node-drag-end": [nodeId: string, x: number, y: number];
  "context-menu": [
    action: string,
    targetType: "node" | "connection" | "canvas",
    targetId: string | null,
  ];
  "node-select": [nodeIds: string[]];
  "connection-select": [connectionIds: string[]];
  "node-label-change": [nodeId: string, newLabel: string];
  "connection-label-change": [connectionId: string, newLabel: string];
  "connection-create": [from: string, to: string];
  undo: [];
  redo: [];
  "group-create": [group: { id: string; nodeIds: string[] }];
  "group-remove": [groupId: string];
  "json-export": [data: FlowData];
  "json-import": [data: FlowData];
}>();

// ---- Refs ----
const svgRef = ref<SVGSVGElement | null>(null);
// fitView / fitSelected / minimap 导航共用一条动画轨道，旧动画未取消就被新动画覆盖
// 会两路 rAF 同时写 zoom/pan；unmount 后 rAF 自停但最长 300ms 内仍写已卸载组件的 ref
let cancelViewTransition: (() => void) | null = null;

function runViewTransition(
  targets: Record<string, { start: number; target: number; set: (v: number) => void }>,
) {
  cancelViewTransition?.();
  cancelViewTransition = animatedTransition(targets);
}

const flowChartClasses = computed(() => cn(b(), m(props.readonly ? "readonly" : "editable")));

// ---- Composables ----
// 图数据是组件自有状态：此前用 toRef(props, "nodes") 充当可变状态，
// 任何 `nodesRef.value = …` 都落在 readonly props 代理上被静默丢弃（删除/粘贴/撤销因此失效）。
const nodesRef = ref<FlowNode[]>([...nodes.value]);
const connectionsRef = ref<FlowConnection[]>([...connections.value]);

// 采纳父级整体替换的数组；引用相同即刚发出去的那份，adopting 标记避免回声事件
let adopting = false;
watch(
  () => nodes.value,
  (value) => {
    if (value === nodesRef.value) return;
    adopting = true;
    nodesRef.value = [...value];
    adopting = false;
  },
);
watch(
  () => connections.value,
  (value) => {
    if (value === connectionsRef.value) return;
    adopting = true;
    connectionsRef.value = [...value];
    adopting = false;
  },
);

// 内部变更 → v-model:nodes / v-model:connections
watch(
  nodesRef,
  (value) => {
    if (!adopting) emit("update:nodes", value);
  },
  { flush: "sync" },
);
watch(
  connectionsRef,
  (value) => {
    if (!adopting) emit("update:connections", value);
  },
  { flush: "sync" },
);

// ---- Routing style (local override) ----
const activeRoutingStyle = ref(props.routingStyle);
// prop 变更需采纳（与 _gridSnap 同规则）；工具栏切换仍是运行时覆盖
watch(
  () => props.routingStyle,
  (v) => {
    activeRoutingStyle.value = v;
  },
);

// ---- Node grouping (must be before displayNodes which filters collapsed) ----
const groupInstance = useGroup(nodesRef, connectionsRef, {
  onGroupsChange: (newGroups) => {
    emit("group-create", {
      id: newGroups[newGroups.length - 1]?.id ?? "",
      nodeIds: newGroups[newGroups.length - 1]?.nodeIds ?? [],
    });
  },
});

// Auto-layout：传 getter 而非启动时快照，layoutDirection / layoutConfig prop 变化即时重排
const { positionedNodes, applyLayout, layoutResult } = useLayout(nodesRef, connectionsRef, () => ({
  direction: props.layoutDirection,
  ...props.layoutConfig,
}));

/** 布局层级表：供连线渲染做 rank 感知端口选择（B2）。
 *  autoLayout 关闭时返回空表，避免访问 layoutResult 连带触发整套布局计算（保持其惰性）。 */
const EMPTY_RANK_MAP: ReadonlyMap<string, number> = new Map();
const layoutRankMap = computed(() =>
  props.autoLayout ? layoutResult.value.rankMap : EMPTY_RANK_MAP,
);

/** Use positioned nodes when autoLayout is enabled, otherwise use original nodes.
 *  Also filters out nodes hidden by collapsed groups when enableGroups is on. */
const displayNodes = computed(() => {
  const base = props.autoLayout ? positionedNodes.value : nodesRef.value;
  if (!_groupable.value || !groupInstance) return base;
  const hidden = groupInstance.getCollapsedNodeIds();
  if (hidden.size === 0) return base;
  return base.filter((n) => !hidden.has(n.id));
});

/** Connections filtered by virtual rendering — only visible connections rendered */
const displayConnections = computed(() => {
  return virtualRender.isActive.value
    ? virtualRender.visibleConnections.value
    : connectionsRef.value;
});

// Mark spatial grid dirty when displayNodes change (not on pan/zoom)
watch(displayNodes, () => {
  virtualRender.markGridDirty();
});

/** Bounding box of all nodes — for auto-fit */
const contentBBox = computed(() => {
  const bb = computeBoundingBox(displayNodes.value);
  if (!bb) return { x: 0, y: 0, width: 800, height: 600 };
  const pad = 60;
  return {
    x: bb.minX - pad,
    y: bb.minY - pad,
    width: bb.width + pad * 2,
    height: bb.height + pad * 2,
  };
});

// Bezier routing
const { routeData: bezierRouteData } = useBezierRoute(displayNodes, connectionsRef, {
  curvature: 0.4,
  // 用采纳后的活动样式作回退：props.routingStyle 与工具栏切换都要即时反映到几何
  defaultStyle: () => activeRoutingStyle.value,
});

// Minimap
const viewportRef = computed(() => ({
  panX: panX.value,
  panY: panY.value,
  zoom: zoom.value,
  containerWidth: canvasWidth.value,
  containerHeight: canvasHeight.value,
  autoFit: props.autoFit,
  contentBBox: props.autoFit ? contentBBox.value : undefined,
}));

const minimapInstance = useMinimap(
  displayNodes,
  connectionsRef,
  viewportRef,
  () => props.minimapConfig,
);

// Context menu
const contextMenu = useContextMenu(displayNodes, connectionsRef, {
  nodeMenuItems: () => props.nodeMenuItems,
  connectionMenuItems: () => props.connectionMenuItems,
  canvasMenuItems: () => props.canvasMenuItems,
  readonly: () => props.readonly,
  callbacks: {
    onCopy: (targetId: string) => {
      if (!_copyable.value) return;
      clipboard.copy([targetId]);
    },
    onPaste: (_targetId: string) => {
      if (!_copyable.value) return;
      const newNodeIds = clipboard.paste();
      if (newNodeIds && newNodeIds.length > 0) {
        selection.clearSelection();
        for (const id of newNodeIds) selection.selectNode(id, true);
      }
    },
    onDelete: (targetType: "node" | "connection", targetId: string) => {
      if (!_editable.value) return;
      history.pushState();
      if (targetType === "node") {
        nodesRef.value = nodesRef.value.filter((n) => n.id !== targetId);
        connectionsRef.value = connectionsRef.value.filter(
          (c) => c.from !== targetId && c.to !== targetId,
        );
      } else {
        connectionsRef.value = connectionsRef.value.filter((c) => c.id !== targetId);
      }
    },
    onBringToFront: (targetId: string) => {
      if (!_editable.value) return;
      const idx = nodesRef.value.findIndex((n) => n.id === targetId);
      if (idx >= 0 && idx < nodesRef.value.length - 1) {
        history.pushState();
        const node = nodesRef.value[idx]!;
        nodesRef.value = [...nodesRef.value.slice(0, idx), ...nodesRef.value.slice(idx + 1), node];
      }
    },
    onSendToBack: (targetId: string) => {
      if (!_editable.value) return;
      const idx = nodesRef.value.findIndex((n) => n.id === targetId);
      if (idx > 0) {
        history.pushState();
        const node = nodesRef.value[idx]!;
        nodesRef.value = [node, ...nodesRef.value.slice(0, idx), ...nodesRef.value.slice(idx + 1)];
      }
    },
    onEditLabel: (targetType: "node" | "connection", targetId: string) => {
      if (!_editable.value) return;
      if (targetType === "node") {
        const node = displayNodes.value.find((n) => n.id === targetId);
        if (node) {
          inlineEdit.startEditNode(node, svgRef.value);
        }
      } else {
        const conn = connectionsRef.value.find((c) => c.id === targetId);
        const cData = connectionRenderData.value.find(
          (_c, i) => connectionsRef.value[i]?.id === targetId,
        );
        if (conn && cData) {
          inlineEdit.startEditConnection(conn, cData.labelX, cData.labelY, svgRef.value);
        }
      }
    },
    onSelectAll: selectAllNodes,
    onFitView: fitView,
    onZoomIn: zoomIn,
    onZoomOut: zoomOut,
    onResetZoom: () => {
      zoom.value = 1;
      panX.value = 0;
      panY.value = 0;
    },
  },
});

// Export
const { isExporting, exportAndDownload } = useExport(svgRef, nodesRef, connectionsRef);

// Selection
const selection = useSelection(displayNodes, connectionsRef, {
  onDelete: (nodeIds, connIds) => {
    history.pushState();
    // Actually remove nodes and connections from refs
    nodesRef.value = nodesRef.value.filter((n) => !nodeIds.includes(n.id));
    connectionsRef.value = connectionsRef.value.filter(
      (c) => !connIds.includes(c.id) && !nodeIds.includes(c.from) && !nodeIds.includes(c.to),
    );
  },
});

// History
const history = useHistory(nodesRef, connectionsRef);

// ---- Property panel ----
const showPropertyPanel = ref(false);

const propertyPanelNode = computed(() => {
  const ids = selection.selectedNodeIds.value;
  if (ids.size !== 1) return null;
  const id = [...ids][0]!;
  return nodesRef.value.find((n) => n.id === id) ?? null;
});

const propertyPanelConnection = computed(() => {
  const ids = selection.selectedConnectionIds.value;
  if (ids.size !== 1) return null;
  const id = [...ids][0]!;
  return connectionsRef.value.find((c) => c.id === id) ?? null;
});

// Auto-show panel when something is selected
watch([propertyPanelNode, propertyPanelConnection], ([node, conn]) => {
  if (node || conn) showPropertyPanel.value = true;
});

function handlePropertyPanelUpdateNode(node: FlowNode) {
  history.pushState();
  nodesRef.value = nodesRef.value.map((n) => (n.id === node.id ? node : n));
}

function handlePropertyPanelUpdateConnection(conn: FlowConnection) {
  history.pushState();
  connectionsRef.value = connectionsRef.value.map((c) => (c.id === conn.id ? conn : c));
}

/** 位置写回统一入口：先落到内部图数据，再向外回传 position-change */
function applyPositionChanges(updates: Array<{ id: string; x: number; y: number }>) {
  if (updates.length === 0) return;
  const byId = new Map(updates.map((u) => [u.id, u]));
  nodesRef.value = nodesRef.value.map((n) => {
    const u = byId.get(n.id);
    return u ? { ...n, x: u.x, y: u.y } : n;
  });
  for (const u of updates) emit("position-change", u.id, u.x, u.y);
}

/**
 * 交互热路径（节点拖拽 / 缩放 / 旋转 / 对齐）专用合帧入口。
 *
 * 指针 move 事件可达 120Hz+，而每次 `applyPositionChanges` 都要克隆一次
 * 全量 nodes 数组并连带使 displayNodes / 路由 / minimap 等 computed 全部
 * 失效重算。这里把同一帧内的多次更新合并为一次应用（latest-wins），
 * `update:nodes`（flush:sync watch）与 `position-change` 事件随之降频到
 * 每帧一次——语义不变（事件到达时值就是当前帧的最新位置）。
 * 自动布局等批量调用仍走 `applyPositionChanges` 同步入口。
 */
function applyPositionChange(id: string, x: number, y: number) {
  applyPositionChanges([{ id, x, y }]);
}

const pendingPositionUpdates = new Map<string, { x: number; y: number }>();
let positionFrame: number | null = null;

function applyPositionChangeCoalesced(id: string, x: number, y: number) {
  pendingPositionUpdates.set(id, { x, y });
  if (positionFrame !== null) return;
  positionFrame = requestAnimationFrame(() => {
    positionFrame = null;
    if (pendingPositionUpdates.size === 0) return;
    const updates = [...pendingPositionUpdates].map(([nid, p]) => ({ id: nid, x: p.x, y: p.y }));
    pendingPositionUpdates.clear();
    applyPositionChanges(updates);
  });
}

function closePropertyPanel() {
  showPropertyPanel.value = false;
  selection.clearSelection();
}

// ---- Toast notifications ----
const { toasts, showToast } = useToast();

// ---- Data Validation ----
const defaultValidationRules: ValidationRule[] = [
  {
    id: "node-required-label",
    name: "Required Label",
    target: "node",
    ruleType: "required-label",
    severity: "error",
    message: "Node must have a non-empty label",
  },
  {
    id: "node-valid-position",
    name: "Valid Position",
    target: "node",
    ruleType: "valid-position",
    severity: "error",
    message: "Node position is out of bounds",
  },
  {
    id: "connection-valid-endpoints",
    name: "Valid Endpoints",
    target: "connection",
    ruleType: "valid-endpoints",
    severity: "error",
    message: "Connection references non-existent node",
  },
  {
    id: "connection-no-self",
    name: "No Self-Connection",
    target: "connection",
    ruleType: "no-self-connection",
    severity: "error",
    message: "Connection cannot connect a node to itself",
  },
];

/** User-provided rules override the built-in defaults */
const validationRules = computed<ValidationRule[]>(() =>
  props.validationRules.length > 0 ? props.validationRules : defaultValidationRules,
);

const dataValidation = useDataValidation(nodesRef, connectionsRef, {
  rules: validationRules,
  enabled: computed(() => !props.readonly),
});

/** Get all validation issues for the property panel */
const allValidationIssues = computed(() => dataValidation.validationResult.value.issues);

/** Get validation severity for a specific node */
function getNodeValidationSeverity(nodeId: string): "error" | "warning" | "info" | null {
  return dataValidation.getNodeSeverity(nodeId);
}

/** Get validation severity for a specific connection */
function getConnectionValidationSeverity(connId: string): "error" | "warning" | "info" | null {
  return dataValidation.getConnectionSeverity(connId);
}

// ---- Toggle states ----
/** Grid snap toggle state — initialized from prop, can be toggled at runtime */
const isGridSnapEnabled = ref(_gridSnap.value);
const isSnaplineEnabled = ref(_showSnapline.value);

// Watch for prop changes to update local state and grid snap instance
watch(_gridSnap, (v) => {
  isGridSnapEnabled.value = v;
  gridSnapInstance.enabled.value = v;
});
// showSnapline 同样由 isSnaplineEnabled 单点持有：拖拽期是否算辅助线（use-drag-resize）与
// 画布是否渲染辅助线都必须读它，否则 prop 变更只改渲染门、算不出线来，仍是启动快照。
watch(_showSnapline, (v) => {
  isSnaplineEnabled.value = v;
});

// Snapline
const snapline = useSnapline(displayNodes);

// Grid snap
const gridSnapInstance = useGridSnap(() => ({
  gridSize: props.gridSize,
  enabled: isGridSnapEnabled.value,
}));

// Inline edit
const inlineEdit = useInlineEdit(displayNodes, connectionsRef, {
  onConfirm: (targetType, targetId, newValue) => {
    history.pushState();
    if (targetType === "node") {
      emit("node-label-change", targetId, newValue);
    } else {
      emit("connection-label-change", targetId, newValue);
    }
  },
  // 声明在本行之后，须以 getter 延迟读取（事件时才求值）
  worldTransform: () => worldTransform.value,
});

// Create connection
const createConnection = useCreateConnection(displayNodes, connectionsRef, {
  onConnectionCreate: (from, to) => {
    history.pushState();
    emit("connection-create", from, to);
  },
});

// ---- Stencil ----
// 必须传可写状态：displayNodes 是只读 computed，拖入模板的写回会被静默丢弃
const stencil = useStencil(nodesRef);

// ---- Clipboard ----
const clipboard = useClipboard(nodesRef, connectionsRef, () => ({
  maxItems: props.clipboardMaxItems,
}));

// ---- Force layout ----
const forceLayout = useForceLayout(nodesRef, connectionsRef);

// ---- Circular layout ----
const circularLayout = useCircularLayout(nodesRef, connectionsRef);

// ---- Virtual rendering ----
const virtualViewport = computed<ViewportBounds>(() => ({
  x: props.autoFit ? contentBBox.value.x : -panX.value / zoom.value,
  y: props.autoFit ? contentBBox.value.y : -panY.value / zoom.value,
  width: props.autoFit ? contentBBox.value.width : canvasWidth.value / zoom.value,
  height: props.autoFit ? contentBBox.value.height : canvasHeight.value / zoom.value,
  zoom: zoom.value,
}));

const virtualRender = useVirtualRender(nodesRef, connectionsRef, virtualViewport, {
  buffer: computed(() => toValue(props.virtualRenderConfig?.buffer) ?? 200),
  // 未显式给 threshold 时由 virtualized 决定：开启按 200 启用，关闭等效永不启用
  threshold: computed(
    () =>
      toValue(props.virtualRenderConfig?.threshold) ??
      (_virtualized.value ? 200 : Number.POSITIVE_INFINITY),
  ),
  spatialIndex: computed(() => toValue(props.virtualRenderConfig?.spatialIndex) ?? true),
  gridSize: computed(() => toValue(props.virtualRenderConfig?.gridSize) ?? 300),
});

// ---- Keyboard shortcuts ----
// 快捷键装配外移至 use-flow-shortcuts.ts（P3.6），在依赖的就绪位置（defineExpose 前）构造

// ---- Shared helpers ----
function selectAllNodes() {
  if (!_editable.value) return;
  for (const node of displayNodes.value) {
    selection.selectNode(node.id, true);
  }
}

// computeBoundingBox imported from ./utils

// ---- JSON serializer ----
const jsonSerializer = useJsonSerializer(nodesRef, connectionsRef);

// ---- Flow animation ----
const connectionPathStrings = computed(() => {
  return connectionRenderData.value.map((d) => d?.path ?? "");
});

// 传 getter 而非快照对象：animationConfig prop 运行时变更（如工具栏开关粒子）需即时生效
const flowAnimation = useFlowAnimation(
  connectionsRef,
  connectionPathStrings,
  () => props.animationConfig,
);

const {
  state: contextMenuState,
  showNodeMenu,
  showConnectionMenu,
  showCanvasMenu,
  hideMenu,
  handleSelect: contextMenuHandleSelect,
} = contextMenu;
const { minimapResult, config: minimapConfigValue } = minimapInstance;

// ---- Canvas sizing ----
/**
 * ⚠️ `width` / `height` 是 `number | string`，两个分支必须**同样**兜底：
 * 字符串分支靠 `|| 800` 兜住 `"abc"` → `NaN`，但 `number` 分支此前直接透传 ——
 * 实测 `width: NaN` 渲染出 `"NaNpx"`，浏览器**丢弃整条 width 声明**、容器宽度塌成
 * auto（`Infinity` 同理），而同一 prop 的字符串写错却能回落到 800。
 * 归一为「有限正数或默认值」。
 */
const safeSize = (raw: number | string | undefined, fallback: number): number => {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : fallback;
  const parsed = parseInt(String(raw));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const canvasWidth = computed(() => safeSize(props.width, 800));

const canvasHeight = computed(() => safeSize(props.height, 600));

/** SVG viewBox — auto-fits when autoFit is on */
const svgViewBox = computed(() => {
  if (props.autoFit) {
    const b = contentBBox.value;
    return `${b.x} ${b.y} ${b.width} ${b.height}`;
  }
  return `0 0 ${canvasWidth.value} ${canvasHeight.value}`;
});

/** SVG display size — auto-sized when autoFit is on */
const svgDisplayWidth = computed(() => {
  if (props.autoFit) return "100%";
  return canvasWidth.value;
});

const svgDisplayHeight = computed(() => {
  if (props.autoFit) return undefined;
  return canvasHeight.value;
});

// ---- Zoom & Pan ----
/**
 * ⚠️ `minZoom` / `maxZoom` 是消费者的 `number`，而缩放钳位全是
 * `Math.min(props.maxZoom, Math.max(props.minZoom, …))` —— **`Math.min/max` 对 `NaN`
 * 原样返回**，于是 `maxZoom: NaN` 让「放大」把 `zoom` 写成 `NaN` ⇒ 工具栏直接渲染
 * `"NaN%"`、画布 `transform: scale(NaN)`（整张图消失），且之后任何缩放都救不回来。
 * 归一放在 Clamp 的唯一出口 `zoom` ref 上，9 处写入点一次覆盖。
 */
const safeMinZoom = computed(() =>
  typeof props.minZoom === "number" && Number.isFinite(props.minZoom) && props.minZoom > 0
    ? props.minZoom
    : 0.2,
);
const safeMaxZoom = computed(() => {
  const v = props.maxZoom;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.max(v, safeMinZoom.value) : 5;
});

const zoomRaw = ref(1);
const zoom = computed({
  get: () => zoomRaw.value,
  set: (v: number) => {
    zoomRaw.value = Number.isFinite(v)
      ? Math.min(safeMaxZoom.value, Math.max(safeMinZoom.value, v))
      : 1;
  },
});
const panX = ref(0);
const panY = ref(0);
const isPanning = ref(false);
const panStartX = ref(0);
const panStartY = ref(0);

// ---- Rubber band selection ----
const selectionBox = ref<{ startX: number; startY: number; endX: number; endY: number } | null>(
  null,
);
const isSelectionBoxActive = ref(false);

/**
 * 世界坐标（节点 x/y）↔ SVG 根用户空间的当前变换。
 * autoFit 下变换 `<g>` 不带 transform（适配由 viewBox 承担），必须报恒等变换。
 */
const worldTransform = computed<WorldTransform>(() =>
  props.autoFit ? IDENTITY_TRANSFORM : { panX: panX.value, panY: panY.value, zoom: zoom.value },
);

// ---- Connection target highlight (shared between canvas events and drag/resize) ----
const connectionTargetNodeId = ref<string | null>(null);

// ---- Keyboard shortcut help ----
const showShortcutHelp = ref(false);

// ---- Fullscreen ----
const isFullscreen = ref(false);

// ---- Arrow visibility ----
const showArrow = ref(true);

// ---- Minimap visibility ----
const showMinimap = ref(props.minimap);
// prop 变更需采纳（与 _gridSnap 同规则）；工具栏切换仍是运行时覆盖
watch(
  () => props.minimap,
  (v) => {
    showMinimap.value = v;
  },
);

// ---- Canvas events (pan, zoom, rubber band) ----
const {
  handleWheel,
  handleSvgMouseDown,
  handleSvgMouseMove,
  handleSvgMouseUp,
  handleSvgDblClick,
  handleTouchStart,
  handleTouchMove,
  handleTouchEnd,
} = useCanvasEvents({
  svgRef,
  zoom,
  panX,
  panY,
  isPanning,
  panStartX,
  panStartY,
  selectionBox,
  isSelectionBoxActive,
  connectionTargetNodeId,
  displayNodes,
  readonly: () => props.readonly,
  editable: _editable,
  pannable: _pannable,
  autoFit: () => props.autoFit,
  worldTransform,
  zoomable: _zoomable,
  minZoom: () => safeMinZoom.value,
  maxZoom: () => safeMaxZoom.value,
  clearSelection: () => selection.clearSelection(),
  selectNodes: (ids: string[], ctrlKey: boolean) => selection.selectNodes(ids, ctrlKey),
  updateConnectionPosition: (x: number, y: number) => createConnection.updateCreatePosition(x, y),
  isConnectionActive: () => createConnection.state.value.active,
});

// ---- Node search ----
const search = useSearch(nodesRef, {
  onScrollToNode: (node: FlowNode) => {
    const svgEl = svgRef.value;
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    zoom.value = Math.min(safeMaxZoom.value, Math.max(safeMinZoom.value, zoom.value));
    // 定位目标必须与渲染同源：坏坐标会让 `panX` 变 NaN，整个画布 transform 被浏览器丢弃
    // ⇒ 搜索命中后画布跳到 (0,0) 且再也回不来（pan 值已被写成 NaN）。
    panX.value = -(getNodeX(node) + getNodeWidth(node) / 2) * zoom.value + rect.width / 2;
    panY.value = -(getNodeY(node) + getNodeHeight(node) / 2) * zoom.value + rect.height / 2;
  },
  onSelectNode: (id: string) => {
    selection.clearSelection();
    selection.selectNode(id);
  },
});
const {
  searchQuery,
  searchMatchIndex,
  searchMatchIds,
  handleSearchQueryUpdate,
  handleSearchNext,
  handleSearchPrev,
} = search;

function toggleGridSnap() {
  isGridSnapEnabled.value = !isGridSnapEnabled.value;
  gridSnapInstance.enabled.value = isGridSnapEnabled.value;
}

function toggleSnapline() {
  isSnaplineEnabled.value = !isSnaplineEnabled.value;
}

function toggleArrow() {
  showArrow.value = !showArrow.value;
}

function toggleMinimapToolbar() {
  showMinimap.value = !showMinimap.value;
}

function handleZoomSet(z: number) {
  zoom.value = Math.min(safeMaxZoom.value, Math.max(safeMinZoom.value, z));
}

function toggleFullscreen() {
  const el = svgRef.value?.parentElement?.parentElement;
  if (!el) return;
  if (!document.fullscreenElement) {
    el.requestFullscreen()
      .then(() => {
        isFullscreen.value = true;
      })
      .catch(() => {});
  } else {
    document
      .exitFullscreen()
      .then(() => {
        isFullscreen.value = false;
      })
      .catch(() => {});
  }
}

function zoomIn() {
  zoom.value = Math.min(safeMaxZoom.value, zoom.value * 1.3);
}

function zoomOut() {
  zoom.value = Math.max(safeMinZoom.value, zoom.value / 1.3);
}

function fitView() {
  if (props.autoFit) {
    zoom.value = 1;
    panX.value = 0;
    panY.value = 0;
    return;
  }
  const svgEl = svgRef.value;
  if (!svgEl) {
    zoom.value = 1;
    panX.value = 0;
    panY.value = 0;
    return;
  }
  const size = getContainerSize(svgEl);
  if (!size) {
    zoom.value = 1;
    panX.value = 0;
    panY.value = 0;
    return;
  }

  const target = computeFitToView(contentBBox.value, size, safeMaxZoom.value, 40);
  if (!target) {
    zoom.value = 1;
    panX.value = 0;
    panY.value = 0;
    return;
  }

  runViewTransition({
    zoom: { start: zoom.value, target: target.zoom, set: (v) => (zoom.value = v) },
    panX: { start: panX.value, target: target.panX, set: (v) => (panX.value = v) },
    panY: { start: panY.value, target: target.panY, set: (v) => (panY.value = v) },
  });
}

/** Fit view to show only selected nodes */
function fitSelected() {
  const selectedIds = [...selection.selectedNodeIds.value];
  if (selectedIds.length === 0) {
    fitView();
    return;
  }
  const selectedNodes = selectedIds
    .map((id) => displayNodes.value.find((n) => n.id === id))
    .filter((n): n is FlowNode => !!n);
  if (selectedNodes.length === 0) {
    fitView();
    return;
  }

  const bb = computeBoundingBox(selectedNodes);
  if (!bb) return;
  if (!svgRef.value) return;
  const size = getContainerSize(svgRef.value);
  if (!size) return;

  const target = computeFitToView(
    { x: bb.minX, y: bb.minY, width: bb.width, height: bb.height },
    size,
    safeMaxZoom.value,
    80,
  );
  if (!target) return;

  runViewTransition({
    zoom: { start: zoom.value, target: target.zoom, set: (v) => (zoom.value = v) },
    panX: { start: panX.value, target: target.panX, set: (v) => (panX.value = v) },
    panY: { start: panY.value, target: target.panY, set: (v) => (panY.value = v) },
  });
}

// ---- Node dragging & resizing (editable mode) ----
const {
  handleNodeMouseDown,
  handleGlobalMouseMove,
  handleGlobalMouseUp,
  handleResizeMouseDown,
  handleRotationMouseDown,
} = useDragResize({
  svgRef,
  displayNodes,
  propsNodes: nodesRef,
  readonly: () => props.readonly,
  editable: _editable,
  autoFit: () => props.autoFit,
  worldTransform,
  selection,
  gridSnap: gridSnapInstance,
  isGridSnapEnabled,
  snapline,
  isSnaplineEnabled,
  createConnection,
  connectionTargetNodeId,
  onPushHistory: () => history.pushState(),
  // 统一写回入口：先落内部图数据（驱动重绘），再外传 position-change
  onPositionChange: (id, x, y) => applyPositionChangeCoalesced(id, x, y),
  onRotationChange: (id, rotation) => {
    const node = nodesRef.value.find((n) => n.id === id);
    if (node) {
      node.rotation = rotation;
    }
  },
  onNodeDragStart: (node) => emit("node-drag-start", node),
  onNodeDragEnd: (id, x, y) => emit("node-drag-end", id, x, y),
});

// ---- Global drag listeners ----
let unsubscribeMouseMove: (() => void) | null = null;
let unsubscribeMouseUp: (() => void) | null = null;

function handleFullscreenChange() {
  isFullscreen.value = !!document.fullscreenElement;
}

onMounted(() => {
  if (!props.readonly) {
    unsubscribeMouseMove = onEvent(
      "mousemove",
      (e) => {
        handleGlobalMouseMove(e as MouseEvent);
        handleReconnectMouseMove(e as MouseEvent);
      },
      true,
    );
    unsubscribeMouseUp = onEvent(
      "mouseup",
      (e) => {
        handleGlobalMouseUp(e as MouseEvent);
        handleReconnectMouseUp(e as MouseEvent);
      },
      true,
    );
  }
  document.addEventListener("fullscreenchange", handleFullscreenChange);
});

onUnmounted(() => {
  unsubscribeMouseMove?.();
  unsubscribeMouseUp?.();
  cancelViewTransition?.();
  document.removeEventListener("fullscreenchange", handleFullscreenChange);
  // 拖拽合帧排入的帧必须取消：否则回调会对着已销毁的实例 emit("position-change")
  if (positionFrame !== null) {
    cancelAnimationFrame(positionFrame);
    positionFrame = null;
    pendingPositionUpdates.clear();
  }
});

// ---- Keyboard navigation ----
function handleKeydown(e: KeyboardEvent) {
  // Toggle shortcut help with ? or Ctrl+/
  if (e.key === "?" || (e.ctrlKey && e.key === "/")) {
    e.preventDefault();
    showShortcutHelp.value = !showShortcutHelp.value;
    return;
  }

  // Close shortcut help on Escape.
  // 浮层自身已通过 @keydown 处理并接入 Escape 层级栈（浮层在 Modal 里时
  // 保证一次按键只关一层）；这里保留兜底，覆盖「焦点不在浮层内」的情况。
  if (showShortcutHelp.value && e.key === "Escape") {
    showShortcutHelp.value = false;
    return;
  }

  if (props.readonly) return;

  // Inline edit intercepts Enter/Escape
  if (inlineEdit.editState.value.active) {
    inlineEdit.handleKeydown(e);
    return;
  }

  // Delegate to keyboard shortcuts composable
  keyboardShortcuts.handleKeydown(e);
}

// ---- Connection rendering ----
// 第 3 参按下标取连线、第 4 参遍历算分支标记，二者同源（改造前即 toRef(props) 与 props 同一份数据）
const connectionRender = useConnectionRender(
  displayNodes,
  displayConnections,
  connectionsRef,
  connectionsRef,
  {
    activeRoutingStyle,
    bezierRouteData,
    rankMap: layoutRankMap,
    layoutDirection: () => props.layoutDirection,
  },
);
const { connectionRenderData, branchFromNodes, diamondPointsMap } = connectionRender;

// ---- Node interaction (click, dblclick, context menu, tooltip, ports) ----
const nodeInteraction = useNodeInteraction({
  svgRef,
  inlineEditActive: computed(() => inlineEdit.editState.value.active),
  connectionRenderData,
  connectionsRef,
  readonly: () => props.readonly,
  editable: _editable,
  connectable: _connectable,
  selectNode: (id, ctrlKey) => selection.selectNode(id, ctrlKey),
  selectConnection: (id, ctrlKey) => selection.selectConnection(id, ctrlKey),
  startEditNode: (node, svgEl) => inlineEdit.startEditNode(node, svgEl),
  startEditConnection: (conn, x, y, svgEl) => inlineEdit.startEditConnection(conn, x, y, svgEl),
  showNodeMenu,
  showConnectionMenu,
  showCanvasMenu,
  startCreateConnection: (nodeId, x, y) => createConnection.startCreate(nodeId, x, y),
  emitNodeClick: (node) => emit("node-click", node),
  emitNodeSelect: (ids) => emit("node-select", ids),
  emitConnectionSelect: (ids) => emit("connection-select", ids),
  emitContextMenu: (action, type, id) => emit("context-menu", action, type, id),
  contextMenuHandleSelect,
  contextMenuState,
  hideMenu,
  selectedNodeIds: selection.selectedNodeIds,
});
const {
  handleNodeClick,
  handleNodeDblClick,
  handleConnectionClick,
  handleConnectionDblClick,
  handleNodeContextMenu,
  handleConnectionContextMenu,
  handleCanvasContextMenu,
  handleContextMenuSelect,
  handleContextMenuVisibleChange,
  nodeTooltip,
  handleNodeMouseEnter,
  handleNodeMouseLeave,
  handlePortMouseDown,
} = nodeInteraction;

// ---- Undo / Redo ----
function handleUndo() {
  const snapshot = history.undo();
  if (snapshot) {
    nodesRef.value = snapshot.nodes;
    connectionsRef.value = snapshot.connections;
    emit("undo");
    showToast(t("flowChart.undoToast"), "info");
  }
}

function handleRedo() {
  const snapshot = history.redo();
  if (snapshot) {
    nodesRef.value = snapshot.nodes;
    connectionsRef.value = snapshot.connections;
    emit("redo");
    showToast(t("flowChart.redoToast"), "info");
  }
}

// ---- Edge Reconnection ----
const reconnectState = ref<{
  active: boolean;
  connectionId: string;
  endpoint: "from" | "to";
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}>({
  active: false,
  connectionId: "",
  endpoint: "from",
  startX: 0,
  startY: 0,
  currentX: 0,
  currentY: 0,
});

/** 重连拖拽预览路径（世界坐标，渲染在变换 `<g>` 内） */
const reconnectPreviewPath = computed(() => {
  const s = reconnectState.value;
  return `M ${s.startX} ${s.startY} L ${s.currentX} ${s.currentY}`;
});

function handleReconnectStart(e: MouseEvent, conn: FlowConnection, endpoint: "from" | "to") {
  if (!_editable.value) return;

  const svgEl = svgRef.value;
  if (!svgEl) return;

  const worldCoords = clientToWorld(svgEl, e.clientX, e.clientY, worldTransform.value);

  reconnectState.value = {
    active: true,
    connectionId: conn.id,
    endpoint,
    startX: worldCoords.x,
    startY: worldCoords.y,
    currentX: worldCoords.x,
    currentY: worldCoords.y,
  };

  e.stopPropagation();
}

function handleReconnectMouseMove(e: MouseEvent) {
  if (!reconnectState.value.active) return;

  const svgEl = svgRef.value;
  if (!svgEl) return;

  const worldCoords = clientToWorld(svgEl, e.clientX, e.clientY, worldTransform.value);

  reconnectState.value.currentX = worldCoords.x;
  reconnectState.value.currentY = worldCoords.y;
}

function handleReconnectMouseUp(e: MouseEvent) {
  if (!reconnectState.value.active) return;

  const { connectionId, endpoint, currentX, currentY } = reconnectState.value;

  // Find the node under the cursor
  const target = e.target as HTMLElement;
  const nodeEl = target.closest("[data-node-id]");
  const targetNodeId = nodeEl?.getAttribute("data-node-id");

  if (targetNodeId) {
    // Find the target node
    const targetNode = displayNodes.value.find((n) => n.id === targetNodeId);
    if (targetNode) {
      history.pushState();

      // Find the closest port on the target node
      // 端口判定用的是「相对中心的归一化偏移」，基准必须与渲染同源：
      // `targetNode.x` 为 NaN 时 `dx` 也是 NaN，`Math.abs(NaN)/w > …` 恒 false
      // ⇒ 每次重连都落到 `top` 端口，且用户看不到任何异常。
      const w = getNodeWidth(targetNode);
      const h = getNodeHeight(targetNode);
      const dx = currentX - (getNodeX(targetNode) + w / 2);
      const dy = currentY - (getNodeY(targetNode) + h / 2);
      let targetPort: "top" | "right" | "bottom" | "left";
      if (Math.abs(dx) / w > Math.abs(dy) / h) {
        targetPort = dx > 0 ? "right" : "left";
      } else {
        targetPort = dy > 0 ? "bottom" : "top";
      }

      // Update the connection
      const conn = connectionsRef.value.find((c) => c.id === connectionId);
      if (conn) {
        let next: FlowConnection | null = null;
        if (endpoint === "from") {
          // Prevent self-connection
          if (targetNodeId !== conn.to) {
            next = { ...conn, from: targetNodeId, fromPort: targetPort };
          }
        } else if (targetNodeId !== conn.from) {
          next = { ...conn, to: targetNodeId, toPort: targetPort };
        }
        if (next) {
          connectionsRef.value = connectionsRef.value.map((c) => (c.id === conn.id ? next! : c));
          showToast(t("flowChart.connectionUpdated"), "success");
        }
      }
    }
  }

  // Reset state
  reconnectState.value = {
    active: false,
    connectionId: "",
    endpoint: "from",
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
  };
}

// ---- Delete selected ----
function handleDeleteSelected() {
  if (!selection.hasSelection.value) return;
  history.pushState();
  const count = selection.selectedNodeIds.value.size + selection.selectedConnectionIds.value.size;
  selection.deleteSelected();
  showToast(t("flowChart.deletedToast", { count }), "warning");
}

// ---- Node alignment ----
const { alignSelectedNodes } = useAlignment(displayNodes, selection.selectedNodeIds, {
  pushState: () => history.pushState(),
  emit: (_event, id, x, y) => applyPositionChange(id, x, y),
});

// ---- Connection routing style ----
function handleRoutingChange(style: "bezier" | "orthogonal" | "straight" | "manhattan") {
  activeRoutingStyle.value = style;
}

// ---- Inline edit keydown handler ----
function handleInlineEditKeydown(e: KeyboardEvent) {
  inlineEdit.handleKeydown(e);
}

// ---- Minimap handlers ----
function handleMinimapMouseDown(e: MouseEvent) {
  const rect = (e.target as HTMLElement).getBoundingClientRect();
  const clickX = e.clientX - rect.left;
  const clickY = e.clientY - rect.top;

  const { panX: newPanX, panY: newPanY } = minimapInstance.handleMinimapClick(clickX, clickY);
  panX.value = newPanX;
  panY.value = newPanY;
}

function handleMinimapNavigate(clickX: number, clickY: number) {
  const { panX: newPanX, panY: newPanY } = minimapInstance.handleMinimapClick(clickX, clickY);

  runViewTransition({
    panX: { start: panX.value, target: newPanX, set: (v) => (panX.value = v) },
    panY: { start: panY.value, target: newPanY, set: (v) => (panY.value = v) },
  });
}

function handleMinimapDrag(startX: number, startY: number, currentX: number, currentY: number) {
  // 基准由 handleMinimapDrag 在首次调用时惰性捕获、dragend 时清除；
  // 此处不可重置，否则每帧都会以最新 pan 为基准重新累加。
  const result = minimapInstance.handleMinimapDrag(startX, startY, currentX, currentY);
  panX.value = result.panX;
  panY.value = result.panY;
}

// Toolbar export handler
function handleToolbarExport(format: "png" | "svg" | "json") {
  switch (format) {
    case "png":
      exportAndDownload("png");
      break;
    case "svg":
      exportAndDownload("svg");
      break;
    case "json":
      handleJsonExport();
      break;
  }
}

// Toolbar copy/paste handlers
function handleToolbarCopy() {
  if (!_copyable.value || props.readonly) return;
  const selectedIds = [...selection.selectedNodeIds.value];
  if (selectedIds.length > 0) {
    clipboard.copy(selectedIds);
  }
}

function handleToolbarPaste() {
  if (!_copyable.value || props.readonly) return;
  const newNodeIds = clipboard.paste();
  if (newNodeIds && newNodeIds.length > 0) {
    selection.clearSelection();
    for (const id of newNodeIds) selection.selectNode(id, true);
  }
}

// ---- Stencil drag-and-drop ----
function handleStencilDragStart(template: StencilNode, e: DragEvent) {
  stencil.handleDragStart(template, e);
}

function handleStencilDrop(e: DragEvent) {
  stencil.handleDragMove(e, svgRef.value, worldTransform.value);
  stencil.handleDragEnd();
}

// ---- Layout switcher / JSON export-import ----
// 布局算法分发外移至 use-flow-layouts.ts、JSON 导入导出外移至 use-flow-serialization.ts（P3.6），
// 实例在依赖就绪后构造（见 defineExpose 前）。

// ---- Group management ----
function handleGroupSelected() {
  const selectedIds = [...selection.selectedNodeIds.value];
  if (selectedIds.length >= 2) {
    const group = groupInstance.createGroup(selectedIds);
    if (group) {
      emit("group-create", { id: group.id, nodeIds: group.nodeIds });
    }
  }
}

function handleUngroupSelected() {
  const selectedIds = [...selection.selectedNodeIds.value];
  for (const nodeId of selectedIds) {
    const group = groupInstance.getGroupForNode(nodeId);
    if (group) {
      groupInstance.removeGroup(group.id);
      emit("group-remove", group.id);
    }
  }
}

// ---- Split composables (P3.6)：快捷键 / 布局分发 / JSON 导入导出 ----
const { keyboardShortcuts } = useFlowShortcuts({
  readonly: () => props.readonly,
  editable: _editable,
  copyable: _copyable,
  selection,
  clipboard,
  history,
  displayNodes,
  connections: connectionsRef,
  createConnectionState: createConnection.state,
  cancelCreateConnection: () => createConnection.cancelCreate(),
  connectionTargetNodeId,
  selectionBox,
  isSelectionBoxActive,
  handleDeleteSelected,
  handleUndo,
  handleRedo,
  selectAllNodes,
  alignSelectedNodes,
  handleGroupSelected,
  handleUngroupSelected,
  emitPositionChange: applyPositionChange,
  t,
});

const { handleLayoutSwitch } = useFlowLayouts({
  nodes: nodesRef,
  connections: connectionsRef,
  applyLayout,
  runCircularLayout: () => circularLayout.runCircularLayout(),
  emitPositionChange: applyPositionChange,
});

const { handleJsonExport, handleJsonImport, serializeCurrent } = useFlowSerialization({
  jsonSerializer,
  viewport: { zoom, panX, panY },
  groups: groupInstance.groups,
  setGroups: (groups) => groupInstance.setGroups(groups),
  emit,
});

// ---- Expose public API ----
defineExpose({
  // Viewport
  zoomIn,
  zoomOut,
  fitView,
  exportPng: () => exportAndDownload("png"),
  exportSvg: () => exportAndDownload("svg"),
  layoutNodes: () => positionedNodes.value,
  // Selection
  getSelectedNodes: () => [...selection.selectedNodeIds.value],
  getSelectedConnections: () => [...selection.selectedConnectionIds.value],
  clearSelection: selection.clearSelection,
  deleteSelected: handleDeleteSelected,
  // History
  undo: handleUndo,
  redo: handleRedo,
  getCanUndo: () => history.canUndo.value,
  getCanRedo: () => history.canRedo.value,
  // Stencil
  addNodeFromStencil: (template: StencilNode, x: number, y: number) => {
    stencil.handleDragStart(template, { preventDefault: () => {} } as MouseEvent);
    stencil.state.value.dropX = x;
    stencil.state.value.dropY = y;
    return stencil.handleDragEnd();
  },
  // Clipboard
  copySelected: () => {
    const ids = [...selection.selectedNodeIds.value];
    if (ids.length > 0) {
      clipboard.copy(ids);
      showToast(t("flowChart.copiedToast", { count: ids.length }), "info");
    }
  },
  pasteClipboard: () => {
    const newIds = clipboard.paste();
    if (newIds && newIds.length > 0) {
      selection.clearSelection();
      for (const id of newIds) selection.selectNode(id, true);
      showToast(t("flowChart.pastedToast", { count: newIds.length }), "success");
    }
    return newIds;
  },
  getClipboardHasContent: () => clipboard.hasContent.value,
  // Layout
  applyForceLayout: () => {
    const result = forceLayout.runForceLayout();
    applyPositionChanges(result.map((node) => ({ id: node.id, x: node.x, y: node.y })));
    return result;
  },
  applyCircularLayout: () => {
    const result = circularLayout.runCircularLayout();
    applyPositionChanges(result.map((node) => ({ id: node.id, x: node.x, y: node.y })));
    return result;
  },
  // JSON
  exportJSON: handleJsonExport,
  importJSON: handleJsonImport,
  serializeFlow: serializeCurrent,
  // Groups
  groupSelected: handleGroupSelected,
  ungroupSelected: handleUngroupSelected,
  getGroups: () => groupInstance.groups.value,
  // Virtual render
  getIsVirtualRendering: () => virtualRender.isActive.value,
});
</script>
