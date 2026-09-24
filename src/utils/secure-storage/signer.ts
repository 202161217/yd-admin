import type { SignedData } from "./types";

const encoder = new TextEncoder();

/**
 * 从主加密密钥派生独立的 HMAC 签名密钥
 * 使用 HKDF 派生，确保签名与加密使用不同的密钥材料
 */
async function deriveSignKey(encryptionKey: string): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(encryptionKey),
    "HKDF",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: encoder.encode("yd-admin-sign-salt"),
      info: encoder.encode("hmac-signing-key"),
    },
    keyMaterial,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/**
 * Generate HMAC-SHA256 signature for data integrity verification.
 * 使用独立派生的签名密钥，与加密密钥分离
 */
export async function signData(data: string, key: string): Promise<string> {
  const signKey = await deriveSignKey(key);
  const signature = await crypto.subtle.sign("HMAC", signKey, encoder.encode(data));
  return btoa(String.fromCharCode.apply(null, new Uint8Array(signature) as unknown as number[]));
}

/**
 * Verify HMAC-SHA256 signature.
 */
export async function verifyData(data: string, signature: string, key: string): Promise<boolean> {
  try {
    const signKey = await deriveSignKey(key);
    const signatureBytes = Uint8Array.from(atob(signature), (c) => c.charCodeAt(0));
    return crypto.subtle.verify("HMAC", signKey, signatureBytes, encoder.encode(data));
  } catch {
    return false;
  }
}

export type { SignedData };
