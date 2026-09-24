import { encrypt, decrypt } from "../crypto.js";
import type { CryptoAdapter } from "../crypto-adapter.js";

/**
 * Module-level crypto adapter & debug state.
 * Shared across all secure-storage sub-modules via imports.
 */

export let customAdapter: CryptoAdapter | null = null;
export let debugMode = false;

/** Set a custom crypto adapter (overrides built-in crypto) */
export function setAdapter(adapter: CryptoAdapter | null): void {
  customAdapter = adapter;
}

/** Enable/disable debug logging */
export function setDebug(enabled: boolean): void {
  debugMode = enabled;
}

/** Get current active adapter */
export function getActiveAdapter(): CryptoAdapter | null {
  return customAdapter;
}

/** Check if debug mode is active */
export function isDebugMode(): boolean {
  return debugMode;
}

/**
 * Encrypt using custom adapter (if set and key is string) or built-in crypto.
 */
export function doEncrypt(data: string, key: CryptoKey | string): Promise<string> {
  if (customAdapter && typeof key === "string") {
    if (debugMode) {
      console.debug(`[YdAdmin] Using custom adapter to encrypt data (key length: ${key.length})`);
    }
    return customAdapter.encrypt(data, key);
  }
  return encrypt(data, key);
}

/**
 * Decrypt using custom adapter (if set and key is string) or built-in crypto.
 */
export function doDecrypt(data: string, key: CryptoKey | string): Promise<string | null> {
  if (customAdapter && typeof key === "string") {
    if (debugMode) {
      console.debug(`[YdAdmin] Using custom adapter to decrypt data (key length: ${key.length})`);
    }
    return customAdapter.decrypt(data, key);
  }
  return decrypt(data, key);
}
