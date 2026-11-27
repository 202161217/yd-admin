/**
 * useFocusTrap — 焦点圈闭（WAI-ARIA dialog pattern，a11y 普查 F1）
 *
 * 在模态容器（Modal/Drawer）内循环 Tab 焦点：Shift+Tab 回到末尾、Tab 越过末尾回开头。
 * 由调用方在容器 keydown 时调用 `handleTabKey`；`focusFirst` 用于打开时聚焦首个可聚焦元素。
 */
import type { Ref } from "vue";

/**
 * 可聚焦元素的**候选**选择器（单一来源）。
 *
 * 管三件事：
 *  - 禁用控件必须显式排除：`input` / `textarea` / `select` / `button` 默认都匹配
 *    标签选择器，而 `focus()` 对禁用元素是静默 no-op —— 选中它等于「没有聚焦任何东西」。
 *    弹窗内第一个控件常常是未填完表单时禁用的「确定」。
 *  - `contenteditable` 原生可聚焦，即使没有 `tabindex` 也要算进来。
 *  - `[tabindex]:not([tabindex="-1"])`：`-1` 是「编程聚焦」的惯用值（菜单项、列表行），
 *    必须排除，否则 Tab 会停在设计上不该进 Tab 序的元素上。
 *
 * ⚠️ CSS 无法表达 `tabindex < 0`，`-2` / `-3` 仍会漏进候选集；
 * 裸 `querySelectorAll(FOCUSABLE_SELECTOR)` 只得到**候选**，
 * 要拿到真正可聚焦的元素请用 {@link getFocusableElements}（它还会剔除隐藏元素）。
 */
export const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

/**
 * 元素此刻是否真的可被 `focus()` 拿到。
 *
 * 三条排除项各自对应一类真实事故：
 *  - 负 `tabindex`：HTML 规范规定不可 Tab 且不进入顺序导航（`-1` 以外同样如此）。
 *  - `display:none` / `visibility:hidden` / `hidden`：`focus()` 在真实浏览器里是 no-op，
 *    焦点会留在 `body`。弹窗里「第一步隐藏、第二步显示」的分步表单很常见。
 *  - 不可见的布局盒：`offsetParent === null` / `getClientRects()` 为空覆盖父级
 *    `display:none`，比只查自身 `style` 可靠。
 *
 * 计算样式判据必须**显式查**：happy-dom / jsdom 的 `offsetParent` 与
 * `getClientRects()` 都不反映 `display:none`，只靠它们测试环境完全测不出这类缺陷。
 */
export function isTabbable(el: HTMLElement): boolean {
  if (el.hasAttribute("disabled")) return false;
  if (el.getAttribute("aria-hidden") === "true") return false;
  const tabindex = el.getAttribute("tabindex");
  if (tabindex !== null && Number.isFinite(Number(tabindex)) && Number(tabindex) < 0) return false;
  if (el.hidden) return false;

  const style = typeof getComputedStyle === "function" ? getComputedStyle(el) : null;
  const isFixed = style?.position === "fixed";
  if (style && (style.display === "none" || style.visibility === "hidden")) return false;

  // 布局盒判据：position:fixed 的元素本身没有 offsetParent，仍需保留
  if (!isFixed && typeof el.offsetParent !== "undefined" && el.offsetParent === null) return false;
  if (
    !isFixed &&
    typeof el.getClientRects === "function" &&
    el.getClientRects().length === 0 &&
    // 部分引擎在容器未挂载时也返回空 rects；只有在 style 明确可见时才据此排除
    style?.display !== ""
  ) {
    return false;
  }
  return true;
}

/** 容器内真正可聚焦的元素，按文档顺序 */
export function getFocusableElements(container: ParentNode): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(isTabbable);
}

/**
 * 当前聚焦元素；无 `document`（SSR）时返回 `null`。
 *
 * 弹层组件常在 `watch(..., { immediate: true })` 里记录「打开前的焦点」以便关闭后归还。
 * `immediate` 会在 **setup 阶段同步执行**，而服务端渲染首帧即打开（`modelValue: true`）
 * 时 `document` 不存在 —— 裸读 `document.activeElement` 直接抛
 * `TypeError: Cannot read properties of undefined`，整个页面 SSR 失败。
 */
export function getActiveElement(): HTMLElement | null {
  return typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null);
}

export function useFocusTrap(container: Ref<HTMLElement | null | undefined>) {
  /** 处理容器内 Tab/Shift+Tab（在 @keydown 里仅对 Tab 调用） */
  function handleTabKey(e: KeyboardEvent): boolean {
    if (e.key !== "Tab") return false;
    const panel = container.value;
    if (!panel) return false;
    const focusables = getFocusableElements(panel);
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
    const first = getFocusableElements(panel)[0];
    if (first) first.focus();
    else panel.focus();
  }

  return { handleTabKey, focusFirst };
}
