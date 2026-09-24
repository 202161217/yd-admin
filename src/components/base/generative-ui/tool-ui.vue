<template>
  <div :class="classes">
    <div :class="ns.e('head')" @click="open = !open">
      <YdIcon name="tool" :size="16" :class="ns.e('icon')" />
      <span :class="ns.e('name')">{{ call.name }}</span>
      <span :class="cn(ns.e('status'), ns.is(call.status || 'running'))">
        {{ call.status || "running" }}
      </span>
      <YdIcon :name="open ? 'chevron-up' : 'chevron-down'" :size="14" />
    </div>

    <div v-if="open" :class="ns.e('body')">
      <component :is="renderNode" v-if="renderer" />
      <pre v-else :class="ns.e('raw')">{{ rawArgs }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./tool-ui.css";
import { computed, ref } from "vue";
import { cn } from "../../../utils";
import { useNamespace } from "../../../composables/use-namespace";
import YdIcon from "../icon/icon.vue";
import { getToolRenderer } from "./register-tool";
import type { ToolUiProps } from "./types";

defineOptions({
  name: "YdToolUi",
});

const props = withDefaults(defineProps<ToolUiProps>(), { defaultExpanded: false });

const ns = useNamespace("yd-tool-ui");
const open = ref(props.defaultExpanded);

const renderer = computed(() => getToolRenderer(props.call.name));
const rawArgs = computed(() =>
  typeof props.call.arguments === "string"
    ? props.call.arguments
    : JSON.stringify(props.call.arguments ?? {}, null, 2),
);

const renderNode = () => renderer.value?.(props.call, { call: props.call });

const classes = computed(() => cn("yd-tool-ui"));
</script>
