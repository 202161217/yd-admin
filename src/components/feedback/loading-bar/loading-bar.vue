<template>
  <Teleport to="body">
    <Transition name="yd-loading-bar">
      <div v-if="visible" :class="loadingBarClasses" :style="loadingBarStyle">
        <div :class="e('inner')" :style="innerStyle" />
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import "./loading-bar.css";
import { computed, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import type { ComponentSize } from "../../../types";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
const { e } = useNamespace("yd-loading-bar");

defineOptions({ name: "YdLoadingBar" });

interface Props {
  percent?: number;
  status?: "normal" | "success" | "error";
  size?: ComponentSize;
  duration?: number;
  color?: string;
}

const props = withDefaults(defineProps<Props>(), {
  percent: 0,
  status: "normal",
  size: undefined,
  duration: 200,
  color: "",
});

const visible = ref(false);
const currentPercent = ref(0);
/**
 * `size` / `color` 的运行时覆盖值，供**命令式**入口（`useLoadingBar` 单例）
 * 在挂载后改写 —— `createApp(YdLoadingBar)` 没有传 props，`props.size` 永远是 undefined。
 *
 * ⚠️ 这两个 ref 必须经由 `defineExpose` 的 setter 暴露：`defineExpose` 只导出**函数**时，
 * `instance.size = "large"` 会落到 Vue 的 exposeProxy 上成为**一个普通属性** ——
 * getter 读得回来，组件却完全收不到，渲染毫无变化（`loadingBar.size` 的读回值
 * 是「设置成功」的假象）。旧实现正是如此，`use-loading-bar` 的测试也只断言 getter。
 */
const internalSize = ref<ComponentSize | undefined>(undefined);
const internalColor = ref<string>("");

const { size: configSize } = useConfig();
const resolvedSize = computed(() => internalSize.value ?? props.size ?? configSize.value);

const loadingBarClasses = computed(() =>
  cn("yd-loading-bar", `yd-loading-bar--${props.status}`, `yd-loading-bar--${resolvedSize.value}`),
);

const loadingBarStyle = computed(() => ({
  "--yd-loading-bar-duration": `${props.duration}ms`,
}));

/**
 * 百分比归一（0~100 的有限数）。
 *
 * ⚠️ `Math.min(100, Math.max(0, x))` 对 `NaN` **原样返回 `NaN`** —— 两个 `Math` 调用
 * 都把 `NaN` 一路传下去。渲染成 `width: NaN%` 后浏览器整条声明丢弃，而
 * `__inner` 是块级元素，**丢弃宽度就撑满轨道**，界面显示"已加载满"，与
 * "进度未知/无效"完全相反。（`agent-status-bar` 已记录过同一失效模式。）
 */
function normalizePercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

const innerStyle = computed(() => {
  const width = `${currentPercent.value}%`;

  let background = internalColor.value || props.color;
  if (!background) {
    if (props.status === "success") background = "var(--yd-color-success)";
    else if (props.status === "error") background = "var(--yd-color-error)";
    else background = "var(--yd-color-primary-500)";
  }
  return { width, background };
});

/**
 * 声明式 `percent`：挂载即播种，`0` 是一个**合法的目标值**（宽度 0），
 * 不能拿它当「未设置」的哨兵。
 *
 * ⚠️ 不能只靠 `watch` 不带 `immediate` —— 首帧会被丢掉，而 `visible` 初始为
 * `false`，`percent` 单独出现时组件**什么都不渲染**（文档却把它列为可用属性）。
 * 因此 `percent > 0` 时同步打开可见性：`<YdLoadingBar :percent="60" />` 应当
 * 直接显示 60%，而不是等某个 `start()` 把它叫醒。
 */
watch(
  () => props.percent,
  (newPercent) => {
    const next = normalizePercent(newPercent);
    currentPercent.value = next;
    if (next > 0) visible.value = true;
  },
  { immediate: true },
);

let finishTimer1: ReturnType<typeof setTimeout> | null = null;
let finishTimer2: ReturnType<typeof setTimeout> | null = null;

function clearTimers() {
  if (finishTimer1) {
    clearTimeout(finishTimer1);
    finishTimer1 = null;
  }
  if (finishTimer2) {
    clearTimeout(finishTimer2);
    finishTimer2 = null;
  }
}

function start() {
  clearTimers();
  visible.value = true;
  currentPercent.value = 0;
}

function finish() {
  clearTimers();
  currentPercent.value = 100;
  finishTimer1 = setTimeout(() => {
    visible.value = false;
    finishTimer2 = setTimeout(() => {
      currentPercent.value = 0;
    }, props.duration);
  }, props.duration);
}

function setPercent(value: number) {
  visible.value = true;
  currentPercent.value = normalizePercent(value);
}

function error() {
  clearTimers();
  visible.value = true;
  // Smoothly animate to 100% then hide
  currentPercent.value = 80;
  requestAnimationFrame(() => {
    currentPercent.value = 100;
  });
  finishTimer1 = setTimeout(() => {
    visible.value = false;
    finishTimer2 = setTimeout(() => {
      currentPercent.value = 0;
    }, props.duration);
  }, props.duration);
}

onUnmounted(() => {
  clearTimers();
});

defineExpose({
  start,
  finish,
  setPercent,
  error,
  getSize: () => resolvedSize.value,
  getColor: () => internalColor.value || props.color,
  /**
   * 运行时覆盖尺寸 / 颜色。**必须走 setter**：`defineExpose` 只有函数时，
   * `instance.size = x` 写的是 exposeProxy 的普通属性，组件读不到（详见
   * `internalSize` 的注释）。
   */
  setSize: (value: ComponentSize | undefined) => {
    internalSize.value = value;
  },
  setColor: (value: string | undefined) => {
    internalColor.value = value ?? "";
  },
});
</script>
