<template>
  <div :class="ns.e('legend')">
    <div :class="ns.e('legend-title')">{{ t("knowledgeGraph.legend") }}</div>
    <div :class="ns.e('legend-section')">
      <span :class="ns.e('legend-section-label')">{{ t("knowledgeGraph.entityTypes") }}</span>
      <button
        v-for="(cfg, type) in entityTypeItems"
        :key="`e-${type}`"
        type="button"
        :class="[ns.e('legend-item'), hiddenEntityTypes.has(type) ? ns.is('hidden') : '']"
        @click="emit('toggle-entity-type', type)"
      >
        <span :class="ns.e('legend-swatch')" :style="{ background: cfg.color }" />
        <span :class="ns.e('legend-text')">{{ cfg.label }}</span>
      </button>
    </div>
    <div :class="ns.e('legend-section')">
      <span :class="ns.e('legend-section-label')">{{ t("knowledgeGraph.relationTypes") }}</span>
      <button
        v-for="(cfg, type) in relationTypeItems"
        :key="`r-${type}`"
        type="button"
        :class="[ns.e('legend-item'), hiddenRelationTypes.has(type) ? ns.is('hidden') : '']"
        @click="emit('toggle-relation-type', type)"
      >
        <span
          :class="ns.e('legend-line')"
          :style="{
            background: cfg.color,
            height: cfg.dashed ? '0' : '2px',
            borderTop: cfg.dashed ? `2px dashed ${cfg.color}` : 'none',
          }"
        />
        <span :class="ns.e('legend-text')">{{ cfg.label }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useNamespace } from "../../../../composables/use-namespace";
import { t } from "../../../../locales";
import type { KgSchema } from "../types";
import { resolveEntityType, resolveRelationType } from "../kg-schema";

defineOptions({ name: "YdKgLegend" });

const ns = useNamespace("yd-knowledge-graph");

const props = defineProps<{
  schema: KgSchema | undefined;
  hiddenEntityTypes: Set<string>;
  hiddenRelationTypes: Set<string>;
}>();

const emit = defineEmits<{
  (e: "toggle-entity-type", type: string): void;
  (e: "toggle-relation-type", type: string): void;
}>();

const entityTypeItems = computed(() => {
  const result: Record<string, ReturnType<typeof resolveEntityType>> = {};
  if (!props.schema) return result;
  for (const [type, cfg] of Object.entries(props.schema.entityTypes)) {
    result[type] = resolveEntityType(props.schema, type);
    void cfg;
  }
  return result;
});

const relationTypeItems = computed(() => {
  const result: Record<string, ReturnType<typeof resolveRelationType>> = {};
  if (!props.schema) return result;
  for (const [type] of Object.entries(props.schema.relationTypes)) {
    result[type] = resolveRelationType(props.schema, type);
  }
  return result;
});
</script>
