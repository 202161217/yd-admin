/**
 * useDropdownPosition - 下拉定位 Composable
 *
 * 监听 scroll/resize 事件，实时更新下拉浮层相对于触发元素的位置。
 * 支持自动翻转：当下方空间不足时，自动切换到上方显示。
 * 可用于 select、cascader、date-picker 等需要定位浮层的 dropdown 组件。
 */
import { ref, computed, onUnmounted } from "vue";
import type { Ref } from "vue";
import { onEvent } from "../utils/event-registry";

export interface UseDropdownPositionOptions {
  /** 触发元素 ref（用于定位） */
  targetRef: Ref<HTMLElement | null | undefined>;
  /** 浮层可见性 ref */
  visibleRef: Ref<boolean>;
  /** 浮层与触发元素的垂直间距（px） */
  offset?: number;
  /** 浮层 z-index */
  zIndex?: string | number;
  /** 浮层最大高度（px），用于翻转判断 */
  maxHeight?: number;
}

export interface UseDropdownPositionReturn {
  /** 浮层样式对象（绑定到浮层的 :style） */
  style: Ref<Record<string, string>>;
  /** 手动触发位置更新 */
  updatePosition: () => void;
}

/**
 * 下拉浮层定位管理
 *
 * @example
 * ```ts
 * const targetRef = ref<HTMLElement>();
 * const visible = ref(false);
 * const { style, updatePosition } = useDropdownPosition({
 *   targetRef,
 *   visibleRef: visible,
 *   offset: 4,
 * });
 * ```
 */
export function useDropdownPosition(
  options: UseDropdownPositionOptions,
): UseDropdownPositionReturn {
  const { targetRef, visibleRef, offset = 4, zIndex = "2000", maxHeight = 300 } = options;
  const cachedStyle = ref<Record<string, string>>({});

  function updatePosition() {
    if (!targetRef.value || !visibleRef.value) return;
    const rect = targetRef.value.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;

    // Flip: if insufficient space below but enough above, show above
    if (spaceBelow < maxHeight && spaceAbove > spaceBelow) {
      cachedStyle.value = {
        position: "fixed",
        bottom: `${viewportHeight - rect.top + offset}px`,
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        maxHeight: `${maxHeight}px`,
        zIndex: String(zIndex),
        willChange: "transform",
      };
    } else {
      cachedStyle.value = {
        position: "fixed",
        top: `${rect.bottom + offset}px`,
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        maxHeight: `${maxHeight}px`,
        zIndex: String(zIndex),
        willChange: "transform",
      };
    }
  }

  function handleScroll() {
    if (visibleRef.value) updatePosition();
  }

  function handleResize() {
    if (visibleRef.value) updatePosition();
  }

  const unsubscribeScroll = onEvent("scroll", handleScroll, true);
  const unsubscribeResize = onEvent("resize", handleResize);

  onUnmounted(() => {
    unsubscribeScroll();
    unsubscribeResize();
  });

  const style = computed(() => cachedStyle.value);

  return { style, updatePosition };
}
