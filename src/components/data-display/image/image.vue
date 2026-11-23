<template>
  <div
    :class="imageClasses"
    v-bind="$attrs"
    role="img"
    :aria-label="alt || undefined"
    @click="handleClick"
  >
    <img
      :src="src"
      :alt="alt"
      :loading="props.loading ? 'lazy' : 'eager'"
      :class="e('img')"
      :style="imageStyle"
      ref="imageElRef"
      tabindex="-1"
      @error="handleError"
      @load="handleLoad"
    />
    <div v-if="!isImageLoaded && !hasError" :class="e('loading')">
      <YdSpin :size="24" />
    </div>
    <div v-if="hasError" :class="e('fallback')">
      <slot name="fallback">
        <YdIcon name="image-file" :size="32" />
      </slot>
    </div>
    <div v-if="preview" :class="e('preview-overlay')" aria-hidden="true">
      <YdIcon name="eye" size="16" />
    </div>
  </div>

  <!-- Preview Modal -->
  <Teleport to="body">
    <Transition name="yd-image-preview">
      <div
        v-if="showPreview"
        ref="previewRef"
        :class="e('preview')"
        role="dialog"
        aria-modal="true"
        :aria-label="t('image.preview')"
        @click="closePreview"
        @keydown="onPreviewKeydown"
      >
        <button
          type="button"
          :class="e('preview-close')"
          :aria-label="t('image.closePreview')"
          @click="closePreview"
        >
          <YdIcon name="close" size="16" />
        </button>
        <button
          type="button"
          v-if="previewGroup.length > 1"
          :class="[e('preview-nav'), e('preview-nav--prev')]"
          :aria-label="t('image.previous')"
          @click.stop="prevImage"
        >
          <YdIcon name="arrowLeft" size="24" />
        </button>
        <img :src="currentPreviewSrc" :class="e('preview-img')" @click.stop />
        <button
          type="button"
          v-if="previewGroup.length > 1"
          :class="[e('preview-nav'), e('preview-nav--next')]"
          :aria-label="t('image.next')"
          @click.stop="nextImage"
        >
          <YdIcon name="arrowRight" size="24" />
        </button>
        <div v-if="previewGroup.length > 1" :class="e('preview-counter')">
          {{ currentIndex + 1 }} / {{ previewGroup.length }}
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import "./image.css";
import { computed, inject, nextTick, ref, type Ref } from "vue";
import { cn } from "../../../utils/core";
import YdSpin from "../../feedback/spin/spin.vue";
import YdIcon from "../../base/icon/icon.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useFocusTrap } from "../../../composables/use-focus-trap";
import { useBodyScrollLock } from "../../../composables/use-body-scroll-lock";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import {
  IMAGE_PREVIEW_GROUP_KEY,
  IMAGE_PREVIEW_INDEX_KEY,
} from "../../../constants/injection-keys";
const { e } = useNamespace("yd-image");
const { t } = useI18nSafe();

/**
 * `inheritAttrs: false` + 根 div 显式 `v-bind="$attrs"`。
 * ⚠️ 模板有两个根（主 div + `<Teleport>`），Vue 会判定为 fragment 并**丢弃**全部
 * 非 props 属性，只留一条 `Extraneous non-props attributes` 开发警告 ——
 * `<YdImage class="w-32 h-32">` 的尺寸类、`data-testid` 全部静默失效。
 */
defineOptions({ name: "YdImage", inheritAttrs: false });

interface Props {
  src?: string;
  alt?: string;
  width?: string | number;
  height?: string | number;
  fit?: "contain" | "cover" | "fill" | "none" | "scale-down";
  rounded?: boolean;
  preview?: boolean;
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  src: "",
  alt: "",
  width: "",
  height: "",
  fit: "cover",
  rounded: false,
  preview: true,
  loading: false,
});

interface Emits {
  (e: "click", event: MouseEvent): void;
  (e: "load", event: Event): void;
  (e: "error", event: Event): void;
}

const emit = defineEmits<Emits>();
const isImageLoaded = ref(false);
const hasError = ref(false);
const showPreview = ref(false);
// 关闭预览后焦点归还目标（<img> 默认不可聚焦，加 tabindex）
const imageElRef = ref<HTMLElement | null>(null);

// Preview group support（注入值是 computed，缺省给常量 ref）
const previewGroupRef = inject<Ref<string[]>>(IMAGE_PREVIEW_GROUP_KEY, ref([]));
const previewGroup = computed(() => previewGroupRef.value);
const currentIndex = inject<Ref<number>>(IMAGE_PREVIEW_INDEX_KEY, ref(0));
const currentPreviewSrc = computed(() => previewGroup.value[currentIndex.value] || props.src);

const imageClasses = computed(() =>
  cn(
    "yd-image",
    `yd-image--fit-${props.fit}`,
    props.rounded && "yd-image--rounded",
    props.preview && "yd-image--preview",
  ),
);
const imageStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.width) style.width = typeof props.width === "number" ? `${props.width}px` : props.width;
  if (props.height)
    style.height = typeof props.height === "number" ? `${props.height}px` : props.height;
  style.objectFit = props.fit;
  return style;
});

function handleClick(event: MouseEvent) {
  emit("click", event);
  if (props.preview && !hasError.value) {
    if (previewGroup.value.length > 0) {
      const idx = previewGroup.value.indexOf(props.src);
      if (idx > -1 && currentIndex) currentIndex.value = idx;
      openPreview();
    } else {
      openPreview();
    }
  }
}

// a11y：预览是全屏 aria-modal 对话框，必须真的圈闭焦点并锁背景滚动
// （与 attachment-preview.vue / modal.vue 同一模式），否则键盘用户 Tab 会落到遮罩后面。
const previewRef = ref<HTMLElement | null>(null);
const { handleTabKey, focusFirst } = useFocusTrap(previewRef);
useBodyScrollLock(computed(() => showPreview.value));

async function openPreview() {
  showPreview.value = true;
  // 浮层是 Teleport 出去的，等它真正进 DOM 后才找得到可聚焦元素
  await nextTick();
  focusFirst();
}

function closePreview() {
  showPreview.value = false;
  // WAI-ARIA dialog pattern：关闭后焦点归还给打开它的元素
  imageElRef.value?.focus();
}

/** 浮层内键盘处理：Escape 关闭 + Tab 圈闭 */
function onPreviewKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" || e.key === "Esc") closePreview();
  handleTabKey(e);
}

function prevImage() {
  if (currentIndex)
    currentIndex.value =
      (currentIndex.value - 1 + previewGroup.value.length) % previewGroup.value.length;
}
function nextImage() {
  if (currentIndex) currentIndex.value = (currentIndex.value + 1) % previewGroup.value.length;
}

function handleError(event: Event) {
  hasError.value = true;
  isImageLoaded.value = true;
  emit("error", event);
}
function handleLoad(event: Event) {
  isImageLoaded.value = true;
  emit("load", event);
}
</script>
