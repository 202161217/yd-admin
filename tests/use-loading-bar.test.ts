/**
 * useLoadingBar / loadingBar 测试 — 单例创建、选项透传、size/color 访问器、dispose 清理。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { nextTick } from "vue";
import { loadingBar, useLoadingBar } from "../src/composables/use-loading-bar";

function containerExists(): boolean {
  return document.querySelector("#yd-loading-bar-container") !== null;
}

afterEach(() => {
  useLoadingBar().dispose();
  vi.unstubAllGlobals();
});

describe("useLoadingBar", () => {
  test("start creates the mount container and shows the bar", async () => {
    expect(containerExists()).toBe(false);
    loadingBar.start();
    await nextTick();
    expect(containerExists()).toBe(true);
    expect(document.querySelector(".yd-loading-bar")).toBeTruthy();
  });

  test("start passes size and color to the instance", () => {
    loadingBar.start({ size: "small", color: "#ff0000" });
    expect(loadingBar.size).toBe("small");
    expect(loadingBar.color).toBe("#ff0000");
  });

  test("size/color accessors mutate the singleton instance", () => {
    loadingBar.start();
    loadingBar.size = "large";
    loadingBar.color = "#00ff00";
    expect(loadingBar.size).toBe("large");
    expect(loadingBar.color).toBe("#00ff00");
  });

  test("setPercent and finish control the bar without throwing", async () => {
    loadingBar.start();
    await nextTick();
    loadingBar.setPercent(50);
    loadingBar.finish();
    await nextTick();
    expect(document.querySelector(".yd-loading-bar")).toBeTruthy();
  });

  test("error shows error state without throwing", async () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return null;
    });
    loadingBar.start();
    await nextTick();
    loadingBar.error();
    await nextTick();
    expect(document.querySelector(".yd-loading-bar")).toBeTruthy();
  });

  test("methods are safe before any instance exists", () => {
    const bar = useLoadingBar();
    expect(() => {
      bar.finish();
      bar.setPercent(10);
      bar.error();
    }).not.toThrow();
  });

  test("dispose removes the container and resets the instance", () => {
    loadingBar.start();
    expect(containerExists()).toBe(true);
    useLoadingBar().dispose();
    expect(containerExists()).toBe(false);
    expect(loadingBar.size).toBeUndefined();
  });

  test("start works again after dispose", () => {
    loadingBar.start();
    useLoadingBar().dispose();
    loadingBar.start();
    expect(containerExists()).toBe(true);
  });
});
