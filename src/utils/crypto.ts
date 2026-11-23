/**
 * Web Crypto API 加密工具
 * 使用 AES-GCM 算法进行对称加密
 *
 * ⚠️ 安全警告:
 * 盐值不应暴露在客户端代码中。生产环境应从服务端动态获取盐值。
 *
 * 环境变量 (仅用于开发环境):
 * - VITE_CRYPTO_SALT: 开发环境盐值 (生产环境应使用服务端盐值)
 *
 * 使用方式:
 * 1. 开发环境: 设置 VITE_CRYPTO_SALT 环境变量
 * 2. 生产环境: 调用 setServerSalt() 从服务端获取盐值
 */

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * 加密盐值
 * 生产环境应通过 setServerSalt() 从服务端设置
 */
let _CRYPTO_SALT: string | undefined;

/**
 * 盐值获取回调 (用于异步从服务端获取)
 */
let _saltFetcher: (() => Promise<string>) | undefined;

/**
 * 设置服务端盐值获取函数
 * 推荐在应用初始化时调用，从服务端获取盐值
 *
 * @example
 * ```ts
 * import { setSaltFetcher } from './utils/crypto';
 *
 * // 在应用启动时设置
 * setSaltFetcher(async () => {
 *   const response = await fetch('/api/crypto/salt');
 *   const { salt } = await response.json();
 *   return salt;
 * });
 * ```
 */
export function setSaltFetcher(fetcher: () => Promise<string>): void {
  _saltFetcher = fetcher;
}

/**
 * 直接设置盐值 (用于服务端已获取的场景)
 */
export function setServerSalt(salt: string): void {
  _CRYPTO_SALT = salt;
}

/**
 * 获取加密盐值
 * 优先级: 缓存 > 服务端获取 > 开发环境变量
 *
 * ⚠️ 环境变量兜底**仅限开发环境**：`import.meta.env` 的值在构建期内联进 bundle，
 * 生产走这条路径等于把盐值公开发给所有访问者。生产必须 `setSaltFetcher()` /
 * `setServerSalt()`，缺省直接抛错（fail fast），不做静默降级。
 */
async function getCryptoSalt(): Promise<string> {
  if (_CRYPTO_SALT !== undefined) {
    return _CRYPTO_SALT;
  }

  // 尝试从服务端获取
  if (_saltFetcher) {
    _CRYPTO_SALT = await _saltFetcher();
    return _CRYPTO_SALT;
  }

  const envSalt = import.meta.env?.VITE_CRYPTO_SALT;
  if (!envSalt) {
    throw new Error(
      "[crypto] 加密盐值未配置。生产环境请调用 setSaltFetcher() 从服务端获取，开发环境请设置 VITE_CRYPTO_SALT",
    );
  }
  if (import.meta.env?.PROD) {
    throw new Error(
      "[crypto] 检测到 VITE_CRYPTO_SALT 被内联进生产 bundle —— 盐值会随静态资源公开。请在应用启动时改用 setSaltFetcher() 从服务端获取盐值",
    );
  }
  console.warn("[crypto] 正在使用开发环境盐值 VITE_CRYPTO_SALT（仅限开发）");
  _CRYPTO_SALT = envSalt;
  return _CRYPTO_SALT;
}

/**
 * 密钥派生缓存
 * 避免每次加密/解密都重新派生密钥 (PBKDF2 100000 次迭代开销较大)
 *
 * 安全设计:
 * - 缓存 key 使用密码的 SHA-256 哈希作为 Map key，避免明文密码驻留内存
 * - 每个密码条目使用独立的随机盐值 (16字节)，增强安全性
 * - 缓存条目设有上限，防止内存耗尽
 */
const MAX_CACHE_SIZE = 64;
const keyCache = new Map<string, { key: CryptoKey; salt: Uint8Array }>();

/**
 * 对密码做 SHA-256 哈希，用作缓存的 Map key
 * 避免明文密码作为 key 驻留在堆内存中
 */
async function hashPasswordForCache(password: string): Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(password));
  const hashArray = new Uint8Array(hashBuffer);
  return Array.from(hashArray, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 清理密钥缓存 (在需要时调用, 如密码变更)
 */
export function clearKeyCache(): void {
  keyCache.clear();
}

/**
 * 从字符串密钥派生 CryptoKey
 * 使用缓存避免重复派生
 */
async function deriveKey(password: string): Promise<CryptoKey> {
  const cacheKey = await hashPasswordForCache(password);

  // 检查缓存
  const cached = keyCache.get(cacheKey);
  if (cached) {
    return cached.key;
  }

  // 缓存满时淘汰最早条目
  if (keyCache.size >= MAX_CACHE_SIZE) {
    const firstKey = keyCache.keys().next().value;
    if (firstKey !== undefined) keyCache.delete(firstKey);
  }

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveKey"],
  );

  // 使用盐值 + 密码哈希的组合盐值
  // 确保相同密码始终产生相同密钥，同时每个密码有不同的盐值
  const envSalt = encoder.encode(await getCryptoSalt());
  const passwordHash = await crypto.subtle.digest("SHA-256", encoder.encode(password));
  const salt = new Uint8Array(envSalt.length + 16);
  salt.set(envSalt);
  salt.set(new Uint8Array(passwordHash).slice(0, 16), envSalt.length);

  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt,
      iterations: 600000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );

  // 使用哈希后的 key 缓存，避免明文密码驻留内存
  keyCache.set(cacheKey, { key, salt });
  return key;
}

/**
 * 生成随机会话密钥 (AES-GCM 256位)
 */
export async function generateSessionKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

/**
 * 加密数据
 * @param data 要加密的字符串
 * @param key 加密密钥 (CryptoKey 或 字符串)
 * @returns Base64 编码的密文 (包含 IV)
 */
export async function encrypt(data: string, key: CryptoKey | string): Promise<string> {
  const cryptoKey = typeof key === "string" ? await deriveKey(key) : key;
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    cryptoKey,
    encoder.encode(data),
  );

  // 拼接 IV + 密文 并转为 Base64
  const combined = new Uint8Array(iv.length + new Uint8Array(encrypted).length);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), iv.length);

  const CHUNK_SIZE = 8192;
  let binary = "";
  for (let i = 0; i < combined.length; i += CHUNK_SIZE) {
    binary += String.fromCharCode.apply(
      null,
      combined.subarray(i, i + CHUNK_SIZE) as unknown as number[],
    );
  }
  return btoa(binary);
}

/**
 * 解密数据
 * @param base64Data Base64 编码的密文
 * @param key 解密密钥
 * @returns 解密后的字符串，失败返回 null
 */
export async function decrypt(base64Data: string, key: CryptoKey | string): Promise<string | null> {
  try {
    const cryptoKey = typeof key === "string" ? await deriveKey(key) : key;
    const combined = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));

    const iv = combined.slice(0, 12);
    const data = combined.slice(12);

    const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, cryptoKey, data);

    return decoder.decode(decrypted);
  } catch {
    // 解密失败，返回 null
    return null;
  }
}
