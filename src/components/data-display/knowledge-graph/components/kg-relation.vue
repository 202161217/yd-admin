<template>
  <g
    :class="[
      ns.e('relation'),
      highlighted ? ns.is('highlighted') : '',
      dimmed ? ns.is('dimmed') : '',
      aggregated ? ns.is('aggregated') : '',
    ]"
    @click="emit('relation-click', id)"
  >
    <line
      :x1="source.x"
      :y1="source.y"
      :x2="target.x"
      :y2="target.y"
      :stroke="color"
      :stroke-width="aggregated ? Math.min(8, 1.5 + (count || 0) / 3) : highlighted ? 2.5 : 1.2"
      :stroke-dasharray="dashed ? '5 4' : undefined"
      :marker-end="aggregated ? undefined : `url(#${markerId})`"
    />
    <text
      v-if="(label || (aggregated && count)) && showLabel"
      :class="ns.e('relation-label')"
      :x="(source.x + target.x) / 2"
      :y="(source.y + target.y) / 2 - 4"
      text-anchor="middle"
    >
      {{ aggregated && count ? count : label }}
    </text>
  </g>
</template>

<script setup lang="ts">
import { useNamespace } from "../../../../composables/use-namespace";
import type { KgPoint } from "../types";

defineProps<{
  id: string;
  source: KgPoint;
  target: KgPoint;
  color: string;
  dashed?: boolean;
  label?: string;
  highlighted?: boolean;
  dimmed?: boolean;
  aggregated?: boolean;
  count?: number;
  showLabel?: boolean;
  markerId?: string;
}>();

defineOptions({ name: "YdKgRelation" });

const emit = defineEmits<{ (e: "relation-click", id: string): void }>();

const ns = useNamespace("yd-knowledge-graph");
</script>
