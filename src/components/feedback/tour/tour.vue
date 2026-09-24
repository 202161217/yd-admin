<template>
  <Teleport to="body" :disabled="!teleportEnabled">
    <div v-if="visible && step" :class="b()">
      <div :class="e('mask')" @click.self="close" />
      <!-- 高亮框 -->
      <div v-if="targetRect" :class="e('highlight')" :style="highlightStyle" />
      <!-- 面板 -->
      <div :class="e('panel')" :style="panelStyle">
        <div :class="e('panel-header')">
          <span :class="e('panel-title')">{{ step.title }}</span>
          <button :class="e('panel-close')" :aria-label="t('modal.close')" @click="close">×</button>
        </div>
        <div v-if="step.description" :class="e('panel-description')">
          {{ step.description }}
        </div>
        <div :class="e('panel-footer')">
          <span :class="e('panel-indicator')"> {{ current + 1 }} / {{ steps.length }} </span>
          <span :class="e('panel-actions')">
            <button v-if="current > 0" :class="e('panel-btn')" @click="prev">
              {{ t("tour.prev") }}
            </button>
            <button :class="[e('panel-btn'), e('panel-btn--primary')]" @click="next">
              {{ current === steps.length - 1 ? t("tour.finish") : t("tour.next") }}
            </button>
          </span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import "./tour.css";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales/index.js";
import type { TourEmits, TourProps } from "./types";

defineOptions({
  name: "YdTour",
});

interface Props extends TourProps {}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  steps: () => [],
  startCurrent: 0,
});

const emit = defineEmits<TourEmits>();

const { b, e } = useNamespace("yd-tour");

const visible = ref(props.modelValue);
const current = ref(props.startCurrent);
const teleportEnabled = ref(true);
const targetRect = ref<{
  top: number;
  left: number;
  bottom: number;
  width: number;
  height: number;
} | null>(null);

const step = computed(() => props.steps[current.value]);

function syncFromProps() {
  visible.value = props.modelValue;
  if (props.modelValue) current.value = props.startCurrent;
}

function measure() {
  const selector = step.value?.target;
  if (!selector) {
    targetRect.value = null;
    return;
  }
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) {
    targetRect.value = null;
    return;
  }
  const r = el.getBoundingClientRect();
  targetRect.value = {
    top: r.top,
    left: r.left,
    bottom: r.bottom,
    width: r.width,
    height: r.height,
  };
}

const highlightStyle = computed(() =>
  targetRect.value
    ? {
        top: `${targetRect.value.top - 6}px`,
        left: `${targetRect.value.left - 6}px`,
        width: `${targetRect.value.width + 12}px`,
        height: `${targetRect.value.height + 12}px`,
      }
    : undefined,
);

/** 无目标时面板居中；有目标时优先贴目标下方，空间不足贴上方 */
const panelStyle = computed(() => {
  const r = targetRect.value;
  if (!r) return { top: "50%", left: "50%", transform: "translate(-50%, -50%)" };
  const belowSpace = window.innerHeight - r.bottom;
  const style: Record<string, string> = { left: `${r.left}px` };
  if (belowSpace > 180) style.top = `${r.bottom + 10}px`;
  else style.bottom = `${window.innerHeight - r.top + 10}px`;
  return style;
});

function close() {
  visible.value = false;
  emit("update:modelValue", false);
  emit("close");
}

function next() {
  if (current.value >= props.steps.length - 1) {
    visible.value = false;
    emit("update:modelValue", false);
    emit("finish");
    return;
  }
  current.value += 1;
  emit("update:current", current.value);
}

function prev() {
  if (current.value <= 0) return;
  current.value -= 1;
  emit("update:current", current.value);
}

function onGlobalChange() {
  if (visible.value) measure();
}

onMounted(() => {
  syncFromProps();
  window.addEventListener("resize", onGlobalChange);
  window.addEventListener("scroll", onGlobalChange, true);
});
onBeforeUnmount(() => {
  window.removeEventListener("resize", onGlobalChange);
  window.removeEventListener("scroll", onGlobalChange, true);
});
</script>
