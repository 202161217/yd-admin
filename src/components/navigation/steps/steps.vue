<template>
  <YdStepper :items="items" :current="current" :direction="direction" :size="size" />
</template>

<script setup lang="ts">
import YdStepper from "../stepper/stepper.vue";
import type { ComponentSize } from "../../../types";

defineOptions({ name: "YdSteps" });

interface StepItem {
  title: string;
  description?: string;
  status?: "wait" | "process" | "finish" | "error";
}

interface Props {
  items?: StepItem[];
  current?: number;
  direction?: "horizontal" | "vertical";
  size?: ComponentSize;
}

defineProps<Props>();
</script>
