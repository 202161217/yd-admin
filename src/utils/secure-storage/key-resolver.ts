import { generateSessionKey } from "../crypto.js";
import { getSafeStorage } from "../safe-storage.js";
import type { KeySource, StorageType, SecureStorageConfig } from "./types";
import { setAdapter, setDebug, doEncrypt, doDecrypt } from "./crypto-helper";

// ===== Module-level key state =====

export let globalLocalStorageKey: string | null = null;
export let globalSessionStorageKey: string | null = null;
export let configLocalStorageKey: string | undefined;
export let configSessionStorageKey: string | undefined;
export let localKeySource: KeySource = "default";
export let sessionKeySource: KeySource = "dynamic";
export let sessionKey: CryptoKey | null = null;
export let sessionKeyIsString = false;

// Resolved localStorage key (cached after init)
export let localStorageKey: string | null = null;

// Ready promise
let storageReadyResolve: (() => void) | null = null;
export const storageReady = new Promise<void>((resolve) => {
  storageReadyResolve = resolve;
});

/**
 * 惰性获取 VITE_STORAGE_KEY 环境变量
 * 只在首次调用时读取，避免模块加载时立即检查 env var
 */
let _ENV_KEY: string | undefined;

export function getEnvKey(): string {
  if (_ENV_KEY === undefined) {
    _ENV_KEY = import.meta.env?.VITE_STORAGE_KEY || "";
    if (import.meta.env?.PROD && !_ENV_KEY) {
      throw new Error("[secure-storage] 生产环境必须配置 VITE_STORAGE_KEY 环境变量");
    }
  }
  return _ENV_KEY;
}

/**
 * 惰性获取 VITE_SESSION_STORAGE_KEY 环境变量
 * 只在首次调用时读取，避免模块加载时立即检查 env var
 */
let _ENV_SESSION_KEY: string | undefined;

export function getEnvSessionKey(): string {
  if (_ENV_SESSION_KEY === undefined) {
    _ENV_SESSION_KEY = import.meta.env?.VITE_SESSION_STORAGE_KEY || "";
    if (import.meta.env?.PROD && !_ENV_SESSION_KEY) {
      throw new Error("[secure-storage] 生产环境必须配置 VITE_SESSION_STORAGE_KEY 环境变量");
    }
  }
  return _ENV_SESSION_KEY;
}

// ===== Key Management API =====

export function setStorageEncryptionKey(key: string): void {
  globalLocalStorageKey = key;
  localKeySource = "runtime";
}

export function setSessionStorageEncryptionKey(key: string): void {
  globalSessionStorageKey = key;
  sessionKeySource = "runtime";
}

export function getKeySource(type: StorageType): KeySource {
  return type === "local" ? localKeySource : sessionKeySource;
}

export function resetStorageKey(type: StorageType): void {
  if (type === "local") {
    globalLocalStorageKey = null;
    localKeySource = "dynamic";
  } else {
    globalSessionStorageKey = null;
    sessionKeySource = "dynamic";
    sessionKey = null;
  }
}

export function isStorageReady(): boolean {
  return !!localStorageKey || !!sessionKey || !!globalLocalStorageKey || !!globalSessionStorageKey;
}

export function markReady(): void {
  if (storageReadyResolve) {
    storageReadyResolve();
    storageReadyResolve = null;
  }
}

// ===== Key Resolution =====

/** Fetch encryption keys from a JSON config file (opt-in). Only called when configFile is explicitly provided. */
async function fetchConfigKeys(filePath: string): Promise<{ local?: string; session?: string }> {
  if (configLocalStorageKey) {
    return { local: configLocalStorageKey, session: configSessionStorageKey || undefined };
  }
  // 安全检查: 远程配置文件必须使用 HTTPS，防止中间人攻击截获加密密钥
  if (filePath.startsWith("http://")) {
    if (import.meta.env?.DEV) {
      console.warn(
        "[secure-storage] configFile must use HTTPS. Rejecting HTTP URL to prevent MITM attacks.",
      );
    }
    return {};
  }
  try {
    const response = await fetch(filePath, { cache: "no-store" });
    if (response.ok) {
      const cfg = await response.json();
      if (cfg.localStorageKey || cfg.sessionStorageKey || cfg.storageKey) {
        configLocalStorageKey = cfg.storageKey || cfg.localStorageKey || undefined;
        configSessionStorageKey = cfg.sessionStorageKey || cfg.storageKey || undefined;
        return { local: configLocalStorageKey, session: configSessionStorageKey };
      }
    }
  } catch {
    /* silent */
  }
  return {};
}

async function resolveLocalKey(
  config?: SecureStorageConfig,
): Promise<{ key: string; source: KeySource }> {
  if (globalLocalStorageKey) return { key: globalLocalStorageKey, source: "runtime" };
  if (config?.localStorageKey || config?.storageKey)
    return { key: config.localStorageKey || config.storageKey!, source: "init" };
  if (config?.configFile) {
    const cfg = await fetchConfigKeys(config.configFile);
    if (cfg.local) return { key: cfg.local, source: "config" };
  }
  if (import.meta.env?.VITE_STORAGE_KEY)
    return { key: import.meta.env?.VITE_STORAGE_KEY, source: "env" };
  // ⚠️ DEV 无配置时返回 "dynamic"（由调用方生成随机密钥），**不能**返回空串。
  //
  // 2026-11-02 修复：此前这里先 warn "Using dynamic key" 然后
  // `return { key: getEnvKey(), source: "default" }` —— 但 DEV 下 `getEnvKey()`
  // 返回 `""`，于是：
  //   ① 若 VITE_CRYPTO_SALT 也缺失，`setItem` 静默丢弃写入（storage.ts 的 catch 只 warn）；
  //   ② 若 salt 存在，则以**空密码**派生 AES 密钥落盘 —— 任何读到代码的人都能解密。
  // 警告文案与行为相反，掩盖了这个问题。session 侧一直是对的（source: "dynamic"
  // → initSecureStorage 里真正调 generateSessionKey()），local 侧对齐即可。
  // PROD 走 getEnvKey() 会直接抛错（见其实现），不受影响。
  if (import.meta.env?.DEV) {
    console.warn(
      "[yd-admin] No local storage key configured. Using a per-session random key " +
        "(data will NOT be readable after reload). Set VITE_STORAGE_KEY in .env for stable encryption.",
    );
    return { key: "", source: "dynamic" };
  }
  return { key: getEnvKey(), source: "default" };
}

async function resolveSessionKey(
  config?: SecureStorageConfig,
): Promise<{ key: string; source: KeySource }> {
  if (globalSessionStorageKey) return { key: globalSessionStorageKey, source: "runtime" };
  if (config?.sessionStorageKey || config?.storageKey)
    return { key: config.sessionStorageKey || config.storageKey!, source: "init" };
  if (config?.configFile) {
    const cfg = await fetchConfigKeys(config.configFile);
    if (cfg.session) return { key: cfg.session, source: "config" };
  }
  if (import.meta.env?.VITE_SESSION_STORAGE_KEY)
    return { key: import.meta.env?.VITE_SESSION_STORAGE_KEY, source: "env" };
  if (import.meta.env?.DEV) {
    console.warn(
      "[yd-admin] No session storage key configured. Using dynamic key. Set VITE_SESSION_STORAGE_KEY in .env for stable encryption.",
    );
  }
  return { key: getEnvSessionKey(), source: "dynamic" };
}

// ===== Initialization =====

export async function initSecureStorage(config?: SecureStorageConfig): Promise<void> {
  if (config?.crypto) {
    setAdapter(config.crypto);
  } else {
    setAdapter(null);
  }
  if (config?.debug !== undefined) setDebug(config.debug);

  const localResolved = await resolveLocalKey(config);
  if (localResolved.source === "dynamic") {
    // DEV 无配置：生成**随机字符串密钥**（local 走 deriveKey 的字符串路径）。
    // 用 crypto.randomUUID 足够——它只在本进程生命周期内有效，用于避免「空密码
    // 派生密钥」这种可被任何人解密的情况。代价是刷新后旧数据读不出来，
    // 这在 DEV 下是正确取舍（宁可读不到，也不要假加密）。
    localStorageKey = `dev-${crypto.randomUUID()}`;
  } else {
    localStorageKey = localResolved.key;
  }
  localKeySource = localResolved.source;

  const sessionResolved = await resolveSessionKey(config);
  if (sessionResolved.source === "dynamic") {
    sessionKey = await generateSessionKey();
    sessionKeyIsString = false;
  } else {
    sessionKey = null;
    sessionKeyIsString = true;
    // Store resolved string key so getCurrentKey() can find it
    if (!globalSessionStorageKey) {
      globalSessionStorageKey = sessionResolved.key;
    }
  }
  sessionKeySource = sessionResolved.source;

  markReady();
}

// ===== Key rotation migration =====

export async function rotateStorageKey(
  type: StorageType,
  newKey: string,
  storage?: Storage,
): Promise<void> {
  // ⚠️ 未显式传 `storage` 时必须走 `getSafeStorage`：裸取 `localStorage`/`sessionStorage`
  // 在存储被禁用的上下文里抛 SecurityError（第九十三轮）。此时没有可迁移的条目，
  // 但**密钥状态仍要更新** —— 后续写入应当用新密钥，否则轮换静默失效。
  const targetStorage = storage ?? getSafeStorage(type === "local" ? "local" : "session");
  const keys: string[] = [];
  if (targetStorage) {
    try {
      for (let i = 0; i < targetStorage.length; i++) {
        keys.push(targetStorage.key(i)!);
      }
    } catch {
      /* 存储不可枚举：等同于没有可迁移条目 */
    }
  }
  if (type === "local") {
    const oldKey = globalLocalStorageKey || localStorageKey || getEnvKey();
    globalLocalStorageKey = newKey;
    localStorageKey = newKey;
    localKeySource = "runtime";
    if (targetStorage)
      for (const key of keys) {
        try {
          const encrypted = targetStorage.getItem(key);
          if (!encrypted) continue;
          const decrypted = await doDecrypt(encrypted, oldKey);
          if (!decrypted) continue;
          const reEncrypted = await doEncrypt(decrypted, newKey);
          targetStorage.setItem(key, reEncrypted);
        } catch {
          /* skip */
        }
      }
  } else {
    const oldKey = globalSessionStorageKey || getEnvSessionKey();
    globalSessionStorageKey = newKey;
    sessionKeySource = "runtime";
    if (targetStorage)
      for (const key of keys) {
        try {
          const encrypted = targetStorage.getItem(key);
          if (!encrypted) continue;
          const decrypted = await doDecrypt(encrypted, oldKey);
          if (!decrypted) continue;
          const reEncrypted = await doEncrypt(decrypted, newKey);
          targetStorage.setItem(key, reEncrypted);
        } catch {
          /* skip */
        }
      }
  }
}
