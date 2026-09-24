/**
 * copyText 测试 — 覆盖 navigator.clipboard 主路径与 execCommand 回退路径。
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { copyText } from "../src/utils/clipboard";

const execSpy = vi.fn<() => boolean>(() => true);
const writeTextSpy = vi.fn<() => Promise<void>>(() => Promise.resolve());

const originalNavigatorClipboard = globalThis.navigator?.clipboard;

beforeEach(() => {
  // happy-dom 默认没有 execCommand，模拟一个
  document.execCommand = execSpy;
});

afterEach(() => {
  vi.restoreAllMocks();
  // 还原全局状态
  Object.defineProperty(globalThis.navigator, "clipboard", {
    value: originalNavigatorClipboard,
    configurable: true,
  });
  document.body.innerHTML = "";
});

describe("copyText via navigator.clipboard", () => {
  test("resolves true when clipboard.writeText succeeds", async () => {
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: { writeText: writeTextSpy },
      configurable: true,
    });
    await expect(copyText("hello")).resolves.toBe(true);
    expect(writeTextSpy).toHaveBeenCalledWith("hello");
    expect(execSpy).not.toHaveBeenCalled();
  });

  test("falls back to execCommand when writeText rejects", async () => {
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: { writeText: vi.fn<() => Promise<void>>(() => Promise.reject(new Error("denied"))) },
      configurable: true,
    });
    await expect(copyText("fallback")).resolves.toBe(true);
    expect(execSpy).toHaveBeenCalledWith("copy");
  });
});

describe("copyText fallback without navigator.clipboard", () => {
  test("uses hidden textarea + execCommand when clipboard is unavailable", async () => {
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    const appendSpy = vi.spyOn(document.body, "appendChild");
    await expect(copyText("legacy")).resolves.toBe(true);
    expect(appendSpy).toHaveBeenCalled();
    const textarea = appendSpy.mock.calls[0]?.[0] as HTMLTextAreaElement;
    expect(textarea.tagName).toBe("TEXTAREA");
    expect(textarea.value).toBe("legacy");
    // 复制完成后应从 DOM 移除
    expect(document.querySelector("textarea")).toBeNull();
    expect(execSpy).toHaveBeenCalledWith("copy");
  });

  test("returns false when execCommand fails", async () => {
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    document.execCommand = vi.fn<() => boolean>(() => false);
    await expect(copyText("nope")).resolves.toBe(false);
  });

  test("returns false when execCommand throws", async () => {
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    document.execCommand = vi.fn<() => boolean>(() => {
      throw new Error("boom");
    });
    await expect(copyText("boom")).resolves.toBe(false);
  });
});
