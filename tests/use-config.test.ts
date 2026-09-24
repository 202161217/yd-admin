/**
 * useConfig 测试 — 无 Provider 时回退默认值，有 Provider 时透传上下文。
 */
import { describe, test, expect } from "vite-plus/test";
import { defineComponent, h, provide, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useConfig, useLocale } from "../src/composables/use-config";
import { YD_CONFIG_KEY } from "../src/constants/injection-keys";
import type { ConfigContext } from "../src/composables/use-config";
import type { ThemeTokens } from "../src/components/config-provider/types";

function capture() {
  return { current: null as unknown } as { current: unknown };
}

describe("useConfig — defaults", () => {
  test("returns defaults when no provider exists", () => {
    const slot = capture();
    const Comp = defineComponent({
      setup() {
        const c = useConfig();
        slot.current = {
          theme: c.theme.value,
          locale: c.locale.value,
          size: c.size.value,
          zIndex: c.zIndex.value,
        };
        return () => h("div");
      },
    });
    mount(Comp);
    expect(slot.current).toEqual({
      theme: "light",
      locale: "zh-CN",
      size: "medium",
      zIndex: 1000,
    });
  });

  test("each call without provider creates independent defaults", () => {
    const a = useConfig();
    const b = useConfig();
    expect(a.theme).not.toBe(b.theme);
    expect(a.theme.value).toBe(b.theme.value);
  });
});

describe("useConfig — with provider", () => {
  test("reads values from injected ConfigContext", () => {
    const slot = capture();
    const ctx: ConfigContext = {
      theme: ref("dark"),
      tokens: ref(undefined) as unknown as ConfigContext["tokens"],
      locale: ref("en-US"),
      size: ref("small"),
      zIndex: ref(2000),
    };
    const Comp = defineComponent({
      setup() {
        const c = useConfig();
        slot.current = {
          theme: c.theme.value,
          locale: c.locale.value,
          size: c.size.value,
          zIndex: c.zIndex.value,
        };
        return () => h("div");
      },
    });
    const Host = defineComponent({
      setup() {
        provide(YD_CONFIG_KEY, ctx);
        return () => h(Comp);
      },
    });
    mount(Host);
    expect(slot.current).toEqual({ theme: "dark", locale: "en-US", size: "small", zIndex: 2000 });
  });

  test("propagates ref updates from the provider", async () => {
    const slot = capture();
    const theme = ref("light");
    const ctx: ConfigContext = {
      theme,
      tokens: ref(undefined) as unknown as ConfigContext["tokens"],
      locale: ref("zh-CN"),
      size: ref("medium"),
      zIndex: ref(1000),
    };
    const Comp = defineComponent({
      setup() {
        const c = useConfig();
        slot.current = c.theme;
        return () => h("div");
      },
    });
    const Host = defineComponent({
      setup() {
        provide(YD_CONFIG_KEY, ctx);
        return () => h(Comp);
      },
    });
    mount(Host);
    expect((slot.current as { value: string }).value).toBe("light");
    theme.value = "dark";
    expect((slot.current as { value: string }).value).toBe("dark");
  });
});

describe("useConfig — tokens & setters (single source of truth)", () => {
  test("reads tokens from provider", () => {
    const slot = capture();
    const tokens = ref<Partial<ThemeTokens> | undefined>({ colorPrimary: "#1a73e8" });
    const ctx: ConfigContext = {
      theme: ref("light"),
      tokens: tokens as unknown as ConfigContext["tokens"],
      locale: ref("zh-CN"),
      size: ref("medium"),
      zIndex: ref(1000),
    };
    const Comp = defineComponent({
      setup() {
        const c = useConfig();
        slot.current = { token: c.tokens?.value?.colorPrimary };
        return () => h("div");
      },
    });
    const Host = defineComponent({
      setup() {
        provide(YD_CONFIG_KEY, ctx);
        return () => h(Comp);
      },
    });
    mount(Host);
    expect(slot.current).toEqual({ token: "#1a73e8" });
  });

  test("provider setters mutate global theme", () => {
    const theme = ref("light");
    const setTheme = (t: unknown) => (theme.value = t as string);
    const ctx: ConfigContext = {
      theme,
      tokens: ref(undefined) as unknown as ConfigContext["tokens"],
      locale: ref("zh-CN"),
      size: ref("medium"),
      zIndex: ref(1000),
      setTheme: setTheme as ConfigContext["setTheme"],
      getTheme: (() => theme.value) as ConfigContext["getTheme"],
    };
    const captured = { theme: "" };
    const Comp = defineComponent({
      setup() {
        const c = useConfig();
        c.setTheme?.("corporate");
        captured.theme = c.getTheme?.() ?? "";
        return () => h("div");
      },
    });
    const Host = defineComponent({
      setup() {
        provide(YD_CONFIG_KEY, ctx);
        return () => h(Comp);
      },
    });
    mount(Host);
    expect(captured.theme).toBe("corporate");
  });
});

describe("useLocale", () => {
  test("returns the path verbatim as a ref", () => {
    const r = useLocale("common.save");
    expect(r.value).toBe("common.save");
    const direct = useLocale("直接文本");
    expect(direct.value).toBe("直接文本");
  });
});
