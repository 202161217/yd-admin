/**
 * event-registry.ts
 *
 * 共享事件注册表 —— 单例模式，管理全局 document 事件监听。
 *
 * 问题：多个 Popover / Dropdown / Tooltip 实例各自在 onMounted/onUnmounted
 * 中绑定/解绑 document 事件（click、scroll、resize）。当页面有大量实例时，
 * 导致 N 个相同的 listener 同时存在。
 *
 * 方案：由注册表统一维护一个全局 listener，多个消费者注册自己的回调。
 * - 第一个订阅者注册时绑定全局监听
 * - 最后一个订阅者注销时移除全局监听
 * - 中间无需重复 add/removeEventListener
 *
 * @example
 * ```ts
 * import { onEvent } from "../../utils/event-registry";
 *
 * const unsubscribe = onEvent("click", (event) => {
 *   if (isClickOutside(event, myRef.value)) close();
 * });
 *
 * onUnmounted(unsubscribe);
 * ```
 */

type EventCallback = (event: Event) => void;

// 按事件类型存储订阅回调（使用 capture 与否分别计数）
const subscriptions = new Map<string, Map<EventCallback, boolean>>();
const globalHandlers = new Map<string, EventListener>();

function getKey(type: string, useCapture: boolean): string {
  return `${type}:${useCapture}`;
}

function getSubscriptionCount(type: string, useCapture: boolean): number {
  const subs = subscriptions.get(type);
  if (!subs) return 0;
  let count = 0;
  for (const capture of subs.values()) {
    if (capture === useCapture) count++;
  }
  return count;
}

function ensureGlobalListener(type: string, useCapture: boolean): void {
  const key = getKey(type, useCapture);
  if (globalHandlers.has(key)) return;

  const handler: EventListener = (event: Event) => {
    const subs = subscriptions.get(type);
    if (!subs) return;
    for (const [callback, capture] of subs) {
      if (capture === useCapture) {
        try {
          callback(event);
        } catch (e) {
          console.error(`[event-registry] Error in ${type} handler:`, e);
        }
      }
    }
  };

  globalHandlers.set(key, handler);
  // SSR / 无 DOM 环境：不绑定真实监听（客户端挂载后 onEvent 会重新绑定）
  if (typeof document === "undefined") return;
  document.addEventListener(type, handler, useCapture);
}

function removeGlobalListenerIfEmpty(type: string, useCapture: boolean): void {
  if (getSubscriptionCount(type, useCapture) > 0) return;

  const key = getKey(type, useCapture);
  const handler = globalHandlers.get(key);
  if (handler) {
    if (typeof document !== "undefined") {
      document.removeEventListener(type, handler, useCapture);
    }
    globalHandlers.delete(key);
  }
}

/**
 * 注册一个全局事件回调。
 * 共享 document 级 listener，当第一个订阅者注册时绑定，最后一个注销时自动移除。
 *
 * @param type - 事件类型（'click', 'scroll', 'resize', 'keydown' 等）
 * @param callback - 事件回调
 * @param useCapture - 是否使用 capture phase（默认 false）
 * @returns 取消订阅函数 —— 在组件 onUnmounted 中调用
 */
export function onEvent(type: string, callback: EventCallback, useCapture = false): () => void {
  if (!subscriptions.has(type)) {
    subscriptions.set(type, new Map());
  }

  const subs = subscriptions.get(type)!;
  subs.set(callback, useCapture);
  ensureGlobalListener(type, useCapture);

  return () => {
    subs.delete(callback);
    if (subs.size === 0) {
      subscriptions.delete(type);
    }
    removeGlobalListenerIfEmpty(type, useCapture);
  };
}

/**
 * 获取当前活跃的全局 listener 数量（用于调试/测试）
 */
export function getActiveListenerCount(): number {
  return globalHandlers.size;
}

/**
 * 获取当前注册的回调数量（用于调试/测试）
 */
export function getSubscriptionCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const [type, subs] of subscriptions) {
    counts[type] = subs.size;
  }
  return counts;
}
