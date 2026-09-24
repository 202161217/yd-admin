/**
 * useBreakpoint 测试 — 断点计算、resize 响应（防抖/即时）、自定义断点与移动端判定。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { useBreakpoint } from "../src/composables/use-breakpoint";

function setWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
}

async function resizeTo(width: number) {
  setWidth(width);
  document.dispatchEvent(new Event("resize"));
  await nextTick();
}

function mountBp(opts?: Parameters<typeof useBreakpoint>[0]) {
  const Comp = defineComponent({
    setup() {
      const bp = useBreakpoint(opts);
      return { ...bp };
    },
    template: `<div>{{ width }}:{{ current }}:{{ isMobile }}:{{ isMobileOrTablet }}</div>`,
  });
  return mount(Comp);
}

afterEach(() => {
  vi.useRealTimers();
});

describe("useBreakpoint — initialization", () => {
  test("initializes width from window.innerWidth", () => {
    setWidth(1280);
    const wrapper = mountBp();
    expect(wrapper.vm.width).toBe(1280);
    expect(wrapper.vm.current).toBe("xl");
  });
});

describe("useBreakpoint — breakpoint calculation", () => {
  test.each([
    [1920, "xxl"],
    [1440, "xxl"],
    [1280, "xl"],
    [1200, "xl"],
    [1024, "lg"],
    [800, "md"],
    [600, "sm"],
    [400, "xs"],
  ])("width %i maps to %s", async (width, expected) => {
    const wrapper = mountBp({ debounce: 0 });
    await resizeTo(width);
    expect(wrapper.vm.current).toBe(expected);
  });

  test("isMobile reflects width below md", async () => {
    const wrapper = mountBp({ debounce: 0 });
    await resizeTo(500);
    expect(wrapper.vm.isMobile).toBe(true);
    await resizeTo(1000);
    expect(wrapper.vm.isMobile).toBe(false);
  });

  test("isMobileOrTablet reflects width below lg", async () => {
    const wrapper = mountBp({ debounce: 0 });
    await resizeTo(900);
    expect(wrapper.vm.isMobileOrTablet).toBe(true);
    await resizeTo(1200);
    expect(wrapper.vm.isMobileOrTablet).toBe(false);
  });

  test("custom breakpoints override defaults", async () => {
    const wrapper = mountBp({ debounce: 0, breakpoints: { md: 500, lg: 1000 } });
    await resizeTo(600);
    expect(wrapper.vm.current).toBe("md");
    expect(wrapper.vm.isMobile).toBe(false);
  });
});

describe("useBreakpoint — debounce", () => {
  test("delays width update when debounce > 0", async () => {
    vi.useFakeTimers();
    setWidth(800);
    const wrapper = mountBp({ debounce: 50 });
    expect(wrapper.vm.width).toBe(800);

    setWidth(400);
    document.dispatchEvent(new Event("resize"));
    expect(wrapper.vm.width).toBe(800);

    vi.advanceTimersByTime(50);
    await nextTick();
    expect(wrapper.vm.width).toBe(400);
  });
});
