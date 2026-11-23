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

  /**
   * 第九十二轮：`raw:` 分支曾裸调 `atob` / `decodeURIComponent`，
   * 而 `gz:` 分支包了 try —— 同一函数对同类损坏输入一个抛错一个返回 null。
   * 本函数的契约是「不可解压 → null」，所以两条分支必须一致。
   */
  test("returns null for corrupt raw: payload（与 gz: 分支对齐）", async () => {
    expect(await decompressString("raw:!!!not-valid-base64!!!")).toBeNull();
  });

  test("returns null for raw: payload with invalid percent sequence", async () => {
    // `escape(atob(...))` 产出的串里若含半截 UTF-8 百分号序列，
    // `decodeURIComponent` 抛 URIError —— 旧实现会把它漏出去。
    expect(await decompressString("raw:%zz")).toBeNull();
    expect(await decompressString("raw:%E4")).toBeNull();
  });

  /**
   * 第九十二轮：`btoa(unescape(encodeURIComponent(data)))` 对**孤立代理项**抛
   * `URIError: URI malformed`，而原生 `CompressionStream` 路径经 `TextEncoder`
   * 只是把孤立代理项替换成 U+FFFD。同一输入因「环境是否支持 CompressionStream」
   * 而一个抛错一个成功 —— 降级路径恰恰只在老环境走，等于老环境更容易崩。
   * 改用 `TextEncoder` 后两条路径的语义一致。
   */
  test("不再对孤立代理项抛 URIError（降级路径与原生路径语义一致）", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    vi.stubGlobal("DecompressionStream", undefined);
    const lone = "a\uD800b";
    await expect(compressString(lone)).resolves.toMatch(/^raw:/);
    // `TextEncoder` 把孤立代理项替换为 U+FFFD，与原生 gz 路径行为相同
    expect(await decompressString(await compressString(lone))).toBe("a\uFFFDb");
  });

  test("正向对照：正常 emoji 与中文在降级路径完好往返", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    vi.stubGlobal("DecompressionStream", undefined);
    for (const text of ["中文内容", "emoji 😀🎉", "mixed 中文 😀 ascii"]) {
      expect(await decompressString(await compressString(text))).toBe(text);
    }
  });
});
