<template>
  <g :class="[e('group'), { [e('group--collapsed')]: group.collapsed }]">
    <rect
      :x="group.x"
      :y="group.y"
      :width="group.width"
      :height="group.height"
      :rx="6"
      :class="e('group-bg')"
      :fill="group.color || 'var(--yd-flow-chart-primary-light, rgba(59, 130, 246, 0.05))'"
      :stroke="group.borderColor || 'var(--yd-color-primary-300, #93c5fd)'"
      stroke-width="1"
      stroke-dasharray="4 2"
    />
    <text
      :x="(group.x ?? 0) + 8"
      :y="(group.y ?? 0) + 16"
      :class="e('group-label')"
      font-size="11"
      fill="var(--yd-color-primary-600, #0958d9)"
    >
      {{ group.label }}
    </text>
    <!-- Collapse toggle -->
    <g
      :transform="`translate(${(group.x ?? 0) + (group.width ?? 0) - 20}, ${(group.y ?? 0) + 4})`"
      :class="e('group-toggle')"
      @click.stop="$emit('toggle-collapse', group.id)"
      style="cursor: pointer"
    >
      <rect
        width="16"
        height="16"
        rx="3"
        fill="var(--yd-color-bg, #fff)"
        stroke="var(--yd-color-border, #d9d9d9)"
      />
      <text x="8" y="12" text-anchor="middle" font-size="10" fill="var(--yd-color-fg, #262626)">
        {{ group.collapsed ? "+" : "−" }}
      </text>
    </g>
  </g>
</template>

<script setup lang="ts">
import "./flow-group.css";
import { useNamespace } from "../../../../composables/use-namespace";
import type { FlowGroup } from "../types";

defineProps<{
  group: FlowGroup;
}>();

defineEmits<{
  "toggle-collapse": [groupId: string];
}>();

defineOptions({ name: "YdFlowGroup" });

const { e } = useNamespace("yd-flow-chart");
</script>
