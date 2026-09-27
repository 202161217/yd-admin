/**
 * crypto-adapter 测试 — Web Crypto 与 crypto-js 适配器工厂。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import {
  createWebCryptoAdapter,
  createCryptoJsAdapter,
  webCryptoAdapter,
} from "../src/utils/crypto-adapter";

// ⚠️ Web Crypto 适配器走 `src/utils/crypto.ts`，其 `getCryptoSalt()` 在
// `VITE_CRYPTO_SALT` 未配置时直接抛错（**不是**静默降级）。此前依赖根目录 `.env`，
// 但 `.env` 被 gitignore，CI 上必然失败；显式 stub 让测试自包含。
// 注意：`vi.restoreAllMocks()` 不清理 `stubEnv`（两者生命周期独立），故不必在 afterEach 重设。
vi.stubEnv("VITE_CRYPTO_SALT", "vitest-crypto-salt");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createWebCryptoAdapter", () => {
  test("encrypt/decrypt round-trips through Web Crypto", async () => {
    const adapter = createWebCryptoAdapter();
    const encrypted = await adapter.encrypt("hello secret", "web-crypto-key");
    expect(typeof encrypted).toBe("string");
    expect(encrypted.length).toBeGreaterThan(0);
    expect(await adapter.decrypt(encrypted, "web-crypto-key")).toBe("hello secret");
  });

  test("generateKey returns a base64 string", async () => {
    const adapter = createWebCryptoAdapter();
    const key = await adapter.generateKey();
    expect(typeof key).toBe("string");
    expect(key.length).toBeGreaterThan(0);
  });

  test("webCryptoAdapter is a ready instance", () => {
    expect(typeof webCryptoAdapter.encrypt).toBe("function");
    expect(typeof webCryptoAdapter.decrypt).toBe("function");
  });
});

describe("createCryptoJsAdapter", () => {
  const aesEncrypt = vi.fn().mockReturnValue({ toString: () => "encrypted" });
  const aesDecrypt = vi.fn().mockReturnValue({ toString: () => "decrypted" });
  const random = vi.fn().mockReturnValue({ toString: () => "random-hex" });

  const fakeCryptoJS = {
    AES: { encrypt: aesEncrypt, decrypt: aesDecrypt },
    enc: { Utf8: {} },
    lib: { WordArray: { random } },
  };

  afterEach(() => {
    aesEncrypt.mockClear();
    aesDecrypt.mockClear();
    random.mockClear();
  });

  test("warns that crypto-js lacks key derivation", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    createCryptoJsAdapter(fakeCryptoJS as never);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("crypto-js uses AES"));
    warn.mockRestore();
  });

  test("encrypt delegates to cryptoJS.AES", async () => {
    const adapter = createCryptoJsAdapter(fakeCryptoJS as never);
    await expect(adapter.encrypt("data", "key")).resolves.toBe("encrypted");
    expect(aesEncrypt).toHaveBeenCalledWith("data", "key");
  });

  test("decrypt returns utf8 result or null when empty", async () => {
    const adapter = createCryptoJsAdapter(fakeCryptoJS as never);
    await expect(adapter.decrypt("cipher", "key")).resolves.toBe("decrypted");

    aesDecrypt.mockReturnValueOnce({ toString: () => "" });
    await expect(adapter.decrypt("cipher", "key")).resolves.toBeNull();
  });

  test("decrypt returns null when cryptoJS throws", async () => {
    aesDecrypt.mockImplementationOnce(() => {
      throw new Error("bad cipher");
    });
    const adapter = createCryptoJsAdapter(fakeCryptoJS as never);
    await expect(adapter.decrypt("broken", "key")).resolves.toBeNull();
  });

  test("generateKey uses word array random with configurable key size", async () => {
    const adapter = createCryptoJsAdapter(fakeCryptoJS as never, { keySize: 128 });
    await expect(adapter.generateKey()).resolves.toBe("random-hex");
    expect(random).toHaveBeenCalledWith(16);
  });
});
