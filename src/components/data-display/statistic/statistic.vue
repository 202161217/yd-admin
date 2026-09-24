<template>
  <div :class="statisticClasses" :style="statisticStyle">
    <!-- 背景装饰 -->
    <div v-if="bgDecor" :class="e('bg-decor')" :style="bgDecorStyle" />

    <div :class="e('main')">
      <!-- 标题（上方，原版 sub-title 位置） -->
      <div v-if="title" :class="e('title')">{{ title }}</div>

      <!-- 前缀 -->
      <div v-if="$slots.prefix || prefix" :class="e('prefix')">
        <slot name="prefix">{{ prefix }}</slot>
      </div>

      <!-- 数值区域 -->
      <div :class="e('content')">
        <span :class="e('value')" :style="{ fontSize: valueStyle }">{{ displayValue }}</span>
        <span v-if="suffix || $slots.suffix" :class="e('suffix')">
          <slot name="suffix">{{ suffix }}</slot>
        </span>
      </div>

      <!-- 副数值 + 趋势箭头 -->
      <div v-if="subTotal !== undefined" :class="e('sub-total')">
        <span :class="e('sub-total-value')">{{ subTotal }}</span>
        <span v-if="status" :class="[e('trend'), e(`trend--${status}`)]">
          <slot name="trend-icon">
            <!-- 上升箭头 -->
            <svg v-if="status === 'up'" viewBox="0 0 1024 1024" :class="e('trend-icon')">
              <path
                d="M858.9 689L530.5 308.2c-9.4-10.9-27.5-10.9-37 0L165.1 689c-12.2 14.2-1.2 35 18.5 35h656.8c19.7 0 30.7-20.8 18.5-35z"
              />
            </svg>
            <!-- 下降箭头 -->
            <svg v-else-if="status === 'down'" viewBox="0 0 1024 1024" :class="e('trend-icon')">
              <path
                d="M840.4 300H183.6c-19.7 0-30.7 20.8-18.5 35l328.4 380.8c9.4 10.9 27.5 10.9 37 0L858.9 335c12.2-14.2 1.2-35-18.5-35z"
              />
            </svg>
          </slot>
        </span>
      </div>

      <!-- 后缀/额外内容插槽 -->
      <div v-if="$slots.default" :class="e('extra')">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./statistic.css";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils";
import { useNamespace } from "../../../composables/use-namespace";

defineOptions({ name: "YdStatistic" });

const { e, b } = useNamespace("yd-statistic");

interface Props {
  /** 数值 */
  value?: string | number;
  /** 标题（显示在数值上方） */
  title?: string;
  /** 前缀 */
  prefix?: string;
  /** 后缀 */
  suffix?: string;
  /** 副数值（显示在数值下方，带趋势箭头） */
  subTotal?: string | number;
  /** 趋势状态：up（上升）| down（下降） */
  status?: "up" | "down";
  /** 小数精度 */
  precision?: number;
  /** 小数分隔符 */
  decimalSeparator?: string;
  /** 千位分隔符 */
  groupSeparator?: string;
  /** 数值字体大小 */
  valueStyle?: string;
  /** 是否启用动画 */
  animation?: boolean;
  /** 动画持续时间（ms） */
  animationDuration?: number;
  /** 布局方向：row（横向）| column（纵向） */
  layout?: "row" | "column";
  /** 对齐方式 */
  align?: "start" | "center" | "end";
  /** 背景装饰图 */
  bgDecor?: string;
  /** 背景装饰颜色（精灵图4色） */
  bgDecorColor?: string;
}

const props = withDefaults(defineProps<Props>(), {
  value: 0,
  title: "",
  prefix: "",
  suffix: "",
  subTotal: undefined,
  status: undefined,
  precision: undefined,
  decimalSeparator: ".",
  groupSeparator: ",",
  valueStyle: "",
  animation: true,
  animationDuration: 2000,
  layout: "column",
  align: "start",
  bgDecor: "",
  bgDecorColor: "",
});

const animatedValue = ref(0);
const targetValue = ref(0);
let animationFrameId: number | null = null;

const displayValue = computed(() => {
  const val = animatedValue.value || Number(props.value) || 0;
  if (typeof props.value === "string") return props.value;
  const num = typeof val === "number" ? val : Number(val);
  if (props.precision !== undefined) {
    return num.toFixed(props.precision);
  }
  return formatNumber(num);
});

function formatNumber(num: number): string {
  const parts = num.toString().split(".");
  parts[0] = (parts[0] ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, props.groupSeparator);
  return parts.join(props.decimalSeparator);
}

watch(
  () => props.value,
  (newVal) => {
    if (typeof newVal === "number" && props.animation) {
      animateValue(targetValue.value, newVal);
    }
  },
  { immediate: true },
);

function animateValue(from: number, to: number) {
  if (!props.animation || typeof props.value === "string") {
    animatedValue.value = to;
    return;
  }
  if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
  const start = performance.now();
  const duration = props.animationDuration;

  function update(currentTime: number) {
    const elapsed = currentTime - start;
    const progress = Math.min(elapsed / duration, 1);
    const easeOut = 1 - Math.pow(1 - progress, 3);
    animatedValue.value = Math.round(from + (to - from) * easeOut);
    if (progress < 1) {
      animationFrameId = requestAnimationFrame(update);
    } else {
      animatedValue.value = to;
      animationFrameId = null;
    }
  }
  animationFrameId = requestAnimationFrame(update);
}

onMounted(() => {
  if (typeof props.value === "number") {
    targetValue.value = props.value;
    animateValue(0, props.value);
  }
});

onUnmounted(() => {
  if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
});

const statisticClasses = computed(() =>
  cn(
    b(),
    `yd-statistic--layout-${props.layout}`,
    `yd-statistic--align-${props.align}`,
    props.bgDecor && "yd-statistic--with-bg",
  ),
);

const statisticStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.layout === "row") {
    style.display = "flex";
    style.flexWrap = "wrap";
    style.flex = "1";
  }
  return style;
});

function isSafeUrl(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:")) return false;
  try {
    new URL(url, window.location.origin);
    return true;
  } catch {
    return false;
  }
}

const bgDecorStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.bgDecor && isSafeUrl(props.bgDecor)) {
    style.backgroundImage = `url(${props.bgDecor})`;
  }
  if (props.bgDecorColor) {
    style.backgroundColor = props.bgDecorColor;
  }
  return style;
});
</script>
