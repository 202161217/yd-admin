<template>
  <div class="yd-flow-chart__status-bar">
    <span
      class="yd-flow-chart__status-item"
      :title="t('flowChart.zoomTooltip', { zoom: zoomPercent })"
    >
      <YdIcon name="zoom-in" :size="14" />
      {{ zoomPercent }}%
    </span>
    <span class="yd-flow-chart__status-separator" />
    <span
      class="yd-flow-chart__status-item"
      :title="t('flowChart.nodesTooltip', { count: safeNodeCount })"
    >
      <YdIcon name="grid" :size="14" />
      {{ safeNodeCount }}
    </span>
    <span class="yd-flow-chart__status-separator" />
    <span
      class="yd-flow-chart__status-item"
      :title="t('flowChart.connectionsTooltip', { count: safeConnectionCount })"
    >
      <YdIcon name="arrowRight" :size="14" />
      {{ safeConnectionCount }}
    </span>
    <template v-if="safeSelectedCount > 0">
      <span class="yd-flow-chart__status-separator" />
      <span class="yd-flow-chart__status-item yd-flow-chart__status-item--selected">
        {{ t("flowChart.selectedStatus", { count: safeSelectedCount }) }}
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
import { computed } from "vue";
import YdIcon from "../../../base/icon/icon.vue";
import { useI18nSafe } from "../../../../composables/use-i18n.js";

const props = defineProps<{
  zoom: number;
  nodeCount: number;
  connectionCount: number;
  selectedCount: number;
  isVirtualRendering: boolean;
}>();

defineOptions({ name: "YdFlowStatusBar" });

const { t } = useI18nSafe();

/** 与 `FlowToolbar` 同口径：`zoom` 非有限值时回落 1x，避免渲染 `"NaN%"`。 */
const zoomPercent = computed(() =>
  Number.isFinite(props.zoom) ? Math.round(props.zoom * 100) : 100,
);

/**
 * 三个计数的统一出口。语义都是「非负整数条目数」，同一套归一：
 * 非有限数回落 0（不存在「无穷个节点」，`Infinity` 在这里没有可饱和的上界），
 * 负数回到 0，小数取整 —— 否则各自会原样渲染成 `"NaN"` / `"Infinity"`，
 * 连 `title` 也会变成 `"Infinity 条连线"`。
 * 本文件第 8 行的 `zoomPercent` 是同一族的第一处（第二百一十八轮），
 * 此处是同一文件里剩下的三条通道。
 */
function safeCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

const safeNodeCount = computed(() => safeCount(props.nodeCount));
const safeConnectionCount = computed(() => safeCount(props.connectionCount));
const safeSelectedCount = computed(() => safeCount(props.selectedCount));
</script>
