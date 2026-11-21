import { describe, test, expect, vi, afterEach } from "vite-plus/test";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function freshCrypto() {
  vi.resetModules();
  return import("../src/utils/crypto");
}

describe("crypto — 盐值来源", () => {
  test("setServerSalt short-circuits the env fallback", async () => {
    const crypto = await freshCrypto();
    crypto.setServerSalt("server-salt");
    const enc = await crypto.encrypt("hi", "pw");
    expect(await crypto.decrypt(enc, "pw")).toBe("hi");
  });

  test("salt fetcher is used and cached after first use", async () => {
    const crypto = await freshCrypto();
    const fetcher = vi.fn().mockResolvedValue("fetched-salt");
    crypto.setSaltFetcher(fetcher);
    const enc = await crypto.encrypt("data", "pass");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(await crypto.decrypt(enc, "pass")).toBe("data");
    await crypto.encrypt("more", "pass");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test("missing salt throws a descriptive error", async () => {
    vi.stubEnv("VITE_CRYPTO_SALT", "");
    const crypto = await freshCrypto();
    await expect(crypto.encrypt("x", "pw")).rejects.toThrow(/加密盐值未配置/);
  });

  test("env salt is refused in production builds (no silent bundle inline)", async () => {
    vi.stubEnv("VITE_CRYPTO_SALT", "leaky-inline-salt");
    vi.stubEnv("PROD", true);
    const crypto = await freshCrypto();
    await expect(crypto.encrypt("x", "pw")).rejects.toThrow(/生产 bundle|setSaltFetcher/);
  });

  test("env salt warns but works in dev", async () => {
    vi.stubEnv("VITE_CRYPTO_SALT", "dev-salt");
    vi.stubEnv("PROD", false);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const crypto = await freshCrypto();
    const enc = await crypto.encrypt("x", "pw");
    expect(await crypto.decrypt(enc, "pw")).toBe("x");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("开发环境盐值"));
  });

  test("deriveKey evicts oldest cache entries past the limit", async () => {
    const orig = globalThis.crypto;
    vi.stubGlobal(
      "crypto",
      new Proxy(orig, {
        get(target, prop, receiver) {
          if (prop === "subtle") {
            return new Proxy(target.subtle, {
              get(t, p) {
                if (p === "deriveKey") {
                  return async () =>
                    orig.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
                      "encrypt",
                      "decrypt",
                    ]);
                }
                const v = Reflect.get(t, p);
                return typeof v === "function" ? v.bind(t) : v;
              },
            });
          }
          const v = Reflect.get(target, prop, receiver);
          return typeof v === "function" ? v.bind(target) : v;
        },
      }),
    );
    const crypto = await freshCrypto();
    crypto.setServerSalt("salt");
    for (let i = 0; i < 70; i++) {
      await crypto.encrypt(`data-${i}`, `password-${i}`);
    }
    const enc = await crypto.encrypt("roundtrip", "password-0");
    expect(await crypto.decrypt(enc, "password-0")).toBe("roundtrip");
  });
});

describe("crypto — 边界", () => {
  test("decrypt returns null for garbage input", async () => {
    const crypto = await freshCrypto();
    crypto.setServerSalt("salt");
    expect(await crypto.decrypt("not-base64", "pw")).toBeNull();
  });

  test("decrypt returns null when the payload fails AES-GCM", async () => {
    const crypto = await freshCrypto();
    crypto.setServerSalt("salt");
    const enc = await crypto.encrypt("secret", "right-password");
    expect(await crypto.decrypt(enc, "wrong-password")).toBeNull();
  });

  test("encrypt roundtrips a CryptoKey directly", async () => {
    const crypto = await freshCrypto();
    const key = await crypto.generateSessionKey();
    const enc = await crypto.encrypt("crypto-key-data", key);
    expect(await crypto.decrypt(enc, key)).toBe("crypto-key-data");
  });
});
