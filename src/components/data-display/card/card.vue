<template>
  <div :class="cardClasses" v-bind="$attrs">
    <div v-if="$slots.header || title" :class="e('header')">
      <slot name="header">
        <h3 :class="e('title')">{{ title }}</h3>
      </slot>
    </div>

    <div :class="e('body')">
      <slot />
    </div>

    <div v-if="$slots.footer" :class="e('footer')">
      <slot name="footer" />
    </div>
  </div>
</template>

<script setup lang="ts">
import "./card.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-card");

defineOptions({
  name: "YdCard",
  inheritAttrs: false,
});

interface Props {
  title?: string;
  bordered?: boolean;
  shadow?: "always" | "hover" | "never";
  padding?: "mini" | "small" | "medium" | "large" | "none";
}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  bordered: true,
  shadow: "never",
  padding: "medium",
});

const cardClasses = computed(() =>
  cn(
    "yd-card",
    props.bordered && "yd-card--bordered",
    props.shadow === "always" && "yd-card--shadow",
    props.shadow === "hover" && "yd-card--shadow-hover",
    `yd-card--padding-${props.padding}`,
  ),
);
</script>
