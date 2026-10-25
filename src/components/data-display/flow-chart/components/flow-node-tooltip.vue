<template>
  <teleport to="body">
    <div
      v-if="visible && node"
      class="yd-flow-chart__node-tooltip"
      :style="{ left: x + 'px', top: y + 'px' }"
    >
      <span class="yd-flow-chart__node-tooltip-label">{{ node.label }}</span>
      <span class="yd-flow-chart__node-tooltip-type">{{ node.type || "rect" }}</span>
      <span v-if="node.description" class="yd-flow-chart__node-tooltip-desc">{{
        node.description
      }}</span>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import "./flow-node-tooltip.css";
import type { FlowNode } from "../types";

defineOptions({ name: "YdFlowNodeTooltip" });

defineProps<{
  visible: boolean;
  x: number;
  y: number;
  node: FlowNode | null;
}>();
</script>
