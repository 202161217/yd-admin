/**
 * useTabPersistence - Tab 持久化 Composable
 *
 * 从 YdTabs 组件中提取标签页存储/加载逻辑，
 * 提供基于 secureLocal 的持久化能力。
 */
import { logger } from "../utils/logger";
import { secureLocal } from "../utils/secure-storage";
import type { TabItem } from "../types";

export interface UseTabPersistenceProps {
  /** secureLocal 存储键名 */
  storageKey?: string;
}

export interface UseTabPersistenceReturn {
  /** 保存标签页数据到 secureLocal */
  saveTabs: (tabs: TabItem[]) => void;
  /** 从 secureLocal 加载标签页数据 */
  loadTabs: () => Promise<TabItem[] | null>;
}

/**
 * Tab 持久化逻辑
 *
 * @param props - 包含 storageKey 的 props 对象（响应式，支持后续变化）
 */
export function useTabPersistence(props: UseTabPersistenceProps): UseTabPersistenceReturn {
  function saveTabs(tabs: TabItem[]): void {
    if (!props.storageKey) return;
    secureLocal.setItem(props.storageKey, tabs).catch((e: unknown) => {
      logger.create("tabs").warn("[YdTabs] Failed to save:", e);
    });
  }

  /**
   * 从存储读回标签页。
   *
   * ⚠️ `secureLocal.getItem<TabItem[]>` 的泛型只是**编译期断言**，运行时拿到的完全
   * 可能是任意 JSON：旧版本结构、被篡改的条目、手动写入的 `"oops"`。调用方
   * （`tabs.vue`）会把结果直接赋给 `internalTabs`，而 `mergedTabs` 的
   * `.find((tab) => tab.key === …)` 与 tab-bar 的渲染都假定它是 `TabItem[]` ——
   * 实测 `[null]` 让 `YdTabs` 挂载即崩（渲染出空 DOM，两条 errorHandler 事件），
   * 字符串则抛未处理的 `TypeError: list.find is not a function`。
   * 因此这里必须做结构校验，不能把泛型当运行时保证。
   */
  async function loadTabs(): Promise<TabItem[] | null> {
    if (!props.storageKey) return null;
    try {
      const raw = await secureLocal.getItem<unknown>(props.storageKey);
      if (!Array.isArray(raw)) return null;
      const valid = raw.filter(
        (item): item is TabItem =>
          !!item &&
          typeof item === "object" &&
          typeof (item as TabItem).key === "string" &&
          typeof (item as TabItem).label === "string",
      );
      return valid.length > 0 ? valid : null;
    } catch (e) {
      logger.create("tabs").warn("[YdTabs] Failed to load:", e);
      return null;
    }
  }

  return {
    saveTabs,
    loadTabs,
  };
}
