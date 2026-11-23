/**
 * `YdLayoutSidebar` 的拖拽手柄是一个 ARIA `separator`，它的三元组
 * `aria-valuemin` ≤ `aria-valuenow` ≤ `aria-valuemax` 必须始终成立。
 *
 * 旧实现直接绑定原始 prop：
 *  - `minWidth > maxWidth`（传反）→ `aria-valuemin="400" aria-valuemax="200"`，
 *    ARIA 明确禁止；
 *  - `NaN` → 三个属性都渲染成字面量 `"NaN"`；
 *  - `expandedWidth` 为负 → `width: -50px`，浏览器丢弃整条声明。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdLayoutSidebar from "../src/components/layout/layout/layout-sidebar.vue";
import { MAX_SIDEBAR_WIDTH } from "../src/composables/use-sidebar-resize";

const SEP = "[role=separator]";

function attrs(w: ReturnType<typeof mount>) {
  const sep = w.find(SEP);
  return {
    now: Number(sep.attributes("aria-valuenow")),
    min: Number(sep.attributes("aria-valuemin")),
    max: Number(sep.attributes("aria-valuemax")),
  };
}

function inlineWidth(w: ReturnType<typeof mount>): string {
  const style = w.find("aside").attributes("style") ?? "";
  const m = /(?:^|;\s*)width:\s*([^;]+)/.exec(style);
  return m?.[1]?.trim() ?? "";
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("YdLayoutSidebar — separator ARIA 三元组", () => {
  test("正常范围满足 min ≤ now ≤ max", () => {
    const w = mount(YdLayoutSidebar, {
      props: { resizable: true, minWidth: 160, maxWidth: 480, expandedWidth: 240 },
    });
    const a = attrs(w);
    expect(a.min).toBe(160);
    expect(a.max).toBe(480);
    expect(a.now).toBe(240);
    expect(a.now).toBeGreaterThanOrEqual(a.min);
    expect(a.now).toBeLessThanOrEqual(a.max);
    w.unmount();
  });

  test("min > max（传反）时交换，三元组仍自洽", () => {
    const w = mount(YdLayoutSidebar, {
      props: { resizable: true, minWidth: 400, maxWidth: 200, expandedWidth: 300 },
    });
    const a = attrs(w);
    expect(a.min).toBe(200);
    expect(a.max).toBe(400);
    expect(a.now).toBe(300);
    expect(a.now).toBeGreaterThanOrEqual(a.min);
    expect(a.now).toBeLessThanOrEqual(a.max);
    w.unmount();
  });

  test("NaN 边界不渲染成字面量 'NaN'，且 max 是有限数", () => {
    const w = mount(YdLayoutSidebar, {
      props: {
        resizable: true,
        minWidth: Number.NaN,
        maxWidth: Number.NaN,
        expandedWidth: Number.NaN,
      },
    });
    const sep = w.find(SEP);
    for (const name of ["aria-valuenow", "aria-valuemin", "aria-valuemax"]) {
      const raw = sep.attributes(name);
      expect(raw).not.toBe("NaN");
      expect(Number.isFinite(Number(raw))).toBe(true);
    }
    expect(attrs(w).max).toBe(MAX_SIDEBAR_WIDTH);
    w.unmount();
  });

  test("expandedWidth 低于 min 时 now 被夹到 min", () => {
    const w = mount(YdLayoutSidebar, {
      props: { resizable: true, minWidth: 160, maxWidth: 480, expandedWidth: 40 },
    });
    const a = attrs(w);
    expect(a.now).toBe(160);
    expect(a.now).toBeGreaterThanOrEqual(a.min);
    w.unmount();
  });

  test("负 expandedWidth 不产出负宽度（非法 CSS 会被整条丢弃）", () => {
    const w = mount(YdLayoutSidebar, {
      props: { resizable: true, minWidth: 160, maxWidth: 480, expandedWidth: -50 },
    });
    const width = inlineWidth(w);
    expect(width.startsWith("-")).toBe(false);
    expect(Number.parseFloat(width)).toBeGreaterThanOrEqual(0);
    expect(attrs(w).now).toBe(160);
    w.unmount();
  });

  test("expandedWidth 超过 max 时 now 被夹到 max", () => {
    const w = mount(YdLayoutSidebar, {
      props: { resizable: true, minWidth: 160, maxWidth: 480, expandedWidth: 9999 },
    });
    expect(attrs(w).now).toBe(480);
    w.unmount();
  });
});
