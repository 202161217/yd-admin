<template>
  <div :class="classes">
    <button
      type="button"
      :class="ns.e('head')"
      :aria-expanded="open"
      :aria-controls="bodyId"
      @click="open = !open"
    >
      <YdIcon name="tool" :size="16" :class="ns.e('icon')" />
      <span :class="ns.e('name')">{{ call.name }}</span>
      <span :class="cn(ns.e('status'), ns.is(resolvedStatus))">
        {{ statusLabel }}
      </span>
      <YdIcon :name="open ? 'chevron-up' : 'chevron-down'" :size="14" />
    </button>

    <div v-if="open" :id="bodyId" :class="ns.e('body')">
      <component :is="renderNode" v-if="renderer" />
      <pre v-else :class="ns.e('raw')">{{ rawArgs }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./tool-ui.css";
import { computed, ref } from "vue";
import { cn, generateId } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import { getToolRenderer } from "./register-tool";
import type { ToolUiProps } from "./types";

defineOptions({
  name: "YdToolUi",
});

const props = withDefaults(defineProps<ToolUiProps>(), { defaultExpanded: false });

const ns = useNamespace("yd-tool-ui");
const { t } = useI18nSafe();
const open = ref(props.defaultExpanded);

const resolvedStatus = computed(() => props.call.status || "running");
/** 状态文案走 toolCall.* 语言键（枚举值与 AiToolCallStatus 同源）；缺键时回落原值 */
const statusLabel = computed(
  () => t(`toolCall.${resolvedStatus.value}` as never) || resolvedStatus.value,
);

/** 折叠头与内容区的 a11y 关联（`aria-controls` 指向内容容器） */
const bodyId = generateId("yd-tool-ui-body");

const renderer = computed(() => getToolRenderer(props.call.name));
const rawArgs = computed(() =>
  typeof props.call.arguments === "string"
    ? props.call.arguments
    : JSON.stringify(props.call.arguments ?? {}, null, 2),
);

const renderNode = () => renderer.value?.(props.call, { call: props.call });

const classes = computed(() => cn("yd-tool-ui"));
</script>
