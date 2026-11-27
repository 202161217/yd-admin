<template>
  <Teleport to="body" :disabled="!teleportEnabled">
    <div v-if="visible && step" :class="b()">
      <div :class="e('mask')" @click.self="close" />
      <!-- 高亮框 -->
      <div v-if="targetRect" :class="e('highlight')" :style="highlightStyle" />
      <!-- 面板 -->
      <div
        ref="panelRef"
        :class="e('panel')"
        :style="panelStyle"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="step.title ? titleId : undefined"
        :aria-label="step.title ? undefined : t('tour.ariaLabel')"
        tabindex="-1"
        @keydown="handleKeydown"
      >
        <div :class="e('panel-header')">
          <span :class="e('panel-title')" :id="titleId">{{ step.title }}</span>
          <button
            type="button"
            :class="e('panel-close')"
            :aria-label="t('modal.close')"
            @click="close"
          >
            ×
          </button>
        </div>
        <div v-if="step.description" :class="e('panel-description')">
          {{ step.description }}
        </div>
        <div :class="e('panel-footer')">
          <span :class="e('panel-indicator')"> {{ current + 1 }} / {{ stepsList.length }} </span>
          <span :class="e('panel-actions')">
            <button type="button" v-if="current > 0" :class="e('panel-btn')" @click="prev">
              {{ t("tour.prev") }}
            </button>
            <button type="button" :class="[e('panel-btn'), e('panel-btn--primary')]" @click="next">
              {{ current === stepsList.length - 1 ? t("tour.finish") : t("tour.next") }}
            </button>
          </span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import "./tour.css";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import { throttle } from "../../../utils/core";
import { safeQuerySelector } from "../../../utils/safe-query-selector";
import { useNamespace } from "../../../composables/use-namespace";
import { getActiveElement, useFocusTrap } from "../../../composables/use-focus-trap";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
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
/**
 * 归一后的步骤列表。
 *
 * `withDefaults` 只兜 `undefined`：消费者传 `:steps="null"`（接口字段为 null 是常态）时
 * `null` 会原样进来。模板的 `steps.length`、`step = steps[current]` 与 `next()` 的
 * 长度比较都会在它上面抛 TypeError —— 整块组件挂载即崩。所有读取点统一走这里。
 */
const stepsList = computed(() => (Array.isArray(props.steps) ? props.steps : []));

/**
 * 起始步骤索引。模板是 `v-if="visible && step"`，而 `step = steps[current]` ——
 * 索引一旦不是合法下标（`NaN` / `Infinity` / 负数 / 越界），`step` 为 `undefined`，
 * **整个引导弹窗不渲染**：没有遮罩、没有面板、没有任何报错，调用方只会觉得「引导没弹出来」。
 * `null` 也走同一路径（`steps[null]` 等于 `steps["null"]`）。故三处赋值点统一归一。
 */
function normalizeStepIndex(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  const last = stepsList.value.length - 1;
  if (last < 0) return 0;
  return Math.min(Math.max(Math.trunc(value), 0), last);
}
const current = ref(normalizeStepIndex(props.startCurrent));
const teleportEnabled = ref(true);
const targetRect = ref<{
  top: number;
  left: number;
  bottom: number;
  width: number;
  height: number;
} | null>(null);

const step = computed(() => stepsList.value[current.value]);

const panelRef = ref<HTMLElement | null>(null);
const titleId = `yd-tour-title-${useId()}`;
// 引导层是模态面板：声明 aria-modal 就必须真的圈闭焦点，并逐层响应 Escape
const { handleTabKey, focusFirst } = useFocusTrap(panelRef);
const escapeLayer = useEscapeLayer(() => visible.value);

function handleKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    if (!escapeLayer.claim(event)) return;
    event.preventDefault();
    close();
    return;
  }
  handleTabKey(event);
}

// 切换步骤后目标元素随之变化，必须重新测量；「上一步」按钮在第一步会被移除，
// 焦点若正落在它上面会掉回 body 并突破模态圈闭，这里一并兜底
watch(current, () => {
  measure();
  nextTick(() => {
    if (!panelRef.value?.contains(document.activeElement)) focusFirst();
  });
});

/** 打开/切步后把焦点移入面板，关闭后归还到打开前的元素 */
let previousFocus: HTMLElement | null = null;
watch(
  () => visible.value,
  (on) => {
    if (on) {
      previousFocus = getActiveElement();
      nextTick(() => focusFirst());
    } else if (previousFocus) {
      previousFocus.focus?.();
      previousFocus = null;
    }
  },
  { immediate: true },
);

function syncFromProps() {
  visible.value = props.modelValue;
  if (props.modelValue) {
    current.value = normalizeStepIndex(props.startCurrent);
    measure();
  }
}

function measure() {
  const selector = step.value?.target;
  if (!selector) {
    targetRect.value = null;
    return;
  }
  // `step.target` 是消费者提供的裸选择器：写错会让 `querySelector` 抛 `DOMException`，
  // 而 measure() 挂在 onMounted / resize / scroll / v-model watcher 上 —— 一路崩到组件挂载。
  // 写错与「没匹配到」同语义：不画高亮，面板居中。
  const el = safeQuerySelector<HTMLElement>(selector);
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
  if (current.value >= stepsList.value.length - 1) {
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
      current.value = normalizeStepIndex(props.startCurrent);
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
