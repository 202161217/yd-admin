<template>
  <svg
    :class="ns.e('minimap')"
    :width="width"
    :height="height"
    :viewBox="`0 0 ${width} ${height}`"
    @click="onNavigate"
  >
    <rect :x="0" :y="0" :width="width" :height="height" :class="ns.e('minimap-bg')" />
    <g v-if="scale > 0">
      <circle
        v-for="e in dots"
        :key="e.id"
        :cx="e.x * scale + offsetX"
        :cy="e.y * scale + offsetY"
        :r="1.5"
        :fill="e.color"
      />
      <rect
        :x="viewRect.x * scale + offsetX"
        :y="viewRect.y * scale + offsetY"
        :width="viewRect.w * scale"
        :height="viewRect.h * scale"
        :class="ns.e('minimap-view')"
      />
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useNamespace } from "../../../../composables/use-namespace";
import type { KgEntity, KgPositions, KgSchema } from "../types";
import { resolveEntityType } from "../kg-schema";
import type { WorldTransform } from "../utils";

defineOptions({ name: "YdKgMinimap" });

const ns = useNamespace("yd-knowledge-graph");
const props = defineProps<{
  entities: KgEntity[];
  positions: KgPositions;
  transform: WorldTransform;
  viewSize: { width: number; height: number };
  schema: KgSchema | undefined;
  width?: number;
  height?: number;
}>();

const emit = defineEmits<{
  (e: "navigate", world: { x: number; y: number }): void;
}>();

const width = computed(() => props.width ?? 160).value;
const height = computed(() => props.height ?? 120).value;

const bounds = computed(() => {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const e of props.entities) {
    const p = props.positions[e.id];
    if (!p) continue;
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  if (!isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
});

const scale = computed(() => {
  const b = bounds.value;
  if (!b) return 0;
  const cw = b.maxX - b.minX || 1;
  const ch = b.maxY - b.minY || 1;
  return Math.min(width / (cw + 40), height / (ch + 40));
});

const offsetX = computed(() => {
  const b = bounds.value;
  if (!b) return 0;
  return (width - (b.maxX - b.minX) * scale.value) / 2 - b.minX * scale.value;
});
const offsetY = computed(() => {
  const b = bounds.value;
  if (!b) return 0;
  return (height - (b.maxY - b.minY) * scale.value) / 2 - b.minY * scale.value;
});

const dots = computed(() =>
  props.entities
    .map((e) => {
      const p = props.positions[e.id];
      if (!p) return null;
      return { id: e.id, x: p.x, y: p.y, color: resolveEntityType(props.schema, e.type).color };
    })
    .filter((v): v is { id: string; x: number; y: number; color: string } => v !== null),
);

const viewRect = computed(() => {
  const t = props.transform;
  const { width: vw, height: vh } = props.viewSize;
  return {
    x: -t.x / t.scale,
    y: -t.y / t.scale,
    w: vw / t.scale,
    h: vh / t.scale,
  };
});

function onNavigate(ev: MouseEvent): void {
  const b = bounds.value;
  if (!b || scale.value <= 0) return;
  const rect = (ev.currentTarget as SVGSVGElement).getBoundingClientRect();
  const lx = ev.clientX - (rect.left || 0);
  const ly = ev.clientY - (rect.top || 0);
  const worldX = (lx - offsetX.value) / scale.value;
  const worldY = (ly - offsetY.value) / scale.value;
  emit("navigate", { x: worldX, y: worldY });
}
</script>
