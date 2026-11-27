/**
 * 写入失败必须**拒绝**，不能 resolve —— 否则「写成功」与「什么都没落盘」在调用方看来一样。
 *
 * 缺陷形态（第二百一十二轮）：`SecureStorage.setItem` 的 catch 只有
 * `logger.storage.warn(...)`，函数照常 resolve。加密链路的每一次失败
 *（盐值未配置 / 非安全上下文没有 `crypto.subtle` / 配额超限 / 隐私模式）
 * 都表现为「setItem 正常返回、localStorage 为空、getItem 读回 null、零报错」。
 * 实测：`await setItem(...)` resolve 之后 `localStorage.length === 0`，
 * 控制台只有一行 warn。
 *
 * 同族对照一直是对的：`SecureIndexedDB.setItem` 在 tx.onerror 时 reject，
 * 既有用例就写着 `await expect(db.setItem(...)).rejects.toBeDefined()`。
 * 消费方（chat store / tabs 持久化 / pinia 插件）三处都已 try/catch 或 `.catch`，
 * 改成 reject 不会打破任何契约 —— 反而让它们的错误分支第一次真正可达。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";

const SALT = "write-failure-salt-0123456789";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
});

describe("SecureStorage — 写入失败必须拒绝", () => {
  test("加密能力缺失时 setItem 拒绝，且不留下半个条目", async () => {
    const real = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: real.getRandomValues.bind(real) });
    const cryptoMod = await import("../src/utils/crypto");
    cryptoMod.setServerSalt(SALT);
    const kr = await import("../src/utils/secure-storage/key-resolver");
    kr.setStorageEncryptionKey("write-failure-key");
    const st = await import("../src/utils/secure-storage/storage");
    const store = st.createSecureStorage("local");

    await expect(store.setItem("k", { v: 1 }), "加密失败必须拒绝").rejects.toBeDefined();
    expect(localStorage.getItem("k"), "失败不得留下条目").toBeNull();
  });

  test("盐值未配置时 setItem 拒绝（配置缺失不能被当成写入成功）", async () => {
    vi.resetModules();
    // 不设 setServerSalt，`getCryptoSalt()` 会抛「加密盐值未配置」
    const kr = await import("../src/utils/secure-storage/key-resolver");
    kr.setStorageEncryptionKey("no-salt-key");
    const st = await import("../src/utils/secure-storage/storage");
    const store = st.createSecureStorage("local");

    await expect(store.setItem("k", { v: 1 }), "缺盐必须拒绝").rejects.toThrow(/盐值/);
    expect(localStorage.getItem("k"), "失败不得留下条目").toBeNull();
  });

  test("对照：正常能力下 setItem 成功 resolve", async () => {
    vi.stubEnv("VITE_CRYPTO_SALT", SALT);
    const cryptoMod = await import("../src/utils/crypto");
    cryptoMod.setServerSalt(SALT);
    const kr = await import("../src/utils/secure-storage/key-resolver");
    kr.setStorageEncryptionKey("ok-key");
    const st = await import("../src/utils/secure-storage/storage");
    const store = st.createSecureStorage("local");

    await expect(store.setItem("ok", { v: 1 })).resolves.toBeUndefined();
    expect(await store.getItem("ok")).toEqual({ v: 1 });
  });

  test("对照：消费方已有的 catch 能接住拒绝（不产生未处理拒绝）", async () => {
    const real = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: real.getRandomValues.bind(real) });
    const cryptoMod = await import("../src/utils/crypto");
    cryptoMod.setServerSalt(SALT);
    const kr = await import("../src/utils/secure-storage/key-resolver");
    kr.setStorageEncryptionKey("consumer-key");
    const st = await import("../src/utils/secure-storage/storage");
    const store = st.createSecureStorage("local");

    // 消费方的真实用法：`secureLocal.setItem(...).catch(...)`
    const caught = vi.fn();
    await store.setItem("k", { v: 1 }).catch(caught);
    expect(caught, "拒绝必须能被 .catch 接住").toHaveBeenCalledTimes(1);
  });
});
