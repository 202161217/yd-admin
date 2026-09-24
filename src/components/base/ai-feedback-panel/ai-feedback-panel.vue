<template>
  <div v-if="open" :id="panelId" :class="ns.b()" role="dialog" :aria-label="t('feedback.label')">
    <textarea
      v-model="text"
      :class="ns.e('textarea')"
      :placeholder="t('feedback.placeholder')"
      :aria-label="t('feedback.label')"
      :rows="rows"
    ></textarea>
    <button type="button" :class="ns.e('submit-btn')" @click="handleSubmit">
      {{ t("feedback.submit") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import "./ai-feedback-panel.css";
import { ref, watch } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import type { AiFeedbackPanelProps } from "./types";

/**
 * 库内部共享基件：反馈浮层（R11-2）
 *
 * 不导出给外部使用。`open` 为受控值；提交非空文本后 emit `submit` 并
 * 自行清空草稿。**收起由父级控制 `open`**（浮层自身不持有展开状态，
 * 以便与触发按钮的 `aria-expanded` 保持同源）。
 */
defineOptions({
  name: "YdAiFeedbackPanel",
});

const props = withDefaults(defineProps<AiFeedbackPanelProps>(), {
  open: false,
  panelId: undefined,
  rows: 3,
});

const emit = defineEmits<{
  submit: [text: string];
}>();

const ns = useNamespace("yd-ai-feedback-panel");
const { t } = useI18nSafe();
const text = ref("");

// 收起后丢弃草稿，避免下次展开残留上次未提交的内容
watch(
  () => props.open,
  (open) => {
    if (!open) text.value = "";
  },
);

function handleSubmit(): void {
  const value = text.value.trim();
  if (!value) return;
  emit("submit", value);
  text.value = "";
}
</script>
