/**
 * secure-storage 扩展测试 — key-resolver 分支、storage 边界与 SecureIndexedDB。
 * 每个用例通过 vi.resetModules 获得全新模块状态以覆盖各密钥来源分支。
 */
import { describe, test, expect, vi, afterEach, beforeEach } from "vite-plus/test";

// ⚠️ 加密链路要求 `VITE_CRYPTO_SALT`：`src/utils/crypto.ts` 的 `getCryptoSalt()`
// 在未配置时直接抛错，而 `secure-storage` 的 `setItem` 会**静默吞掉**该异常
// （`catch` 里只 warn）→ 表现为「写入成功但读回 null、零报错」。
// 此前靠仓库根目录 `.env` 提供，而 `.env` 被 gitignore 排除：本地有文件才绿、CI 必然红。
//
// 必须放在 `beforeEach`（而非模块顶层）：下方 `afterEach` 调用了 `vi.unstubAllEnvs()`
// 反注册所有 env stub，模块顶层的 stub 只在**首个用例前**有效、第二个用例起就丢了。
vi.stubEnv("VITE_CRYPTO_SALT", "vitest-crypto-salt");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

beforeEach(() => {
  vi.stubEnv("VITE_CRYPTO_SALT", "vitest-crypto-salt");
});

async function freshModules() {
  vi.resetModules();
  return await Promise.all([
    import("../src/utils/secure-storage/key-resolver"),
    import("../src/utils/secure-storage/storage"),
  ]);
}

describe("key-resolver — 环境变量", () => {
  test("getEnvKey reads the env var once", async () => {
    vi.stubEnv("VITE_STORAGE_KEY", "env-key");
    const [kr] = await freshModules();
    expect(kr.getEnvKey()).toBe("env-key");
    // 已缓存，后续修改 env 不影响
    vi.stubEnv("VITE_STORAGE_KEY", "changed");
    expect(kr.getEnvKey()).toBe("env-key");
  });

  test("getEnvKey returns empty string when unset in dev", async () => {
    vi.stubEnv("VITE_STORAGE_KEY", "");
    const [kr] = await freshModules();
    expect(kr.getEnvKey()).toBe("");
  });

  test("getEnvKey throws in production without a key", async () => {
    vi.stubEnv("VITE_STORAGE_KEY", "");
    vi.stubEnv("PROD", "true");
    const [kr] = await freshModules();
    expect(() => kr.getEnvKey()).toThrow(/VITE_STORAGE_KEY/);
  });

  test("getEnvSessionKey reads the session env var", async () => {
    vi.stubEnv("VITE_SESSION_STORAGE_KEY", "session-env-key");
    const [kr] = await freshModules();
    expect(kr.getEnvSessionKey()).toBe("session-env-key");
  });
});

describe("key-resolver — 密钥管理 API", () => {
  test("runtime keys switch their sources", async () => {
    const [kr] = await freshModules();
    expect(kr.getKeySource("local")).toBe("default");
    expect(kr.getKeySource("session")).toBe("dynamic");

    kr.setStorageEncryptionKey("rt-local");
    expect(kr.getKeySource("local")).toBe("runtime");

    kr.setSessionStorageEncryptionKey("rt-session");
    expect(kr.getKeySource("session")).toBe("runtime");
  });

  test("resetStorageKey restores dynamic state", async () => {
    const [kr] = await freshModules();
    kr.setStorageEncryptionKey("rt-local");
    kr.setSessionStorageEncryptionKey("rt-session");
    kr.resetStorageKey("local");
    expect(kr.getKeySource("local")).toBe("dynamic");
    kr.resetStorageKey("session");
    expect(kr.getKeySource("session")).toBe("dynamic");
  });

  test("isStorageReady reflects configured keys", async () => {
    const [kr] = await freshModules();
    expect(kr.isStorageReady()).toBe(false);
    kr.setStorageEncryptionKey("ready");
    expect(kr.isStorageReady()).toBe(true);
  });

  test("markReady resolves storageReady exactly once", async () => {
    const [kr] = await freshModules();
    let resolved = 0;
    void kr.storageReady.then(() => {
      resolved++;
    });
    kr.markReady();
    kr.markReady();
    await kr.storageReady;
    expect(resolved).toBe(1);
  });
});

describe("key-resolver — initSecureStorage 密钥来源", () => {
  test("runtime key wins over everything", async () => {
    const [kr] = await freshModules();
    kr.setStorageEncryptionKey("rt");
    await kr.initSecureStorage({ storageKey: "cfg" });
    expect(kr.localStorageKey).toBe("rt");
    expect(kr.getKeySource("local")).toBe("runtime");
  });

  test("config storageKey applies to both storages as init source", async () => {
    const [kr] = await freshModules();
    await kr.initSecureStorage({ storageKey: "shared" });
    expect(kr.localStorageKey).toBe("shared");
    expect(kr.getKeySource("local")).toBe("init");
    expect(kr.sessionKeyIsString).toBe(true);
    expect(kr.sessionKey).toBeNull();
    expect(kr.globalSessionStorageKey).toBe("shared");
    expect(kr.getKeySource("session")).toBe("init");
  });

  test("configFile loads keys over fetch", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ localStorageKey: "fl", sessionStorageKey: "fs" }),
      }),
    );
    const [kr] = await freshModules();
    await kr.initSecureStorage({ configFile: "https://cfg.example/keys.json" });
    expect(kr.localStorageKey).toBe("fl");
    expect(kr.getKeySource("local")).toBe("config");
    expect(kr.globalSessionStorageKey).toBe("fs");
    expect(kr.getKeySource("session")).toBe("config");
  });

  test("configFile honors the storageKey field", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ storageKey: "sk" }) }),
    );
    const [kr] = await freshModules();
    await kr.initSecureStorage({ configFile: "https://cfg.example/keys.json" });
    expect(kr.localStorageKey).toBe("sk");
    expect(kr.globalSessionStorageKey).toBe("sk");
  });

  test("configFile rejects http URLs in dev", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("VITE_STORAGE_KEY", "env-fallback");
    const [kr] = await freshModules();
    await kr.initSecureStorage({ configFile: "http://insecure.example/keys.json" });
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("HTTPS"));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(kr.localStorageKey).toBe("env-fallback");
    expect(kr.getKeySource("local")).toBe("env");
  });

  test("configFile falls back when fetch fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    vi.stubEnv("VITE_STORAGE_KEY", "env-fallback");
    const [kr] = await freshModules();
    await kr.initSecureStorage({ configFile: "https://cfg.example/keys.json" });
    expect(kr.localStorageKey).toBe("env-fallback");
  });

  test("default local source falls back to dynamic with a warning", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("VITE_STORAGE_KEY", "");
    const [kr] = await freshModules();
    await kr.initSecureStorage();
    // 2026-11-02 修复：DEV 无配置时必须是**随机密钥**（source: "dynamic"），
    // 不能再是空串 —— 空串意味着「空密码派生 AES 密钥」，任何人都能解密。
    expect(kr.localStorageKey).not.toBe("");
    expect(kr.localStorageKey.startsWith("dev-")).toBe(true);
    expect(kr.getKeySource("local")).toBe("dynamic");
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("No local storage key configured"),
    );
  });

  test("session dynamic source generates a CryptoKey", async () => {
    vi.stubEnv("VITE_STORAGE_KEY", "");
    vi.stubEnv("VITE_SESSION_STORAGE_KEY", "");
    const [kr] = await freshModules();
    await kr.initSecureStorage();
    expect(kr.getKeySource("session")).toBe("dynamic");
    expect(kr.sessionKey).not.toBeNull();
    expect(kr.sessionKeyIsString).toBe(false);
    expect(kr.getKeySource("local")).toBe("dynamic");
  });

  test("session env source stores the string key", async () => {
    vi.stubEnv("VITE_SESSION_STORAGE_KEY", "session-env");
    const [kr] = await freshModules();
    await kr.initSecureStorage();
    expect(kr.getKeySource("session")).toBe("env");
    expect(kr.sessionKey).toBeNull();
    expect(kr.sessionKeyIsString).toBe(true);
    expect(kr.globalSessionStorageKey).toBe("session-env");
  });
});

describe("key-resolver — 密钥轮换", () => {
  test("rotateStorageKey re-encrypts local storage", async () => {
    const [kr, st] = await freshModules();
    kr.setStorageEncryptionKey("old-key");
    await kr.initSecureStorage();
    await st.secureLocal.setItem("rotate", { v: 1 });

    await kr.rotateStorageKey("local", "new-key");
    expect(kr.getKeySource("local")).toBe("runtime");
    expect(await st.secureLocal.getItem("rotate")).toEqual({ v: 1 });
  });

  test("rotateStorageKey re-encrypts session storage", async () => {
    const [kr, st] = await freshModules();
    kr.setSessionStorageEncryptionKey("old-session");
    await kr.initSecureStorage();
    await st.secureSession.setItem("rotate", { v: 2 });

    await kr.rotateStorageKey("session", "new-session");
    expect(await st.secureSession.getItem("rotate")).toEqual({ v: 2 });
  });

  test("rotateStorageKey skips empty or undecryptable entries", async () => {
    const [kr] = await freshModules();
    kr.setStorageEncryptionKey("old-key");
    await kr.initSecureStorage();

    const storage: Record<string, string | null> = {
      empty: null,
      garbage: "not-encrypted",
    };
    const setItem = vi.fn();
    const removeItem = vi.fn();
    const mockStorage = {
      length: 2,
      key: (i: number) => ["empty", "garbage"][i] ?? null,
      getItem: (k: string) => storage[k],
      setItem,
      removeItem,
    } as unknown as Storage;

    await expect(kr.rotateStorageKey("local", "new-key", mockStorage)).resolves.toBeUndefined();
    expect(setItem).not.toHaveBeenCalled();
  });

  test("rotateStorageKey tolerates storage errors", async () => {
    const [kr] = await freshModules();
    kr.setStorageEncryptionKey("old-key");
    await kr.initSecureStorage();

    const boom = vi.fn(() => {
      throw new Error("boom");
    });
    const mockStorage = {
      length: 1,
      key: () => "k",
      getItem: boom,
      setItem: vi.fn(),
      removeItem: vi.fn(),
    } as unknown as Storage;

    await expect(kr.rotateStorageKey("local", "new-key", mockStorage)).resolves.toBeUndefined();
  });
});

describe("storage — 边界行为", () => {
  test("session setItem rejects when no key is available", async () => {
    // ⚠️ 旧实现只 `warn` 后 `return`（resolve）—— 「写入成功」与「什么都没落盘」
    // 在调用方看来完全一致。第 212 轮已确立「凡是『写』的入口失败都必须拒绝」，
    // 这条用例原先固化的正是被废弃的那半（silently skips）。
    vi.stubEnv("VITE_SESSION_STORAGE_KEY", "");
    const [, st] = await freshModules();
    await expect(st.secureSession.setItem("k", { v: 1 })).rejects.toThrow(/key not ready/);
    expect(sessionStorage.getItem("k")).toBeNull();
  });

  test("ready getter reflects key availability", async () => {
    vi.stubEnv("VITE_STORAGE_KEY", "");
    vi.stubEnv("VITE_SESSION_STORAGE_KEY", "");
    const [kr, st] = await freshModules();
    expect(st.secureLocal.ready).toBe(false);
    expect(st.secureSession.ready).toBe(false);

    await kr.initSecureStorage({ storageKey: "shared" });
    expect(st.secureLocal.ready).toBe(true);
    expect(st.secureSession.ready).toBe(true);
  });

  test("getItem removes corrupt entries", async () => {
    const [kr, st] = await freshModules();
    kr.setStorageEncryptionKey("k");
    await kr.initSecureStorage();
    localStorage.setItem("corrupt", "not-encrypted");
    expect(await st.secureLocal.getItem("corrupt")).toBeNull();
    expect(localStorage.getItem("corrupt")).toBeNull();
  });

  test("getItem removes already-expired entries", async () => {
    const [kr, st] = await freshModules();
    kr.setStorageEncryptionKey("k");
    await kr.initSecureStorage();
    await st.secureLocal.setItem("expired", { v: 1 }, { expiresIn: -1 });
    expect(await st.secureLocal.getItem("expired")).toBeNull();
    expect(localStorage.getItem("expired")).toBeNull();
  });

  test("setItem with compress roundtrips", async () => {
    const [kr, st] = await freshModules();
    kr.setStorageEncryptionKey("k");
    await kr.initSecureStorage();
    const big = { list: Array(50).fill("padding-string-for-compression-xxxxxxxx") };
    await st.secureLocal.setItem("comp", big, { compress: true });
    expect(await st.secureLocal.getItem("comp")).toEqual(big);
  });

  test("createSecureStorage with a session key sets the runtime key", async () => {
    const [kr, st] = await freshModules();
    st.createSecureStorage("session", "custom-session");
    expect(kr.getKeySource("session")).toBe("runtime");
    await st.secureSession.setItem("s", { v: 1 });
    expect(await st.secureSession.getItem("s")).toEqual({ v: 1 });
  });
});

describe("storage — SecureIndexedDB", () => {
  function installFakeIDB(store = new Map<string, string>()) {
    const db = {
      objectStoreNames: { contains: vi.fn(() => false) },
      createObjectStore: vi.fn(() => ({})),
      close: vi.fn(),
      transaction: vi.fn(() => {
        const tx = {
          oncomplete: null as (() => void) | null,
          onerror: null as (() => void) | null,
          error: new Error("tx-error"),
          objectStore: vi.fn(() => ({
            put: (record: { key: string; value: string }) => {
              store.set(record.key, record);
            },
            get: (key: string) => {
              const req = {
                result: store.get(key),
                onsuccess: null as (() => void) | null,
                onerror: null as (() => void) | null,
              };
              setTimeout(() => req.onsuccess?.(), 0);
              return req;
            },
            delete: (key: string) => {
              store.delete(key);
            },
            clear: () => {
              store.clear();
            },
          })),
        };
        setTimeout(() => tx.oncomplete?.(), 0);
        return tx;
      }),
    };
    const request = {
      result: db,
      error: null,
      onerror: null as (() => void) | null,
      onsuccess: null as (() => void) | null,
      onupgradeneeded: null as ((e: { target: { result: unknown } }) => void) | null,
    };
    return { store, db, request };
  }

  function stubIDB(fake: ReturnType<typeof installFakeIDB>) {
    vi.stubGlobal("indexedDB", {
      open: () => {
        setTimeout(() => {
          fake.request.onupgradeneeded?.({ target: { result: fake.db } });
          fake.request.onsuccess?.();
        }, 0);
        return fake.request;
      },
    } as unknown as typeof indexedDB);
  }

  test("defaults use the secure fallbacks", async () => {
    const [, st] = await freshModules();
    const idb = new st.SecureIndexedDB();
    expect(idb.dbName).toBe("secure-db");
    expect(idb.storeName).toBe("secure-store");
    expect(typeof idb.key).toBe("string");
  });

  test("open/setItem/getItem roundtrip with upgrade", async () => {
    const fake = installFakeIDB();
    stubIDB(fake);
    const [, st] = await freshModules();

    const idb = new st.SecureIndexedDB({ key: "idb-key" });
    await idb.open();
    await idb.setItem("a", { n: 1 });
    expect(await idb.getItem("a")).toEqual({ n: 1 });
    expect(fake.db.objectStoreNames.contains).toHaveBeenCalled();
    expect(fake.db.createObjectStore).toHaveBeenCalled();
  });

  test("getItem returns null for missing keys", async () => {
    const fake = installFakeIDB();
    stubIDB(fake);
    const [, st] = await freshModules();
    const idb = new st.SecureIndexedDB({ key: "k" });
    expect(await idb.getItem("missing")).toBeNull();
  });

  test("getItem returns null for expired entries and removes them", async () => {
    const fake = installFakeIDB();
    stubIDB(fake);
    const [, st] = await freshModules();
    const idb = new st.SecureIndexedDB({ key: "k" });
    await idb.open();
    await idb.setItem("exp", { v: 1 }, { expiresIn: -1 });
    expect(await idb.getItem("exp")).toBeNull();
  });

  test("setItem compresses payloads", async () => {
    const fake = installFakeIDB();
    stubIDB(fake);
    const [, st] = await freshModules();
    const idb = new st.SecureIndexedDB({ key: "k" });
    await idb.open();
    const big = { list: Array(50).fill("padding-xxxxxxxxxxxx") };
    await idb.setItem("comp", big, { compress: true });
    expect(await idb.getItem("comp")).toEqual(big);
  });

  test("removeItem and clear operate on the open database", async () => {
    const fake = installFakeIDB();
    stubIDB(fake);
    const [, st] = await freshModules();
    const idb = new st.SecureIndexedDB({ key: "k" });
    await idb.open();
    await idb.setItem("a", { v: 1 });
    idb.removeItem("a");
    idb.clear();
    expect(await idb.getItem("a")).toBeNull();
  });

  test("setKey and close manage lifecycle", async () => {
    const fake = installFakeIDB();
    stubIDB(fake);
    const [, st] = await freshModules();
    const idb = new st.SecureIndexedDB({ key: "before" });
    expect(idb.getKeySource()).toBe("default");
    idb.setKey("after");
    expect(idb.key).toBe("after");

    await idb.open();
    idb.close();
    expect(fake.db.close).toHaveBeenCalled();
    // close 后 removeItem/clear 为 no-op
    idb.removeItem("a");
    idb.clear();
  });
});
