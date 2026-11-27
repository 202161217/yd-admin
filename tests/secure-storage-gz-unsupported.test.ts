/**
 * `gz:` 载荷在无解压能力的环境里必须**保留条目**，不能按「数据损坏」删除。
 *
 * 缺陷形态（第一百三十九轮）：`compressString` 在缺少 CompressionStream 时降级为
 * `raw:`，因此「写出 `gz:`」这件事本身就证明写入端有解压能力。而读取端可能没有
 *（同域换浏览器、Safari < 16.4、内嵌 WebView）。此时 `decompressString` 返回 `null`，
 * `getItem` 保留密文继续 `JSON.parse` → 抛错 → 落入 catch → `removeItem`。
 * 一次「这台设备暂时解不开」被兑现成**永久数据销毁**：换回支持的浏览器也读不回来了。
 *
 * 判据落在「条目是否还在」而不是「返回值是否为 null」—— 两者在缺陷版下都是 null。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";

const KEY = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const SALT = "salt-aaaaaaaaaaaaaaaaaaaaaaaaaaaa";

async function importFresh() {
  vi.resetModules();
  return import("../src/utils/secure-storage/index.js");
}

describe("secure storage — gz payload without DecompressionStream", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    localStorage.clear();
    sessionStorage.clear();
    vi.stubEnv("VITE_STORAGE_KEY", KEY);
    vi.stubEnv("VITE_CRYPTO_SALT", SALT);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    localStorage.clear();
    sessionStorage.clear();
  });

  test("读取端缺少 DecompressionStream 时保留 gz 条目，不删数据", async () => {
    // 写入端有解压能力 ⇒ 产物是 gz:
    const writer = await importFresh();
    await writer.initSecureStorage();
    await writer.secureLocal.setItem("cfg", { theme: "dark" }, { compress: true });
    const rawAfterWrite = localStorage.getItem("cfg");
    expect(rawAfterWrite).not.toBeNull();

    // 读取端没有 DecompressionStream（同域换浏览器 / 老 Safari）
    const saved = globalThis.DecompressionStream;
    vi.stubGlobal("DecompressionStream", undefined);
    try {
      const reader = await importFresh();
      await reader.initSecureStorage();
      const value = await reader.secureLocal.getItem("cfg");

      expect(value).toBeNull();
      // 关键断言：条目必须还在。缺陷版会把它删掉。
      expect(localStorage.getItem("cfg")).toBe(rawAfterWrite);
    } finally {
      vi.stubGlobal("DecompressionStream", saved);
    }
  });

  test("对照：能力恢复后同一份数据仍能解出原文", async () => {
    const writer = await importFresh();
    await writer.initSecureStorage();
    await writer.secureLocal.setItem("cfg", { theme: "dark" }, { compress: true });

    const saved = globalThis.DecompressionStream;
    vi.stubGlobal("DecompressionStream", undefined);
    try {
      const reader = await importFresh();
      await reader.initSecureStorage();
      await reader.secureLocal.getItem("cfg");
    } finally {
      vi.stubGlobal("DecompressionStream", saved);
    }

    // 回到支持的环境：数据没被上次的失败读取毁掉
    const recovered = await importFresh();
    await recovered.initSecureStorage();
    expect(await recovered.secureLocal.getItem("cfg")).toEqual({ theme: "dark" });
  });

  test("对照：真正损坏的密文仍然删除条目（区分「解不开」与「已损坏」）", async () => {
    const mod = await importFresh();
    await mod.initSecureStorage();
    localStorage.setItem("broken", "not-decryptable-at-all");

    expect(await mod.secureLocal.getItem("broken")).toBeNull();
    expect(localStorage.getItem("broken")).toBeNull();
  });
});
