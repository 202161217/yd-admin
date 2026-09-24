<template>
  <div :class="classes">
    <YdIcon name="hash" :size="14" :class="ns.e('icon')" />
    <span :class="ns.e('value')">{{ formattedCount }}</span>
    <span v-if="label" :class="ns.e('label')">{{ label }}</span>
    <span v-if="showEstimate && estimatedCost" :class="ns.e('cost')"> ≈ {{ estimatedCost }} </span>
    <!--
      上下文占用条：窗口未知（contextLength 缺省/非法）时整条不渲染 ——
      渲染一根 0% 的条会被读成「窗口很大、几乎没用」，而事实是「不知道窗口多大」。
    -->
    <span
      v-if="hasContextWindow"
      :class="[ns.e('usage'), ns.e(`usage--${usageLevel}`)]"
      role="progressbar"
      :aria-label="label || t('tokenCounter.contextUsage')"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="usageAriaNow"
      :aria-valuetext="usageText"
      :title="usageText"
    >
      <span :class="ns.e('usage-fill')" :style="{ width: `${usagePercent}%` }"></span>
    </span>
  </div>
</template>

<script setup lang="ts">
import "./token-counter.css";
import { computed } from "vue";
import { cn } from "../../../utils";
import {
  contextUsageLevel,
  contextUsagePercent,
  formatTokenCount,
  resolveContextWindow,
} from "../../../utils/context-window.js";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import type { Props } from "./types";

defineOptions({
  name: "YdTokenCounter",
});

const props = withDefaults(defineProps<Props>(), {
  label: "",
  showEstimate: false,
  pricePer1kTokens: 0,
  contextLength: undefined,
  size: undefined,
});

const ns = useNamespace("yd-token-counter");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() => cn("yd-token-counter", `yd-token-counter--${resolvedSize.value}`));

const formattedCount = computed(() => formatTokenCount(props.count));

const estimatedCost = computed(() => {
  if (!props.showEstimate || props.pricePer1kTokens <= 0) return "";
  const cost = (props.count / 1000) * props.pricePer1kTokens;
  if (cost < 0.01) return "$0.01";
  return `$${cost.toFixed(2)}`;
});

// ── 上下文占用 ────────────────────────────────────────────────────────
// 单位换算 / 夹紧 / 分档全部走 utils/context-window，与 knowledge-chip 同源
const contextWindow = computed(() => resolveContextWindow(props.contextLength));
const hasContextWindow = computed(() => contextWindow.value > 0);
const usagePercent = computed(() => contextUsagePercent(props.count, contextWindow.value));
const usageLevel = computed(() => contextUsageLevel(usagePercent.value));
const usageAriaNow = computed(() => Number(usagePercent.value.toFixed(1)));
const usageText = computed(() =>
  t("tokenCounter.usageValue", {
    used: formattedCount.value,
    window: formatTokenCount(contextWindow.value),
    percent: String(usageAriaNow.value),
  }),
);
</script>
