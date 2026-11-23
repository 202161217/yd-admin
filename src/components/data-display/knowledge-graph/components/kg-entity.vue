<template>
  <g
    :class="[
      ns.e('entity'),
      selected ? ns.is('selected') : '',
      focused ? ns.is('focused') : '',
      highlighted ? ns.is('highlighted') : '',
      hovered ? ns.is('hovered') : '',
      dimmed ? ns.is('dimmed') : '',
    ]"
    :transform="`translate(${x}, ${y})`"
    :data-entity-id="id"
    data-kg-node="entity"
    @click.stop="emit('click', $event)"
    @dblclick.stop="emit('dblclick', $event)"
    @mouseenter="emit('hover', true)"
    @mouseleave="emit('hover', false)"
  >
    <circle
      v-if="shape === 'circle'"
      :r="radius"
      :fill="fill"
      :stroke="stroke"
      :stroke-width="strokeWidth"
    />
    <rect
      v-else-if="shape === 'rect'"
      :x="-radius"
      :y="-radius"
      :width="radius * 2"
      :height="radius * 2"
      :rx="4"
      :fill="fill"
      :stroke="stroke"
      :stroke-width="strokeWidth"
    />
    <polygon
      v-else-if="shape === 'diamond'"
      :points="diamondPoints"
      :fill="fill"
      :stroke="stroke"
      :stroke-width="strokeWidth"
    />
    <polygon
      v-else
      :points="hexagonPoints"
      :fill="fill"
      :stroke="stroke"
      :stroke-width="strokeWidth"
    />
    <text v-if="showLabel" :class="ns.e('entity-label')" :y="radius + 14" text-anchor="middle">
      {{ label }}
    </text>
    <g
      v-if="expandable && expandableEntity"
      :class="ns.e('entity-toggle')"
      :transform="`translate(${(radius * 0.72).toFixed(2)}, ${(radius * 0.72).toFixed(2)})`"
      @click.stop="emit('toggle')"
    >
      <!--
        ⚠️ 徽标圆点必须用画布背景色，不能用 `#ffffff`：徽标文字走
        `--yd-color-fg`（暗色下是 #f9fafb），恒白圆点上对比度只有 1.05:1，
        暗色主题里「+ / −」完全看不见。改用 surface 令牌后浅色 17.85:1、
        暗色 16.98:1，且圆点与底色一致 → 视觉上呈「挖空」效果。
      -->
      <circle
        :r="6"
        fill="var(--yd-knowledge-graph-canvas-bg, #ffffff)"
        :stroke="color"
        stroke-width="1.5"
      />
      <text :class="ns.e('entity-toggle-text')" text-anchor="middle" dominant-baseline="central">
        {{ expanded ? "−" : "+" }}
      </text>
    </g>
    <circle
      v-if="loading"
      :class="ns.e('entity-spinner')"
      :cx="-radius * 0.72"
      :cy="-radius * 0.72"
      :r="4"
      :stroke="color"
      fill="none"
      stroke-width="1.5"
    />
  </g>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useNamespace } from "../../../../composables/use-namespace";
import type { KgEntityShape } from "../types";

defineOptions({ name: "YdKgEntity" });

const ns = useNamespace("yd-knowledge-graph");

const props = withDefaults(
  defineProps<{
    id: string;
    x: number;
    y: number;
    radius: number;
    color: string;
    shape: KgEntityShape;
    label: string;
    selected?: boolean;
    focused?: boolean;
    highlighted?: boolean;
    hovered?: boolean;
    loading?: boolean;
    expandable?: boolean;
    expandableEntity?: boolean;
    expanded?: boolean;
    dimmed?: boolean;
    showLabel?: boolean;
  }>(),
  {
    selected: false,
    focused: false,
    highlighted: false,
    hovered: false,
    loading: false,
    expandable: false,
    expandableEntity: false,
    expanded: false,
    dimmed: false,
    showLabel: true,
  },
);

const emit = defineEmits<{
  (e: "click", ev: MouseEvent): void;
  (e: "dblclick", ev: MouseEvent): void;
  (e: "hover", value: boolean): void;
  (e: "toggle"): void;
}>();

const fill = computed(() => props.color);
const stroke = computed(() =>
  props.selected
    ? "var(--yd-knowledge-graph-selected-ring)"
    : "var(--yd-knowledge-graph-border, rgba(15, 23, 42, 0.25))",
);
const strokeWidth = computed(() => (props.selected ? 3 : props.focused ? 2 : 1));

const diamondPoints = computed(() => {
  const r = props.radius;
  return `0,${-r} ${r},0 0,${r} ${-r},0`;
});

const hexagonPoints = computed(() => {
  const r = props.radius;
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    pts.push(`${(Math.cos(angle) * r).toFixed(2)},${(Math.sin(angle) * r).toFixed(2)}`);
  }
  return pts.join(" ");
});
</script>
