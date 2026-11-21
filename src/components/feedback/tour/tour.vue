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
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { throttle } from "../../../utils/core";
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

// scroll(capture)/resize 每事件直调 measure() 会在滚动期间持续强制布局；
// throttle 到 100ms（leading + trailing：滚动终态仍被补测）
const throttledMeasure = throttle(() => measure(), 100);

// v-model 双向同步：visible 仅 onMounted 同步一次的话，父组件二次置 true
// （或关闭后重开）不会显示 —— 这里只响应"变为打开"，内部关闭走 close()
watch(
  () => props.modelValue,
  (val) => {
    if (val === visible.value) return;
    if (val) {
      visible.value = true;
      current.value = props.startCurrent;
      measure();
    } else {
      visible.value = false;
    }
  },
);

onMounted(() => {
  syncFromProps();
  window.addEventListener("resize", throttledMeasure);
  window.addEventListener("scroll", throttledMeasure, true);
});
onBeforeUnmount(() => {
  throttledMeasure.cancel();
  window.removeEventListener("resize", throttledMeasure);
  window.removeEventListener("scroll", throttledMeasure, true);
});
</script>
