/**
 * useLayoutSettings / watchAndEmit 测试 — 设置解析优先级、可见性切换、deprecated 事件双发。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h, nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useLayoutSettings, watchAndEmit } from "../src/composables/use-layout-settings";
import { DEFAULT_SETTINGS, SETTINGS_PRESETS } from "../src/components/layout/layout/types";
import type { SettingItem } from "../src/components/layout/layout/types";

function setup(opts: { settings?: SettingItem[]; settingsPreset?: string; preset?: string }) {
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      const api = useLayoutSettings({
        settings: opts.settings,
        settingsPreset: opts.settingsPreset,
        preset: opts.preset,
      });
      slot.visible = api.settingsVisible;
      slot.resolved = api.resolvedSettings;
      slot.click = api.handleSettingsClick;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { wrapper, slot };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useLayoutSettings", () => {
  test("prefers explicit settings over presets and defaults", () => {
    const custom: SettingItem[] = [{ type: "theme" } as SettingItem];
    const { slot, wrapper } = setup({
      settings: custom,
      settingsPreset: "classic",
      preset: "default",
    });
    expect(slot.resolved.value).toBe(custom);
    wrapper.unmount();
  });

  test("falls back to settingsPreset from SETTINGS_PRESETS", () => {
    const presetKey = Object.keys(SETTINGS_PRESETS)[0];
    const { slot, wrapper } = setup({ settingsPreset: presetKey });
    expect(slot.resolved.value).toBe(SETTINGS_PRESETS[presetKey]);
    wrapper.unmount();
  });

  test("prefers settingsPreset over preset", () => {
    const a = Object.keys(SETTINGS_PRESETS)[0];
    const b = Object.keys(SETTINGS_PRESETS)[1];
    const { slot, wrapper } = setup({ settingsPreset: a, preset: b });
    expect(slot.resolved.value).toBe(SETTINGS_PRESETS[a]);
    wrapper.unmount();
  });

  test("unknown preset falls back to DEFAULT_SETTINGS", () => {
    const { slot, wrapper } = setup({ settingsPreset: "no-such-preset" });
    expect(slot.resolved.value).toBe(DEFAULT_SETTINGS);
    wrapper.unmount();
  });

  test("no settings or preset yields DEFAULT_SETTINGS", () => {
    const { slot, wrapper } = setup({});
    expect(slot.resolved.value).toBe(DEFAULT_SETTINGS);
    wrapper.unmount();
  });

  test("handleSettingsClick opens the settings panel", () => {
    const { slot, wrapper } = setup({});
    expect(slot.visible.value).toBe(false);
    slot.click();
    expect(slot.visible.value).toBe(true);
    wrapper.unmount();
  });
});

describe("watchAndEmit", () => {
  test("emits update:event on change", async () => {
    const source = ref("a");
    const emit = vi.fn();
    watchAndEmit(source, "collapsed", emit);
    source.value = "b";
    await nextTick();
    expect(emit).toHaveBeenCalledWith("update:collapsed", "b");
  });
});
