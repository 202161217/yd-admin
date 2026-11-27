/**
 * 读取系统的「减少动态效果」偏好，并把滚动行为归一。
 *
 * `tokens/animation.css` 已经在 `prefers-reduced-motion: reduce` 下把
 * `scroll-behavior` 强制为 `auto !important`，但**它只对省略 `behavior` 的滚动生效**：
 * 按 CSSOM View 规范，`behavior: "smooth"` 是「无条件平滑动画」，只有 `"auto"`/省略
 * 才会去读元素的 `scroll-behavior` 计算值。因此任何写死 `{ behavior: "smooth" }`
 * 的 `scrollIntoView` / `scrollTo`、以及手写 rAF 缓动（`YdBackTop`），都完全绕过
 * 那份 CSS 契约 —— 前庭功能障碍用户打开系统开关后这些滚动照旧全速动画
 * （WCAG 2.1 SC 2.3.3）。
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}
