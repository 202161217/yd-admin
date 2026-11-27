/**
 * `YdSplit` 的 `aria-orientation` 必须描述**分隔条自身**的朝向，而不是分栏方向。
 *
 * `direction="horizontal"` 是「左右两栏」——分隔条是一条**竖线**
 * （CSS：`cursor: col-resize`、`border-width: 0 1px`）。而 ARIA `separator`
 * 的 `aria-orientation` 说的是分隔条本身：竖线 → `vertical`，横线 → `horizontal`。
 *
 * 直接绑 `direction` 会让读屏把竖的播报成「水平」、把横的播报成「垂直」，
 * 两个方向同时反了。同族的 `YdLayoutSidebar` 拖拽手柄是竖线、写 `vertical`，是对照。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdSplit from "../src/components/layout/split/split.vue";

describe("YdSplit – separator orientation reflects the divider, not the layout", () => {
  function divider(direction: "horizontal" | "vertical") {
    const wrapper = mount(YdSplit, { props: { direction } });
    const el = wrapper.find('[role="separator"]');
    expect(el.exists()).toBe(true);
    return { wrapper, el };
  }

  test('direction="horizontal" (side-by-side) gives a vertical bar', () => {
    const { wrapper, el } = divider("horizontal");
    expect(el.attributes("aria-orientation")).toBe("vertical");
    wrapper.unmount();
  });

  test('direction="vertical" (stacked) gives a horizontal bar', () => {
    const { wrapper, el } = divider("vertical");
    expect(el.attributes("aria-orientation")).toBe("horizontal");
    wrapper.unmount();
  });

  test("the value is always one of the two legal ARIA keywords", () => {
    for (const d of ["horizontal", "vertical"] as const) {
      const { wrapper, el } = divider(d);
      expect(["horizontal", "vertical"]).toContain(el.attributes("aria-orientation"));
      wrapper.unmount();
    }
  });

  test("resize semantics stay intact (keyboard still adjusts the value)", async () => {
    // 正对照：改 aria 不应影响交互
    const wrapper = mount(YdSplit, { props: { direction: "horizontal", defaultSplit: 50 } });
    const el = wrapper.find('[role="separator"]');
    await el.trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("update:modelValue")).toBeDefined();
    wrapper.unmount();
  });
});
