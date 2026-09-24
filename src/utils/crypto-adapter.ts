import { encrypt, decrypt } from "./crypto.js";

/**
 * Crypto Adapter Interface
 *
 * 允许消费者注入自定义加密实现（如 crypto-js），
 * 默认使用 Web Crypto API (AES-GCM 256 + PBKDF2)，委托给 crypto.ts
 *
 * 使用示例：
 * ```typescript
 * // 使用默认 Web Crypto API
 * import { initSecureStorage } from 'yd-admin';
 * await initSecureStorage();
 *
 * // 使用 crypto-js 适配器
 * import CryptoJS from 'crypto-js';
 * import { initSecureStorage, createCryptoJsAdapter } from 'yd-admin';
 * await initSecureStorage({
 *   crypto: createCryptoJsAdapter(CryptoJS),
 * });
 * ```
 */

export interface CryptoAdapter {
  /** 加密数据，返回加密后的字符串 */
  encrypt(data: string, key: string): Promise<string>;
  /** 解密数据，失败返回 null */
  decrypt(data: string, key: string): Promise<string | null>;
  /** 生成新的加密密钥（可选） */
  generateKey?(): Promise<string>;
}

/**
 * 创建 Web Crypto API 适配器（默认实现）
 * 委托给 crypto.ts 的 encrypt/decrypt（使用 VITE_CRYPTO_SALT 环境变量）
 */
export function createWebCryptoAdapter(): CryptoAdapter {
  return {
    async encrypt(data: string, key: string): Promise<string> {
      return encrypt(data, key);
    },

    async decrypt(data: string, key: string): Promise<string | null> {
      return decrypt(data, key);
    },

    async generateKey(): Promise<string> {
      const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
        "encrypt",
        "decrypt",
      ]);
      const exported = await crypto.subtle.exportKey("raw", key);
      return btoa(String.fromCharCode.apply(null, new Uint8Array(exported) as unknown as number[]));
    },
  };
}

/**
 * crypto-js 适配器工厂函数
 * 适用于使用 crypto-js 的项目
 *
 * @param cryptoJS - crypto-js 的默认导出（消费者传入，避免硬依赖）
 * @param config - 可选配置
 *
 * 使用示例：
 * ```typescript
 * import CryptoJS from 'crypto-js';
 * const adapter = createCryptoJsAdapter(CryptoJS);
 * ```
 */
interface CryptoJsLike {
  AES: {
    encrypt(data: string, key: string): { toString(): string };
    decrypt(data: string, key: string): { toString(encoding: unknown): string };
  };
  enc: { Utf8: unknown };
  lib: { WordArray: { random(size: number): { toString(): string } } };
}

export function createCryptoJsAdapter(
  cryptoJS: CryptoJsLike,
  config?: { keySize?: number },
): CryptoAdapter {
  console.warn(
    "[yd-admin] createCryptoJsAdapter: crypto-js uses AES without key derivation (no PBKDF2). " +
      "For production use, prefer createWebCryptoAdapter (AES-GCM-256 + PBKDF2). " +
      "See: https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html",
  );
  const keySize = config?.keySize || 256;

  return {
    async encrypt(data: string, key: string): Promise<string> {
      return cryptoJS.AES.encrypt(data, key).toString();
    },

    async decrypt(data: string, key: string): Promise<string | null> {
      try {
        const bytes = cryptoJS.AES.decrypt(data, key);
        const result = bytes.toString(cryptoJS.enc.Utf8);
        return result || null;
      } catch {
        return null;
      }
    },

    async generateKey(): Promise<string> {
      return cryptoJS.lib.WordArray.random(keySize / 8).toString();
    },
  };
}

/** 默认的 Web Crypto API 适配器实例 */
export const webCryptoAdapter = createWebCryptoAdapter();
