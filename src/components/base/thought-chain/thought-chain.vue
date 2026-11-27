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
import type { ThoughtChainProps, ThoughtNode } from "./types";

defineOptions({
  name: "YdThoughtChain",
});

const props = withDefaults(defineProps<ThoughtChainProps>(), { items: () => [] });

const ns = useNamespace("yd-thought-chain");
const classes = computed(() => cn("yd-thought-chain"));

/**
 * 归一 `items`（与 `context-menu` / `timeline` 等同一形态）。
 *
 * `withDefaults` 只兜 `undefined`：消费者传 `:items="null"`（接口字段为 null 是常态）
 * 时 `null` 原样进来，`v-for` 在它上面抛 TypeError；数组项也可能为 `null`
 * （后端稀疏结果 / `any` 化的接口层），模板读 `node.id` 同样抛错。
 * 两者症状一致：整个思考链白屏，除一条 `Unhandled error` 外无任何提示。
 */
const items = computed<ThoughtNode[]>(() => {
  const list = Array.isArray(props.items) ? props.items : [];
  return list.some((node) => !node) ? list.filter(Boolean) : list;
});
</script>
