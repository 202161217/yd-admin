/**
 * useFontSize / setGlobalFontSize 测试 — CSS 变量缩放、响应式状态与 SSR 安全。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { setGlobalFontSize, useFontSize, FONT_SIZE_MAP } from "../src/composables/use-font-size";

afterEach(() => {
  setGlobalFontSize("medium");
});

describe("useFontSize", () => {
  test("exposes the shared reactive size and map", () => {
    const { fontSize, setFontSize, fontSizeMap } = useFontSize();
    expect(fontSize.value).toBe("medium");
    expect(fontSizeMap).toBe(FONT_SIZE_MAP);
    setFontSize("large");
    expect(fontSize.value).toBe("large");
  });
});

describe("setGlobalFontSize — CSS variables", () => {
  test("applies scaled values to :root style", () => {
    setGlobalFontSize("large");
    const root = document.documentElement;
    expect(root.style.getPropertyValue("--yd-font-size-base")).toBe("16px");
    expect(root.style.getPropertyValue("--yd-font-size-sm")).toBe("13.714285714285714px");
    expect(root.style.getPropertyValue("--yd-font-size-4xl")).toBe("45.71428571428571px");
  });

  test("mini scales down", () => {
    setGlobalFontSize("mini");
    const root = document.documentElement;
    expect(root.style.getPropertyValue("--yd-font-size-base")).toBe("11px");
    expect(root.style.getPropertyValue("--yd-font-size-xl")).toBe("14.142857142857142px");
  });

  test("small scales down", () => {
    setGlobalFontSize("small");
    const root = document.documentElement;
    expect(root.style.getPropertyValue("--yd-font-size-base")).toBe("12px");
  });
});
