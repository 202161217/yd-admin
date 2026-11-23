/**
 * Secure storage implementations.
 * Provides SecureStorage (localStorage/sessionStorage) and SecureIndexedDB.
 */

import { logger } from "../logger.js";
import type { StoredItem, StorageType } from "./types";
import { doEncrypt, doDecrypt } from "./crypto-helper";
import { compressString, decompressString } from "../compress.js";
import { getSafeStorage } from "../safe-storage.js";
import {
  localStorageKey,
  getEnvKey,
  getEnvSessionKey,
  sessionKey,
  sessionKeyIsString,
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
    // ⚠️ `localStorageKey` 是模块级状态，不触碰浏览器存储；只有 `getEnvKey()` 可能抛
    // （PROD 缺配置）—— 那是**配置缺失**信号，保留抛出以便调用方尽早发现（第九十三轮核对）
    return !!localStorageKey || !!getEnvKey();
  }

  /**
   * Get the current encryption key for this storage type.
   */
  private getCurrentKey(): CryptoKey | string {
    if (this.storageType === "session") {
      // Prefer dynamic CryptoKey
      if (sessionKey) return sessionKey;
      // Custom string key
      if (sessionKeyIsString) {
        if (globalSessionStorageKey) return globalSessionStorageKey;
        if (import.meta.env?.VITE_SESSION_STORAGE_KEY)
          return import.meta.env?.VITE_SESSION_STORAGE_KEY;
      }
      return getEnvSessionKey();
    }
    return localStorageKey || getEnvKey();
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
    if (this.storageType === "session" && !sessionKey && !globalSessionStorageKey) {
      logger.storage.warn(`sessionStorage key not ready, write "${key}" skipped`);
      return;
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
      logger.storage.warn(`failed to encrypt "${key}":`, error);
    }
  }

  /**
   * Read and decrypt a value.
   */
  async getItem<T>(key: string): Promise<T | null> {
    const currentKey = this.getCurrentKey();
    try {
      const encrypted = this.storage.getItem(key);
      if (!encrypted) return null;

      let json = await doDecrypt(encrypted, currentKey);
      if (!json) {
        this.storage.removeItem(key);
        return null;
      }

      // Decompress (best-effort)
      try {
        const decompressed = await decompressString(json);
        if (decompressed !== null) json = decompressed;
      } catch {
        // Not compressed
      }

      const stored = JSON.parse(json) as StoredItem<T>;

      // Check expiry
      if (stored.expiresAt && Date.now() > stored.expiresAt) {
        this.storage.removeItem(key);
        return null;
      }

      return stored.data;
    } catch {
      this.storage.removeItem(key);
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
 * Create an independent SecureStorage instance.
 * @param type Storage type
 * @param key Optional independent encryption key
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
      key: config.key || localStorageKey || getEnvKey(),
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
      request.onsuccess = () => {
        this.db = request.result;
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
    return this.config.key || getEnvKey();
  }

  /** Write encrypted data */
  async setItem<T = unknown>(
    key: string,
    value: T,
    options?: { expiresIn?: number; compress?: boolean },
  ): Promise<void> {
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

    const encrypted = await doEncrypt(dataToStore, this.key);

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

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(this.storeName, "readonly");
      const store = tx.objectStore(this.storeName);
      const request = store.get(key);

      request.onsuccess = async () => {
        if (!request.result) {
          resolve(null);
          return;
        }

        try {
          const encrypted = request.result.value;
          const decrypted = await doDecrypt(encrypted, this.key);
          if (!decrypted) {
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
