/**
 * isClickOutside
 *
 * 共享的"点击外部"检测函数。
 * 供 useDropdown composable 和 v-click-outside 指令共用，
 * 避免两套重复的点击外部检测逻辑。
 *
 * @param event - MouseEvent 事件对象
 * @param target - 主元素（点击在此元素内部不计为"外部"）
 * @param excludeRefs - 额外排除元素列表（点击在这些元素内部也不计为"外部"）
 * @returns 如果点击在 target 和所有 excludeRefs 外部则返回 true
 *
 * @example
 * ```ts
 * import { isClickOutside } from "../../utils/click-outside";
 *
 * function handleClick(event: MouseEvent) {
 *   if (isClickOutside(event, containerRef.value, [triggerRef.value])) {
 *     close();
 *   }
 * }
 * ```
 */
export function isClickOutside(
  event: MouseEvent,
  target: HTMLElement | null | undefined,
  excludeRefs?: Array<HTMLElement | null | undefined>,
): boolean {
  const clickTarget = event.target as Node | null;
  if (!clickTarget || !target) return false;

  // 点击在 main target 内部 → 不是外部
  if (target.contains(clickTarget)) return false;

  // 点击在排除元素内部 → 不是外部
  if (excludeRefs) {
    for (const refEl of excludeRefs) {
      if (refEl?.contains(clickTarget)) return false;
    }
  }

  return true;
}
