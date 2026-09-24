/**
 * crypto-helper 测试 — 自定义适配器路由与调试开关。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import {
  setAdapter,
  setDebug,
  getActiveAdapter,
  isDebugMode,
  doEncrypt,
  doDecrypt,
} from "../src/utils/secure-storage/crypto-helper";

describe("crypto-helper", () => {
  const adapter = {
    encrypt: vi.fn().mockResolvedValue("encrypted-by-adapter"),
    decrypt: vi.fn().mockResolvedValue("decrypted-by-adapter"),
  };

  beforeEach(() => {
    setAdapter(adapter);
    setDebug(false);
    adapter.encrypt.mockClear();
    adapter.decrypt.mockClear();
  });

  afterEach(() => {
    setAdapter(null);
    setDebug(false);
    vi.restoreAllMocks();
  });

  test("setAdapter/getActiveAdapter round-trips the custom adapter", () => {
    expect(getActiveAdapter()).toBe(adapter);
    setAdapter(null);
    expect(getActiveAdapter()).toBeNull();
  });

  test("setDebug/isDebugMode toggle debug state", () => {
    expect(isDebugMode()).toBe(false);
    setDebug(true);
    expect(isDebugMode()).toBe(true);
  });

  test("doEncrypt routes string keys to the custom adapter", async () => {
    await expect(doEncrypt("data", "string-key")).resolves.toBe("encrypted-by-adapter");
    expect(adapter.encrypt).toHaveBeenCalledWith("data", "string-key");
  });

  test("doDecrypt routes string keys to the custom adapter", async () => {
    await expect(doDecrypt("cipher", "string-key")).resolves.toBe("decrypted-by-adapter");
    expect(adapter.decrypt).toHaveBeenCalledWith("cipher", "string-key");
  });

  test("debug mode logs adapter usage", async () => {
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    setDebug(true);
    await doEncrypt("data", "key");
    await doDecrypt("cipher", "key");
    expect(debug).toHaveBeenCalledTimes(2);
    debug.mockRestore();
  });

  test("non-string keys fall through to built-in crypto", async () => {
    const fakeKey = { type: "secret" } as CryptoKey;
    await expect(doEncrypt("data", fakeKey)).rejects.toBeDefined();
    expect(adapter.encrypt).not.toHaveBeenCalled();
  });
});
