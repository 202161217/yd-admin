<template>
  <!--
    ⚠️ 本组件是「受控渲染 AI 产出 UI」的容器：读屏用户最需要知道「这块是 AI 生成的」。
    此前 aria 属性数为 **0**（2026-10-19 多维审计列为 P0 a11y 缺陷），故补 `role="group"`
    + 本地化 `aria-label`。
  -->
  <div :class="classes" role="group" :aria-label="t('generativeUi.regionLabel')">
    <YdToolUi
      v-for="call in calls"
      :key="call.id || call.name"
      :call="call"
      :default-expanded="defaultExpanded"
    />
  </div>
</template>

<script setup lang="ts">
import "./generative-ui.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useI18nSafe } from "../../../composables/use-i18n";
import YdToolUi from "./tool-ui.vue";
import type { GenerativeUiProps } from "./types";

defineOptions({
  name: "YdGenerativeUi",
});

const { t } = useI18nSafe();

const props = withDefaults(defineProps<GenerativeUiProps>(), {
  calls: () => [],
  defaultExpanded: true,
});

const classes = computed(() => cn("yd-generative-ui"));
</script>
