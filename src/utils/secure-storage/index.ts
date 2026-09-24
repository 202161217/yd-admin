/**
 * Secure storage barrel exports.
 *
 * Provides encrypted localStorage/sessionStorage and IndexedDB wrappers.
 */
export type { KeySource, StorageType, StoredItem, SecureStorageConfig, SignedData } from "./types";

export type { CryptoAdapter } from "../crypto-adapter.js";

export { signData, verifyData } from "./signer";

export {
  customAdapter,
  debugMode,
  setAdapter,
  setDebug,
  getActiveAdapter,
  isDebugMode,
  doEncrypt,
  doDecrypt,
} from "./crypto-helper";

export {
  globalLocalStorageKey,
  globalSessionStorageKey,
  localKeySource,
  sessionKeySource,
  sessionKey,
  sessionKeyIsString,
  localStorageKey,
  storageReady,
  setStorageEncryptionKey,
  setSessionStorageEncryptionKey,
  getKeySource,
  resetStorageKey,
  isStorageReady,
  initSecureStorage,
  rotateStorageKey,
} from "./key-resolver";

export { createSecureStorage, secureLocal, secureSession, SecureIndexedDB } from "./storage";
export type { IndexedDBConfig } from "./storage";
