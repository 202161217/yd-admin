import { getCurrentScope, onScopeDispose } from "vue";

export interface UseResizeObserverReturn {
  /**
   * 观察目标元素（单目标替换语义：重复调用先断开旧实例再观察新目标）。
   * 目标为空或环境无 ResizeObserver（SSR / 测试桩缺失）时静默跳过。
   */
  observe: (target: Element) => void;
  /** 断开全部观察；幂等，可安全重复调用 */
  disconnect: () => void;
}

/**
 * 共享的 ResizeObserver 生命周期管理（T1.3-B）。
 *
 * 统一此前散落在 table-virtual / menu-masonry / chart / knowledge-graph / tab-bar
 * 各处手写的「let 变量 + new + onUnmounted(disconnect)」三件套：实例与清理收口于此，
 * **observe 的时机仍由调用方决定**（watch / mounted），本组合式函数只管实例与清理。
 * 所属 effect scope 销毁时自动断开（在组件 setup 外调用时不挂载清理钩子）。
 */
export function useResizeObserver(callback: ResizeObserverCallback): UseResizeObserverReturn {
  let observer: ResizeObserver | null = null;

  function disconnect(): void {
    observer?.disconnect();
    observer = null;
  }

  function observe(target: Element): void {
    if (!target || typeof ResizeObserver === "undefined") return;
    disconnect();
    observer = new ResizeObserver(callback);
    observer.observe(target);
  }

  if (getCurrentScope()) onScopeDispose(disconnect);

  return { observe, disconnect };
}
