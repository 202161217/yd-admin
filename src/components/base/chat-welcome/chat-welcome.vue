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

    <!-- 建议问题卡片：以 list 语义分组，读屏可按「建议问题」定位并得知条数 -->
    <div
      v-if="resolvedSuggestions.length"
      :class="ns.e('suggestions')"
      role="list"
      :aria-label="t('chatWelcome.suggestionsLabel')"
    >
      <YdButton
        v-for="(suggestion, index) in resolvedSuggestions"
        :key="index"
        role="listitem"
        variant="outline"
        :icon="suggestionIcon"
        :disabled="suggestionDisabled"
        @click="handleSelect(suggestion)"
      >
        {{ suggestion }}
      </YdButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./chat-welcome.css";
import { computed } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdButton from "../button/button.vue";
import YdIcon from "../icon/icon.vue";
import type { ChatWelcomeProps } from "./types";

defineOptions({
  name: "YdChatWelcome",
});

const props = withDefaults(defineProps<ChatWelcomeProps>(), {
  icon: "sparkles",
  title: "",
  description: "",
  suggestions: () => [],
  suggestionIcon: undefined,
  suggestionDisabled: false,
});

const emit = defineEmits<{
  (e: "select", text: string): void;
}>();

const ns = useNamespace("yd-chat-welcome");
const { t } = useI18nSafe();

// 建议项缺省取语言包；显式传入（或为空数组锁定为空）时优先使用 props
// （空数组表示不展示建议，与缺省语言包区分）
const resolvedSuggestions = computed(() => {
  if (props.suggestions.length > 0) return props.suggestions;
  const items = t("chatWelcome.suggestions") as unknown;
  return Array.isArray(items) ? (items as string[]) : [];
});

function handleSelect(text: string) {
  emit("select", text);
}
</script>
