<template>
  <div :class="skeletonClasses">
    <template v-if="loading">
      <template v-if="avatar">
        <div
          :class="e('avatar')"
          :style="{
            width:
              typeof avatar === 'number'
                ? `${avatar}px`
                : typeof avatar === 'string'
                  ? avatar
                  : undefined,
            height:
              typeof avatar === 'number'
                ? `${avatar}px`
                : typeof avatar === 'string'
                  ? avatar
                  : undefined,
          }"
        />
      </template>
      <div :class="e('content')">
        <template v-if="title">
          <div
            :class="[e('title'), e('title--animated')]"
            :style="{ width: titleWidth, height: titleHeight }"
          />
        </template>
        <div
          v-for="i in rows"
          :key="i"
          :class="[e('row'), e('row--animated')]"
          :style="{ width: i === rows && lastRowWidth !== '100%' ? lastRowWidth : undefined }"
        />
      </div>
    </template>
    <slot v-else />
  </div>
</template>

<script setup lang="ts">
import "./skeleton.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-skeleton");

defineOptions({ name: "YdSkeleton" });

interface Props {
  loading?: boolean;
  avatar?: boolean | number | string;
  title?: boolean;
  titleWidth?: string;
  titleHeight?: string;
  rows?: number;
  lastRowWidth?: string;
  animated?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  loading: true,
  avatar: false,
  title: true,
  titleWidth: "40%",
  titleHeight: "20px",
  rows: 3,
  lastRowWidth: "60%",
  animated: true,
});

const skeletonClasses = computed(() =>
  cn("yd-skeleton", props.animated && "yd-skeleton--animated"),
);
</script>
