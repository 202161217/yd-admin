/**
 * YdDropdown —— 非虚拟列表的键盘高亮必须跟随滚动。
 *
 * 菜单有 `max-height: 400px`，20 个条目约 720px。`scrollToHighlighted` 原本
 * 首行就 `if (!isVirtualActive) return` —— 只有虚拟模式会滚，非虚拟模式（默认
 * 阈值 100 项以下全部走这条）**一次都不滚**。实测按 `End` 后高亮走到 `Item 19`、
 * `scrollTop` 恒 0，用户看不到自己选中了哪一项。
 *
 * 同族 `select.vue` 的 `scrollToIndex` 早就有这条分支，注释记录的正是同一症状：
 * 「30 项的下拉连按 20 次 ArrowDown，`focusedIndex` 走到 19、高亮正确，但
 * `scrollTop` 恒 0，用户完全看不到焦点在哪」。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";
import type { DropdownItem } from "../src/components/navigation/dropdown/dropdown.vue";

const manyItems: DropdownItem[] = Array.from({ length: 20 }, (_, i) => ({
  key: `k${i}`,
  label: `Item ${i}`,
}));

const ROW = 36;
const VIEWPORT = 400;

describe("YdDropdown – non-virtual scroll follow", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  /** 打桩：happy-dom 不做布局，`offsetTop` / `clientHeight` 恒 0 */
  function stubLayout(menu: HTMLElement): { scrollTop: () => number } {
    let scrollTop = 0;
    Object.defineProperty(menu, "scrollTop", {
      get: () => scrollTop,
      set: (v: number) => {
        scrollTop = v;
      },
      configurable: true,
    });
    Object.defineProperty(menu, "clientHeight", { value: VIEWPORT, configurable: true });
    Array.from(menu.querySelectorAll(".yd-dropdown__item")).forEach((el, i) => {
      Object.defineProperty(el, "offsetTop", { value: i * ROW, configurable: true });
      Object.defineProperty(el, "offsetHeight", { value: ROW, configurable: true });
    });
    return { scrollTop: () => scrollTop };
  }

  async function openMenu() {
    const wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: manyItems, virtualThreshold: 100 },
    });
    wrappers.push(wrapper);
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.focus();
    return { wrapper, menu };
  }

  function press(menu: HTMLElement, key: string) {
    menu.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  }

  test("End scrolls the menu so the last row is visible", async () => {
    const { menu } = await openMenu();
    const scroller = stubLayout(menu);

    press(menu, "End");
    await nextTick();

    expect(document.body.querySelector(".yd-dropdown__item--highlighted")!.textContent).toContain(
      "Item 19",
    );
    // 末行底边 720 超出视口 400 ⇒ 应滚到 320
    expect(scroller.scrollTop()).toBe(20 * ROW - VIEWPORT);
  });

  test("Home scrolls back to the top", async () => {
    const { menu } = await openMenu();
    const scroller = stubLayout(menu);

    press(menu, "End");
    await nextTick();
    expect(scroller.scrollTop()).toBeGreaterThan(0);

    press(menu, "Home");
    await nextTick();
    expect(scroller.scrollTop()).toBe(0);
  });

  test("arrow navigation past the viewport edge keeps the cursor visible", async () => {
    const { menu } = await openMenu();
    const scroller = stubLayout(menu);

    // 走到第 12 项：底边 13×36=468 > 400 ⇒ 必须滚动
    for (let i = 0; i < 13; i++) {
      press(menu, "ArrowDown");
      await nextTick();
    }

    const highlighted = document.body.querySelector(
      ".yd-dropdown__item--highlighted",
    ) as HTMLElement;
    expect(highlighted.textContent).toContain("Item 12");
    expect(scroller.scrollTop()).toBe(13 * ROW - VIEWPORT);
  });

  test("a list shorter than the viewport does not scroll", async () => {
    const shortList: DropdownItem[] = Array.from({ length: 5 }, (_, i) => ({
      key: `s${i}`,
      label: `Short ${i}`,
    }));
    const wrapper = mount(YdDropdown, { props: { trigger: "click", items: shortList } });
    wrappers.push(wrapper);
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();

    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.focus();
    const scroller = stubLayout(menu);

    press(menu, "End");
    await nextTick();
    // 5×36=180 < 400 ⇒ 无需滚动
    expect(scroller.scrollTop()).toBe(0);
  });
});
