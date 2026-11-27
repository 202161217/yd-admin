/**
 * Secure storage implementations.
 * Provides SecureStorage (localStorage/sessionStorage) and SecureIndexedDB.
 */

import { logger } from "../logger.js";
import type { StoredItem, StorageType } from "./types";
import { doEncrypt, doDecrypt, getActiveAdapter } from "./crypto-helper";
import { compressString, decompressString, isDecompressSupported } from "../compress.js";
import { getSafeStorage } from "../safe-storage.js";
import {
  localStorageKey,
  globalLocalStorageKey,
  getEnvKey,
  getEnvSessionKey,
  sessionKey,
  globalSessionStorageKey,
  localKeySource,
  setStorageEncryptionKey,
  setSessionStorageEncryptionKey,
} from "./key-resolver";

// ===== IndexedDB Config =====

export interface IndexedDBConfig {
  /** Database name */
  dbName?: string;
  /** Object store name */
  storeName?: string;
  /** Encryption key */
  key?: string;
  /** DB version */
  version?: number;
}

// ===== SecureStorage (localStorage/sessionStorage) =====

/**
 * 本环境是否具备解密所需的 Web Crypto 能力。
 *
 * `crypto` 对象在 HTTP 页面里存在，但 **`crypto.subtle` 只在安全上下文（HTTPS / localhost）可用** ——
 * 非安全上下文里它是 `undefined`，`deriveKey` 一调 `crypto.subtle.digest` 就抛 `TypeError`，
 * 而 `decrypt()` 会把它吞成 `null`，与「密文损坏」完全同形。用自定义适配器时能力由适配器提供。
 */
function isCryptoCapable(): boolean {
  if (getActiveAdapter()) return true;
  return typeof globalThis.crypto?.subtle?.decrypt === "function";
}

class SecureStorage {
  private _storage: Storage | null = null;
  private storageType: StorageType;

  constructor(type: "local" | "session") {
    this.storageType = type;
  }

  private get storage(): Storage {
    if (!this._storage) {
      // ⚠️ 用 `getSafeStorage` 而非裸取：本 getter 被 `setItem`/`getItem`（在 try 内）
      // 与 `removeItem`/`clear`（自身 try 内）调用，但**也可能被外部直接触发**。
      // 存储被禁用时构造函数不抛、首次访问才抛 —— 让错误留在调用方的 try 里，
      // 而不是从 getter 泄漏出去（第九十三轮）。
      const resolved = getSafeStorage(this.storageType === "local" ? "local" : "session");
      if (!resolved) throw new Error("[secure-storage] 存储不可访问（storage unavailable）");
      this._storage = resolved;
    }
    return this._storage;
  }

  /** Get storage type */
  get type(): StorageType {
    return this.storageType;
  }

  /** Whether the storage is ready */
  get ready(): boolean {
    if (this.storageType === "session")
      return !!sessionKey || !!globalSessionStorageKey || !!getEnvSessionKey();
    // ⚠️ `globalLocalStorageKey` 必须计入：`setStorageEncryptionKey()` 写的是它，
    // 而 `isStorageReady()` 也把它算作「已就绪」。此前两处口径不一致 ——
    // 公开 API 设了密钥后 `isStorageReady() === true`，本 getter 却仍报 `false`。
    // ⚠️ `localStorageKey` 是模块级状态，不触碰浏览器存储；只有 `getEnvKey()` 可能抛
    // （PROD 缺配置）—— 那是**配置缺失**信号，保留抛出以便调用方尽早发现（第九十三轮核对）
    return !!localStorageKey || !!globalLocalStorageKey || !!getEnvKey();
  }

  /**
   * Get the current encryption key for this storage type.
   */
  private getCurrentKey(): CryptoKey | string {
    if (this.storageType === "session") {
      // Prefer dynamic CryptoKey
      if (sessionKey) return sessionKey;
      // ⚠️ `globalSessionStorageKey` 必须**无条件**参与，这是 `setSessionStorageEncryptionKey()`
      // 与 `createSecureStorage("session", key)` 的唯一写入点。旧写法把它嵌在
      // `sessionKeyIsString` 分支里，而该标志只由 `initSecureStorage()` 置位 ——
      // 于是「只调公开 API、不 init」的路径上设的密钥完全不参与加密，
      // 与第 212 轮 local 侧修掉的缺陷 A 同形。
      if (globalSessionStorageKey) return globalSessionStorageKey;
      // `getEnvSessionKey()` 读的就是 `VITE_SESSION_STORAGE_KEY`（惰性缓存），
      // 不必再单独判 `sessionKeyIsString`。
      return getEnvSessionKey();
    }
    // ⚠️ `globalLocalStorageKey` 是 `setStorageEncryptionKey()`（根 barrel 公开导出）
    // 与 `createSecureStorage(type, key)` 唯一写入点。此前这里只读 `localStorageKey`
    // 与 env —— 于是公开 API 设的密钥**完全不参与加密**：实测用 KEY-A 写入的记录
    // 能被 KEY-B 的实例读出明文，因为两次都落到了 env / 空串派生的同一个常量密钥上。
    return localStorageKey || globalLocalStorageKey || getEnvKey();
  }

  /**
   * Write an encrypted value.
   */
  async setItem<T = unknown>(
    key: string,
    value: T,
    options?: { expiresIn?: number; compress?: boolean },
  ): Promise<void> {
    const currentKey = this.getCurrentKey();
    // ⚠️ 密码学上「空串」不是「无密钥」而是**一把人人持有的钥匙**：
    // `deriveKey("")` 会派生出一把确定的 AES 密钥，任何读到实现的人都能解开。
    // 而 `VITE_STORAGE_KEY` 缺失 + 消费者从未 `initSecureStorage()` 时正是空串
    // —— 实测另一个同样无密钥的实例可以原样读回明文（`key-resolver.ts` 的
    // 「宁可读不到，也不要假加密」在 init 路径已落实，未 init 这条路径此前漏掉）。
    //
    // ⚠️ 同时必须 **reject** 而不是静默 return：旧行为对 session 分支只 warn 后
    // resolve，「写成功了」与「什么都没落盘」在调用方看来完全一致（第 212 轮纪律）。
    // 判据直接用「即将拿去加密的那把钥匙」，不要另列模块状态清单 ——
    // 旧清单只认 `sessionKey` / `globalSessionStorageKey`，漏掉 env 密钥那一支。
    if (!currentKey) {
      const hint = this.storageType === "session" ? "VITE_SESSION_STORAGE_KEY" : "VITE_STORAGE_KEY";
      const message = `[secure-storage] ${this.storageType}Storage key not ready, refusing to write "${key}" (await initSecureStorage() or set ${hint})`;
      logger.storage.error(message);
      throw new Error(message);
    }
    try {
      const now = Date.now();
      const stored: StoredItem<T> = {
        data: value,
        createdAt: now,
        expiresAt: options?.expiresIn ? now + options.expiresIn * 1000 : undefined,
      };
      let json = JSON.stringify(stored);

      // Optional gzip compression
      if (options?.compress) {
        json = await compressString(json);
      }

      const encrypted = await doEncrypt(json, currentKey);
      this.storage.setItem(key, encrypted);
    } catch (error) {
      // ⚠️ 加密失败必须**拒绝**，不能 resolve。
      // 静默吞掉会让「写入成功」与「什么都没落盘」在调用方看来完全一致：
      // 加密链路的每一次失败（盐值未配置 / 非安全上下文没有 `crypto.subtle` /
      // 配额超限）都表现为「setItem 正常返回、getItem 读回 null、零报错」。
      // 同族的 `SecureIndexedDB.setItem` 一直是 reject 的，这里对齐。
      // 三个消费方（chat store / tabs 持久化 / pinia 插件）都已有 try/catch 或 `.catch`。
      logger.storage.error(`failed to encrypt "${key}":`, error);
      throw error;
    }
  }

  /**
   * Read and decrypt a value.
   */
  async getItem<T>(key: string): Promise<T | null> {
    const currentKey = this.getCurrentKey();

    // ⚠️ 能力缺失与数据损坏必须分开处理（第一百三十九轮的同一条纪律在本函数里的第二处）。
    // 非安全上下文（HTTP 页面 / 沙箱 iframe）没有 `crypto.subtle`，`decrypt()` 把它吞成
    // `null` —— 若按「损坏」删除，一次「这台设备暂时解不开」就被兑现成**永久数据销毁**，
    // 换回 HTTPS 也读不回来了。此时保留条目、按「读不到」返回 null。
    // 自定义适配器自带实现，不受浏览器能力影响，故走正常路径。
    if (!isCryptoCapable()) {
      logger.storage.warn(`cannot decrypt "${key}": crypto.subtle unavailable in this context`);
      return null;
    }

    try {
      const encrypted = this.storage.getItem(key);
      if (!encrypted) return null;

      let json = await doDecrypt(encrypted, currentKey);
      if (!json) {
        this.removeItem(key);
        return null;
      }

      // Decompress (best-effort)
      try {
        const decompressed = await decompressString(json);
        if (decompressed !== null) json = decompressed;
      } catch {
        // Not compressed
      }

      // ⚠️ 走到这里 json 仍是 `gz:` 前缀 ⇒ 本环境没有 DecompressionStream
      //（emit 端有、这里没有：同域换浏览器 / 老 Safari / 内嵌 WebView）。
      // 此时 `JSON.parse` 必然失败，随后被下面的 catch 当成损坏数据**删除** ——
      // 临时能力缺失不该造成永久数据销毁。保留条目、按「读不到」返回 null，
      // 换回支持的环境仍能解出原文。
      if (json.startsWith("gz:") && !isDecompressSupported()) {
        logger.storage.warn(
          `"${key}" is gzip-compressed but this environment cannot decompress it`,
        );
        return null;
      }

      const stored = JSON.parse(json) as StoredItem<T>;

      // Check expiry
      if (stored.expiresAt && Date.now() > stored.expiresAt) {
        this.removeItem(key);
        return null;
      }

      return stored.data;
    } catch (error) {
      // ⚠️ 这里只能「清理损坏条目」，不能靠裸 `this.storage.removeItem`：
      // `storage` getter 在存储不可访问时会**二次抛出**，破坏「读失败 → null」的契约。
      // `this.removeItem` 自带 try/catch —— 存储真的不可访问时删除静默失败，
      // 条目随之保留（换个上下文仍能读），正是期望行为（第九十三轮的同类处置）。
      // 能力缺失已在上方提前返回，走到这里的都是「存储可访问 + 内容坏了」。
      this.removeItem(key);
      logger.storage.warn(`failed to read "${key}":`, error);
      return null;
    }
  }

  /** Synchronously remove a key */
  removeItem(key: string) {
    // ⚠️ 本方法会在 `getItem` 的 catch 里被调用 —— 那里刚刚吞掉的很可能正是
    // 「存储不可访问」（sandbox iframe 抛 SecurityError）。若此处再裸取一次，
    // 异常会从 catch 分支里**二次抛出**，破坏「读失败 → null」的契约（第九十三轮）。
    try {
      this.storage.removeItem(key);
    } catch {
      /* 存储不可用：删除无意义，静默跳过 */
    }
  }

  /** Synchronously clear all stored data */
  clear() {
    try {
      this.storage.clear();
    } catch {
      /* 存储不可用：静默跳过 */
    }
  }
}

// ===== Factory & Exported Instances =====

/**
 * Create a SecureStorage instance.
 *
 * 注意：`key` 不是实例私有密钥，而是写入**模块级运行时密钥**
 * （等价于 `setStorageEncryptionKey` / `setSessionStorageEncryptionKey`），
 * 同 `type` 的既有单例与之后创建的实例都会改用它 —— 因此传入 `key` 会让
 * `secureLocal` / `secureSession` 读不回用旧密钥写入的记录。需要隔离命名空间
 * 时请用不同的 `storageKey` 前缀，而不是不同的密钥。
 *
 * @param type Storage type
 * @param key Optional runtime encryption key (module-wide, not per-instance)
 */
export function createSecureStorage(type: StorageType, key?: string): SecureStorage {
  const instance = new SecureStorage(type);
  if (key) {
    if (type === "local") {
      setStorageEncryptionKey(key);
    } else {
      setSessionStorageEncryptionKey(key);
    }
  }
  return instance;
}

/** Singleton SecureStorage for localStorage */
export const secureLocal = new SecureStorage("local");
/** Singleton SecureStorage for sessionStorage */
export const secureSession = new SecureStorage("session");

// ===== SecureIndexedDB =====

export class SecureIndexedDB {
  private db: IDBDatabase | null = null;
  private config: Required<Pick<IndexedDBConfig, "dbName" | "storeName" | "version">> & {
    key?: string;
  };

  constructor(config: IndexedDBConfig = {}) {
    this.config = {
      dbName: config.dbName || "secure-db",
      storeName: config.storeName || "secure-store",
      version: config.version || 1,
      key: config.key || localStorageKey || globalLocalStorageKey || getEnvKey(),
    };
  }

  /** Current database name */
  get dbName(): string {
    return this.config.dbName;
  }

  /** Current object store name */
  get storeName(): string {
    return this.config.storeName;
  }

  /** Open the IndexedDB database */
  async open(): Promise<void> {
    const cfg = this.config;
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(cfg.dbName, cfg.version);

      request.onerror = () => reject(request.error);
      // ⚠️ 别的标签页持有旧版本连接时，升级会一直等待 —— 没有 `onblocked` 处理器时
      // 本 Promise **永不 settle**，`await open()` 静默挂死、连错误都看不到。
      // 与 `getItem` 缺 `tx.onerror` 是同一族的「不 settle」缺陷。
      request.onblocked = () =>
        reject(
          new Error(
            `[secure-storage] IndexedDB "${cfg.dbName}" upgrade blocked by another connection; close other tabs and retry`,
          ),
        );
      request.onsuccess = () => {
        this.db = request.result;
        // ⚠️ 不接管 `versionchange` 会让本连接永久阻挡其他标签页的升级（对方随即
        // 命中上面的 `onblocked`）。收到通知后主动让位，下次访问时重新 `open()`。
        this.db.onversionchange = () => {
          this.close();
        };
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(cfg.storeName)) {
          db.createObjectStore(cfg.storeName, { keyPath: "key" });
        }
      };
    });
  }

  /** Close the database */
  close(): void {
    this.db?.close();
    this.db = null;
  }

  /** Update the encryption key */
  setKey(key: string): void {
    this.config.key = key;
  }

  /** Get key source description */
  getKeySource(): string {
    return localKeySource || "init";
  }

  /** Get the encryption key */
  get key(): string {
    return this.config.key || globalLocalStorageKey || getEnvKey();
  }

  /** Write encrypted data */
  async setItem<T = unknown>(
    key: string,
    value: T,
    options?: { expiresIn?: number; compress?: boolean },
  ): Promise<void> {
    // ⚠️ 与 `SecureStorage.setItem` 的密钥守卫同一条纪律：空串不是「无密钥」而是
    // **一把人人持有的钥匙**（`deriveKey("")` 是确定的）。实测无密钥写入后，
    // 另一个同样无密钥的实例能原样读回明文 —— 与第 213 轮修复的 local 侧缺陷同形。
    // 判据直接用 `this.key`（唯一实际参与加密的那份状态），不要另列模块状态清单。
    const currentKey = this.key;
    if (!currentKey) {
      const message = `[secure-storage] indexedDB key not ready, refusing to write "${key}" (set key / await initSecureStorage() or set VITE_STORAGE_KEY)`;
      logger.storage.error(message);
      throw new Error(message);
    }

    if (!this.db) await this.open();

    const now = Date.now();
    const stored: StoredItem<T> = {
      data: value,
      createdAt: now,
      expiresAt: options?.expiresIn ? now + options.expiresIn * 1000 : undefined,
    };

    let dataToStore = JSON.stringify(stored);

    if (options?.compress) {
      dataToStore = await compressString(dataToStore);
    }

    const encrypted = await doEncrypt(dataToStore, currentKey);

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, "readwrite");
      const store = tx.objectStore(this.storeName);
      store.put({ key, value: encrypted });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /** Read and decrypt data */
  async getItem<T>(key: string): Promise<T | null> {
    if (!this.db) await this.open();

    // ⚠️ 与 `SecureStorage.getItem` 同一条纪律：能力缺失时**不删条目**，按「读不到」返回 null。
    // 本类的 catch 本来就不删，但缺这条守卫时会先走一遍必然失败的 `doDecrypt`，
    // 且失败原因（无 `crypto.subtle`）与「密文损坏」在日志里完全同形。
    if (!isCryptoCapable()) {
      logger.storage.warn(`cannot decrypt "${key}": crypto.subtle unavailable in this context`);
      return null;
    }

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, "readonly");
      const store = tx.objectStore(this.storeName);
      const request = store.get(key);

      // ⚠️ 只有 `request.onerror` 是不够的：事务级中止（`abort` / 配额 / 版本冲突）
      // 不会触发请求的 onerror，Promise 将**永不 settle** —— 调用方 `await` 挂死且无诊断，
      // 与「记录不存在」在类型上也无法区分。同类的 `setItem` 一直是接 `tx.onerror` 的。
      tx.onerror = () => reject(tx.error);
      tx.onabort = () =>
        reject(tx.error ?? new Error("[secure-storage] IndexedDB transaction aborted"));

      request.onsuccess = async () => {
        if (!request.result) {
          resolve(null);
          return;
        }

        try {
          const encrypted = request.result.value;
          const decrypted = await doDecrypt(encrypted, this.key);
          if (!decrypted) {
            // ⚠️ 不删条目：解不开可能是能力/密钥问题，销毁数据是不可逆的（第 139 / 212 轮）。
            resolve(null);
            return;
          }

          let jsonStr = decrypted;
          try {
            const decompressed = await decompressString(decrypted);
            if (decompressed !== null) jsonStr = decompressed;
          } catch {
            // Not compressed
          }

          const stored = JSON.parse(jsonStr) as StoredItem<T>;

          if (stored.expiresAt && Date.now() > stored.expiresAt) {
            this.removeItem(key);
            resolve(null);
            return;
          }

          resolve(stored.data);
        } catch {
          resolve(null);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  /** Delete a key */
  removeItem(key: string): void {
    if (!this.db) return;
    const tx = this.db.transaction(this.storeName, "readwrite");
    tx.objectStore(this.storeName).delete(key);
  }

  /** Clear all data */
  clear(): void {
    if (!this.db) return;
    const tx = this.db.transaction(this.storeName, "readwrite");
    tx.objectStore(this.storeName).clear();
  }
}
