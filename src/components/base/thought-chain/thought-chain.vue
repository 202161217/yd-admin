<template>
  <div :class="classes">
    <div v-if="title" :class="ns.e('title')">{{ title }}</div>
    <ul :class="ns.e('list')">
      <ThoughtItem v-for="node in items" :key="node.id" :node="node" />
    </ul>
  </div>
</template>

<script setup lang="ts">
import "./thought-chain.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import ThoughtItem from "./thought-item.vue";
import type { ThoughtChainProps } from "./types";

defineOptions({
  name: "YdThoughtChain",
});

const props = withDefaults(defineProps<ThoughtChainProps>(), { items: () => [] });

const ns = useNamespace("yd-thought-chain");
const classes = computed(() => cn("yd-thought-chain"));
</script>
