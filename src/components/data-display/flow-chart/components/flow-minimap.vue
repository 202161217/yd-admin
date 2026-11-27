<template>
  <div
    v-if="nodes.length > 0"
    :class="ns.e('minimap')"
    role="img"
    :aria-label="t('flowChart.minimap')"
    @mousedown="handleMouseDown"
  >
    <svg
      :width="config.width"
      :height="config.height"
      :class="ns.e('minimap-svg')"
      @mousedown="handleSvgMouseDown"
    >
      <!-- Background -->
      <rect
        width="100%"
        height="100%"
        fill="var(--yd-flow-chart-bg-canvas, #f7f8fa)"
        stroke="var(--yd-color-border, #e5e6eb)"
        stroke-width="1"
        rx="6"
      />

      <!-- Connections -->
      <g opacity="0.5">
        <path
          v-for="(conn, idx) in result.connections"
          :key="idx"
          :d="conn.path"
          :stroke="conn.color || 'var(--yd-color-border, #c9cdd4)'"
          stroke-width="1"
          fill="none"
        />
      </g>

      <!-- Nodes - render different shapes based on type -->
      <g v-for="node in result.nodes" :key="node.id">
        <!-- rect: rounded rectangle -->
        <rect
          v-if="!node.type || node.type === 'rect'"
          :x="node.x"
          :y="node.y"
          :width="node.width"
          :height="node.height"
          :fill="node.color || 'var(--yd-color-primary-100, #e8f3ff)'"
          :stroke="node.borderColor || 'var(--yd-color-primary-300, #bedaff)'"
          stroke-width="0.5"
          rx="2"
        />
        <!-- diamond -->
        <polygon
          v-else-if="node.type === 'diamond'"
          :points="getDiamondPoints(node)"
          :fill="node.color || 'var(--yd-color-warning-50, #fff7e8)'"
          :stroke="node.borderColor || 'var(--yd-color-warning-100, #ffd666)'"
          stroke-width="0.5"
        />
        <!-- circle -->
        <circle
          v-else-if="node.type === 'circle'"
          :cx="node.x + node.width / 2"
          :cy="node.y + node.height / 2"
          :r="node.radius || node.width / 2"
          :fill="node.color || 'var(--yd-color-success-50, #e8ffea)'"
          :stroke="node.borderColor || 'var(--yd-color-success-200, #95de64)'"
          stroke-width="0.5"
        />
        <!-- terminal: capsule shape -->
        <rect
          v-else-if="node.type === 'terminal'"
          :x="node.x"
          :y="node.y"
          :width="node.width"
          :height="node.height"
          :fill="node.color || 'var(--yd-color-danger-50, #ffece8)'"
          :stroke="node.borderColor || 'var(--yd-color-danger-200, #ff7875)'"
          stroke-width="0.5"
          :rx="node.height / 2"
        />
        <!-- gateway: diamond with cross -->
        <template v-else-if="node.type === 'gateway'">
          <polygon
            :points="getDiamondPoints(node)"
            :fill="node.color || 'var(--yd-color-bg-secondary, #f2f3f5)'"
            :stroke="node.borderColor || 'var(--yd-color-border, #c9cdd4)'"
            stroke-width="0.5"
          />
          <line
            :x1="node.x + node.width * 0.3"
            :y1="node.y + node.height / 2"
            :x2="node.x + node.width * 0.7"
            :y2="node.y + node.height / 2"
            stroke="var(--yd-color-border, #c9cdd4)"
            stroke-width="0.5"
          />
          <line
            :x1="node.x + node.width / 2"
            :y1="node.y + node.height * 0.3"
            :x2="node.x + node.width / 2"
            :y2="node.y + node.height * 0.7"
            stroke="var(--yd-color-border, #c9cdd4)"
            stroke-width="0.5"
          />
        </template>
        <!-- default: rectangle -->
        <rect
          v-else
          :x="node.x"
          :y="node.y"
          :width="node.width"
          :height="node.height"
          :fill="node.color || 'var(--yd-color-bg-secondary, #f2f3f5)'"
          :stroke="node.borderColor || 'var(--yd-color-border, #c9cdd4)'"
          stroke-width="0.5"
          rx="1"
        />
        <!-- Node label -->
        <text
          v-if="node.label && node.width > 30"
          :x="node.x + node.width / 2"
          :y="node.y + node.height / 2"
          text-anchor="middle"
          dominant-baseline="central"
          :font-size="Math.min(9, node.width / (node.label.length * 0.6))"
          fill="var(--yd-flow-chart-text, #1d2129)"
          pointer-events="none"
          style="user-select: none"
        >
          {{ node.label.length > 8 ? node.label.slice(0, 7) + "…" : node.label }}
        </text>
      </g>

      <!-- Viewport indicator (draggable) -->
      <rect
        :x="result.viewport.x"
        :y="result.viewport.y"
        :width="result.viewport.width"
        :height="result.viewport.height"
        :fill="
          config.viewportColor || 'var(--yd-flow-chart-primary-light, rgba(59, 130, 246, 0.12))'
        "
        stroke="var(--yd-color-primary-500, #3b82f6)"
        stroke-width="1.5"
        rx="3"
        :class="ns.e('minimap-viewport')"
        :style="{ cursor: config.draggable === false ? 'pointer' : 'grab' }"
      />
    </svg>
  </div>
</template>

<script setup lang="ts">
import "./flow-minimap.css";
import { ref, onUnmounted } from "vue";
import type { FlowNode, MinimapConfig } from "../types";
import type { MinimapResult } from "../use-minimap";
import { useNamespace } from "../../../../composables/use-namespace";
import { useI18nSafe } from "../../../../composables/use-i18n.js";

defineOptions({ name: "YdFlowMinimap" });

const ns = useNamespace("yd-flow-chart");
const { t } = useI18nSafe();

interface Props {
  nodes: FlowNode[];
  result: MinimapResult;
  config: MinimapConfig;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  mousedown: [event: MouseEvent];
  navigate: [x: number, y: number];
  drag: [startX: number, startY: number, currentX: number, currentY: number];
}>();

// Viewport drag state
const isDragging = ref(false);
const dragStartX = ref(0);
const dragStartY = ref(0);
/** 拖拽发生时 svg 元素的矩形快照：全局 mousemove 的 target 可能已不在 svg 内 */
const dragRect = ref<{ left: number; top: number } | null>(null);

/** 把鼠标事件换算成 minimap 内部坐标（以 mousedown 时的 svg 矩形为基准） */
function toLocalPoint(e: MouseEvent): { x: number; y: number } | null {
  const rect = dragRect.value;
  if (!rect) return null;
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

// Generate diamond polygon points
function getDiamondPoints(node: { x: number; y: number; width: number; height: number }): string {
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;
  return `${cx},${node.y} ${node.x + node.width},${cy} ${cx},${node.y + node.height} ${node.x},${cy}`;
}

function handleMouseDown(e: MouseEvent) {
  emit("mousedown", e);
}

function handleSvgMouseDown(e: MouseEvent) {
  e.stopPropagation();
  // draggable: false 时只保留点击导航：不进入拖拽态，但点击需照样生效
  // （stopPropagation 已挡掉冒泡，这里必须显式把它当成一次导航点击处理）
  if (props.config.draggable === false) {
    emit("mousedown", e);
    return;
  }

  const svgEl = e.currentTarget as SVGSVGElement | null;
  if (!svgEl) return;
  const rect = svgEl.getBoundingClientRect();
  dragRect.value = { left: rect.left, top: rect.top };
  dragStartX.value = e.clientX - rect.left;
  dragStartY.value = e.clientY - rect.top;
  isDragging.value = true;

  document.addEventListener("mousemove", handleGlobalMouseMove);
  document.addEventListener("mouseup", handleGlobalMouseUp);
}

function handleGlobalMouseMove(e: MouseEvent) {
  if (!isDragging.value) return;
  // 用 mousedown 时的 svg 矩形换算：全局移动时 target 可能是画布外的任意元素，
  // 按 target.closest("svg") 取基准会让指针移出缩略图后拖拽直接中断
  const point = toLocalPoint(e);
  if (!point) return;
  emit("drag", dragStartX.value, dragStartY.value, point.x, point.y);
}

function handleGlobalMouseUp(e: MouseEvent) {
  if (!isDragging.value) return;
  isDragging.value = false;

  const point = toLocalPoint(e);
  if (point) {
    // Only navigate if it was a click (not much drag)
    const dx = point.x - dragStartX.value;
    const dy = point.y - dragStartY.value;
    if (Math.abs(dx) < 3 && Math.abs(dy) < 3) {
      emit("navigate", point.x, point.y);
    }
  }
  dragRect.value = null;

  document.removeEventListener("mousemove", handleGlobalMouseMove);
  document.removeEventListener("mouseup", handleGlobalMouseUp);
}

onUnmounted(() => {
  document.removeEventListener("mousemove", handleGlobalMouseMove);
  document.removeEventListener("mouseup", handleGlobalMouseUp);
});
</script>
