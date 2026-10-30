/**
 * YdConfigProvider config-provider component tests.
 */
import { describe, expect, test, vi, afterEach, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";
import { useConfig } from "../src/composables/use-config";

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

describe("YdConfigProvider — textDirection（RTL）", () => {
  test("默认 ltr：根元素 dir=ltr，html 不带 dir", () => {
    const w = mount(YdConfigProvider, { slots: { default: "<div>x</div>" } });
    expect(w.attributes("dir")).toBe("ltr");
    expect(document.documentElement.hasAttribute("dir")).toBe(false);
    w.unmount();
  });

  test("textDirection=rtl 时根元素 dir=rtl", () => {
    const w = mount(YdConfigProvider, {
      props: { textDirection: "rtl" },
      slots: { default: "<div>x</div>" },
    });
    expect(w.attributes("dir")).toBe("rtl");
    w.unmount();
  });

  test("rtl 会同步到 <html dir>，卸载后还原", () => {
    // 为什么必须同步到 html：Teleport 到 body 的浮层在 DOM 上不是 Provider 后代，
    // `[dir]` 祖先选择器对它们失效（实测 tooltip 弹层 closest('[data-theme=dark]')
    // 返回 null）。同步到 <html> 后所有浮层都仍是 html 的后代。
    expect(document.documentElement.hasAttribute("dir")).toBe(false);
    const w = mount(YdConfigProvider, {
      props: { textDirection: "rtl" },
      slots: { default: "<div>x</div>" },
    });
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");
    w.unmount();
    expect(document.documentElement.hasAttribute("dir")).toBe(false);
  });

  test("卸载后还原挂载前的 html[dir]，不污染宿主页面", () => {
    document.documentElement.setAttribute("dir", "ltr");
    const w = mount(YdConfigProvider, {
      props: { textDirection: "rtl" },
      slots: { default: "<div>x</div>" },
    });
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");
    w.unmount();
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");
    document.documentElement.removeAttribute("dir");
  });

  test("provide 出去的 textDirection 供子组件读取", () => {
    let seen: string | undefined;
    const Probe = defineComponent({
      setup() {
        const { textDirection } = useConfig();
        seen = textDirection?.value;
        return () => h("div");
      },
    });
    const w = mount(YdConfigProvider, {
      props: { textDirection: "rtl" },
      slots: { default: () => h(Probe) },
    });
    expect(seen).toBe("rtl");
    w.unmount();
  });
});
