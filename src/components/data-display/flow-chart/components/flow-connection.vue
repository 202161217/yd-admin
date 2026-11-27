<template>
  <g
    :class="[
      ns.e('connection'),
      { [ns.e('connection--animated')]: conn.animated },
      { [ns.e('connection--selected')]: isSelected },
      { [ns.e('connection--validation-error')]: validationSeverity === 'error' },
      { [ns.e('connection--validation-warning')]: validationSeverity === 'warning' },
    ]"
    @click.stop="$emit('connection-click', $event, conn)"
    @dblclick.stop="$emit('connection-dblclick', $event, conn)"
    @contextmenu.stop.prevent="$emit('connection-context-menu', $event, conn)"
  >
    <!-- Invisible wider hit area for easier clicking -->
    <path
      :d="renderData?.path"
      stroke="transparent"
      stroke-width="12"
      fill="none"
      :class="ns.e('connection-hit-area')"
    />
    <!-- Custom edge content (scoped slot `#edge`) replaces the built-in visuals -->
    <component v-if="edgeCustomRender" :is="edgeCustomRender" />
    <template v-else>
      <path
        :d="renderData?.path"
        :stroke="
          conn.animated
            ? 'var(--yd-color-primary-500, #3b82f6)'
            : conn.color || 'var(--yd-color-border, #d9d9d9)'
        "
        :stroke-width="2"
        fill="none"
        :stroke-dasharray="conn.dashed ? '5,5' : 'none'"
        :marker-end="arrowMarker"
        :class="ns.e('connection-path')"
      />
      <g v-if="conn.label" :class="ns.e('connection-label-group')">
        <rect
          :x="(renderData?.labelX ?? 0) - conn.label.length * 4 - 6"
          :y="(renderData?.labelY ?? 0) - 10"
          :width="conn.label.length * 8 + 12"
          height="18"
          rx="4"
          :class="ns.e('connection-label-bg')"
        />
        <text
          :x="renderData?.labelX"
          :y="renderData?.labelY"
          :class="ns.e('connection-label')"
          text-anchor="middle"
          dominant-baseline="central"
        >
          {{ conn.label }}
        </text>
        <!-- Validation error indicator at midpoint -->
        <g
          v-if="validationSeverity && renderData?.path"
          :class="ns.e('connection-validation-indicator')"
        >
          <circle
            :cx="renderData.labelX"
            :cy="renderData.labelY - 16"
            r="7"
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
            :x="renderData.labelX"
            :y="renderData.labelY - 15"
            text-anchor="middle"
            dominant-baseline="middle"
            fill="var(--yd-flow-chart-on-signal, #fff)"
            font-size="9"
            font-weight="bold"
          >
            {{
              validationSeverity === "error" ? "!" : validationSeverity === "warning" ? "?" : "i"
            }}
          </text>
        </g>
      </g>
      <!-- Branch exit point marker -->
      <circle
        v-if="hasBranchMarker"
        :cx="renderData?.exitX"
        :cy="renderData?.exitY"
        r="3.5"
        :class="ns.e('branch-marker')"
        :fill="conn.color || 'var(--yd-color-border, #d9d9d9)'"
      />
      <!-- Draggable endpoint handles (visible when selected in edit mode) -->
      <template v-if="isSelected && editable && renderData?.path">
        <circle
          :cx="startPoint.x"
          :cy="startPoint.y"
          r="6"
          :class="ns.e('connection-endpoint')"
          fill="var(--yd-flow-chart-bg, #fff)"
          :stroke="conn.color || 'var(--yd-flow-chart-primary, #3b82f6)'"
          stroke-width="2"
          @mousedown.stop="$emit('reconnect-start', $event, conn, 'from')"
        />
        <circle
          :cx="endPoint.x"
          :cy="endPoint.y"
          r="6"
          :class="ns.e('connection-endpoint')"
          fill="var(--yd-flow-chart-bg, #fff)"
          :stroke="conn.color || 'var(--yd-flow-chart-primary, #3b82f6)'"
          stroke-width="2"
          @mousedown.stop="$emit('reconnect-start', $event, conn, 'to')"
        />
      </template>
    </template>
  </g>
</template>

<script setup lang="ts">
import "./flow-connection.css";
import { computed, useSlots } from "vue";
import type { Slot, VNode } from "vue";
import type { FlowConnection } from "../types";
import { useNamespace } from "../../../../composables/use-namespace";

defineOptions({ name: "YdFlowConnection" });

const ns = useNamespace("yd-flow-chart");

const props = defineProps<{
  conn: FlowConnection;
  renderData:
    | { path: string; labelX: number; labelY: number; exitX: number; exitY: number }
    | undefined;
  isSelected: boolean;
  showArrow: boolean;
  hasBranchMarker: boolean;
  uid: string;
  editable: boolean;
  /** Validation severity from data validation system */
  validationSeverity?: "error" | "warning" | "info" | null;
  /** Custom `#edge` scoped slot forwarded from YdFlowChart */
  edgeSlot?: Slot;
}>();

/** Custom edge scoped slot (kebab-case `#edge`, prop-bearing) per §9.9. */
defineSlots<{
  edge?: (props: {
    connection: FlowConnection;
    start: { x: number; y: number };
    end: { x: number; y: number };
  }) => unknown;
}>();

defineEmits<{
  "connection-click": [e: MouseEvent, conn: FlowConnection];
  "connection-dblclick": [e: MouseEvent, conn: FlowConnection];
  "connection-context-menu": [e: MouseEvent, conn: FlowConnection];
  "reconnect-start": [e: MouseEvent, conn: FlowConnection, endpoint: "from" | "to"];
}>();

const arrowMarker = computed(() => {
  if (!props.showArrow) return "none";
  return props.conn.animated
    ? `url(#${props.uid}-arrowhead-animated)`
    : `url(#${props.uid}-arrowhead)`;
});

/** Parse start point from SVG path (first M or C command coordinates) */
const startPoint = computed(() => {
  const path = props.renderData?.path;
  if (!path) return { x: 0, y: 0 };
  // Match M x y or C x1 y1
  const m = path.match(/[MC]\s*([\d.-]+)\s+([\d.-]+)/);
  return m ? { x: Number.parseFloat(m[1]!), y: Number.parseFloat(m[2]!) } : { x: 0, y: 0 };
});

/** Parse end point from SVG path (last coordinate pair) */
const endPoint = computed(() => {
  const path = props.renderData?.path;
  if (!path) return { x: 0, y: 0 };
  // Get all number pairs from the path
  const nums = path.match(/([\d.-]+)\s+([\d.-]+)/g);
  if (!nums || nums.length === 0) return { x: 0, y: 0 };
  const last = nums[nums.length - 1]!;
  const [x, y] = last.split(/\s+/).map(Number.parseFloat);
  return { x, y };
});

const slots = useSlots();

/**
 * Custom edge content — replaces the built-in path/label visuals when an
 * `#edge` scoped slot is provided by the consumer.
 *
 * 两个来源都认：`YdFlowChart` 内部以 `edgeSlot` prop 转发（插槽不跨组件继承），
 * 而本组件被直接使用时由消费者写 `#edge`。`defineSlots` 声明的是后者，
 * 若只读 prop，直接使用时的 `#edge` 会被静默丢弃。
 */
const edgeCustomRender = computed<{ render: () => VNode[] } | null>(() => {
  const slot =
    props.edgeSlot ?? (typeof slots.edge === "function" ? (slots.edge as Slot) : undefined);
  if (!slot) return null;
  return {
    render: () =>
      slot({
        connection: props.conn,
        start: startPoint.value,
        end: endPoint.value,
      }) as VNode[],
  };
});
</script>
