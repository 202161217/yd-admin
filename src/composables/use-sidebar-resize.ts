import { ref, onUnmounted } from "vue";
import { onEvent } from "../utils/event-registry";

/**
 * 归一宽度上下界：非有限值丢弃（min → 0，max → `MAX_SIDEBAR_WIDTH`），`min > max` 时交换。
 *
 * 与 `clampWidth` 共用同一套规则 —— `aria-valuemin`/`aria-valuemax` 必须用归一后的值，
 * 否则会出现 `aria-valuemin="400" aria-valuemax="200"` 这种三元组自相矛盾
 * （ARIA 明确要求 min ≤ max），而视觉上宽度其实已被夹进交换后的区间。
 *
 * ⚠️ `max` 的兜底必须是**有限数**：`aria-valuemax="Infinity"` 不是合法 ARIA 值。
 * 取一个远大于任何真实侧栏的宽度（`MAX_SIDEBAR_WIDTH`），实际不会限制任何布局。
 */
export const MAX_SIDEBAR_WIDTH = 100000;

export function normalizeWidthBounds(min: number, max: number): [number, number] {
  let lo = Number.isFinite(min) ? Math.max(0, min) : 0;
  let hi = Number.isFinite(max) ? max : MAX_SIDEBAR_WIDTH;
  if (lo > hi) [lo, hi] = [hi, lo];
  return [lo, hi];
}

/**
 * 把目标宽度夹进 `[min, max]`，并防御脏值。
 *
 * 三层都必须过这里（初值 / 拖拽 / 键盘），因为它们共用同一个 `localWidth`，
 * 而 `localWidth` 同时驱动三样东西：`width: ${localWidth}px` 的内联样式、
 * `aria-valuenow` 以及 `aria-valuemin`/`aria-valuemax` 三元组。
 *
 * ⚠️ 为什么不能只写 `Math.max(min, Math.min(max, x))`：
 *  - `NaN` 会**原样穿透**（两个 `Math` 调用都返回 `NaN`）→ `aria-valuenow="NaN"`、
 *    `width: NaNpx`（浏览器丢弃声明，侧栏宽度退回 auto）；
 *  - `min > max`（消费者可能把两个 prop 传反）时结果恒为 `min`，**高于 `max`** ——
 *    ARIA 明确禁止 `aria-valuenow > aria-valuemax`；
 *  - 负数会产出 `width: -50px`，整条声明被丢弃。
 * 因此先归一上下界（非有限值丢弃、`min > max` 时交换），再夹值。
 */
function clampWidth(value: number, min: number, max: number): number {
  const [lo, hi] = normalizeWidthBounds(min, max);
  if (!Number.isFinite(value)) return lo;
  return Math.min(hi, Math.max(lo, value));
}

export function useSidebarResize(options: {
  initialWidth?: number;
  minWidth: () => number;
  maxWidth: () => number;
  onWidthChange?: (width: number) => void;
}) {
  const draggable = ref(false);
  // 初值同样要夹：`expandedWidth` 是消费者传入的 prop，可以小于 minWidth、
  // 大于 maxWidth，甚至是负数 / NaN。
  const localWidth = ref(
    clampWidth(options.initialWidth ?? 200, options.minWidth(), options.maxWidth()),
  );
  let startX = 0;
  let startWidth = 0;
  let unsubscribeMove: (() => void) | null = null;
  let unsubscribeUp: (() => void) | null = null;

  // mousemove/mouseup 只在拖拽期间订阅 document：空闲时页面没有任何全局监听
  function handleDragMove(e: MouseEvent) {
    if (!draggable.value) return;
    const delta = e.clientX - startX;
    // 非法坐标（合成事件 / 已移除的元素可能给出 NaN）直接忽略：
    // 落进 clampWidth 会退化成「跳到最小宽度」，用户看到侧栏突然收窄。
    if (!Number.isFinite(delta)) return;
    const newWidth = clampWidth(startWidth + delta, options.minWidth(), options.maxWidth());
    localWidth.value = newWidth;
    options.onWidthChange?.(newWidth);
  }

  function handleDragEnd() {
    if (!draggable.value) return;
    draggable.value = false;
    unsubscribeMove?.();
    unsubscribeMove = null;
    unsubscribeUp?.();
    unsubscribeUp = null;
  }

  function handleDragStart(e: MouseEvent) {
    e.preventDefault();
    if (draggable.value) return;
    draggable.value = true;
    startX = e.clientX;
    startWidth = localWidth.value;
    unsubscribeMove = onEvent("mousemove", (e) => handleDragMove(e as MouseEvent));
    unsubscribeUp = onEvent("mouseup", handleDragEnd);
  }

  /** 键盘调整宽度（a11y：拖拽手柄可聚焦，←/→ 步进，Home/End 到边界） */
  function nudgeWidth(delta: number) {
    // 非法步长（NaN/Infinity）忽略：`localWidth + NaN` 会落进 clampWidth 的
    // 「非有限值 → 下界」分支，表现为「按一下方向键侧栏跳到最窄」。
    if (!Number.isFinite(delta)) return;
    const newWidth = clampWidth(localWidth.value + delta, options.minWidth(), options.maxWidth());
    if (newWidth === localWidth.value) return;
    localWidth.value = newWidth;
    options.onWidthChange?.(newWidth);
  }

  onUnmounted(() => {
    unsubscribeMove?.();
    unsubscribeMove = null;
    unsubscribeUp?.();
    unsubscribeUp = null;
  });

  return { draggable, localWidth, handleDragStart, nudgeWidth };
}
