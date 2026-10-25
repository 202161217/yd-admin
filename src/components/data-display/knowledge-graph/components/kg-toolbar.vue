<template>
  <div :class="ns.e('toolbar')">
    <button
      type="button"
      :class="ns.e('tool-btn')"
      :title="t('knowledgeGraph.zoomIn')"
      @click="emit('zoom-in')"
    >
      +
    </button>
    <button
      type="button"
      :class="ns.e('tool-btn')"
      :title="t('knowledgeGraph.zoomOut')"
      @click="emit('zoom-out')"
    >
      −
    </button>
    <button
      type="button"
      :class="ns.e('tool-btn')"
      :title="t('knowledgeGraph.fitView')"
      @click="emit('fit-view')"
    >
      ⤢
    </button>
    <button
      type="button"
      :class="ns.e('tool-btn')"
      :title="t('knowledgeGraph.fitSelected')"
      @click="emit('fit-selected')"
    >
      ▣
    </button>
    <button
      type="button"
      :class="[ns.e('tool-btn'), active ? ns.is('active') : '']"
      :title="t('knowledgeGraph.findPath')"
      @click="emit('find-path')"
    >
      ⤳
    </button>
    <button
      type="button"
      :class="ns.e('tool-btn')"
      :title="t('knowledgeGraph.resetZoom')"
      @click="emit('reset-zoom')"
    >
      ⟲
    </button>
  </div>
</template>

<script setup lang="ts">
import { useNamespace } from "../../../../composables/use-namespace";
import { t } from "../../../../locales";

defineOptions({ name: "YdKgToolbar" });

const ns = useNamespace("yd-knowledge-graph");
const props = withDefaults(
  defineProps<{
    active?: boolean;
  }>(),
  { active: false },
);

const emit = defineEmits<{
  (e: "zoom-in"): void;
  (e: "zoom-out"): void;
  (e: "fit-view"): void;
  (e: "fit-selected"): void;
  (e: "find-path"): void;
  (e: "reset-zoom"): void;
}>();

void t;
</script>
