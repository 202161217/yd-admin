<template>
  <div :class="classes">
    <!-- Like Button -->
    <YdAiActionButton
      v-if="showLike"
      icon="thumbsUp"
      :label="t('feedback.like')"
      :active="liked === true"
      :pressed="liked === true"
      :box-size="geometry.box"
      :icon-size="geometry.icon"
      @click="handleLike"
    />

    <!-- Dislike Button -->
    <YdAiActionButton
      v-if="showDislike"
      icon="thumbsDown"
      :label="t('feedback.dislike')"
      :active="liked === false"
      :pressed="liked === false"
      :controls="panelOpen ? feedbackPanelId : undefined"
      :expanded="showFeedbackForm ? showFeedback : undefined"
      :box-size="geometry.box"
      :icon-size="geometry.icon"
      @click="handleDislike"
    />

    <!-- Divider -->
    <span v-if="showDivider" :class="ns.e('divider')"></span>

    <!-- Copy Button -->
    <YdAiActionButton
      v-if="showCopy"
      :icon="copied ? 'check' : 'copy'"
      :label="copied ? t('feedback.copied') : t('feedback.copy')"
      :box-size="geometry.box"
      :icon-size="geometry.icon"
      @click="handleCopy"
    />

    <!-- Share Button -->
    <YdAiActionButton
      v-if="showShare"
      icon="share2"
      :label="t('feedback.share')"
      :box-size="geometry.box"
      :icon-size="geometry.icon"
      @click="handleShare"
    />

    <!-- Bookmark Button -->
    <YdAiActionButton
      v-if="showBookmark"
      icon="bookmark"
      :label="bookmarked ? t('feedback.unbookmark') : t('feedback.bookmark')"
      :active="bookmarked"
      :pressed="bookmarked"
      :box-size="geometry.box"
      :icon-size="geometry.icon"
      @click="handleBookmark"
    />

    <!-- Regenerate Button -->
    <YdAiActionButton
      v-if="showRegenerate"
      icon="refreshCw"
      :label="t('feedback.regenerate')"
      :box-size="geometry.box"
      :icon-size="geometry.icon"
      @click="handleRegenerate"
    />

    <!-- Feedback Popover -->
    <YdAiFeedbackPanel
      :open="panelOpen"
      :panel-id="feedbackPanelId"
      @submit="handleFeedbackSubmit"
    />
  </div>
</template>

<script setup lang="ts">
import "./feedback-buttons.css";
import { ref, computed, useId } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { useCopyAction } from "../../../composables/use-copy-action.js";
import YdAiActionButton from "../ai-action-button/ai-action-button.vue";
import YdAiFeedbackPanel from "../ai-feedback-panel/ai-feedback-panel.vue";
import type { ComponentSize } from "../../../types";
import type { Props } from "./types";

defineOptions({
  name: "YdFeedbackButtons",
});

const props = withDefaults(defineProps<Props>(), {
  liked: null,
  bookmarked: false,
  showLike: true,
  showDislike: true,
  showCopy: true,
  showShare: false,
  showBookmark: false,
  showRegenerate: false,
  showDivider: true,
  showFeedbackForm: false,
  content: "",
  size: undefined,
});

const emit = defineEmits<{
  /** 点赞 */
  like: [value: boolean | null];
  /** 点踩 */
  dislike: [];
  /** 复制 */
  copy: [content: string];
  /** 分享 */
  share: [];
  /** 收藏 */
  bookmark: [value: boolean];
  /** 重新生成 */
  regenerate: [];
  /** 提交反馈 */
  feedback: [text: string];
}>();

const { t } = useI18nSafe();
const ns = useNamespace("yd-feedback-buttons");
const { size: configSize } = useConfig();
const showFeedback = ref(false);
/**
 * 反馈面板的实际展开条件（与模板里 `YdAiFeedbackPanel` 的 `open` 同源）。
 * 点踩按钮的 `aria-controls` 必须跟它一致 —— 面板未渲染时挂 idref 是悬空引用。
 */
const panelOpen = computed(() => props.showFeedbackForm && showFeedback.value);

const resolvedSize = computed(() => props.size ?? configSize.value);
// 唯一 id：用于 aria-controls 将点踩按钮与反馈面板关联
const feedbackPanelId = `yd-fb-panel-${useId()}`;

/**
 * 档位 → 几何（R11-2 / P1-1）
 *
 * 收敛到 `YdAiActionButton` 前，这些尺寸由 `.yd-feedback-buttons--{size}` 的
 * CSS 规则给出，其中图标尺寸写的是 `svg { width/height }`（覆盖 icon.css 的
 * `100%`），故各档图标实际为 12/14/14/16。此处直接换算为 `iconSize`，
 * 渲染结果与改前逐像素一致。
 *
 * P1-1：取值从 px 数字改为**尺寸令牌**，与 `--yd-ai-control-*` /
 * `--yd-ai-icon-*` 阶梯对齐（原 light 档 26px / 28px 均非 4px 基数）。
 * ⚠️ 令牌是主题无关项，四档在 `mini` 上一度收敛——但 min 语义必须保留
 * 「比 small 更小」，故 mini 用 `--yd-ai-avatar-sm`(24) 而非 control-sm(28)。
 */
const SIZE_GEOMETRY: Record<ComponentSize, { box: string; icon: string }> = {
  mini: { box: "var(--yd-ai-avatar-sm)", icon: "14px" },
  small: { box: "var(--yd-ai-control-sm)", icon: "var(--yd-ai-icon-sm)" },
  medium: { box: "var(--yd-ai-control-sm)", icon: "var(--yd-ai-icon-sm)" },
  large: { box: "var(--yd-ai-control)", icon: "var(--yd-ai-icon)" },
};

const geometry = computed(() => SIZE_GEOMETRY[resolvedSize.value]);

const classes = computed(() =>
  cn("yd-feedback-buttons", `yd-feedback-buttons--${resolvedSize.value}`),
);

// 「已复制」反馈态与复制逻辑由共享组合式承担（R11-2）
const { copied, copy } = useCopyAction({
  onCopied: () => emit("copy", props.content),
});

function handleLike() {
  const newValue = props.liked === true ? null : true;
  emit("like", newValue);
}

function handleDislike() {
  emit("dislike");
  showFeedback.value = true;
}

function handleCopy() {
  void copy(props.content);
}

function handleShare() {
  emit("share");
}

function handleBookmark() {
  const newValue = !props.bookmarked;
  emit("bookmark", newValue);
}

function handleRegenerate() {
  emit("regenerate");
}

function handleFeedbackSubmit(text: string) {
  emit("feedback", text);
  showFeedback.value = false;
}
</script>
