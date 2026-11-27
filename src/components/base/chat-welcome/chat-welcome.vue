<template>
  <div :class="ns.b()">
    <!-- 品牌图标 -->
    <div v-if="icon" :class="ns.e('icon')" aria-hidden="true">
      <YdIcon :name="icon" :size="56" />
    </div>

    <h2 :class="ns.e('title')">{{ title || t("chatWelcome.title") }}</h2>
    <p v-if="description !== null" :class="ns.e('desc')">
      {{ description || t("chatWelcome.description") }}
    </p>

    <!-- 建议问题：消费 YdPrompts（独立提示集组件），list 语义由其提供 -->
    <YdPrompts
      v-if="resolvedSuggestions.length"
      :items="promptItems"
      :label="t('chatWelcome.suggestionsLabel')"
      :disabled="suggestionDisabled"
      @select="handleSelect"
    />
  </div>
</template>

<script setup lang="ts">
import "./chat-welcome.css";
import { computed } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { tArray } from "../../../locales/index.js";
import YdIcon from "../icon/icon.vue";
import YdPrompts from "../prompts/prompts.vue";
import type { PromptItem } from "../prompts/types";
import type { ChatWelcomeProps } from "./types";

defineOptions({
  name: "YdChatWelcome",
});

const props = withDefaults(defineProps<ChatWelcomeProps>(), {
  icon: "sparkles",
  title: "",
  description: "",
  // ⚠️ `suggestions` **故意不给默认值**：必须能区分「未传」与「传了空数组」——
  //    未传 → 取语言包缺省建议；传 `[]` → 锁定为「不展示建议」。
  //    若给 `() => []` 作默认值，这两种情况会坍缩成同一种，契约无法实现。
  suggestionIcon: undefined,
  suggestionDisabled: false,
});

const emit = defineEmits<{
  (e: "select", text: string): void;
}>();

const ns = useNamespace("yd-chat-welcome");
const { t } = useI18nSafe();

// 建议项缺省取语言包；显式传入（含空数组）时完全以 props 为准
// （空数组表示不展示建议，与缺省语言包区分）
// ⚠️ `chatWelcome.suggestions` 是**数组型**语言项，不能走 t()（t() 返回 string，
//    对数组会回落成 key 原文）—— 用 tArray() 直接取原始数组。
// ⚠️ 判据必须是 `!== undefined` 而不是 `length > 0`：后者无法区分「未传」与「传了 []」，
//    会让「传 [] 锁定为空」这条契约失效（实测会让既有测试变红）。
const resolvedSuggestions = computed(() => {
  // `!== undefined` 仍是对外契约（区分「未传」与「传了 []」），但 `null` 不是合法输入：
  // `withDefaults` 只兜 `undefined`，`:suggestions="null"` 会原样进来，
  // 下游 `.map` 抛 TypeError —— 按「不展示建议」处理。
  if (props.suggestions === null) return [];
  if (props.suggestions !== undefined) return props.suggestions;
  return tArray("chatWelcome.suggestions");
});

const promptItems = computed<PromptItem[]>(() =>
  resolvedSuggestions.value.map((text) => ({
    text,
    value: text,
    icon: props.suggestionIcon,
  })),
);

function handleSelect(item: PromptItem) {
  emit("select", item.value ?? item.text);
}
</script>
