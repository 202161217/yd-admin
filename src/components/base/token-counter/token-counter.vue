<template>
  <div :class="classes">
    <YdIcon name="hash" :size="14" :class="ns.e('icon')" />
    <!--
      估算值必须**同时**给视觉用户和读屏用户标记：
      `≈` 是给视觉的（aria-hidden，读屏念不出符号），sr-only 文案是给读屏的 ——
      只留 `title` 不够，键盘 / 触屏用户根本触发不到 tooltip。
    -->
    <span :class="ns.e('value')" :title="estimated ? t('tokenCounter.estimatedHint') : undefined">
      <span v-if="estimated" :class="ns.e('approx')" aria-hidden="true">≈</span>{{ formattedCount }}
      <span v-if="estimated" :class="ns.e('sr-only')">{{ t("tokenCounter.estimatedHint") }}</span>
    </span>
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
import { cn } from "../../../utils/core";
import {
  contextUsageLevel,
  contextUsagePercent,
  formatTokenCount,
  resolveContextWindow,
} from "../../../utils/context-window.js";
import { resolveTokenCount } from "../../../utils/token-estimate.js";
import { formatTokenCost } from "../../../utils/format-currency";
import type { CurrencyCode } from "../../../utils/format-currency";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import type { Props } from "./types";

defineOptions({
  name: "YdTokenCounter",
});

const props = withDefaults(defineProps<Props>(), {
  count: undefined,
  text: "",
  tokenizer: undefined,
  label: "",
  showEstimate: false,
  pricePer1kTokens: 0,
  currency: "USD" as CurrencyCode,
  contextLength: undefined,
  size: undefined,
});

const ns = useNamespace("yd-token-counter");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() => cn("yd-token-counter", `yd-token-counter--${resolvedSize.value}`));

// count 优先 → tokenizer → 内置启发式；estimated 为 true 时界面必须带「≈」
const resolved = computed(() =>
  resolveTokenCount({ count: props.count, text: props.text, tokenizer: props.tokenizer }),
);
const count = computed(() => resolved.value.value);
const estimated = computed(() => resolved.value.estimated);

const formattedCount = computed(() => formatTokenCount(count.value));

const estimatedCost = computed(() => {
  if (!props.showEstimate) return "";
  return formatTokenCost(count.value, props.pricePer1kTokens, props.currency);
});

// ── 上下文占用 ────────────────────────────────────────────────────────
// 单位换算 / 夹紧 / 分档全部走 utils/context-window，与 knowledge-chip 同源
const contextWindow = computed(() => resolveContextWindow(props.contextLength));
const hasContextWindow = computed(() => contextWindow.value > 0);
const usagePercent = computed(() => contextUsagePercent(count.value, contextWindow.value));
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
