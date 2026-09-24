/**
 * use-menu-renderer 测试 — 图标渲染与回退逻辑。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { useRenderIcon } from "../src/components/navigation/menu/use-menu-renderer";
import { isUrl, resolveGlobalComponent } from "../src/utils/icons";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("isUrl / resolveGlobalComponent", () => {
  test("isUrl recognizes urls, relative paths and safe data URIs", () => {
    expect(isUrl("https://a/b.png")).toBe(true);
    expect(isUrl("http://a/b.png")).toBe(true);
    expect(isUrl("/assets/logo.png")).toBe(true);
    expect(isUrl("/images/x.png")).toBe(true);
    expect(isUrl("data:image/png;base64,xxx")).toBe(true);
    expect(isUrl("data:image/svg+xml;base64,xxx")).toBe(false);
    expect(isUrl("")).toBe(false);
    expect(isUrl("home")).toBe(false);
  });

  test("resolveGlobalComponent looks up $ namespace and direct properties", () => {
    const appContext = {
      app: { config: { globalProperties: { $: { YdIcon: { name: "YdIcon" } } } } },
    };
    expect(resolveGlobalComponent(appContext as never, "YdIcon")).toEqual({ name: "YdIcon" });

    const direct = { app: { config: { globalProperties: { OldIcon: { name: "OldIcon" } } } } };
    expect(resolveGlobalComponent(direct as never, "OldIcon")).toEqual({ name: "OldIcon" });
    expect(resolveGlobalComponent(direct as never, "Missing")).toBeNull();
    expect(resolveGlobalComponent(null, "X")).toBeNull();
    expect(resolveGlobalComponent({} as never, "X")).toBeNull();
  });
});

describe("useRenderIcon", () => {
  function hostComponent(icon: unknown, item: unknown) {
    return defineComponent({
      setup() {
        const { renderIcon } = useRenderIcon();
        return () => {
          const node = renderIcon(icon as never, item as never);
          return h("div", node ? node() : null);
        };
      },
    });
  }

  test("returns an initial-letter icon when no icon is given", () => {
    const wrapper = mount(hostComponent(undefined, { label: "admin" }));
    const svg = wrapper.find(".yd-menu__initial-icon");
    expect(svg.exists()).toBe(true);
    expect(svg.attributes("viewBox")).toBe("0 0 24 24");
    expect(svg.text()).toBe("A");
  });

  test("renders an img for URL icons and flags errors", async () => {
    const item = { label: "x" };
    const wrapper = mount(hostComponent("https://example.com/icon.png", item));
    const img = wrapper.find("img.yd-menu-icon-image");
    expect(img.exists()).toBe(true);
    expect(img.attributes("src")).toBe("https://example.com/icon.png");
    await img.trigger("error");
    expect(item._iconError).toBe(true);
  });

  test("object icons resolve global components from globalProperties", () => {
    const globalComp = { name: "YdIcon" };
    const wrapper = mount(hostComponent({ component: "YdIcon", props: { size: 16 } }, undefined), {
      global: {
        config: {
          globalProperties: { $: { YdIcon: globalComp } },
        },
      },
    });
    expect(wrapper.vm).toBeTruthy();
  });

  test("falls back to a text node for unknown string icons", () => {
    const item = { label: "x" };
    const wrapper = mount(hostComponent("unknown-icon", item));
    expect(wrapper.text()).toBe("unknown-icon");
  });

  test("warns and flags errors for missing object icons", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const item = { label: "x" };
    const wrapper = mount(hostComponent({ component: "MissingIcon" }, item));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("MissingIcon"));
    expect(wrapper.text()).toBe("");
    expect(item._iconError).toBe(true);
  });

  test("renderIcon returns null when icon and item are both absent", () => {
    const { renderIcon } = useRenderIcon();
    expect(renderIcon()).toBeNull();
    expect(renderIcon("")).toBeNull();
  });
});
