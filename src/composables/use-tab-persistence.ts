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

  async function loadTabs(): Promise<TabItem[] | null> {
    if (!props.storageKey) return null;
    try {
      return await secureLocal.getItem<TabItem[]>(props.storageKey);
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
