/**
 * YdDropdown —— 数值 prop 的归一。
 *
 * `vue-tsc` 只保证是 `number`，`NaN` / `Infinity` / 负数全部合法。三处的失效方向
 * 都是「静默放开或清空」，实测：
 * - `virtualContainerHeight: NaN` ⇒ `height: NaNpx` 被丢弃、可视计数 `NaN`
 *   ⇒ `slice` 空数组 ⇒ **30 个条目全部消失**（0 项）；`-100` 同样 0 项；
 * - `virtualThreshold: NaN` ⇒ `length > NaN` 恒假 ⇒ 虚拟滚动彻底关闭（150 项全量渲染）；
 * - `submenuDelay: NaN` ⇒ `setTimeout(fn, NaN)` 被钳到 ≈0 ⇒ 延迟形同虚设。
 *
 * 同族 `select.vue` / `tree-select.vue` 各有 `safeRowHeight` / `safeMaxHeight` 一族归一函数。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";
import type { DropdownItem } from "../src/components/navigation/dropdown/dropdown.vue";

function makeItems(n: number): DropdownItem[] {
  return Array.from({ length: n }, (_, i) => ({ key: `k${i}`, label: `Item ${i}` }));
}

describe("YdDropdown – numeric prop normalization", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  async function open(props: Record<string, unknown>): Promise<ReturnType<typeof mount>> {
    const w = mount(YdDropdown, { props: { trigger: "click", ...props } });
    wrappers.push(w);
    await w.find("[role='button']").trigger("click");
    await nextTick();
    return w;
  }

  test.each([NaN, -100, 0])(
    "virtualContainerHeight %s falls back instead of hiding every row",
    async (h) => {
      await open({ items: makeItems(30), virtualThreshold: 5, virtualContainerHeight: h });

      const container = document.body.querySelector(
        ".yd-dropdown__virtual-container",
      ) as HTMLElement;
      expect(container).not.toBeNull();
      // 回落 320px：容器必须有真实高度，而不是被浏览器丢弃的 NaNpx
      expect(container.getAttribute("style")).toContain("height: 320px");

      // 关键断言：条目不能全部消失
      expect(document.body.querySelectorAll(".yd-dropdown__item").length).toBeGreaterThan(0);
    },
  );

  test("virtualContainerHeight Infinity falls back to 320px", async () => {
    await open({ items: makeItems(30), virtualThreshold: 5, virtualContainerHeight: Infinity });
    const container = document.body.querySelector(".yd-dropdown__virtual-container") as HTMLElement;
    expect(container.getAttribute("style")).toContain("height: 320px");
  });

  test("virtualThreshold NaN still enables virtual scroll for a long list", async () => {
    // NaN 会回落 100；150 项 > 100 ⇒ 虚拟滚动必须开启（缺陷版里恒假 ⇒ 全量渲染）
    await open({ items: makeItems(150), virtualThreshold: NaN });

    expect(document.body.querySelector(".yd-dropdown__virtual-container")).not.toBeNull();
    // 虚拟模式下只渲染视口内的一小部分，而不是 150 项
    expect(document.body.querySelectorAll(".yd-dropdown__item").length).toBeLessThan(150);
  });

  test("virtualThreshold negative falls back to 100", async () => {
    await open({ items: makeItems(150), virtualThreshold: -5 });
    expect(document.body.querySelector(".yd-dropdown__virtual-container")).not.toBeNull();
  });

  // ⚠️ 这条是**不变量守卫**，不是检测项：`setTimeout(fn, NaN)` 与 `setTimeout(fn, 200)`
  // 都满足「同步窗口内不展开」，回退归一后它依然绿。保留它的作用是钉住「NaN 不得让
  // 子菜单同步展开」这条契约，不充当缺陷证据（与第二百四十一轮的记录方式一致）。
  test("submenuDelay NaN does not open the submenu synchronously", async () => {
    const items: DropdownItem[] = [
      { key: "s", label: "Share", children: [{ key: "e", label: "Email" }] },
    ];
    vi.useFakeTimers();
    const w = mount(YdDropdown, {
      props: { trigger: "click", items, submenuDelay: NaN },
    });
    wrappers.push(w);
    await w.find("[role='button']").trigger("click");
    await nextTick();

    const arrow = document.body.querySelector(".yd-dropdown__item-arrow") as HTMLElement;
    expect(arrow).not.toBeNull();
    arrow.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    await nextTick();

    // 回落 200ms：此刻还不该展开
    expect(document.body.querySelectorAll(".yd-dropdown__menu").length).toBe(1);
    vi.advanceTimersByTime(250);
    await nextTick();
    expect(document.body.querySelectorAll(".yd-dropdown__menu").length).toBe(2);
    vi.useRealTimers();
  });

  test("valid values are untouched", async () => {
    await open({ items: makeItems(30), virtualThreshold: 5, virtualContainerHeight: 120 });
    const container = document.body.querySelector(".yd-dropdown__virtual-container") as HTMLElement;
    expect(container.getAttribute("style")).toContain("height: 120px");
  });
});
