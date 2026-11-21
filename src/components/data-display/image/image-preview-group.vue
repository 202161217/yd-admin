<template>
  <div :class="cn('yd-image-preview-group')">
    <slot />
  </div>
</template>

<script setup lang="ts">
import "./image-preview-group.css";
import { computed, provide, ref } from "vue";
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
// computed 而非静态快照：父组件整体替换 images 数组后预览组同步更新
provide(
  IMAGE_PREVIEW_GROUP_KEY,
  computed(() => props.images),
);
provide(IMAGE_PREVIEW_INDEX_KEY, currentIndex);
</script>
