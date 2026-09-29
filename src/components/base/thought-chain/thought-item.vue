<template>
  <li :class="ns.e('item')">
    <div :class="ns.e('row')">
      <span :class="cn(ns.e('dot'), ns.is(status))" />
      <YdIcon
        v-if="node.icon"
        :class="ns.e('icon')"
        :name="node.icon"
        :size="14"
        aria-hidden="true"
      />
      <span :class="ns.e('label')">{{ node.title }}</span>
      <button
        v-if="node.description"
        type="button"
        :class="ns.e('toggle')"
        :aria-label="open ? t('thoughtChain.collapse') : t('thoughtChain.expand')"
        :aria-expanded="open"
        @click="open = !open"
      >
        <YdIcon :name="open ? 'chevron-up' : 'chevron-down'" :size="14" />
      </button>
    </div>
    <div v-if="node.description && open" :class="ns.e('desc')">{{ node.description }}</div>
    <ul v-if="node.children?.length" :class="ns.e('children')">
      <ThoughtItem v-for="c in node.children" :key="c.id" :node="c" />
    </ul>
  </li>
</template>

<script setup lang="ts">
import "./thought-chain.css";
import { computed, ref } from "vue";
import { cn } from "../../../utils";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import YdIcon from "../icon/icon.vue";
import type { ThoughtNode, ThoughtStatus } from "./types";

const props = defineProps<{ node: ThoughtNode }>();

const ns = useNamespace("yd-thought-chain");
const { t } = useI18nSafe();
const open = ref(true);
const status = computed<ThoughtStatus>(() => props.node.status ?? "pending");
</script>
