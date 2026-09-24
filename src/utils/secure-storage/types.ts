import type { CryptoAdapter } from "../crypto-adapter.js";

/** Key source priority levels */
export type KeySource = "config" | "runtime" | "init" | "env" | "dynamic" | "default";

/** Storage backend type */
export type StorageType = "local" | "session";

/** Stored data wrapper with optional expiry */
export interface StoredItem<T> {
  data: T;
  expiresAt?: number;
  createdAt: number;
}

/** Init configuration for secure-storage */
export interface SecureStorageConfig {
  configFile?: string;
  localStorageKey?: string;
  sessionStorageKey?: string;
  storageKey?: string;
  crypto?: CryptoAdapter;
  debug?: boolean;
}

/** HMAC-signed data wrapper */
export interface SignedData<T> {
  data: T;
  signature: string;
  createdAt: number;
}
