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

/**
 * 命令式入口的语义状态覆盖。
 *
 * ⚠️ `error()` 此前只改 `percent` 与可见性，从不碰 `status` —— 文档写「进入失败
 * 状态」，实际渲染的仍是 `--normal` 与主色，用户看到的是「蓝色走满后消失」，
 * 与 `finish()` 唯一的区别是多停半拍，**看不出失败**。`status` 是纯 prop，
 * `createApp(YdLoadingBar)` 从不传 props，因此命令式路径必须有自己的覆盖值。
 */
const internalStatus = ref<Props["status"] | undefined>(undefined);
const resolvedStatus = computed(() => internalStatus.value ?? props.status);

const { size: configSize } = useConfig();
const resolvedSize = computed(() => internalSize.value ?? props.size ?? configSize.value);

const loadingBarClasses = computed(() =>
  cn(
    "yd-loading-bar",
    `yd-loading-bar--${resolvedStatus.value}`,
    `yd-loading-bar--${resolvedSize.value}`,
  ),
);

/**
 * `duration` 归一。它有两个消费位：CSS `transition-duration`（`NaNms` / `Infinityms`
 * 是非法值，浏览器丢弃整条声明 ⇒ 宽度变化瞬时完成）与 `setTimeout`
 * （`NaN` / 负数被钳到 ≈0ms ⇒ 收尾隐藏立即执行）。`0` 是合法值：无过渡、立即收尾。
 */
const safeDuration = computed(() => {
  const raw = props.duration;
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : 200;
});

const loadingBarStyle = computed(() => ({
  "--yd-loading-bar-duration": `${safeDuration.value}ms`,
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
    if (resolvedStatus.value === "success") background = "var(--yd-color-success)";
    else if (resolvedStatus.value === "error") background = "var(--yd-color-error)";
    else background = "var(--yd-color-primary-500)";
  }
  return { width, background };
});

/**
 * 收尾状态（定时器 + `error()` 的那一帧）。
 *
 * ⚠️ 必须声明在下方 `percent` 的 `immediate` watch **之前**：`immediate` 会在
 * setup 阶段同步执行回调，而回调要清这些句柄 —— 声明在后会撞 TDZ
 * `ReferenceError: Cannot access 'finishTimer1' before initialization`。
 */
let finishTimer1: ReturnType<typeof setTimeout> | null = null;
let finishTimer2: ReturnType<typeof setTimeout> | null = null;
/**
 * `error()` 用一帧把宽度从 80% 推到 100%。这个帧必须可取消。
 *
 * ⚠️ 不登记时实测：`error()` 之后立刻 `start()`（或把声明式 `percent` 改小、
 * 调 `setPercent()`），旧帧在下一帧仍会执行并把宽度写回 **100%** —— 新的一轮
 * 加载刚开始就显示「已满」。全库其余 12 处 `requestAnimationFrame` 都成对
 * 取消，只有这里没有。
 */
let errorFrame: number | null = null;

function clearErrorFrame() {
  if (errorFrame !== null) {
    cancelAnimationFrame(errorFrame);
    errorFrame = null;
  }
}

/**
 * 清掉进行中的收尾状态。
 *
 * ⚠️ 只清定时器是不够的：`finish()` / `error()` 的收尾定时器一旦漏掉，就会在
 * 新的一轮加载中途把整条**隐藏并把进度归 0**。实测 `finish()` 后 250ms 内
 * 调 `setPercent(30)`：先显示 30%，随后被旧定时器藏掉。因此 `setPercent()`
 * 与声明式 `percent` 的 watch 都必须调用它 —— 它们是「显式接管进度」的入口。
 */
function clearFinishState() {
  if (finishTimer1) {
    clearTimeout(finishTimer1);
    finishTimer1 = null;
  }
  if (finishTimer2) {
    clearTimeout(finishTimer2);
    finishTimer2 = null;
  }
  clearErrorFrame();
}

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
    // 声明式进度同样接管控制权：`finish()` / `error()` 的收尾定时器若还挂着，
    // 会在新 percent 显示后把条藏掉（`finish()` → `percent=25` 实测如此）。
    clearFinishState();
    if (next > 0) visible.value = true;
  },
  { immediate: true },
);

function start() {
  clearFinishState();
  internalStatus.value = undefined;
  visible.value = true;
  currentPercent.value = 0;
}

function finish() {
  clearFinishState();
  // 成功收尾也要清掉失败态：`error()` 之后接着 `finish()` 不应仍是红色
  internalStatus.value = undefined;
  currentPercent.value = 100;
  finishTimer1 = setTimeout(() => {
    visible.value = false;
    finishTimer2 = setTimeout(() => {
      currentPercent.value = 0;
    }, safeDuration.value);
  }, safeDuration.value);
}

function setPercent(value: number) {
  // 显式接管进度 ⇒ 作废进行中的收尾，否则旧定时器会在中途把条藏掉
  clearFinishState();
  visible.value = true;
  currentPercent.value = normalizePercent(value);
}

function error() {
  clearFinishState();
  // 失败态必须落到状态上，否则渲染与正常加载逐像素相同（见 internalStatus 注释）
  internalStatus.value = "error";
  visible.value = true;
  // Smoothly animate to 100% then hide
  currentPercent.value = 80;
  errorFrame = requestAnimationFrame(() => {
    errorFrame = null;
    currentPercent.value = 100;
  });
  finishTimer1 = setTimeout(() => {
    visible.value = false;
    finishTimer2 = setTimeout(() => {
      currentPercent.value = 0;
    }, safeDuration.value);
  }, safeDuration.value);
}

onUnmounted(() => {
  clearFinishState();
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
