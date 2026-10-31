<template>
  <div :class="resultClasses">
    <div :class="e('icon')" :style="{ color: statusColor }">
      <slot name="icon">
        <YdIcon v-if="status === 'success'" name="success-circle" :size="48" />
        <YdIcon v-else-if="status === 'error'" name="error-circle" :size="48" />
        <YdIcon v-else-if="status === 'warning'" name="warning-circle" :size="48" />
        <YdIcon v-else name="info-circle" :size="48" />
      </slot>
    </div>
    <div :class="e('title')">{{ title }}</div>
    <div :class="e('subtitle')">{{ subTitle }}</div>
    <div :class="e('content')"><slot /></div>
    <div v-if="$slots.extra" :class="e('extra')"><slot name="extra" /></div>
  </div>
</template>

<script setup lang="ts">
import "./result.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { YdIcon } from "../../base/icon";
const { e } = useNamespace("yd-result");
defineOptions({ name: "YdResult" });
interface Props {
  status?: "success" | "error" | "warning" | "info" | "404" | "403" | "500";
  title?: string;
  subTitle?: string;
}
const props = withDefaults(defineProps<Props>(), { status: "info", title: "", subTitle: "" });
const statusColorMap: Record<string, string> = {
  success: "var(--yd-color-success)",
  error: "var(--yd-color-error)",
  warning: "var(--yd-color-warning)",
  info: "var(--yd-color-info)",
  "404": "var(--yd-color-muted-fg)",
  "403": "var(--yd-color-warning)",
  "500": "var(--yd-color-error)",
};
const statusColor = computed(() => statusColorMap[props.status]);
const resultClasses = computed(() => cn("yd-result", `yd-result--${props.status}`));
</script>
