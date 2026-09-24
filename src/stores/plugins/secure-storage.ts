/**
 * Pinia 安全存储插件
 * 自动将指定 Store 的数据加密存储到 localStorage/sessionStorage
 *
 * 使用示例：
 * ```typescript
 * import { createPinia } from 'pinia';
 * import { secureStoragePlugin } from 'yd-admin';
 *
 * const pinia = createPinia();
 * pinia.use(secureStoragePlugin());
 *
 * // 使用自定义加密适配器
 * import CryptoJS from 'crypto-js';
 * import { createCryptoJsAdapter } from 'yd-admin';
 * pinia.use(secureStoragePlugin({
 *   crypto: createCryptoJsAdapter(CryptoJS),
 *   stores: {
 *     local: ['config', 'preferences'],
 *     session: ['userInfo', 'session-key'],
 *   },
 * }));
 * ```
 */

import type { PiniaPluginContext } from "pinia";
import type { CryptoAdapter } from "../../utils/crypto-adapter.js";
import {
  secureLocal,
  secureSession,
  initSecureStorage,
  storageReady,
} from "../../utils/secure-storage/index.js";

/** 安全存储插件配置选项 */
export interface SecureStoragePluginOptions {
  /** 自定义加密适配器（默认使用 Web Crypto API AES-GCM 256） */
  crypto?: CryptoAdapter;
  /** 需要加密的 Store 配置 */
  stores?: {
    /** 使用 localStorage 加密的 Store 列表 */
    local?: string[];
    /** 使用 sessionStorage 加密的 Store 列表 */
    session?: string[];
  };
  /** 是否启用调试日志 */
  debug?: boolean;
}

const DEFAULT_STORES = {
  local: ["config", "preferences"],
  session: ["user", "auth"],
};

/**
 * 创建安全存储 Pinia 插件
 *
 * @param options 可选配置
 * @returns Pinia 插件函数
 */
export function secureStoragePlugin(options?: SecureStoragePluginOptions) {
  const storeConfig = options?.stores || DEFAULT_STORES;

  // 如果提供了加密适配器，初始化时传入
  if (options?.crypto) {
    initSecureStorage({ crypto: options.crypto, debug: options?.debug }).catch((err) => {
      console.error("[yd-admin] secureStoragePlugin: initSecureStorage failed", err);
    });
  }

  return ({ store }: PiniaPluginContext) => {
    const isLocal = storeConfig.local?.includes(store.$id) ?? false;
    const isSession = storeConfig.session?.includes(store.$id) ?? false;

    if (!isLocal && !isSession) return;

    const storage = isSession ? secureSession : secureLocal;
    let isDisposed = false;

    // 1. 初始化：从加密存储恢复数据
    const restore = async () => {
      const savedState = await storage.getItem<Record<string, unknown>>(store.$id);
      if (savedState) {
        store.$patch(savedState as unknown as Parameters<typeof store.$patch>[0]);
      }
    };

    // 确保密钥已初始化后再恢复数据 (优化：使用 Promise 替代轮询)
    if (isSession) {
      // 等待 storageReady 后再恢复
      void storageReady.then(restore);
    } else {
      void restore();
    }

    // 2. 监听变化：自动加密保存（带防抖），支持 dispose 清理
    let saveTimeout: ReturnType<typeof setTimeout> | null = null;

    /** 防抖保存 Store 状态到加密存储 */
    const debounceSave = () => {
      if (saveTimeout) clearTimeout(saveTimeout);
      saveTimeout = setTimeout(async () => {
        saveTimeout = null;
        if (isDisposed) return; // 已销毁，不再保存
        try {
          // 只保存纯数据，排除函数和计算属性
          const plainState = { ...store.$state };
          await storage.setItem(store.$id, plainState);
        } catch (err) {
          console.error(`[yd-admin] secureStoragePlugin: failed to save store "${store.$id}"`, err);
        }
      }, 300); // 300ms debounce
    };

    /** 清理定时器，防止 Store 销毁后仍触发保存 */
    const dispose = () => {
      isDisposed = true;
      if (saveTimeout) {
        clearTimeout(saveTimeout);
        saveTimeout = null;
      }
    };

    store.$subscribe(() => {
      debounceSave();
    });

    // 挂载 dispose 到 Store，外部可通过 store.$$secureStorageDispose?.() 调用
    (store as Record<string, unknown>).$$secureStorageDispose = dispose;
  };
}

// 导出初始化函数
export { initSecureStorage };
