/**
 * vClickOutside
 *
 * Vue 自定义指令：检测点击元素外部并执行回调
 *
 * @deprecated **库内已无使用方**（浮层组件统一走 `useDropdown` / `usePopper` 的
 * 点击外部判定）。作为公开导出保留以避免破坏性变更；新代码建议直接用
 * `useDropdown` / `usePopper` 组合式函数，自定义场景用公开导出的
 * `isClickOutside` 原语（`import { isClickOutside } from "yd-admin"`）。
 *
 * 支持两种绑定方式：
 * 1. 函数：`v-click-outside="handler"`
 * 2. 对象：`v-click-outside="{ handler, excludeRefs }"`
 *
 * excludeRefs 用于 trigger + menu 分离场景（如 Select、DatePicker），
 * 点击 trigger 不计为"外部"，避免触发关闭。
 *
 * @example
 * ```vue
 * <!-- 简单用法 -->
 * <div v-click-outside="close">
 *   <button @click="open = !open">切换</button>
 * </div>
 * ```
 *
 * @example
 * ```vue
 * <!-- 排除模式 -->
 * <div v-click-outside="{ handler: close, excludeRefs: [triggerRef] }">
 *   内容
 * </div>
 * ```
 */

import type { Directive } from "vue";
import { isClickOutside } from "../utils/click-outside";

export type ClickOutsideHandler = (event: MouseEvent) => void;

export interface ClickOutsideBinding {
  handler: ClickOutsideHandler;
  excludeRefs?: Array<HTMLElement | null | undefined>;
}

export type ClickOutsideValue = ClickOutsideHandler | ClickOutsideBinding;

function isHandler(value: ClickOutsideValue): value is ClickOutsideHandler {
  return typeof value === "function";
}

function normalize(value: ClickOutsideValue): ClickOutsideBinding {
  if (isHandler(value)) {
    return { handler: value };
  }
  return value;
}

function onClickOutside(event: MouseEvent, el: HTMLElement, binding: ClickOutsideBinding): void {
  if (!isClickOutside(event, el, binding.excludeRefs)) return;

  binding.handler(event);
}

export const vClickOutside: Directive<HTMLElement, ClickOutsideValue> = {
  mounted(el, { value }) {
    const binding = normalize(value);
    el.__clickOutsideHandler__ = (event: MouseEvent) => onClickOutside(event, el, binding);

    // 使用 capture phase 避免 stopPropagation 干扰
    document.addEventListener("click", el.__clickOutsideHandler__, true);
  },

  updated(el, { value }) {
    // 清理旧监听
    if (el.__clickOutsideHandler__) {
      document.removeEventListener("click", el.__clickOutsideHandler__, true);
    }

    const binding = normalize(value);
    el.__clickOutsideHandler__ = (event: MouseEvent) => onClickOutside(event, el, binding);

    document.addEventListener("click", el.__clickOutsideHandler__, true);
  },

  unmounted(el) {
    if (el.__clickOutsideHandler__) {
      document.removeEventListener("click", el.__clickOutsideHandler__, true);
      delete el.__clickOutsideHandler__;
    }
  },
};

// 扩展 HTMLElement 以存储内部 handler 引用
declare global {
  interface HTMLElement {
    __clickOutsideHandler__?: (event: MouseEvent) => void;
  }
}
