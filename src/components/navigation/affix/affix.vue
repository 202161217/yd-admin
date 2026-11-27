<template>
  <div :ref="setPlaceholderRef" :style="placeholderStyle">
    <div
      :ref="setRootRef"
      :class="fixed ? 'yd-affix is-fixed' : 'yd-affix'"
      :style="fixed ? fixedStyle : undefined"
    >
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import "./affix.css";
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { safeQuerySelector } from "../../../utils/safe-query-selector";
import type { AffixEmits, AffixProps } from "./types";

defineOptions({
  name: "YdAffix",
});

interface Props extends AffixProps {}

const props = withDefaults(defineProps<Props>(), {
  offsetTop: 0,
  offsetBottom: undefined,
  target: undefined,
  position: "top",
});

const emit = defineEmits<AffixEmits>();

const rootRef = shallowRef<HTMLElement | null>(null);
const placeholderRef = shallowRef<HTMLElement | null>(null);
const fixed = ref(false);

const placeholderStyle = computed(() =>
  fixed.value
    ? { width: `${placeholderWidth.value}px`, height: `${placeholderHeight.value}px` }
    : undefined,
);

const placeholderWidth = ref(0);
const placeholderHeight = ref(0);

/**
 * ⚠️ 两个偏移量都要归一（第九十一轮）：它们**同时**参与样式与吸顶判定。
 * `NaN` 让 `"top: NaNpx"` 被丢弃（元素落到 `auto`，吸附位置完全失控），
 * 同时让下方 `rect.bottom - containerTop < window.innerHeight - NaN - height`
 * 这个比较恒为 `false` —— 判定永不触发，`fixed` 类加上去了却永远不吸附。
 * 非法值回落 0（与默认一致）；负数保留（偏移到视口外是合法用法）。
 */
function safeOffset(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

const fixedStyle = computed(() => {
  const style: Record<string, string> = { position: "fixed", zIndex: "100" };
  if (props.position === "bottom") {
    style.bottom = `${safeOffset(props.offsetBottom)}px`;
  } else {
    style.top = `${safeOffset(props.offsetTop)}px`;
  }
  return style;
});

function setRootRef(el: unknown) {
  rootRef.value = el as HTMLElement | null;
}
function setPlaceholderRef(el: unknown) {
  placeholderRef.value = el as HTMLElement | null;
}

function getScrollContainer(): HTMLElement | Window {
  if (props.target) {
    // `target` 是消费者传入的裸选择器：写错（`.foo[` / `#1abc`）会让
    // `querySelector` 抛 `DOMException`，而调用点在 `onMounted` 与 target 的
    // watcher 里 —— **组件挂载即崩**。写错与「没匹配到」同语义：回落 window。
    const el = safeQuerySelector(props.target);
    if (el) return el;
  }
  return window;
}

function update() {
  const root = rootRef.value;
  const placeholder = placeholderRef.value;
  if (!root || !placeholder) return;

  if (fixed.value) {
    // 已固定：用占位元素的位置判断是否还原
    const rect = placeholder.getBoundingClientRect();
    const containerTop = getContainerTop();
    if (props.position === "bottom") {
      if (
        rect.bottom - containerTop <
        window.innerHeight - safeOffset(props.offsetBottom) - rect.height
      ) {
        setFixed(false);
      }
    } else if (rect.top - containerTop > safeOffset(props.offsetTop)) {
      setFixed(false);
    }
    return;
  }

  const rect = root.getBoundingClientRect();
  const containerTop = getContainerTop();
  if (props.position === "bottom") {
    if (rect.bottom - containerTop > window.innerHeight - safeOffset(props.offsetBottom)) {
      captureSize();
      setFixed(true);
    }
  } else if (rect.top - containerTop <= safeOffset(props.offsetTop)) {
    captureSize();
    setFixed(true);
  }
}

function getContainerTop(): number {
  if (!props.target) return 0;
  return safeQuerySelector(props.target)?.getBoundingClientRect().top ?? 0;
}

function captureSize() {
  const root = rootRef.value;
  if (!root) return;
  placeholderWidth.value = root.offsetWidth;
  placeholderHeight.value = root.offsetHeight;
}

function setFixed(value: boolean) {
  if (fixed.value === value) return;
  fixed.value = value;
  emit("change", value);
}

function onScroll(e: Event) {
  emit("scroll", e);
  update();
}

let container: HTMLElement | Window | null = null;

function bindContainer() {
  const next = getScrollContainer();
  if (next === container) return;
  container?.removeEventListener("scroll", onScroll);
  container = next;
  container.addEventListener("scroll", onScroll, { passive: true });
}

onMounted(() => {
  bindContainer();
  update();
});

// 动态切换 target：旧容器监听必须摘掉，否则滚动事件挂在不存在的上下文上
watch(
  () => props.target,
  () => bindContainer(),
);

onBeforeUnmount(() => {
  container?.removeEventListener("scroll", onScroll);
});
</script>
