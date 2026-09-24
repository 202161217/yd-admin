<template>
  <div :class="classes">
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
import { cn } from "../../../utils";
import YdToolUi from "./tool-ui.vue";
import type { GenerativeUiProps } from "./types";

defineOptions({
  name: "YdGenerativeUi",
});

const props = withDefaults(defineProps<GenerativeUiProps>(), {
  calls: () => [],
  defaultExpanded: true,
});

const classes = computed(() => cn("yd-generative-ui"));
</script>
