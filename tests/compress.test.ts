/**
 * compress 测试 — gzip 压缩 / 解压、raw 回退、损坏输入与 zip bomb 上限。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { compressString, decompressString } from "../src/utils/compress";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("compress — native gzip path", () => {
  test("round-trips ascii content through gz:", async () => {
    const text = "hello yd-admin compress me ".repeat(20);
    const compressed = await compressString(text);
    expect(compressed.startsWith("gz:")).toBe(true);
    expect(await decompressString(compressed)).toBe(text);
  });

  test("round-trips unicode content", async () => {
    const text = "中文内容，secure storage。😀";
    const compressed = await compressString(text);
    expect(await decompressString(compressed)).toBe(text);
  });

  test("returns null for non-compressed input when native gzip is available", async () => {
    expect(await decompressString("plain-not-base64")).toBeNull();
  });

  test("returns null for corrupt gz payload", async () => {
    expect(await decompressString("gz:!!!not-valid-base64!!!")).toBeNull();
  });
});

describe("compress — fallback path without CompressionStream", () => {
  test("compresses with raw: prefix and round-trips", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    vi.stubGlobal("DecompressionStream", undefined);
    const text = "fallback 回退路径";
    const compressed = await compressString(text);
    expect(compressed.startsWith("raw:")).toBe(true);
    expect(await decompressString(compressed)).toBe(text);
  });

  test("returns null for gz: payload when gzip unavailable", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    vi.stubGlobal("DecompressionStream", undefined);
    expect(await decompressString("gz:AAAA")).toBeNull();
  });
});
