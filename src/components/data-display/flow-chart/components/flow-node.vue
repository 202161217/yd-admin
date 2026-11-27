<template>
  <g
    :data-node-id="node.id"
    :transform="nodeTransform"
    :class="nodeClasses"
    @mousedown="$emit('node-mousedown', $event, node)"
    @mouseenter="$emit('node-mouseenter', $event, node)"
    @mouseleave="$emit('node-mouseleave')"
    @click="$emit('node-click', $event, node)"
    @dblclick="$emit('node-dblclick', $event, node)"
    @contextmenu.stop.prevent="$emit('node-context-menu', $event, node)"
  >
    <!-- Custom node render (scoped slot `#node-{kebab-type}` or registered renderer) -->
    <component v-if="customNodeRender" :is="customNodeRender" />

    <!-- Rectangle node -->
    <template v-else-if="node.type === 'rect'">
      <rect
        :width="nodeW"
        :height="nodeH"
        :rx="8"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <text
        :x="nodeW / 2"
        :y="nodeH / 2"
        :class="ns.e('node-text')"
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {{ node.icon ? node.icon + " " : "" }}{{ node.label }}
      </text>
    </template>

    <!-- Diamond node (decision) -->
    <template v-else-if="node.type === 'diamond'">
      <polygon
        :points="diamondPointsMap[node.id]"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <text
        :x="nodeW / 2"
        :y="nodeH / 2"
        :class="ns.e('node-text')"
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {{ node.icon ? node.icon + " " : "" }}{{ node.label }}
      </text>
    </template>

    <!-- Circle node -->
    <template v-else-if="node.type === 'circle'">
      <circle
        :r="nodeR"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <text
        :x="0"
        :y="0"
        :class="ns.e('node-text')"
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {{ node.icon ? node.icon + " " : "" }}{{ node.label }}
      </text>
    </template>

    <!-- Start/End node (rounded rectangle) -->
    <template v-else-if="node.type === 'terminal'">
      <rect
        :width="nodeW"
        :height="nodeH"
        :rx="20"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <text
        :x="nodeW / 2"
        :y="nodeH / 2"
        :class="ns.e('node-text')"
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {{ node.icon ? node.icon + " " : "" }}{{ node.label }}
      </text>
    </template>

    <!-- Gateway node (parallel/conditional branch fork) -->
    <template v-else-if="node.type === 'gateway'">
      <polygon
        :points="diamondPointsMap[node.id]"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fafafa)',
          stroke: node.borderColor || 'var(--yd-color-border, #bfbfbf)',
          strokeWidth: 2,
        }"
      />
      <path
        :d="gatewaySymbolPath(node.gatewayType || 'xor', nodeW, nodeH)"
        :class="ns.e('gateway-symbol')"
        :stroke="node.borderColor || 'var(--yd-color-border, #bfbfbf)'"
        stroke-width="2"
        fill="none"
      />
    </template>

    <!-- Ellipse node -->
    <template v-else-if="node.type === 'ellipse'">
      <ellipse
        :rx="nodeW / 2"
        :ry="nodeH / 2"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <text
        :x="0"
        :y="0"
        :class="ns.e('node-text')"
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {{ node.icon ? node.icon + " " : "" }}{{ node.label }}
      </text>
    </template>

    <!-- Polygon node (hexagon by default) -->
    <template v-else-if="node.type === 'polygon'">
      <polygon
        :points="polygonPointsStr"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <text
        :x="0"
        :y="0"
        :class="ns.e('node-text')"
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {{ node.icon ? node.icon + " " : "" }}{{ node.label }}
      </text>
    </template>

    <!-- Image node -->
    <template v-else-if="node.type === 'image'">
      <rect
        :width="nodeW"
        :height="nodeH"
        :rx="4"
        :class="ns.e('node-shape')"
        :style="{
          fill: 'transparent',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <image
        :href="node.imageUrl || ''"
        :width="nodeW"
        :height="nodeH"
        preserveAspectRatio="xMidYMid meet"
      />
      <text
        :x="nodeW / 2"
        :y="nodeH + 16"
        :class="ns.e('node-text')"
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {{ node.label }}
      </text>
    </template>

    <!-- HTML node (renders arbitrary HTML via foreignObject) -->
    <template v-else-if="node.type === 'html'">
      <rect
        :width="nodeW"
        :height="nodeH"
        :rx="8"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <foreignObject :width="nodeW" :height="nodeH" :class="ns.e('node-html')">
        <div
          xmlns="http://www.w3.org/1999/xhtml"
          :class="ns.e('node-html-content')"
          v-html="sanitizedHtmlContent"
        />
      </foreignObject>
    </template>

    <!-- Default rectangle -->
    <template v-else>
      <rect
        :width="nodeW"
        :height="nodeH"
        :rx="4"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <text
        :x="nodeW / 2"
        :y="nodeH / 2"
        :class="ns.e('node-text')"
        text-anchor="middle"
        dominant-baseline="middle"
      >
        {{ node.icon ? node.icon + " " : "" }}{{ node.label }}
      </text>
    </template>

    <!-- Validation error indicator -->
    <g
      v-if="validationSeverity"
      :class="ns.e('node-validation-indicator')"
      :transform="`translate(${nodeW - 8}, -8)`"
    >
      <circle
        r="8"
        :fill="
          validationSeverity === 'error'
            ? 'var(--yd-color-danger-500, #f53f3f)'
            : validationSeverity === 'warning'
              ? 'var(--yd-color-warning-500, #ff7d00)'
              : 'var(--yd-color-info-500, #3b82f6)'
        "
        stroke="var(--yd-flow-chart-bg, #fff)"
        stroke-width="2"
      />
      <text
        x="0"
        y="1"
        text-anchor="middle"
        dominant-baseline="middle"
        fill="var(--yd-flow-chart-on-signal, #fff)"
        font-size="10"
        font-weight="bold"
      >
        {{ validationSeverity === "error" ? "!" : validationSeverity === "warning" ? "?" : "i" }}
      </text>
    </g>

    <!-- Connection port indicators (visible on hover in edit mode) -->
    <g v-if="_editable && connectable" :class="ns.e('node-ports')">
      <template v-for="port in resolvedPorts" :key="port.id">
        <circle
          v-if="port.visible !== false"
          :cx="portAbsolutePos[port.id]?.x ?? 0"
          :cy="portAbsolutePos[port.id]?.y ?? 0"
          :r="port.size ?? 5"
          :class="ns.e('port')"
          :fill="port.color || 'var(--yd-flow-chart-bg, #fff)'"
          :stroke="port.strokeColor || 'var(--yd-flow-chart-primary, #3b82f6)'"
          stroke-width="1.5"
          @mousedown.stop="$emit('port-mousedown', $event, node, port.position, port.id)"
        />
      </template>
    </g>

    <!-- Resize handles (when single node selected in edit mode) -->
    <g v-if="_editable && isSelected && singleSelected" :class="ns.e('node-resize-handles')">
      <rect
        :x="-4"
        :y="-4"
        width="8"
        height="8"
        rx="1.5"
        class="yd-flow-chart__resize-handle yd-flow-chart__resize-handle--nw"
        @mousedown.stop="$emit('resize-mousedown', $event, node, 'nw')"
      />
      <rect
        :x="nodeW - 4"
        :y="-4"
        width="8"
        height="8"
        rx="1.5"
        class="yd-flow-chart__resize-handle yd-flow-chart__resize-handle--ne"
        @mousedown.stop="$emit('resize-mousedown', $event, node, 'ne')"
      />
      <rect
        :x="-4"
        :y="nodeH - 4"
        width="8"
        height="8"
        rx="1.5"
        class="yd-flow-chart__resize-handle yd-flow-chart__resize-handle--sw"
        @mousedown.stop="$emit('resize-mousedown', $event, node, 'sw')"
      />
      <rect
        :x="nodeW - 4"
        :y="nodeH - 4"
        width="8"
        height="8"
        rx="1.5"
        class="yd-flow-chart__resize-handle yd-flow-chart__resize-handle--se"
        @mousedown.stop="$emit('resize-mousedown', $event, node, 'se')"
      />
      <!-- Rotation handle -->
      <line
        :x1="nodeW / 2"
        :y1="-20"
        :x2="nodeW / 2"
        :y2="-8"
        class="yd-flow-chart__rotation-handle-line"
      />
      <circle
        :cx="nodeW / 2"
        :cy="-24"
        r="6"
        class="yd-flow-chart__rotation-handle"
        @mousedown.stop="$emit('rotation-mousedown', $event, node)"
      />
    </g>
  </g>
</template>

<script setup lang="ts">
import "./flow-node.css";
import { computed, useSlots } from "vue";
import type { Slot, VNode } from "vue";
import type { FlowNode, FlowPort } from "../types";
import { gatewaySymbolPath } from "../use-connection-render";
import { sanitizeHtml } from "../../../../utils/sanitize-html.js";
import { useNamespace } from "../../../../composables/use-namespace";
import { getRegisteredNode, type CustomNodeScope } from "../register-node";
import {
  resolveNodePorts,
  getNodeWidth,
  getNodeHeight,
  getNodeX,
  getNodeY,
  computePortAbsolutePosition,
} from "../utils";

defineOptions({ name: "YdFlowNode" });

const ns = useNamespace("yd-flow-chart");

/** Sanitized HTML content for foreignObject nodes (prevents XSS) */
const sanitizedHtmlContent = computed(() => {
  const raw = props.node.htmlContent || "";
  return raw ? sanitizeHtml(raw) : "";
});

const props = defineProps<{
  node: FlowNode;
  isSelected: boolean;
  isConnectionTarget: boolean;
  isSearchMatch: boolean;
  isSearchActive: boolean;
  /** Enable editable mode */
  editable?: boolean;
  connectable: boolean;
  singleSelected: boolean;
  searchQuery: string;
  diamondPointsMap: Record<string, string>;
  /** Validation severity from data validation system */
  validationSeverity?: "error" | "warning" | "info" | null;
  /** Custom `node-{kebab-type}` scoped slots forwarded from YdFlowChart */
  nodeSlots?: Record<string, Slot>;
}>();

const slots = useSlots();

/** Resolve editable: new name takes precedence over deprecated */
const _editable = computed(() => props.editable ?? false);

/**
 * Custom node render slot. Slots are forwarded from YdFlowChart via the
 * `nodeSlots` prop, but are declared here so the dynamic `node-{kebab-type}`
 * contract is explicit (kebab-case, prop-bearing) per §9.9.
 */
defineSlots<{
  /** Dynamic `node-{kebab-case(type)}` custom node render slot. */
  [key: string]: unknown;
}>();

defineEmits<{
  "node-mousedown": [e: MouseEvent, node: FlowNode];
  "node-mouseenter": [e: MouseEvent, node: FlowNode];
  "node-mouseleave": [];
  "node-click": [e: MouseEvent, node: FlowNode];
  "node-dblclick": [e: MouseEvent, node: FlowNode];
  "node-context-menu": [e: MouseEvent, node: FlowNode];
  "port-mousedown": [
    e: MouseEvent,
    node: FlowNode,
    port: "top" | "right" | "bottom" | "left",
    portId: string,
  ];
  "resize-mousedown": [e: MouseEvent, node: FlowNode, handle: "nw" | "ne" | "sw" | "se"];
  "rotation-mousedown": [e: MouseEvent, node: FlowNode];
}>();

const nodeClasses = computed(() => [
  ns.e("node"),
  ns.e(`node--${props.node.type}`),
  { [ns.e("node--selected")]: props.isSelected },
  { [ns.e("node--connection-target")]: props.isConnectionTarget },
  { [ns.e("node--search-match")]: props.searchQuery && props.isSearchMatch },
  { [ns.e("node--search-active")]: props.searchQuery && props.isSearchActive },
  { [ns.e("node--validation-error")]: props.validationSeverity === "error" },
  { [ns.e("node--validation-warning")]: props.validationSeverity === "warning" },
]);

/**
 * ⚠️ 模板里有 30+ 处直接写 `node.width || 120` 这类表达式 —— `||` 兜不住
 * `Infinity`（truthy）与负数（truthy），实测 `width: Infinity` 渲染出
 * `rect width="Infinity"`（非法值被忽略、节点塌成 0 宽）且连线端点全为 `Infinity`。
 * 两个 computed 按类型给出「归一后的尺寸」，模板统一改用它们；
 * 默认值与 `utils.ts` 的 `DEFAULTS` 表保持一致。
 */
const NODE_DEFAULTS: Record<string, { width: number; height: number }> = {
  rect: { width: 120, height: 60 },
  diamond: { width: 80, height: 80 },
  circle: { width: 60, height: 60 },
  terminal: { width: 120, height: 60 },
  gateway: { width: 60, height: 60 },
  process: { width: 120, height: 80 },
  document: { width: 120, height: 80 },
  database: { width: 120, height: 80 },
  text: { width: 120, height: 40 },
  annotation: { width: 120, height: 60 },
  group: { width: 200, height: 100 },
  swimlane: { width: 200, height: 100 },
};

const nodeDefaults = computed(
  () => NODE_DEFAULTS[props.node.type ?? "rect"] ?? { width: 120, height: 60 },
);
const nodeW = computed(() => {
  const v = props.node.width;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : nodeDefaults.value.width;
});
const nodeH = computed(() => {
  const v = props.node.height;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : nodeDefaults.value.height;
});
const nodeR = computed(() => {
  const v = props.node.radius;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 30;
});

const nodeTransform = computed(() => {
  const { type, rotation } = props.node;
  // 坐标与尺寸同源归一：`translate(NaN, 20)` / `translate(10, Infinity)` 都是非法
  // transform，浏览器整条丢弃 ⇒ 节点静默落回 (0, 0)，无报错无告警。
  const x = getNodeX(props.node);
  const y = getNodeY(props.node);
  const w = type === "circle" ? nodeR.value * 2 : nodeW.value;
  const h = type === "circle" ? nodeR.value * 2 : nodeH.value;
  const cx = w / 2;
  const cy = h / 2;

  if (rotation) {
    return `translate(${x}, ${y}) rotate(${rotation}, ${cx}, ${cy})`;
  }
  return `translate(${x}, ${y})`;
});

/** Resolved ports — merges manual ports with group-generated ports */
const resolvedPorts = computed<FlowPort[]>(() => resolveNodePorts(props.node));

/** Map of port IDs to absolute SVG positions */
const portAbsolutePos = computed(() => {
  const map: Record<string, { x: number; y: number }> = {};
  const w = getNodeWidth(props.node);
  const h = getNodeHeight(props.node);
  for (const port of resolvedPorts.value) {
    const pos = computePortAbsolutePosition(props.node, port, w, h);
    map[port.id] = pos;
  }
  return map;
});

/** Generate polygon points string (hexagon by default) */
const polygonPointsStr = computed(() => {
  const pts = props.node.polygonPoints;
  if (pts && pts.length >= 6) {
    // Convert flat array to "x,y x,y ..." string
    const pairs: string[] = [];
    for (let i = 0; i < pts.length - 1; i += 2) {
      pairs.push(`${pts[i]},${pts[i + 1]}`);
    }
    return pairs.join(" ");
  }
  // Default: regular hexagon centered at (0,0) with given width/height
  const w = nodeW.value;
  const h = nodeH.value;
  const rx = w / 2;
  const ry = h / 2;
  const points: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2; // start from top
    points.push(`${Math.cos(angle) * rx},${Math.sin(angle) * ry}`);
  }
  return points.join(" ");
});

/** Convert a node type to kebab-case for the `node-{type}` slot name. */
function toKebabCase(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

/**
 * Custom node content — takes precedence over the native template branch.
 * Resolution order: matching `node-{kebab-type}` scoped slot, then a globally
 * registered renderer for the node type, else the built-in template.
 *
 * 插槽来源有两处：`YdFlowChart` 内部以 `nodeSlots` prop 转发（插槽不跨组件继承），
 * 而本组件被直接使用时由消费者写 `#node-{kebab-type}` —— `defineSlots` 声明的是后者，
 * 只读 prop 会让直接使用时的插槽被静默丢弃。
 */
const customNodeRender = computed<{ render: () => VNode[] } | null>(() => {
  const type = props.node.type ?? "";
  const kebab = toKebabCase(type);
  const scope: CustomNodeScope = {
    node: props.node,
    selected: props.isSelected,
    editable: _editable.value,
  };
  const name = `node-${kebab}`;
  const slotFn =
    props.nodeSlots?.[name] ??
    (typeof slots[name] === "function" ? (slots[name] as Slot) : undefined);
  if (slotFn) {
    return { render: () => slotFn(scope) as VNode[] };
  }
  const renderer = getRegisteredNode(type);
  if (renderer) {
    return { render: () => [renderer(scope)] };
  }
  return null;
});
</script>
