/**
 * 「环境能力缺失」不能与「数据损坏」共用一个兜底 —— 前者绝不允许产生永久副作用。
 *
 * 缺陷形态（第二百一十二轮）：`crypto` 对象在 HTTP 页面里存在，但 **`crypto.subtle` 只在
 * 安全上下文（HTTPS / localhost）可用**。非安全上下文里 `deriveKey` 一调 `crypto.subtle.digest`
 * 就抛 `TypeError`，`crypto.ts` 的 `decrypt()` 把它吞成 `null`，于是 `getItem` 看到的是
 * 「解密失败」——与「密文损坏」逐字节同形，随即 `removeItem` 删除整条记录。
 *
 * 而这条记录完全合法：它由同一站点、同一密钥、在支持 `crypto.subtle` 的环境里写入。
 * 一次「这台设备暂时解不开」（HTTP 内部系统、沙箱 iframe、老 WebView）就被兑现成
 * **永久数据销毁**，换回 HTTPS 也读不回来了。
 *
 * 判据落在「条目是否还在」上 —— 返回值在缺陷版与修复版下都是 `null`，只断言返回值是假绿。
 * 这是第一百三十九轮 `gz:` 载荷判据的同一条纪律在 `crypto.subtle` 通道上的第二处。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";

const SALT = "capability-loss-salt-0123456789";
const KEY = "capability-loss-key-0123456789";
const RECORD_KEY = "chat-history";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
});

/**
 * 引导一套完整的加密栈。
 * `withSubtle: false` 模拟非安全上下文：`crypto` 仍在（`getRandomValues` 可用，
 * 否则连随机 IV 都造不出来），只是没有 `subtle` —— 这正是浏览器在 HTTP 页面里的真实形态。
 */
async function boot(withSubtle: boolean) {
  if (withSubtle) {
    // 同一用例里可能先用过 `boot(false)` —— 那次 stub 的全局必须在这里撤销，
    // 否则「能力恢复」这一侧实际仍在无 subtle 的环境里跑（假失败）。
    vi.unstubAllGlobals();
  } else {
    const real = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: real.getRandomValues.bind(real) });
  }
  const cryptoMod = await import("../src/utils/crypto");
  cryptoMod.setServerSalt(SALT);
  const kr = await import("../src/utils/secure-storage/key-resolver");
  kr.setStorageEncryptionKey(KEY);
  const st = await import("../src/utils/secure-storage/storage");
  return st.createSecureStorage("local");
}

describe("SecureStorage — 能力缺失不得销毁数据", () => {
  test("非安全上下文（无 crypto.subtle）读取合法记录：返回 null 但保留条目", async () => {
    const writer = await boot(true);
    await writer.setItem(RECORD_KEY, { messages: ["hi", "there"] });
    const rawBefore = localStorage.getItem(RECORD_KEY);
    // 前置断言：正对照必须先成立 —— 否则「读不到」可能只是写入本来就没成功
    expect(rawBefore, "前提：合法记录必须写入成功").toBeTruthy();
    expect(await writer.getItem(RECORD_KEY), "前提：有 subtle 时必须读得出").toEqual({
      messages: ["hi", "there"],
    });

    // 换一台没有 crypto.subtle 的设备（同域、同 localStorage、同密钥）
    vi.resetModules();
    const reader = await boot(false);
    expect(await reader.getItem(RECORD_KEY), "能力缺失时读不到 → null 是预期").toBeNull();
    // 关键断言：条目必须还在。缺陷版会把它删掉。
    expect(localStorage.getItem(RECORD_KEY), "能力缺失不得销毁合法记录").toBe(rawBefore);
  });

  test("对照：能力恢复后同一份数据仍能解出原文", async () => {
    const writer = await boot(true);
    await writer.setItem(RECORD_KEY, { messages: ["hi"] });

    vi.resetModules();
    const blind = await boot(false);
    await blind.getItem(RECORD_KEY);

    vi.resetModules();
    const recovered = await boot(true);
    expect(await recovered.getItem(RECORD_KEY), "回到安全上下文后必须能恢复").toEqual({
      messages: ["hi"],
    });
  });

  test("对照：真正损坏的密文仍然删除条目（区分「解不开」与「已损坏」）", async () => {
    const storage = await boot(true);
    localStorage.setItem("corrupt", "not-encrypted");

    expect(await storage.getItem("corrupt")).toBeNull();
    expect(localStorage.getItem("corrupt"), "损坏条目应被清理").toBeNull();
  });

  test("对照：能力正常时不同密钥解不开也不静默保留脏数据", async () => {
    const writer = await boot(true);
    await writer.setItem("other-key-record", { v: 1 });

    // 能力正常、但密钥变了 ⇒ 解密失败是真实的「读不出来」，不是环境问题
    vi.resetModules();
    const cryptoMod = await import("../src/utils/crypto");
    cryptoMod.setServerSalt(SALT);
    const kr = await import("../src/utils/secure-storage/key-resolver");
    kr.setStorageEncryptionKey("a-different-key");
    const st = await import("../src/utils/secure-storage/storage");

    expect(await st.createSecureStorage("local").getItem("other-key-record")).toBeNull();
    expect(localStorage.getItem("other-key-record"), "换密钥后旧记录按损坏清理").toBeNull();
  });
});
