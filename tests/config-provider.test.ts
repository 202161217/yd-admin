/**
 * YdConfigProvider config-provider component tests.
 */
import { describe, expect, test, vi, afterEach, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";
import { useConfig } from "../src/composables/use-config";
import { resetHtmlDirection } from "../src/composables/use-html-direction";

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
  // 方向栈是模块级状态，本文件多数用例 mount 后不 unmount（只测渲染结果）。
  // 不重置的话，遗留的层会让后续用例的「栈空 → 还原基线」路径永不触发。
  resetHtmlDirection();
  document.documentElement.removeAttribute("dir");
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

  test("numeric tokens accept 0 instead of falling back to defaults", () => {
    // 0 是合法值：无圆角 / 无滚动条 / 字号归零。按真值判断会让它们静默沿用默认 token，
    // 与下方自定义 --* 通道（value !== undefined）口径相反。
    const wrapper = mount(YdConfigProvider, {
      props: { theme: { fontSize: 0, lineHeight: 0, borderRadius: 0, scrollbarWidth: 0 } },
    });
    const style = wrapper.attributes("style") as string;
    expect(style).toContain("--yd-font-size-base: 0px");
    expect(style).toContain("--yd-line-height-base: 0");
    expect(style).toContain("--yd-radius-base: 0px");
    expect(style).toContain("--yd-scrollbar-width: 0px");
  });

  test("numeric tokens still accept string zero", () => {
    // 字符串通道同样不能被判空吞掉：'0' / '0px' 是真值，但空串 "" 应继续视为未设置。
    const w1 = mount(YdConfigProvider, {
      props: { theme: { borderRadius: "0px", fontSize: "0" } },
    });
    const s1 = w1.attributes("style") as string;
    expect(s1).toContain("--yd-radius-base: 0px");
    expect(s1).toContain("--yd-font-size-base: 0");

    const w2 = mount(YdConfigProvider, { props: { theme: { borderRadius: "" } } });
    expect(w2.attributes("style")).not.toContain("--yd-radius-base");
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

/**
 * 主题持久化（第二百五十二轮）。
 *
 * 载荷来自 localStorage —— 与 props 同属外部输入。两条通道此前都没有校验：
 * ① 写坏的记录（`{"theme": 42}` / `{"theme": true}`）原样进入 `themeRef`，
 *    渲染 `data-theme="42"`（匹配不到任何主题），并把数字交给 `getTheme()`；
 * ② 对象主题写入哨兵 `"custom"`，刷新后它压过消费者重新传入的对象 prop，
 *    自定义 token 全部丢失 —— 而 `"custom"` 本身没有 CSS 变体。
 */
describe("YdConfigProvider 主题持久化", () => {
  const KEYS = ["yd-probe-252-ok", "yd-probe-252-bad", "yd-probe-252-obj"];
  const KEY_OK = KEYS[0]!;
  const KEY_BAD = KEYS[1]!;
  const KEY_OBJ = KEYS[2]!;

  // 既有 afterEach 不清 storage（本文件此前无持久化用例），这里自行隔离。
  beforeEach(() => {
    for (const k of KEYS) localStorage.removeItem(k);
  });
  afterEach(() => {
    for (const k of KEYS) localStorage.removeItem(k);
  });

  function readKey(key: string) {
    return localStorage.getItem(key);
  }

  test("正对照：字符串主题写入后可跨实例恢复", () => {
    const w1 = mount(YdConfigProvider, {
      props: { theme: "dark", persist: true, storageKey: KEY_OK },
    });
    // 挂载本身不写；切换主题才落盘（setTheme 是唯一写入入口）
    const api = w1.vm as unknown as { setTheme: (t: string) => void };
    api.setTheme("dark");
    expect(readKey(KEY_OK)).toBe(JSON.stringify({ theme: "dark" }));
    w1.unmount();

    const w2 = mount(YdConfigProvider, {
      props: { theme: "light", persist: true, storageKey: KEY_OK },
    });
    expect(w2.attributes("data-theme")).toBe("dark");
    w2.unmount();
  });

  test("载荷为对象但 theme 非字符串时回落 props.theme", () => {
    localStorage.setItem(KEY_BAD, JSON.stringify({ theme: 42 }));
    let provided: unknown;
    let got: unknown;
    const Probe = defineComponent({
      setup() {
        const { theme, getTheme } = useConfig();
        provided = theme?.value;
        got = getTheme?.();
        return () => h("div");
      },
    });
    const w = mount(YdConfigProvider, {
      props: { theme: "dark", persist: true, storageKey: KEY_BAD },
      slots: { default: () => h(Probe) },
    });
    expect(w.attributes("data-theme")).toBe("dark");
    expect(provided).toBe("dark");
    expect(got).toBe("dark");
    w.unmount();
  });

  test("载荷为类型外字符串或顶层原始值时同样回落", () => {
    localStorage.setItem(KEY_BAD, JSON.stringify({ theme: "weird" }));
    const w1 = mount(YdConfigProvider, {
      props: { theme: "light", persist: true, storageKey: KEY_BAD },
    });
    expect(w1.attributes("data-theme")).toBe("light");
    w1.unmount();

    localStorage.setItem(KEY_BAD, JSON.stringify({ theme: true }));
    const w2 = mount(YdConfigProvider, {
      props: { theme: "light", persist: true, storageKey: KEY_BAD },
    });
    expect(w2.attributes("data-theme")).toBe("light");
    w2.unmount();

    localStorage.setItem(KEY_BAD, '"oops"');
    const w3 = mount(YdConfigProvider, {
      props: { theme: "light", persist: true, storageKey: KEY_BAD },
    });
    expect(w3.attributes("data-theme")).toBe("light");
    w3.unmount();
  });

  test("旧版本写出的 custom 哨兵不再覆盖消费者传入的对象主题", () => {
    localStorage.setItem(KEY_OBJ, JSON.stringify({ theme: "custom" }));
    const tokens = { colorPrimary: "#ff0000" };
    const w = mount(YdConfigProvider, {
      props: { theme: tokens, persist: true, storageKey: KEY_OBJ },
    });
    expect(w.attributes("data-theme")).toBe("custom");
    expect(w.attributes("style")).toContain("--yd-color-primary: #ff0000");
    w.unmount();
  });

  test("运行时切换到对象主题时清掉记录，刷新后由 props 恢复 token", () => {
    const tokens = { colorPrimary: "#00ff00" };
    const w1 = mount(YdConfigProvider, {
      props: { theme: "light", persist: true, storageKey: KEY_OBJ },
    });
    const api = w1.vm as unknown as { setTheme: (t: unknown) => void };
    api.setTheme(tokens);
    // 对象主题不可序列化 ⇒ 不写哨兵，直接清记录（"custom" 不是可恢复的输入值）
    expect(readKey(KEY_OBJ)).toBeNull();
    w1.unmount();

    const w2 = mount(YdConfigProvider, {
      props: { theme: tokens, persist: true, storageKey: KEY_OBJ },
    });
    expect(w2.attributes("data-theme")).toBe("custom");
    expect(w2.attributes("style")).toContain("--yd-color-primary: #00ff00");
    w2.unmount();
  });

  test("对照：未开启 persist 时对象主题行为不变", () => {
    const tokens = { colorPrimary: "#0000ff" };
    const w = mount(YdConfigProvider, { props: { theme: tokens } });
    expect(w.attributes("data-theme")).toBe("custom");
    expect(w.attributes("style")).toContain("--yd-color-primary: #0000ff");
    w.unmount();
  });
});
