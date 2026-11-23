<template>
  <div :class="ns.e('layout-switcher')">
    <button
      type="button"
      v-for="lt in layoutTypes"
      :key="lt.value"
      :class="[ns.e('control-btn'), { [ns.e('control-btn--active')]: modelValue === lt.value }]"
      :aria-label="`${t('flowChart.layout')}: ${lt.labelKey ? t(lt.labelKey) : lt.label}`"
      :aria-pressed="modelValue === lt.value"
      :title="`${t('flowChart.layout')}: ${lt.labelKey ? t(lt.labelKey) : lt.label}`"
      @click="$emit('update:modelValue', lt.value)"
    >
      {{ lt.icon }}
    </button>
  </div>
</template>

<script setup lang="ts">
import "./flow-layout-switcher.css";
import { useNamespace } from "../../../../composables/use-namespace";
import { useI18nSafe } from "../../../../composables/use-i18n.js";

defineOptions({ name: "YdFlowLayoutSwitcher" });

const ns = useNamespace("yd-flow-chart");
const { t } = useI18nSafe();

interface Props {
  modelValue: "tree" | "dag" | "circular";
}

defineProps<Props>();

defineEmits<{
  "update:modelValue": [value: "tree" | "dag" | "circular"];
}>();

const layoutTypes = [
  { value: "tree" as const, labelKey: "flowChart.layoutTree", label: "", icon: "⊞" },
  { value: "dag" as const, labelKey: "", label: "DAG", icon: "⊟" },
  { value: "circular" as const, labelKey: "flowChart.layoutCircular", label: "", icon: "◎" },
];
</script>
