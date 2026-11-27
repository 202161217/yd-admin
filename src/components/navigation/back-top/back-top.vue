<template>
  <div
    v-show="visible"
    :class="backTopClasses"
    :style="backTopStyles"
    role="button"
    tabindex="0"
    :aria-label="t('backTop.ariaLabel')"
    @click="handleClick"
    @keydown.enter="handleClick"
    @keydown.space.prevent="handleClick"
  >
    <div :class="e('inner')">
      <slot>
        <YdIcon name="chevronUp" :size="20" />
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./back-top.css";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { safeQuerySelector } from "../../../utils/safe-query-selector";
import { prefersReducedMotion } from "../../../utils/prefers-reduced-motion";
import { useNamespace } from "../../../composables/use-namespace";
import { YdIcon } from "../../base/icon";
import { t } from "../../../locales";

const { e } = useNamespace("yd-back-top");
defineOptions({ name: "YdBackTop" });

interface Props {
  /** 页面/容器滚动高度达到该值时才显示返回顶部按钮 (view-ui-plus: height, 默认 400) */
  height?: number;
  /** 距离浏览器/容器底部的距离 (px)，默认 30 */
  bottom?: number;
  /** 距离浏览器/容器右侧的距离 (px)，默认 30 */
  right?: number;
  /** 滚动动画持续时间 (ms)，默认 1000；设为 0 则立即跳转 */
  duration?: number;
  /** 触发滚动的容器选择器；为空时监听 window (Element Plus 风格增强，向后兼容 view-ui-plus) */
  target?: string;
}

const props = withDefaults(defineProps<Props>(), {
  height: 400,
  bottom: 30,
  right: 30,
  duration: 1000,
  target: "",
});

interface Emits {
  (e: "click", evt: MouseEvent | KeyboardEvent): void;
}
const emit = defineEmits<Emits>();

const visible = ref(false);

type ScrollTarget = Window | HTMLElement;

function isWindow(el: ScrollTarget): el is Window {
  // `el === window` is the reliable check across environments (happy-dom's
  // global window is not always an `instanceof Window`).
  return el === window || (typeof Window !== "undefined" && el instanceof Window);
}

function getScrollContainer(): ScrollTarget {
  if (props.target) {
    // `target` 是消费者传入的裸选择器：`.foo[` / `#1abc` / `div>>p` 这类写错的 CSS
    // 会让 `querySelector` 抛 `DOMException`（不是返回 null），而调用点在
    // `onMounted` 与 target 的 watcher 里 —— **组件挂载即崩**，且错误信息只提到
    // "not a valid selector"，很难定位到是回顶组件的 prop。
    // 非法选择器与"选择器没匹配到元素"在这里是同一语义：回落到 window。
    const el = safeQuerySelector(props.target);
    if (el) return el;
  }
  return window;
}

function getScrollTop(el: ScrollTarget): number {
  if (isWindow(el)) {
    return (
      document.documentElement.scrollTop ||
      document.body.scrollTop ||
      window.pageYOffset ||
      window.scrollY ||
      0
    );
  }
  return el.scrollTop;
}

function setScrollTop(el: ScrollTarget, value: number): void {
  if (isWindow(el)) {
    document.documentElement.scrollTop = value;
    document.body.scrollTop = value;
  } else {
    el.scrollTop = value;
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// 仅在客户端（onMounted）绑定滚动容器，避免 SSR 期间访问 window/document
let scrollEl: ScrollTarget | null = null;
let rafId = 0;

function handleScroll(): void {
  if (!scrollEl) return;
  visible.value = getScrollTop(scrollEl) >= props.height;
}

function scrollToTop(): void {
  if (!scrollEl) return;
  const target = scrollEl;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  const from = getScrollTop(target);
  // ⚠️ 判据必须是 `!(duration > 0)` 而不是 `duration <= 0`：`NaN <= 0` 为 **false**，
  // 用后者会让 `duration=NaN` 绕过快速路径进入动画 —— `elapsed / NaN` 恒 `NaN`、
  // `Math.min(NaN, 1)` 也是 `NaN`、`t < 1` 为 false，于是**只跑一帧就停**：
  // 点击「回到顶部」页面纹丝不动、零报错。`!(x > 0)` 同时覆盖 NaN / 负数 / 0 / 非数字。
  const duration = props.duration;
  // 减少动态：rAF 缓动完全在 CSS scroll-behavior 的触及范围之外（逐帧写 scrollTop），
  // 不短路的话前庭敏感用户点了按钮仍要经历整段动画。与上面的 duration 快速路径同口径。
  if (
    !(typeof duration === "number" && Number.isFinite(duration) && duration > 0) ||
    from <= 0 ||
    prefersReducedMotion()
  ) {
    setScrollTop(target, 0);
    return;
  }
  let start: number | null = null;
  const step = (timestamp: number): void => {
    if (start === null) start = timestamp;
    const elapsed = timestamp - start;
    const t = Math.min(elapsed / duration, 1);
    const eased = easeInOutCubic(t);
    setScrollTop(target, from * (1 - eased));
    if (t < 1) {
      rafId = requestAnimationFrame(step);
    } else {
      setScrollTop(target, 0);
      rafId = 0;
    }
  };
  rafId = requestAnimationFrame(step);
}

function handleClick(evt: MouseEvent | KeyboardEvent): void {
  scrollToTop();
  emit("click", evt);
}

function addListeners(): void {
  if (!scrollEl) return;
  scrollEl.addEventListener("scroll", handleScroll as EventListener);
  if (scrollEl === window) {
    scrollEl.addEventListener("resize", handleScroll as EventListener);
  }
}

function removeListeners(): void {
  if (!scrollEl) return;
  scrollEl.removeEventListener("scroll", handleScroll as EventListener);
  if (scrollEl === window) {
    scrollEl.removeEventListener("resize", handleScroll as EventListener);
  }
}

function bindTarget(): void {
  removeListeners();
  scrollEl = getScrollContainer();
  addListeners();
  handleScroll();
}

onMounted(() => {
  bindTarget();
});

watch(
  () => props.target,
  () => {
    bindTarget();
  },
);

onUnmounted(() => {
  removeListeners();
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
});

const backTopClasses = computed(() => cn("yd-back-top", { "yd-back-top--show": visible.value }));
/**
 * ⚠️ 两个距离 prop 都要归一（第九十一轮）：`bottom: NaN` 拼出 `"NaNpx"`，
 * 浏览器丢弃该声明后按钮落到 `bottom: auto`，直接贴在页面**底部边缘**，
 * 而且这个按钮本来就只在滚动后才出现，很难判断「位置不对」而不是「布局如此」。
 * 非法值回落各自默认值 30（`0` 保留：贴边是合法配置）。
 */
const safeBottom = computed(() =>
  typeof props.bottom === "number" && Number.isFinite(props.bottom) && props.bottom >= 0
    ? props.bottom
    : 30,
);
const safeRight = computed(() =>
  typeof props.right === "number" && Number.isFinite(props.right) && props.right >= 0
    ? props.right
    : 30,
);
const backTopStyles = computed(() => ({
  bottom: `${safeBottom.value}px`,
  right: `${safeRight.value}px`,
}));

// 相关方法：暴露给父组件通过 ref 调用 (对标 view-ui-plus 的 back 方法)
defineExpose({
  /** 滚动回顶部 (view-ui-plus 同名方法) */
  back: scrollToTop,
  /** 滚动回顶部 (语义化别名) */
  scrollToTop,
  /**
   * 当前是否可见（滚动超过 `height` 后为 `true`）。
   *
   * 0.4.11 起真正 expose —— 此前 `BackTopInstance.visible` 是「类型撒谎」：
   * 声明里有、运行时取到 `undefined`。⚠️ 实例代理解包 `ref`，读到的是**快照值**。
   */
  visible,
});
</script>
