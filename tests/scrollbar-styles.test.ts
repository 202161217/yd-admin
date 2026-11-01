/**
 * 滚动条统一样式守卫（语义 token + utilities 层 + color-scheme + ConfigProvider 接线）。
 *
 * 单测环境不加载真实样式表（computed style 不可断言），故对 CSS 源做静态断言：
 * 1. semantic.css 亮/暗双块必须同步声明 --yd-scrollbar-*（级联烘焙陷阱，
 *    见 semantic.css 文件头；新增令牌两块必须同步）；
 * 2. utilities.css 必须存在 .yd-scrollbar / .yd-scrollbar--none 并引用 token；
 * 3. themes.css 三个主题块（light / dark / OS 级暗色）必须声明 color-scheme；
 * 4. ConfigProvider 的 ThemeTokens 滚动条字段必须映射到 CSS 变量。
 */
import { describe, test, expect, vi, beforeEach } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mount } from "@vue/test-utils";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";

const STYLES = join(process.cwd(), "src/styles");

function readCss(rel: string): string {
  return readFileSync(join(STYLES, rel), "utf8");
}

/** 取某选择器起始处到块结束（`\n}`）的内容 —— 本组文件块不嵌套，切片安全 */
function blockOf(css: string, startMarker: string): string {
  const idx = css.indexOf(startMarker);
  expect(idx).toBeGreaterThan(-1);
  const end = css.indexOf("\n}", idx);
  expect(end).toBeGreaterThan(-1);
  return css.slice(idx, end);
}

const SCROLLBAR_TOKENS = [
  "--yd-scrollbar-width:",
  "--yd-scrollbar-thumb:",
  "--yd-scrollbar-thumb-hover:",
  "--yd-scrollbar-track:",
];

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

describe("scrollbar semantic tokens (semantic.css dual-block discipline)", () => {
  const css = readCss("tokens/semantic.css");

  test("light block declares all scrollbar tokens", () => {
    const lightBlock = blockOf(css, ":root,");
    for (const token of SCROLLBAR_TOKENS) {
      expect(lightBlock).toContain(token);
    }
  });

  test("dark block re-declares scrollbar tokens verbatim (cascade baking trap)", () => {
    const darkBlock = blockOf(css, '[data-theme="dark"]');
    for (const token of SCROLLBAR_TOKENS) {
      expect(darkBlock).toContain(token);
    }
  });

  test("thumb tokens derive from fg via color-mix (low-alpha, theme-flipping)", () => {
    // 轻量化策略：thumb = fg @ 低 alpha（对齐 Element Plus 的 opacity 0.3/hover 0.5 观感），
    // 亮暗分主题定百分比（暗底感知更弱，暗色档位更高），但都以 var(--yd-color-fg) 为源。
    expect(css).toContain(
      "--yd-scrollbar-thumb: color-mix(in srgb, var(--yd-color-fg) 7%, transparent)",
    );
    expect(css).toContain(
      "--yd-scrollbar-thumb-hover: color-mix(in srgb, var(--yd-color-fg) 20%, transparent)",
    );
    expect(css).toContain(
      "--yd-scrollbar-thumb: color-mix(in srgb, var(--yd-color-fg) 12%, transparent)",
    );
    expect(css).toContain(
      "--yd-scrollbar-thumb-hover: color-mix(in srgb, var(--yd-color-fg) 30%, transparent)",
    );
  });

  test("scrollbar width token is 5px in both theme blocks", () => {
    expect(css.match(/--yd-scrollbar-width:\s*5px/g)?.length).toBe(2);
  });
});

describe("scrollbar utilities (utilities.css)", () => {
  const css = readCss("utilities.css");

  test(".yd-scrollbar uses standard properties bound to tokens", () => {
    expect(css).toContain(".yd-scrollbar {");
    expect(css).toContain("scrollbar-color: var(--yd-scrollbar-thumb) var(--yd-scrollbar-track)");
    expect(css).toMatch(/\.yd-scrollbar\s*\{[^}]*scrollbar-width:\s*thin/);
  });

  test(".yd-scrollbar has webkit pseudo-element fallback", () => {
    expect(css).toContain(".yd-scrollbar::-webkit-scrollbar {");
    expect(css).toContain(".yd-scrollbar::-webkit-scrollbar-thumb {");
  });

  test(".yd-scrollbar--none hides scrollbars across engines", () => {
    expect(css).toMatch(/\.yd-scrollbar--none\s*\{[^}]*scrollbar-width:\s*none/);
    expect(css).toContain(".yd-scrollbar--none::-webkit-scrollbar {");
    expect(css).toMatch(
      /\.yd-scrollbar--none\s*\{[^}]*display:\s*none|\.yd-scrollbar--none::-webkit-scrollbar\s*\{[^}]*display:\s*none/,
    );
  });

  test("audit §3.3 text utilities exist", () => {
    expect(css).toMatch(/\.yd-ellipsis\s*\{[^}]*text-overflow:\s*ellipsis/);
    expect(css).toMatch(/\.yd-line-clamp\s*\{[^}]*-webkit-line-clamp/);
  });
});

describe("color-scheme theme wiring (themes.css)", () => {
  const css = readCss("tokens/themes.css");

  test("light/root block declares color-scheme: light", () => {
    expect(blockOf(css, ":root,")).toContain("color-scheme: light");
  });

  test("dark block declares color-scheme: dark", () => {
    expect(blockOf(css, '[data-theme="dark"]')).toContain("color-scheme: dark");
  });

  test("OS-level dark media block declares color-scheme: dark", () => {
    const mediaIdx = css.indexOf("@media (prefers-color-scheme: dark)");
    expect(mediaIdx).toBeGreaterThan(-1);
    const mediaSection = css.slice(mediaIdx);
    expect(mediaSection).toContain("color-scheme: dark");
  });
});

describe("ConfigProvider scrollbar ThemeTokens wiring", () => {
  test("scrollbar tokens map to CSS variables", () => {
    const wrapper = mount(YdConfigProvider, {
      props: {
        theme: {
          scrollbarThumb: "#123456",
          scrollbarThumbHover: "#654321",
          scrollbarTrack: "#000000",
        },
      },
    });
    const style = wrapper.attributes("style");
    expect(style).toContain("--yd-scrollbar-thumb: #123456");
    expect(style).toContain("--yd-scrollbar-thumb-hover: #654321");
    expect(style).toContain("--yd-scrollbar-track: #000000");
  });

  test("scrollbarWidth number converts to px", () => {
    const wrapper = mount(YdConfigProvider, {
      props: { theme: { scrollbarWidth: 8 } },
    });
    expect(wrapper.attributes("style")).toContain("--yd-scrollbar-width: 8px");
  });

  test("scrollbarWidth string passes through", () => {
    const wrapper = mount(YdConfigProvider, {
      props: { theme: { scrollbarWidth: "10px" } },
    });
    expect(wrapper.attributes("style")).toContain("--yd-scrollbar-width: 10px");
  });
});
