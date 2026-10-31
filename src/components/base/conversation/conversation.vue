<template>
  <div
    ref="containerRef"
    :class="classes"
    role="log"
    :aria-live="ariaLive"
    :aria-busy="ariaBusy ? 'true' : undefined"
    aria-relevant="additions"
    @scroll="handleScroll"
  >
    <slot />

    <!-- Scroll to bottom button -->
    <Transition name="yd-conversation-fade">
      <button
        v-if="showScrollButton"
        type="button"
        :class="scrollButtonClasses"
        :aria-label="t('conversation.scrollToBottom')"
        @click="scrollToBottom"
      >
        <YdIcon name="chevronDown" :size="20" />
      </button>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import "./conversation.css";
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdConversation",
});

interface Props {
  /** 尺寸 */
  size?: ComponentSize;
  /** 是否显示滚动按钮 */
  hideScrollButton?: boolean;
  /** 滚动阈值 */
  scrollThreshold?: number;
  /** aria-live 模式（off = 不向辅助技术播报） */
  ariaLive?: "off" | "polite" | "assertive";
  /**
   * 是否处于「忙」态（`aria-busy`）。
   *
   * 流式输出时必须置 true：辅助技术会**挂起播报**，直到它翻回 false 才把
   * 这段时间内的更新**整体播报一次**。这是「流式不刷屏、结束后念一遍」的正确做法。
   *
   * ⚠️ 不要试图用「流式中把 `ariaLive` 设成 off、结束时设回 polite」来代替：
   * 切换 live region 的**取值不会播报已有内容**，播报只在该区域生效**之后**
   * 发生的变化上触发，那样做结果是全程静音、结束时也不播。
   */
  ariaBusy?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  hideScrollButton: false,
  scrollThreshold: 100,
  ariaLive: "polite",
  ariaBusy: false,
});

const emit = defineEmits<{
  (e: "scroll", event: Event): void;
}>();

const { size: configSize } = useConfig();
const { t } = useI18nSafe();
const containerRef = ref<HTMLElement>();
const isAtBottom = ref(true);

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() => cn("yd-conversation", `yd-conversation--${resolvedSize.value}`));

const showScrollButton = computed(() => !props.hideScrollButton && !isAtBottom.value);

const scrollButtonClasses = computed(() =>
  cn("yd-conversation__scroll-btn", `yd-conversation__scroll-btn--${resolvedSize.value}`),
);

// rAF 节流：滚动事件高频触发，仅取每帧最后一次
let rafId: number | null = null;

function handleScroll(event: Event) {
  if (rafId !== null) return;
  rafId = requestAnimationFrame(() => {
    rafId = null;
    syncAtBottom(event.target as HTMLElement);
    emit("scroll", event);
  });
}

function syncAtBottom(target: HTMLElement) {
  const { scrollTop, scrollHeight, clientHeight } = target;
  const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
  isAtBottom.value = distanceFromBottom <= props.scrollThreshold;
}

function scrollToBottom() {
  if (containerRef.value) {
    containerRef.value.scrollTop = containerRef.value.scrollHeight;
  }
}

/**
 * 仅在用户已位于底部附近时跟随滚动。
 * 用于流式输出场景：用户上滑阅读历史时不打断。
 */
function followIfAtBottom() {
  const el = containerRef.value;
  if (!el) return;
  syncAtBottom(el);
  if (isAtBottom.value) {
    el.scrollTop = el.scrollHeight;
  }
}

/**
 * 在「原地重排」时保持视口锚点不动（R15）。
 *
 * 场景：切换回答版本、折叠展开等**列表条数不变、某条消息高度变化**的更新。
 * 浏览器默认只保证 `scrollTop` 不变；一旦锚点**上方**的高度变化，整个视口就会被推移，
 * 表现为「切个版本，读到的位置跳走了」。
 *
 * @param anchor 视口锚点元素（通常是正在变化的那条消息根节点）
 * @param mutate 触发 DOM 更新的同步函数；内部会在 `nextTick` 之后校正
 * @returns 实际校正的位移量（`0` 表示无需校正，便于测试直接断言）
 */
async function preserveScroll(anchor: HTMLElement | null, mutate: () => void): Promise<number> {
  const el = containerRef.value;
  if (!el || !anchor) {
    mutate();
    return 0;
  }
  const before = anchor.getBoundingClientRect().top;
  mutate();
  await nextTick();
  // ⚠️ 判断锚点是否还在容器内，**不要**用 `anchor.isConnected`：
  // 那要求整棵树挂在 `document` 上，游离渲染（单测默认挂载方式、脱离文档的片段）
  // 会恒为 `false`，把校正整体静默关掉。`contains` 只看父子关系，语义也更准
  // ——我们要防的是「锚点已被卸载」（此时 rect 全 0，校正会算出垃圾位移）。
  if (!el.contains(anchor)) return 0;
  const delta = anchor.getBoundingClientRect().top - before;
  if (delta === 0) return 0;
  const max = Math.max(el.scrollHeight - el.clientHeight, 0);
  el.scrollTop = Math.min(Math.max(el.scrollTop + delta, 0), max);
  // 校正后同步一次「是否在底部」，否则回底浮钮的显隐会与真实位置脱节
  syncAtBottom(el);
  return delta;
}

onMounted(() => {
  syncAtBottom(containerRef.value as HTMLElement);
});

onBeforeUnmount(() => {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
  }
});

defineExpose({
  scrollToBottom,
  followIfAtBottom,
  getIsAtBottom: () => isAtBottom.value,
  preserveScroll,
});
</script>
