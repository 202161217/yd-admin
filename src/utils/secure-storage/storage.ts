/**
 * Secure storage implementations.
 * Provides SecureStorage (localStorage/sessionStorage) and SecureIndexedDB.
 */

import { logger } from "../logger.js";
import type { StoredItem, StorageType } from "./types";
import { doEncrypt, doDecrypt } from "./crypto-helper";
import { compressString, decompressString } from "../compress.js";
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
      this._storage = this.storageType === "local" ? localStorage : sessionStorage;
    }
    return this._storage;
  }

  /** Get storage type */
  get type(): StorageType {
    return this.storageType;
  }

  /** Whether the storage is ready */
  get ready(): boolean {
    return this.storageType === "session"
      ? !!sessionKey || !!globalSessionStorageKey || !!getEnvSessionKey()
      : !!localStorageKey || !!getEnvKey();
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
        if (import.meta.env.VITE_SESSION_STORAGE_KEY)
          return import.meta.env.VITE_SESSION_STORAGE_KEY;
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
    this.storage.removeItem(key);
  }

  /** Synchronously clear all stored data */
  clear() {
    this.storage.clear();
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
