/**
 * flow-chart 可访问性语义测试（R3/U9）。
 *
 * 覆盖：浮窗 role/aria 语义标注、工具栏图标按钮可达名、
 * toast 活动区域、快捷键帮助对话框模态语义。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import FlowToolbar from "../src/components/data-display/flow-chart/components/flow-toolbar.vue";
import FlowToast from "../src/components/data-display/flow-chart/components/flow-toast.vue";
import ShortcutHelpOverlay from "../src/components/data-display/flow-chart/components/shortcut-help-overlay.vue";

const { t } = await import("../src/composables/use-i18n.js").then((m) => ({
  t: m.useI18nSafe().t,
}));

describe("toolbar icon registry parity (R4)", () => {
  test("fc-* icons registered with scale transform for 24-grid parity", async () => {
    const { getIcon } = await import("../src/components/base/icon/registry.js");
    for (const name of ["fc-undo", "fc-route-manhattan", "fc-caret-down", "fc-export"]) {
      const icon = getIcon(name);
      expect(icon).toContain('<g transform="scale(');
    }
    // 16 栅格 → scale(1.5)；10 栅格 → scale(2.4)
    expect(getIcon("fc-undo")).toContain("scale(1.5)");
    expect(getIcon("fc-caret-down")).toContain("scale(2.4)");
  });
});

describe("flow-chart a11y semantics (R3/U9)", () => {
  test("toolbar exposes role=toolbar with an accessible name", () => {
    const wrapper = mount(FlowToolbar, {
      props: {
        canUndo: true,
        canRedo: true,
        zoom: 1,
        showArrow: true,
        copyable: true,
        zoomable: true,
        alignment: "left" as const,
        exportFormats: ["png"] as const,
        routingStyle: "bezier" as const,
      },
    });
    const toolbar = wrapper.find('[role="toolbar"]');
    expect(toolbar.exists()).toBe(true);
    expect(toolbar.attributes("aria-label")).toBe(t("flowChart.toolbar"));
  });

  test("toolbar icon buttons carry accessible names beyond title", () => {
    const wrapper = mount(FlowToolbar, {
      props: {
        canUndo: true,
        canRedo: true,
        zoom: 1,
        showArrow: true,
        copyable: true,
        zoomable: true,
        alignment: "left" as const,
        exportFormats: ["png"] as const,
        routingStyle: "bezier" as const,
      },
    });
    const buttons = wrapper.findAll("button");
    const named = buttons.filter((b) => b.attributes("aria-label"));
    expect(named.length).toBeGreaterThanOrEqual(buttons.length - 2);
  });

  test("toast container is a polite live region", () => {
    const wrapper = mount(FlowToast, {
      props: { toasts: [{ id: "t1", message: "hi", variant: "info" as const, duration: 3000 }] },
      global: { stubs: { teleport: true } },
    });
    const region = wrapper.find('[role="status"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-live")).toBe("polite");
  });

  test("shortcut help overlay is a labelled modal dialog", () => {
    const wrapper = mount(ShortcutHelpOverlay, {
      props: { visible: true },
      global: { stubs: { teleport: true } },
    });
    const dialog = wrapper.find('[role="dialog"]');
    expect(dialog.exists()).toBe(true);
    expect(dialog.attributes("aria-modal")).toBe("true");
    expect(dialog.attributes("aria-label")).toBe(t("flowChart.keyboardShortcuts"));
  });
});
