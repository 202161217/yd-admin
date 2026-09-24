/**
 * event-registry 测试 — 共享全局事件注册表的 SSR 安全与生命周期行为。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { onEvent, getActiveListenerCount } from "../src/utils/event-registry";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("onEvent — 正常（有 document）环境", () => {
  test("registers a real document listener on first subscribe", () => {
    const addSpy = vi.spyOn(document, "addEventListener");
    const cb = vi.fn();
    const unsub = onEvent("click", cb);
    expect(addSpy).toHaveBeenCalledWith("click", expect.any(Function), false);
    document.dispatchEvent(new Event("click"));
    expect(cb).toHaveBeenCalled();
    unsub();
  });

  test("removes the global listener when the last subscriber leaves", () => {
    const removeSpy = vi.spyOn(document, "removeEventListener");
    const a = onEvent("click", () => {});
    const b = onEvent("click", () => {});
    expect(getActiveListenerCount()).toBe(1);
    a();
    expect(getActiveListenerCount()).toBe(1);
    b();
    expect(getActiveListenerCount()).toBe(0);
    expect(removeSpy).toHaveBeenCalled();
  });

  test("dispatches to every subscriber for the matching capture mode", () => {
    const a = vi.fn();
    const b = vi.fn();
    const c = vi.fn();
    onEvent("scroll", a, true);
    onEvent("scroll", b, false);
    onEvent("scroll", c, true);
    document.dispatchEvent(new Event("scroll"));
    expect(a).toHaveBeenCalled();
    expect(c).toHaveBeenCalled();
    // capture=false 的回调由另一个全局 handler 分发
    document.dispatchEvent(new Event("scroll"));
    expect(b).toHaveBeenCalled();
  });
});

describe("onEvent — SSR（无 document）环境", () => {
  test("does not crash and returns a no-op-safe cleanup", () => {
    vi.stubGlobal("document", undefined);
    const unsub = onEvent("resize", () => {});
    expect(typeof unsub).toBe("function");
    expect(() => unsub()).not.toThrow();
  });

  test("addEventListener is never invoked without document", () => {
    const addSpy = vi.spyOn(document, "addEventListener");
    vi.stubGlobal("document", undefined);
    onEvent("keydown", () => {});
    expect(addSpy).not.toHaveBeenCalled();
  });
});
