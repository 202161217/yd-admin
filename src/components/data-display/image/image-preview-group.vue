<template>
  <div :class="cn('yd-image-preview-group')">
    <slot />
  </div>
</template>

<script setup lang="ts">
import "./image-preview-group.css";
import { provide, ref } from "vue";
import { cn } from "../../../utils/core";
import {
  IMAGE_PREVIEW_GROUP_KEY,
  IMAGE_PREVIEW_INDEX_KEY,
} from "../../../constants/injection-keys";

defineOptions({ name: "YdImagePreviewGroup" });

interface Props {
  images?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  images: () => [],
});

const currentIndex = ref(0);
provide(IMAGE_PREVIEW_GROUP_KEY, props.images);
provide(IMAGE_PREVIEW_INDEX_KEY, currentIndex);
</script>
