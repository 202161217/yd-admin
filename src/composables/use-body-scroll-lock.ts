/**
 * use-body-scroll-lock — 全局引用计数的 body 滚动锁
 *
 * 为什么要引用计数：多个覆盖层（Modal / Drawer / artifact 全屏）可能同时打开。
 * 如果各自直接写 `body.style.overflow`，先关的那个会把 overflow 还原，
 * 后关的那个就「脚下突然能滚了」——背景跟着手指滚动。
 * 只有计数归零才真正解锁，并且还原的是**首个锁住之前**的原值。
 *
 * ```ts
 * const visible = ref(false);
 * useBodyScrollLock(visible);        // 跟随 ref 自动上锁 / 解锁
 * ```
 */
import { onBeforeUnmount, watch, type Ref } from "vue";

/** 当前持锁者数量 */
let lockCount = 0;
/** 首次上锁前的 `body.style.overflow` 原值（可能是内联样式，也可能为空串） */
let savedOverflow = "";

/** 上锁（可重入，必须与 `unlockBodyScroll` 成对） */
export function lockBodyScroll(): void {
  // SSR 没有 body：直接跳过，且**不计入 lockCount**。
  // ⚠️ 顺序不能反：先计数再跳过会在模块级留下一个永远无人解锁的名额，
  // 客户端首次 unlock 就会把它当成别的持锁者，body 从此再也滚不动。
  if (typeof document === "undefined") return;
  if (lockCount === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  lockCount++;
}

/** 解锁（多余的调用是 no-op，不会把计数压成负数） */
export function unlockBodyScroll(): void {
  if (lockCount === 0) return;
  lockCount--;
  // 无 document 的环境下 lockCount 恒为 0，这里只是与 lock 保持对称防御
  if (lockCount === 0 && typeof document !== "undefined") {
    document.body.style.overflow = savedOverflow;
  }
}

/**
 * 跟随 `active` 自动上锁 / 解锁，并在卸载时兜底解锁。
 *
 * ⚠️ 必须用「状态翻转」而非「当前值」来判断：`watch` 回调与 `onBeforeUnmount`
 * 可能对同一个 `active` 各调用一次，不去重就会重复解锁，把计数打穿。
 */
export function useBodyScrollLock(active: Ref<boolean>): void {
  let locked = false;
  const apply = (on: boolean) => {
    if (on === locked) return;
    locked = on;
    if (on) lockBodyScroll();
    else unlockBodyScroll();
  };
  watch(active, apply, { immediate: true });
  onBeforeUnmount(() => apply(false));
}
