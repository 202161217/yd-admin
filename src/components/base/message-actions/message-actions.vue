<template>
  <div :class="classes">
    <!-- 复制 -->
    <YdAiActionButton
      v-if="showCopy"
      :icon="copied ? 'check' : 'copy'"
      :label="copied ? t('messageActions.copied') : t('messageActions.copy')"
      :box-size="GEOMETRY.box"
      :icon-size="GEOMETRY.icon"
      :radius="GEOMETRY.radius"
      @click="handleCopy"
    />

    <!-- 重新生成 -->
    <YdAiActionButton
      v-if="showRegenerate"
      icon="refresh"
      :label="t('messageActions.regenerate')"
      :box-size="GEOMETRY.box"
      :icon-size="GEOMETRY.icon"
      :radius="GEOMETRY.radius"
      @click="emit('regenerate')"
    />

    <!-- 编辑 -->
    <YdAiActionButton
      v-if="showEdit"
      icon="edit"
      :label="t('messageActions.edit')"
      :box-size="GEOMETRY.box"
      :icon-size="GEOMETRY.icon"
      :radius="GEOMETRY.radius"
      @click="emit('edit')"
    />

    <!-- 反馈入口（R11-2 新增，默认关闭） -->
    <YdAiActionButton
      v-if="showFeedback"
      icon="thumbsUp"
      :label="t('feedback.like')"
      :active="liked === true"
      :pressed="liked === true"
      :box-size="GEOMETRY.box"
      :icon-size="GEOMETRY.icon"
      :radius="GEOMETRY.radius"
      @click="handleLike"
    />
    <!-- 面板根是 `<div v-if="open" :id="panelId">`，收起时该 id 不在 DOM 里 ——
         `aria-controls` 必须跟着一起撤销，否则是指向不存在控件的悬空引用。 -->
    <YdAiActionButton
      v-if="showFeedback"
      icon="thumbsDown"
      :label="t('feedback.dislike')"
      :active="liked === false"
      :pressed="liked === false"
      :controls="showFeedbackPanel ? feedbackPanelId : undefined"
      :expanded="showFeedbackPanel"
      :box-size="GEOMETRY.box"
      :icon-size="GEOMETRY.icon"
      :radius="GEOMETRY.radius"
      @click="handleDislike"
    />

    <!-- 反馈浮层 -->
    <YdAiFeedbackPanel
      v-if="showFeedback"
      :open="showFeedbackPanel"
      :panel-id="feedbackPanelId"
      @submit="handleFeedbackSubmit"
    />

    <!-- 版本切换器（R15）：仅多版本时出现。`< 2/3 >`
         放在操作区**末尾**而不是最前——复制/重新生成是高频动作，
         版本切换只在「重新生成过」之后才存在，不该抢占前几位。 -->
    <div
      v-if="resolvedVersionCount > 1"
      :class="VERSION_CLASSES.root"
      role="group"
      :aria-label="
        t('messageActions.versions', {
          current: resolvedVersionIndex + 1,
          total: resolvedVersionCount,
        })
      "
    >
      <YdAiActionButton
        icon="chevron-left"
        :label="t('messageActions.previousVersion')"
        :box-size="GEOMETRY.box"
        :icon-size="GEOMETRY.icon"
        :radius="GEOMETRY.radius"
        :disabled="versionsDisabled || resolvedVersionIndex <= 0"
        @click="emit('version-change', resolvedVersionIndex - 1)"
      />
      <span :class="VERSION_CLASSES.label" aria-live="polite">
        {{ resolvedVersionIndex + 1 }}/{{ resolvedVersionCount }}
      </span>
      <YdAiActionButton
        icon="chevron-right"
        :label="t('messageActions.nextVersion')"
        :box-size="GEOMETRY.box"
        :icon-size="GEOMETRY.icon"
        :radius="GEOMETRY.radius"
        :disabled="versionsDisabled || resolvedVersionIndex >= resolvedVersionCount - 1"
        @click="emit('version-change', resolvedVersionIndex + 1)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import "./message-actions.css";
import { computed, ref, useId } from "vue";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useCopyAction } from "../../../composables/use-copy-action.js";
import YdAiActionButton from "../ai-action-button/ai-action-button.vue";
import YdAiFeedbackPanel from "../ai-feedback-panel/ai-feedback-panel.vue";
import type { MessageActionsProps } from "./types";

defineOptions({
  name: "YdMessageActions",
});

const props = withDefaults(defineProps<MessageActionsProps>(), {
  content: "",
  showCopy: true,
  showRegenerate: true,
  showEdit: false,
  showFeedback: false,
  liked: null,
  versionCount: 1,
  versionIndex: 0,
  versionsDisabled: false,
});

const emit = defineEmits<{
  /** 复制 */
  copy: [content: string];
  /** 重新生成 */
  regenerate: [];
  /** 编辑 */
  edit: [];
  /** 点赞（`null` 表示取消） */
  like: [value: boolean | null];
  /** 点踩 */
  dislike: [];
  /** 提交反馈 */
  feedback: [text: string];
  /** 切换版本（R15）：参数是**目标**下标，越界由父级夹取 */
  "version-change": [index: number];
}>();

const { t } = useI18nSafe();

/**
 * 几何常量（R11-2 / P1-1）
 *
 * 与 `YdFeedbackButtons` **同语义同几何**：均取
 * `--yd-ai-control`(32px) 盒 + `--yd-ai-icon`(16px) 图标 + `--yd-ai-radius-sm` 圆角
 * （对应反馈按钮组的 `large` 档）。
 *
 * ⚠️ P1-1 前此处是裸数字 `32` / `16`，而 feedback-buttons 走档位表——
 * 两边各写一份、靠注释互相提醒，漂移无人拦。现统一为尺寸令牌，
 * 「同语义按钮盒尺寸唯一」由令牌层保证，而不是靠文档约定。
 */
const GEOMETRY = {
  box: "var(--yd-ai-control)",
  icon: "var(--yd-ai-icon)",
  radius: "var(--yd-ai-radius-sm)",
} as const;

const classes = "yd-message-actions";

/** 版本切换器（R15）的元素类名 */
const VERSION_CLASSES = {
  root: "yd-message-actions__versions",
  label: "yd-message-actions__version-label",
} as const;

/**
 * 版本下标收敛（R15）：越界 / `NaN` 一律夹取。
 * 否则 UI 会出现 `3/2`、`0/2` 这类读不通的计数，上一版 / 下一版按钮的禁用态也会错。
 *
 * ⚠️ `versionCount` 本身也必须归一：`Math.max(Infinity - 1, 0)` 是 `Infinity`，
 * 于是标签直接渲染 **`1/Infinity`**、且"下一版"永远可点（条件 `index >= Infinity - 1` 恒假）。
 * `NaN` 只影响内部上限（被 `Math.min` 传导后落到 0），看起来像"只有一版" —— 同样是错的。
 */
const resolvedVersionCount = computed(() => {
  const v = props.versionCount;
  return typeof v === "number" && Number.isFinite(v) ? Math.max(Math.trunc(v), 1) : 1;
});

const resolvedVersionIndex = computed(() => {
  const max = resolvedVersionCount.value - 1;
  const raw = Number.isFinite(props.versionIndex) ? Math.trunc(props.versionIndex) : 0;
  return Math.min(Math.max(raw, 0), max);
});

const showFeedbackPanel = ref(false);
const feedbackPanelId = `yd-ma-panel-${useId()}`;

const { copied, copy } = useCopyAction({
  onCopied: () => emit("copy", props.content),
});

function handleCopy() {
  void copy(props.content);
}

function handleLike() {
  emit("like", props.liked === true ? null : true);
}

function handleDislike() {
  emit("dislike");
  showFeedbackPanel.value = true;
}

function handleFeedbackSubmit(text: string) {
  emit("feedback", text);
  showFeedbackPanel.value = false;
}
</script>
