/**
 * useFocusTrap — 焦点圈闭（WAI-ARIA dialog pattern，a11y 普查 F1）
 *
 * 在模态容器（Modal/Drawer）内循环 Tab 焦点：Shift+Tab 回到末尾、Tab 越过末尾回开头。
 * 由调用方在容器 keydown 时调用 `handleTabKey`；`focusFirst` 用于打开时聚焦首个可聚焦元素。
 */
import type { Ref } from "vue";

export const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

export function useFocusTrap(container: Ref<HTMLElement | null | undefined>) {
  /** 处理容器内 Tab/Shift+Tab（在 @keydown 里仅对 Tab 调用） */
  function handleTabKey(e: KeyboardEvent): boolean {
    if (e.key !== "Tab") return false;
    const panel = container.value;
    if (!panel) return false;
    const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    if (focusables.length === 0) return false;
    // 长度守卫已保证两端元素存在
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    const active = document.activeElement as HTMLElement | null;
    if (e.shiftKey && (active === first || active === panel)) {
      e.preventDefault();
      last.focus();
      return true;
    }
    if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
      return true;
    }
    return false;
  }

  /** 聚焦容器内第一个可聚焦元素（无则聚焦容器本身） */
  function focusFirst(): void {
    const panel = container.value;
    if (!panel) return;
    const first = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    if (first) first.focus();
    else panel.focus();
  }

  return { handleTabKey, focusFirst };
}
