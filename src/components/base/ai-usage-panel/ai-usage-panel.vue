<template>
  <section :class="classes" :aria-label="title || t('aiUsage.label')">
    <header :class="ns.e('header')">
      <span :class="ns.e('title')">{{ title || t("aiUsage.title") }}</span>
      <span v-if="model" :class="ns.e('model')">{{ model }}</span>
    </header>

    <dl v-if="summary.total" :class="ns.e('grid')">
      <div :class="ns.e('cell')">
        <dt :class="ns.e('label')">{{ t("aiUsage.inputTokens") }}</dt>
        <dd :class="ns.e('value')">{{ formatTokens(summary.input ?? 0) }}</dd>
      </div>
      <div :class="ns.e('cell')">
        <dt :class="ns.e('label')">{{ t("aiUsage.outputTokens") }}</dt>
        <dd :class="ns.e('value')">{{ formatTokens(summary.output ?? 0) }}</dd>
      </div>
      <div :class="ns.e('cell')">
        <dt :class="ns.e('label')">{{ t("aiUsage.totalTokens") }}</dt>
        <dd :class="[ns.e('value'), ns.is('strong')]">{{ formatTokens(summary.total) }}</dd>
      </div>
      <div v-if="costText" :class="ns.e('cell')">
        <dt :class="ns.e('label')">{{ t("aiUsage.cost") }}</dt>
        <dd :class="[ns.e('value'), ns.is('strong')]">{{ costText }}</dd>
      </div>
    </dl>

    <div v-else :class="ns.e('empty')">
      <slot name="empty">{{ t("aiUsage.noData") }}</slot>
    </div>
  </section>
</template>

<script setup lang="ts">
import "./ai-usage-panel.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { formatTokens } from "../../../utils/format-duration";
import { formatTokenCost, type CurrencyCode } from "../../../utils/format-currency";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import type { AiChatMessage, AiTokenUsage } from "../../../types/ai-message";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdAiUsagePanel",
});

interface Props {
  /** 直接给 usage（消息级 / 会话级汇总均可） */
  usage?: AiTokenUsage | null;
  /** 或传消息列表：自动累加各消息 usage（流式中取最后一条亦可） */
  messages?: AiChatMessage[];
  /** 模型名（展示用） */
  model?: string;
  /** 每 1k token 单价；<= 0 时不显示费用行 */
  pricePer1kTokens?: number;
  /** 币种，默认 USD（$，与旧 token-counter 输出一致） */
  currency?: CurrencyCode;
  /** 面板标题（缺省走 i18n） */
  title?: string;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  usage: null,
  messages: undefined,
  model: "",
  pricePer1kTokens: 0,
  currency: "USD",
  title: "",
  size: undefined,
});

const ns = useNamespace("yd-ai-usage-panel");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() => cn("yd-ai-usage-panel", `yd-ai-usage-panel--${resolvedSize.value}`));

const summary = computed<{ input: number; output: number; total: number }>(() => {
  const direct = props.usage;
  if (direct) {
    const input = direct.input ?? 0;
    const output = direct.output ?? 0;
    return {
      input,
      output,
      total: direct.total ?? (input || output ? input + output : 0),
    };
  }
  const list = props.messages ?? [];
  let input = 0;
  let output = 0;
  let explicitTotal = 0;
  let hasExplicitTotal = false;
  for (const m of list) {
    const u = m.usage;
    if (!u) continue;
    input += u.input ?? 0;
    output += u.output ?? 0;
    if (u.total) {
      explicitTotal += u.total;
      hasExplicitTotal = true;
    }
  }
  return {
    input,
    output,
    total: hasExplicitTotal ? explicitTotal : input + output,
  };
});

const costText = computed(() =>
  formatTokenCost(summary.value.total, props.pricePer1kTokens, props.currency),
);
</script>
