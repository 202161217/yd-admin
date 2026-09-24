/**
 * Breakpoint Composable (U4)
 * 响应式断点检测 — 窗口 resize 自适应 + SSR 安全
 *
 * 使用项目的 Breakpoint / BREAKPOINT_VALUES 系统。
 *
 * @example
 * ```ts
 * const bp = useBreakpoint();
 * watchEffect(() => {
 *   if (bp.isMobile.value) { /* 移动端处理 *\/ }
 * });
 * ```
 */

import { computed, onMounted, onUnmounted, ref } from "vue";
import type { ComputedRef, Ref } from "vue";
import { BREAKPOINT_VALUES } from "../constants/breakpoints";
import type { Breakpoint } from "../constants/breakpoints";
import { onEvent } from "../utils/event-registry";

export interface UseBreakpointOptions {
  /** 自定义断点覆盖（只传需要改的） */
  breakpoints?: Partial<Record<Breakpoint, number>>;
  /** SSR 初始宽度（仅在 window 不可用时生效） */
  initialWidth?: number;
  /** 防抖等待毫秒数（0 = 不防抖，默认 100） */
  debounce?: number;
}

export interface UseBreakpointReturn {
  /** 当前视口宽度（px） */
  width: Ref<number>;
  /** 当前命中断点 */
  current: ComputedRef<Breakpoint>;
  /** 是否为移动端（宽度 < md 断点 · 768px） */
  isMobile: ComputedRef<boolean>;
  /** 是否为平板或更小（宽度 < lg 断点 · 992px） */
  isMobileOrTablet: ComputedRef<boolean>;
}

/**
 * 响应式断点 composable
 *
 * 自动监听 window.resize，带防抖；组件卸载时自动清理。
 * 返回当前断点、是否为移动端等响应式状态。
 */
export function useBreakpoint(options: UseBreakpointOptions = {}): UseBreakpointReturn {
  const breakpoints = { ...BREAKPOINT_VALUES, ...options.breakpoints };
  const debounceMs = options.debounce ?? 100;

  /** SSR safe：若 window 不可用则使用传入的 initialWidth（默认 1024·lg） */
  const width = ref(
    typeof window !== "undefined" ? window.innerWidth : (options.initialWidth ?? 1024),
  );

  let timer: ReturnType<typeof setTimeout> | null = null;

  function handleResize() {
    if (debounceMs > 0) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        width.value = window.innerWidth;
      }, debounceMs);
    } else {
      width.value = window.innerWidth;
    }
  }

  const unsubscribeResize = onEvent("resize", handleResize);

  onMounted(() => {
    width.value = window.innerWidth;
  });

  onUnmounted(() => {
    unsubscribeResize();
    if (timer) clearTimeout(timer);
    timer = null;
  });

  /** 当前视口所属断点（逻辑参照 BREAKPOINT_VALUES 定义） */
  const current = computed<Breakpoint>(() => {
    const w = width.value;
    if (w >= breakpoints.xxl) return "xxl";
    if (w >= breakpoints.xl) return "xl";
    if (w >= breakpoints.lg) return "lg";
    if (w >= breakpoints.md) return "md";
    if (w >= breakpoints.sm) return "sm";
    return "xs";
  });

  /** 移动端：宽度 < md 断点（768px） */
  const isMobile = computed(() => width.value < breakpoints.md);

  /** 平板／移动端：宽度 < lg 断点（992px） */
  const isMobileOrTablet = computed(() => width.value < breakpoints.lg);

  return { width, current, isMobile, isMobileOrTablet };
}
