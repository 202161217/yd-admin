/**
 * YdConfigProvider config-provider component tests.
 */
import { describe, expect, test, vi, afterEach, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdConfigProvider", () => {
  test("renders with light theme by default", () => {
    const wrapper = mount(YdConfigProvider, { slots: { default: "<p>hi</p>" } });
    expect(wrapper.classes()).toContain("yd-config-provider");
    expect(wrapper.attributes("data-theme")).toBe("light");
    expect(wrapper.text()).toBe("hi");
  });

  test("dark theme sets data-theme", () => {
    const wrapper = mount(YdConfigProvider, { props: { theme: "dark" } });
    expect(wrapper.attributes("data-theme")).toBe("dark");
  });

  test("custom theme object sets data-theme to custom", () => {
    const wrapper = mount(YdConfigProvider, {
      props: { theme: { colorPrimary: "#f00" } },
    });
    expect(wrapper.attributes("data-theme")).toBe("custom");
  });

  test("custom theme tokens apply CSS custom properties", () => {
    const wrapper = mount(YdConfigProvider, {
      props: {
        theme: {
          colorPrimary: "#123456",
          colorSuccess: "#00ff00",
          colorWarning: "#ffcc00",
          colorError: "#ff0000",
          colorInfo: "#0000ff",
          colorBg: "#ffffff",
          colorBorder: "#cccccc",
          colorFg: "#333333",
          sidebarBg: "#f5f5f5",
          sidebarFg: "#666666",
          sidebarHoverBg: "#e0e0e0",
          sidebarActiveBg: "#d0d0d0",
          sidebarActiveFg: "#222222",
          sidebarActiveBorder: "#111111",
          sidebarFgMuted: "#999999",
          headerBg: "#fafafa",
          headerBorder: "#eeeeee",
        },
      },
    });
    const style = wrapper.attributes("style");
    expect(style).toContain("--yd-color-primary: #123456");
    expect(style).toContain("--yd-color-success: #00ff00");
    expect(style).toContain("--yd-layout-sidebar-bg: #f5f5f5");
    expect(style).toContain("--yd-layout-header-bg: #fafafa");
  });

  test("fontSize number converts to px", () => {
    const wrapper = mount(YdConfigProvider, {
      props: { theme: { fontSize: 14 } },
    });
    expect(wrapper.attributes("style")).toContain("--yd-font-size-base: 14px");
  });

  test("fontSize string passes through", () => {
    const wrapper = mount(YdConfigProvider, {
      props: { theme: { fontSize: "1rem" } },
    });
    expect(wrapper.attributes("style")).toContain("--yd-font-size-base: 1rem");
  });

  test("lineHeight and borderRadius apply", () => {
    const wrapper = mount(YdConfigProvider, {
      props: { theme: { lineHeight: 1.5, borderRadius: 8 } },
    });
    const style = wrapper.attributes("style");
    expect(style).toContain("--yd-line-height-base: 1.5");
    expect(style).toContain("--yd-radius-base: 8px");
  });

  test("custom CSS variables (-- prefixed) pass through", () => {
    const wrapper = mount(YdConfigProvider, {
      props: { theme: { "--my-var": "red", "--my-num": 42 } },
    });
    const style = wrapper.attributes("style");
    expect(style).toContain("--my-var: red");
    expect(style).toContain("--my-num: 42px");
  });

  test("zIndex prop applies to style", () => {
    const wrapper = mount(YdConfigProvider, { props: { zIndex: 1000 } });
    expect(wrapper.attributes("style")).toContain("--yd-z-index: 1000");
  });

  test("auto theme uses system preference", () => {
    (window.matchMedia as any).mockImplementation((query: string) => ({
      matches: query === "(prefers-color-scheme: dark)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const wrapper = mount(YdConfigProvider, { props: { theme: "auto" } });
    expect(wrapper.attributes("data-theme")).toBe("auto");
  });

  test("watch switches to auto and back", async () => {
    const wrapper = mount(YdConfigProvider, { props: { theme: "light" } });
    expect(wrapper.attributes("data-theme")).toBe("light");
    await wrapper.setProps({ theme: "auto" });
    expect(wrapper.attributes("data-theme")).toBe("auto");
    await wrapper.setProps({ theme: "dark" });
    expect(wrapper.attributes("data-theme")).toBe("dark");
  });

  test("unmount cleans up media query listener", async () => {
    const removeEventListener = vi.fn();
    (window.matchMedia as any).mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener,
    }));
    const wrapper = mount(YdConfigProvider, { props: { theme: "auto" } });
    wrapper.unmount();
    expect(removeEventListener).toHaveBeenCalled();
  });
});
