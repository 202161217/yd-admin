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
        :width="node.width || 120"
        :height="node.height || 60"
        :rx="8"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <text
        :x="(node.width || 120) / 2"
        :y="(node.height || 60) / 2"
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
        :x="(node.width || 80) / 2"
        :y="(node.height || 80) / 2"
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
        :r="node.radius || 30"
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
        :width="node.width || 100"
        :height="node.height || 40"
        :rx="20"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <text
        :x="(node.width || 100) / 2"
        :y="(node.height || 40) / 2"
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
        :d="gatewaySymbolPath(node.gatewayType || 'xor', node.width || 60, node.height || 60)"
        :class="ns.e('gateway-symbol')"
        :stroke="node.borderColor || 'var(--yd-color-border, #bfbfbf)'"
        stroke-width="2"
        fill="none"
      />
    </template>

    <!-- Ellipse node -->
    <template v-else-if="node.type === 'ellipse'">
      <ellipse
        :rx="(node.width || 120) / 2"
        :ry="(node.height || 60) / 2"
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
        :width="node.width || 120"
        :height="node.height || 80"
        :rx="4"
        :class="ns.e('node-shape')"
        :style="{
          fill: 'transparent',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <image
        :href="node.imageUrl || ''"
        :width="node.width || 120"
        :height="node.height || 80"
        preserveAspectRatio="xMidYMid meet"
      />
      <text
        :x="(node.width || 120) / 2"
        :y="(node.height || 80) + 16"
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
        :width="node.width || 200"
        :height="node.height || 100"
        :rx="8"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <foreignObject
        :width="node.width || 200"
        :height="node.height || 100"
        :class="ns.e('node-html')"
      >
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
        :width="node.width || 120"
        :height="node.height || 60"
        :rx="4"
        :class="ns.e('node-shape')"
        :style="{
          fill: node.color || 'var(--yd-color-bg-elevated, #fff)',
          stroke: node.borderColor || 'var(--yd-color-border, #d9d9d9)',
        }"
      />
      <text
        :x="(node.width || 120) / 2"
        :y="(node.height || 60) / 2"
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
      :transform="`translate(${(node.width || 120) - 8}, -8)`"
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
        :x="(node.width || 120) - 4"
        :y="-4"
        width="8"
        height="8"
        rx="1.5"
        class="yd-flow-chart__resize-handle yd-flow-chart__resize-handle--ne"
        @mousedown.stop="$emit('resize-mousedown', $event, node, 'ne')"
      />
      <rect
        :x="-4"
        :y="(node.height || 60) - 4"
        width="8"
        height="8"
        rx="1.5"
        class="yd-flow-chart__resize-handle yd-flow-chart__resize-handle--sw"
        @mousedown.stop="$emit('resize-mousedown', $event, node, 'sw')"
      />
      <rect
        :x="(node.width || 120) - 4"
        :y="(node.height || 60) - 4"
        width="8"
        height="8"
        rx="1.5"
        class="yd-flow-chart__resize-handle yd-flow-chart__resize-handle--se"
        @mousedown.stop="$emit('resize-mousedown', $event, node, 'se')"
      />
      <!-- Rotation handle -->
      <line
        :x1="(node.width || 120) / 2"
        :y1="-20"
        :x2="(node.width || 120) / 2"
        :y2="-8"
        class="yd-flow-chart__rotation-handle-line"
      />
      <circle
        :cx="(node.width || 120) / 2"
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
import { computed } from "vue";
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

const nodeTransform = computed(() => {
  const { x, y, width, height, radius, type, rotation } = props.node;
  const w = type === "circle" ? (radius || 30) * 2 : width || 120;
  const h = type === "circle" ? (radius || 30) * 2 : height || 60;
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
  const w = props.node.width || 120;
  const h = props.node.height || 80;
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
 */
const customNodeRender = computed<{ render: () => VNode[] } | null>(() => {
  const type = props.node.type ?? "";
  const kebab = toKebabCase(type);
  const scope: CustomNodeScope = {
    node: props.node,
    selected: props.isSelected,
    editable: _editable.value,
  };
  const slotFn = props.nodeSlots?.[`node-${kebab}`];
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
