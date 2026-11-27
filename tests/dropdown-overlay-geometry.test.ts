/**
 * YdDropdown —— 浮层几何必须锚定真实元素，且 `scrollBehavior: "reposition"` 要真的重定位。
 *
 * 两处同源缺陷：
 * ① `submenuStyle` 用「触发器顶 + 原始下标 × 估算行高」推算父条目位置。三个前提都不成立 ——
 *    菜单从触发器下方展开（起点不是 `triggerRect.top`）、分隔线不占行（原始下标比可见行多）、
 *    虚拟滚动下位置由滚动量决定。实测 Share 在第 3 行（真实 top 212）时子菜单画在 176，差一整行。
 * ② `scrollBehavior: "reposition"` 只做到了「不关闭」：`menuStyle` 没有任何随滚动变化的
 *    响应式依赖，`position: fixed` 的浮层自己不会跟页面滚动。实测滚动 100px 后 `top` 纹丝不动。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";
import type { DropdownItem } from "../src/components/navigation/dropdown/dropdown.vue";

const nestedItems: DropdownItem[] = [
  { key: "a", label: "Alpha" },
  { key: "b", label: "Beta" },
  { key: "s", label: "Share", children: [{ key: "e", label: "Email" }] },
];

const flatItems: DropdownItem[] = [
  { key: "a", label: "Alpha" },
  { key: "b", label: "Beta" },
];

function stubRect(el: HTMLElement, rect: Partial<DOMRect>) {
  el.getBoundingClientRect = () =>
    ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, ...rect }) as DOMRect;
}

describe("YdDropdown – overlay geometry", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  function readTop(selector: string): number {
    const el = document.body.querySelector(selector) as HTMLElement;
    const match = /top:\s*(-?[\d.]+)px/.exec(el.getAttribute("style") || "");
    return match ? Number(match[1]) : Number.NaN;
  }

  test("submenu anchors to the parent item, not the trigger", async () => {
    const w = mount(YdDropdown, {
      props: { trigger: "click", items: nestedItems, submenuDelay: 0 },
      attachTo: document.body,
    });
    wrappers.push(w);

    stubRect(w.element as HTMLElement, {
      top: 100,
      bottom: 132,
      left: 100,
      right: 260,
      width: 160,
      height: 32,
    });

    await w.find("[role='button']").trigger("click");
    await nextTick();

    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    stubRect(menu, { top: 136, bottom: 300, left: 100, right: 280, width: 180, height: 164 });

    const share = Array.from(menu.querySelectorAll(".yd-dropdown__item")).find((el) =>
      el.textContent?.includes("Share"),
    ) as HTMLElement;
    // 第三个条目：菜单内边距 4 + 2×36 = 76 ⇒ 真实 top 212
    stubRect(share, { top: 212, bottom: 248, left: 100, right: 280, width: 180, height: 36 });

    const arrow = share.querySelector(".yd-dropdown__item-arrow") as HTMLElement;
    expect(arrow).not.toBeNull();

    vi.useFakeTimers();
    arrow.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    vi.advanceTimersByTime(20);
    vi.useRealTimers();
    await nextTick();
    await nextTick();

    const menus = document.body.querySelectorAll(".yd-dropdown__menu");
    expect(menus.length).toBe(2);

    // 子菜单的 z-index 比主菜单高 1（两个浮层都是 body 的直接子节点）
    const submenu = Array.from(menus).find(
      (el) =>
        /z-index:\s*\d+/.exec(el.getAttribute("style") || "") &&
        Number(/z-index:\s*(\d+)/.exec(el.getAttribute("style") || "")![1]) > 1000,
    ) as HTMLElement;
    expect(submenu).toBeDefined();

    const top = Number(/top:\s*(-?[\d.]+)px/.exec(submenu.getAttribute("style") || "")![1]);
    // 锚定父条目 ⇒ top ≈ 212；按触发器 + 下标估算会得到 176（差一整行）
    expect(Math.abs(top - 212)).toBeLessThanOrEqual(8);
  });

  test("scrollBehavior 'reposition' keeps the menu attached to the trigger", async () => {
    const w = mount(YdDropdown, {
      props: { trigger: "click", items: flatItems, scrollBehavior: "reposition" },
      attachTo: document.body,
    });
    wrappers.push(w);

    let triggerTop = 300;
    stubRect(w.element as HTMLElement, {
      top: triggerTop,
      bottom: triggerTop + 32,
      left: 100,
      right: 260,
      width: 160,
      height: 32,
    });

    await w.find("[role='button']").trigger("click");
    await nextTick();

    const before = readTop(".yd-dropdown__menu");
    expect(before).toBe(336);

    // 页面滚动 100px：触发器上移到 200，菜单必须跟着走
    triggerTop = 200;
    stubRect(w.element as HTMLElement, {
      top: triggerTop,
      bottom: triggerTop + 32,
      left: 100,
      right: 260,
      width: 160,
      height: 32,
    });
    document.dispatchEvent(new Event("scroll", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 250));
    await nextTick();

    expect(readTop(".yd-dropdown__menu")).toBe(236);
  });

  test("submenu follows the parent item on scroll", async () => {
    const w = mount(YdDropdown, {
      props: {
        trigger: "click",
        items: nestedItems,
        submenuDelay: 0,
        scrollBehavior: "reposition",
      },
      attachTo: document.body,
    });
    wrappers.push(w);

    stubRect(w.element as HTMLElement, {
      top: 100,
      bottom: 132,
      left: 100,
      right: 260,
      width: 160,
      height: 32,
    });

    await w.find("[role='button']").trigger("click");
    await nextTick();

    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    stubRect(menu, { top: 136, bottom: 300, left: 100, right: 280, width: 180, height: 164 });

    const share = Array.from(menu.querySelectorAll(".yd-dropdown__item")).find((el) =>
      el.textContent?.includes("Share"),
    ) as HTMLElement;
    let shareTop = 212;
    const stubShare = () =>
      stubRect(share, {
        top: shareTop,
        bottom: shareTop + 36,
        left: 100,
        right: 280,
        width: 180,
        height: 36,
      });
    stubShare();

    const arrow = share.querySelector(".yd-dropdown__item-arrow") as HTMLElement;
    vi.useFakeTimers();
    arrow.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    vi.advanceTimersByTime(20);
    vi.useRealTimers();
    await nextTick();
    await nextTick();

    const pickSubmenu = () =>
      Array.from(document.body.querySelectorAll(".yd-dropdown__menu")).find(
        (el) => Number(/z-index:\s*(\d+)/.exec(el.getAttribute("style") || "")?.[1] ?? 0) > 1000,
      ) as HTMLElement;

    const submenu = pickSubmenu();
    const topBefore = Number(/top:\s*(-?[\d.]+)px/.exec(submenu.getAttribute("style") || "")![1]);
    expect(Math.abs(topBefore - 212)).toBeLessThanOrEqual(8);

    // 页面滚动 100px：父条目上移到 112，子菜单必须跟着走
    shareTop = 112;
    stubShare();
    document.dispatchEvent(new Event("scroll", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 250));
    await nextTick();

    const topAfter = Number(
      /top:\s*(-?[\d.]+)px/.exec(pickSubmenu().getAttribute("style") || "")![1],
    );
    expect(Math.abs(topAfter - 112)).toBeLessThanOrEqual(8);
  });

  test("scrollBehavior 'close' still closes instead of repositioning", async () => {
    const w = mount(YdDropdown, {
      props: { trigger: "click", items: flatItems, scrollBehavior: "close" },
      attachTo: document.body,
    });
    wrappers.push(w);

    await w.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();

    document.dispatchEvent(new Event("scroll", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 250));
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).toBeNull();
  });
});
