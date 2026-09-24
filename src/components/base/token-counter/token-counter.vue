<template>
  <div :class="classes">
    <YdIcon name="hash" :size="14" :class="ns.e('icon')" />
    <span :class="ns.e('value')">{{ formattedCount }}</span>
    <span v-if="label" :class="ns.e('label')">{{ label }}</span>
    <span v-if="showEstimate && estimatedCost" :class="ns.e('cost')"> ≈ {{ estimatedCost }} </span>
  </div>
</template>

<script setup lang="ts">
import "./token-counter.css";
import { computed } from "vue";
import { cn } from "../../../utils";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import YdIcon from "../icon/icon.vue";
import type { Props } from "./types";

defineOptions({
  name: "YdTokenCounter",
});

const props = withDefaults(defineProps<Props>(), {
  label: "",
  showEstimate: false,
  pricePer1kTokens: 0,
  size: undefined,
});

const ns = useNamespace("yd-token-counter");
const { size: configSize } = useConfig();

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() => cn("yd-token-counter", `yd-token-counter--${resolvedSize.value}`));

const formattedCount = computed(() => {
  if (props.count >= 1_000_000) {
    return `${(props.count / 1_000_000).toFixed(1)}M`;
  }
  if (props.count >= 1_000) {
    return `${(props.count / 1_000).toFixed(1)}k`;
  }
  return props.count.toString();
});

const estimatedCost = computed(() => {
  if (!props.showEstimate || props.pricePer1kTokens <= 0) return "";
  const cost = (props.count / 1000) * props.pricePer1kTokens;
  if (cost < 0.01) return "$0.01";
  return `$${cost.toFixed(2)}`;
});
</script>
