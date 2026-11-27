/**
 * 公开 API 设置的密钥必须真的参与加解密 —— 「写了状态」与「读了这个状态」是两件事。
 *
 * 缺陷形态（第二百一十二轮）：`setStorageEncryptionKey()` 与 `createSecureStorage(type, key)`
 * 都从根 barrel 公开导出，两者写的都是 `key-resolver.ts` 的 `globalLocalStorageKey`；
 * 而 `SecureStorage.getCurrentKey()` 只读 `localStorageKey || getEnvKey()` —— 于是公开 API
 * 设的密钥**完全不参与加密**：用 KEY-A 写入的记录，会被 KEY-B 的实例读出明文，
 * 因为两次都落到了 env / 空串派生的同一个常量密钥上。
 *
 * 同族信号当时就在同一条 getter 上：`ready` 也是同一处口径不一致 —— 公开 API 设了密钥后
 * `isStorageReady() === true`，`secureLocal.ready` 却仍报 `false`。
 *
 * 为什么既有 45 个用例全绿：它们一律先 `setStorageEncryptionKey()` 再 `await initSecureStorage()`，
 * 后者把同一个值写进 `localStorageKey` —— 掩盖了「只有 `globalLocalStorageKey` 有值」这条路径。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";

const SALT = "key-source-salt-0123456789";

beforeEach(() => {
  vi.stubEnv("VITE_CRYPTO_SALT", SALT);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
});

/** 只设公开 API 的密钥、**不**调 initSecureStorage —— 这正是缺陷曾被掩盖的那条路径 */
async function bootWithRuntimeKey(key: string) {
  vi.resetModules();
  const cryptoMod = await import("../src/utils/crypto");
  cryptoMod.setServerSalt(SALT);
  const kr = await import("../src/utils/secure-storage/key-resolver");
  kr.setStorageEncryptionKey(key);
  const st = await import("../src/utils/secure-storage/storage");
  return { kr, st };
}

describe("SecureStorage — 公开 API 的密钥必须真的生效", () => {
  test("setStorageEncryptionKey 设置后，另一个密钥解不开该记录", async () => {
    const first = await bootWithRuntimeKey("KEY-A");
    const store = first.st.createSecureStorage("local");
    await store.setItem("secret", { secret: "topsecret" });
    expect(localStorage.getItem("secret"), "前提：写入必须成功").toBeTruthy();
    expect(await store.getItem("secret"), "前提：同一密钥必须读得出").toEqual({
      secret: "topsecret",
    });

    // 换密钥（模拟「另一个租户 / 另一套配置」）—— 缺陷版会用 env/空串派生的
    // 同一个常量密钥解开，把明文交出去
    const second = await bootWithRuntimeKey("KEY-B");
    const other = second.st.createSecureStorage("local");
    expect(await other.getItem("secret"), "不同密钥不得解出明文").toBeNull();
  });

  test("createSecureStorage(type, key) 的密钥同样生效", async () => {
    vi.resetModules();
    const cryptoMod = await import("../src/utils/crypto");
    cryptoMod.setServerSalt(SALT);
    const st = await import("../src/utils/secure-storage/storage");
    const store = st.createSecureStorage("local", "INSTANCE-KEY");
    await store.setItem("instance", { v: 1 });

    vi.resetModules();
    const cryptoMod2 = await import("../src/utils/crypto");
    cryptoMod2.setServerSalt(SALT);
    const st2 = await import("../src/utils/secure-storage/storage");
    const other = st2.createSecureStorage("local", "OTHER-INSTANCE-KEY");
    expect(await other.getItem("instance"), "实例密钥不同不得解出明文").toBeNull();
  });

  test("ready getter 与 isStorageReady() 口径一致", async () => {
    const { kr, st } = await bootWithRuntimeKey("READY-KEY");
    // 缺陷版：isStorageReady() 为 true，而 secureLocal.ready 为 false —— 同一状态两种说法
    expect(st.secureLocal.ready).toBe(true);
    expect(kr.isStorageReady()).toBe(true);
  });

  test("对照：initSecureStorage 的常规路径仍然生效", async () => {
    vi.resetModules();
    const cryptoMod = await import("../src/utils/crypto");
    cryptoMod.setServerSalt(SALT);
    const kr = await import("../src/utils/secure-storage/key-resolver");
    await kr.initSecureStorage({ storageKey: "INIT-KEY" });
    const st = await import("../src/utils/secure-storage/storage");
    await st.secureLocal.setItem("init-path", { v: 2 });
    expect(await st.secureLocal.getItem("init-path"), "同一实例读回必须成功").toEqual({ v: 2 });
  });
});
