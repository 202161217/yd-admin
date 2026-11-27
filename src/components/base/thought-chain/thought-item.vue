<template>
  <li :class="ns.e('item')">
    <div :class="ns.e('row')">
      <!-- 状态点此前只有 CSS class ⇒ 读屏完全拿不到状态；补 `role="img"` + 本地化文案 -->
      <span :class="cn(ns.e('dot'), ns.is(status))" role="img" :aria-label="statusLabel" />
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
    <ul v-if="childNodes.length" :class="ns.e('children')">
      <ThoughtItem v-for="c in childNodes" :key="c.id" :node="c" />
    </ul>
  </li>
</template>

<script setup lang="ts">
import "./thought-chain.css";
import { computed, ref } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import YdIcon from "../icon/icon.vue";
import type { ThoughtNode, ThoughtStatus } from "./types";

defineOptions({ name: "YdThoughtItem" });

const props = defineProps<{ node: ThoughtNode }>();

const ns = useNamespace("yd-thought-chain");
const { t } = useI18nSafe();
const open = ref(true);
const VALID_STATUS: readonly ThoughtStatus[] = ["pending", "running", "success", "error"];

/**
 * 越界 status 回落 `pending`。
 *
 * `ThoughtStatus` 只是编译期约束，JS 消费者与后端回填的节点可能带任意字符串；
 * 原样透传会让 `t(\`thoughtChain.status.${…}\`)` 缺键，把
 * `thoughtChain.status.weird` 这串原始 key 读给读屏（`t()` 缺键时返回 key 本身），
 * 同时生成 `is-weird` 这个 CSS 里不存在的修饰类。
 */
const status = computed<ThoughtStatus>(() => {
  const raw = props.node.status;
  return raw && VALID_STATUS.includes(raw) ? raw : "pending";
});
const statusLabel = computed(() => t(`thoughtChain.status.${status.value}` as never));

/**
 * 子节点递归归一：`v-for` 的 `:key="c.id"` 遇到 `null` 项直接抛
 * `Cannot read properties of null (reading 'id')`。`thought-chain.vue` 的
 * `items` computed 只清得掉**顶层**，而本组件是递归渲染的 —— 两层都必须过滤。
 * 无 null 时返回原引用，避免每层多一份浅拷贝。
 */
const childNodes = computed<ThoughtNode[]>(() => {
  const list = props.node.children;
  if (!Array.isArray(list)) return [];
  return list.some((c) => !c) ? list.filter(Boolean) : list;
});
</script>
