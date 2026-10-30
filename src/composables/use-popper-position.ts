import { type ComputedRef, type Ref, computed } from "vue";
import {
  computePopperPosition,
  type ComputePopperPositionParams,
  type PopperArrowPlacement,
  type PopperPositionResult,
} from "./popper-position.js";
import { useDirection, mirrorPlacement } from "./use-direction.js";

/**
 * 封装 computePopperPosition 的响应式调用模式。
 *
 * 每个 popper 组件（popover / tooltip / popconfirm）都需要：
 * 1. 监听 repositionKey 触发重算
 * 2. 检查 triggerRef 是否存在
 * 3. 将 DOMRect 转为 PopperRect
 * 4. 调用 computePopperPosition
 * 5. 提取 style / arrowPlacement
 *
 * 本 composable 将上述 1-5 统一处理，组件只需提供 variant-specific 参数。
 */
export interface UsePopperPositionOptions {
  /** 触发元素 ref（来自 usePopper） */
  triggerRef: Ref<HTMLElement | undefined>;
  /** 重定位触发器（来自 usePopper.repositionKey） */
  repositionKey: Ref<number>;
  /**
   * 位置计算参数（除 rect 外的所有参数）。
   * 建议用 computed 包裹，确保 props 变化时自动重算。
   */
  params: ComputedRef<Omit<ComputePopperPositionParams, "rect" | "viewport">>;
  /** 空态默认值（triggerRef 为空时返回） */
  fallback?: { style?: Record<string, string>; arrowPlacement?: PopperArrowPlacement };
}

export interface UsePopperPositionReturn {
  /** 完整的位置计算结果 */
  position: ComputedRef<PopperPositionResult>;
  /** 计算后的 style 对象 */
  style: ComputedRef<Record<string, string>>;
  /** 箭头方位 */
  arrowPlacement: ComputedRef<PopperArrowPlacement>;
}

const EMPTY_STYLE: Record<string, string> = {};

export function usePopperPosition(options: UsePopperPositionOptions): UsePopperPositionReturn {
  const { triggerRef, repositionKey, params, fallback } = options;
  const fallbackStyle = fallback?.style ?? EMPTY_STYLE;
  const fallbackArrow = fallback?.arrowPlacement ?? "top";
  const { isRtl } = useDirection();

  const position = computed<PopperPositionResult>(() => {
    // 滚动/缩放时触发重算
    void repositionKey.value;
    if (!triggerRef.value) {
      return { style: fallbackStyle, arrowPlacement: fallbackArrow };
    }
    const rect = triggerRef.value.getBoundingClientRect();
    return computePopperPosition({
      ...params.value,
      // RTL 下 `placement="left"` 指的是**视觉左侧**，而定位数学吃的是物理方位。
      // 只镜像方位名，**不动 rect 与坐标计算** —— `getBoundingClientRect().left`
      // 是物理左边缘，算出来的位置在两种方向下都正确。
      placement: mirrorPlacement(params.value.placement, isRtl.value),
      rect: {
        top: rect.top,
        left: rect.left,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      },
    });
  });

  const style = computed<Record<string, string>>(() => position.value.style);
  const arrowPlacement = computed<PopperArrowPlacement>(() => position.value.arrowPlacement);

  return { position, style, arrowPlacement };
}
