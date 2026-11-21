<template>
  <div :class="imageClasses" role="img" :aria-label="alt || undefined" @click="handleClick">
    <img
      :src="src"
      :alt="alt"
      :loading="props.loading ? 'lazy' : 'eager'"
      :class="e('img')"
      :style="imageStyle"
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
      <div v-if="showPreview" :class="e('preview')" @click="showPreview = false">
        <button
          :class="e('preview-close')"
          :aria-label="t('image.closePreview')"
          @click="showPreview = false"
        >
          <YdIcon name="close" size="16" />
        </button>
        <button
          v-if="previewGroup.length > 1"
          :class="[e('preview-nav'), e('preview-nav--prev')]"
          :aria-label="t('image.previous')"
          @click.stop="prevImage"
        >
          <YdIcon name="arrowLeft" size="24" />
        </button>
        <img :src="currentPreviewSrc" :class="e('preview-img')" @click.stop />
        <button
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
import { computed, inject, ref, type Ref } from "vue";
import { cn } from "../../../utils/core";
import YdSpin from "../../feedback/spin/spin.vue";
import YdIcon from "../../base/icon/icon.vue";
import { useNamespace } from "../../../composables/use-namespace";
import {
  IMAGE_PREVIEW_GROUP_KEY,
  IMAGE_PREVIEW_INDEX_KEY,
} from "../../../constants/injection-keys";
import { t } from "../../../locales";
const { e } = useNamespace("yd-image");

defineOptions({ name: "YdImage" });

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
      showPreview.value = true;
    } else {
      showPreview.value = true;
    }
  }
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
