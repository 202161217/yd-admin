<template>
  <div class="yd-flow-chart__status-bar">
    <span
      class="yd-flow-chart__status-item"
      :title="t('flowChart.zoomTooltip', { zoom: Math.round(zoom * 100) })"
    >
      <YdIcon name="zoom-in" :size="14" />
      {{ Math.round(zoom * 100) }}%
    </span>
    <span class="yd-flow-chart__status-separator" />
    <span
      class="yd-flow-chart__status-item"
      :title="t('flowChart.nodesTooltip', { count: nodeCount })"
    >
      <YdIcon name="grid" :size="14" />
      {{ nodeCount }}
    </span>
    <span class="yd-flow-chart__status-separator" />
    <span
      class="yd-flow-chart__status-item"
      :title="t('flowChart.connectionsTooltip', { count: connectionCount })"
    >
      <YdIcon name="arrowRight" :size="14" />
      {{ connectionCount }}
    </span>
    <template v-if="selectedCount > 0">
      <span class="yd-flow-chart__status-separator" />
      <span class="yd-flow-chart__status-item yd-flow-chart__status-item--selected">
        {{ t("flowChart.selectedStatus", { count: selectedCount }) }}
      </span>
    </template>
    <template v-if="isVirtualRendering">
      <span class="yd-flow-chart__status-separator" />
      <span class="yd-flow-chart__status-item yd-flow-chart__status-item--virtual">
        <YdIcon name="zap" :size="14" />
        {{ t("flowChart.virtualStatus") }}
      </span>
    </template>
  </div>
</template>

<script setup lang="ts">
import "./flow-status-bar.css";
import YdIcon from "../../../base/icon/icon.vue";
import { useI18nSafe } from "../../../../composables/use-i18n.js";

defineProps<{
  zoom: number;
  nodeCount: number;
  connectionCount: number;
  selectedCount: number;
  isVirtualRendering: boolean;
}>();

defineOptions({ name: "YdFlowStatusBar" });

const { t } = useI18nSafe();
</script>
