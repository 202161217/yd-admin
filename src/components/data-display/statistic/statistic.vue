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
        <span :class="e('sub-total-value')">{{ displaySubTotal }}</span>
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
import { computed, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { safeHref } from "../../../utils/safe-href";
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

/**
 * `precision` 直接喂给 `Number.prototype.toFixed(digits)` —— 与 `YdInputNumber` 同源，
 * 而 `toFixed` **只接受 0–100 的整数**：`-3` / `101` / `Infinity` 抛 `RangeError`，
 * 抛点就在这个 computed 里，也就是**渲染期**，整个 `<YdStatistic>` 渲染失败（白屏）。
 * `NaN` / `null` / 负数小数不抛错（内部按 0..100 截断），但语义上仍应按 0 处理。
 */
const safePrecision = computed(() => {
  const v = props.precision;
  if (typeof v !== "number" || !Number.isFinite(v)) return undefined;
  return Math.min(Math.max(Math.trunc(v), 0), 100);
});

const displayValue = computed(() => {
  const val = animatedValue.value || Number(props.value) || 0;
  if (typeof props.value === "string") return props.value;
  // 非有限数（±Infinity）会绕过上面的 `||` 链（它们 truthy），
  // 再经 `toString()` / `toFixed()` 变成字面量 "Infinity" 直接上屏。
  // NaN 已被 `|| 0` 兜住；这里把 ±Infinity 也归一成 0，且**在格式化之前**归零——
  // 否则 precision 分支会被跳过，同一个组件对 NaN 输出 "0.00"、对 Infinity 输出 "0"。
  const raw = typeof val === "number" ? val : Number(val);
  const num = Number.isFinite(raw) ? raw : 0;
  if (safePrecision.value !== undefined) {
    return num.toFixed(safePrecision.value);
  }
  return formatNumber(num);
});

/** 副数值：与主数值同一条规则 —— 非有限数不能以字面量 "Infinity" 上屏 */
const displaySubTotal = computed(() => {
  const v = props.subTotal;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  return v;
});

/**
 * 把 `String(number)` 的科学计数法形态展开为十进制字面量。
 *
 * `Number.prototype.toString()` 只在 |x| < 1e-6 或 ≥ 1e21 时返回 `1e-7` / `1e+21`，
 * 而那两种形态既没有小数点（`decimalSeparator` 被跳过），又会把 `"1e-7"` 原样上屏。
 * 纯字符串展开，不经过 `toFixed` / `Intl` —— 任意量级都不丢精度、不引入舍入。
 */
function expandExponential(text: string): string {
  const m = text.match(/^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/i);
  if (!m) return text;
  const [, sign, intPart = "0", fracPart = "", expText] = m;
  const digits = intPart + fracPart;
  const pointPos = intPart.length + Number(expText);
  if (pointPos <= 0) return `${sign}0.${"0".repeat(-pointPos)}${digits}`;
  if (pointPos >= digits.length) return `${sign}${digits}${"0".repeat(pointPos - digits.length)}`;
  return `${sign}${digits.slice(0, pointPos)}.${digits.slice(pointPos)}`;
}

function formatNumber(num: number): string {
  const parts = expandExponential(num.toString()).split(".");
  // ⚠️ 必须用函数形式：`groupSeparator` 是消费者传入的字符串，而字符串实参里
  // `$&` / `$$` 是**替换模式**。传 `$&` 会让每个千分位位置被展开成它前面的
  // 整段已匹配文本（`1234567` 直接炸成 `123456745674567` 这类错乱串）。
  // 函数返回值不参与模式解析，分隔符按字面量落地。
  parts[0] = (parts[0] ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, () => props.groupSeparator);
  return parts.join(props.decimalSeparator);
}

/**
 * 动画时长归一。
 *
 * `animationDuration` 的类型是 `number`，`NaN` / `Infinity` / `0` / 负数全部合法。
 * 它直接进入 `progress = elapsed / duration`：
 *
 * | 输入 | 后果 |
 * | ---- | ---- |
 * | 负数（如 `-500`） | `progress` 恒为负 ⇒ `Math.min(负, 1)` 仍是负 ⇒ `easeOut` 为负 ⇒ **负值上屏**（实测 `-109` → 终值 `-1447`，且因 `progress < 1` 恒真而**永不收敛**） |
 * | `0` | `elapsed / 0` 为 `Infinity` ⇒ `Math.min(Infinity, 1)` 为 1 ⇒ 瞬时到位（可接受） |
 * | `NaN` | `progress` 为 `NaN` ⇒ `animatedValue` 为 `NaN`，但被 `displayValue` 的 `|| 0` 兜成 0（显示错值但不崩） |
 * | `Infinity` | 进度恒 0 ⇒ 停在起点 |
 *
 * 回落 `2000`（文档默认值）；`0` 保留为「无动画、直接到位」。
 *
 * ⚠️ 必须定义在 `watch(…, { immediate: true })` 之前：immediate 回调在 setup
 * 阶段同步执行，`const` 声明不提升，后置会抛 `Cannot access before initialization`。
 */
const safeDuration = computed(() => {
  const raw = props.animationDuration;
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : 2000;
});

watch(
  () => props.value,
  (newVal) => {
    if (typeof newVal === "number" && props.animation) {
      animateValue(targetValue.value, newVal);
    }
    // 起点必须是「上一次动画的目标」，而不是首次挂载时的值：不更新会让每次
    // 变化都从陈旧起点重算（连续变值时表现为大幅跳变）。
    if (typeof newVal === "number") targetValue.value = newVal;
  },
  { immediate: true },
);

function animateValue(from: number, to: number) {
  if (!props.animation || typeof props.value === "string") {
    animatedValue.value = to;
    return;
  }
  // SSR / 非浏览器环境没有 rAF：immediate watch 在 setup 阶段就会走到这里，
  // 直接落地为终值（服务端输出本就无需动画）
  if (typeof requestAnimationFrame !== "function") {
    animatedValue.value = to;
    return;
  }
  if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
  const start = performance.now();
  const duration = safeDuration.value;

  // 时长为 0 = 「无动画、直接到位」，不必等第一帧
  if (duration === 0) {
    animatedValue.value = to;
    animationFrameId = null;
    return;
  }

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

const bgDecorStyle = computed(() => {
  const style: Record<string, string> = {};
  const safeBgDecor = safeHref(props.bgDecor ?? "");
  if (props.bgDecor && safeBgDecor) {
    style.backgroundImage = `url(${safeBgDecor})`;
  }
  if (props.bgDecorColor) {
    style.backgroundColor = props.bgDecorColor;
  }
  return style;
});
</script>
