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
    const el = document.querySelector(props.target);
    if (el instanceof HTMLElement) return el;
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
  if (props.duration <= 0 || from <= 0) {
    setScrollTop(target, 0);
    return;
  }
  let start: number | null = null;
  const step = (timestamp: number): void => {
    if (start === null) start = timestamp;
    const elapsed = timestamp - start;
    const t = Math.min(elapsed / props.duration, 1);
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
const backTopStyles = computed(() => ({
  bottom: `${props.bottom}px`,
  right: `${props.right}px`,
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
