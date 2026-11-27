/**
 * `YdAutoComplete` 的下拉（`max-height: 240px; overflow-y: auto`）必须跟随键盘高亮。
 *
 * 选项**全量渲染**（无虚拟化），所以「30 条建议、一屏 6.7 条」的情形下连按
 * ArrowDown，`activeIndex` 与 `--active` 都正确，但 `scrollTop` 恒为 0 ——
 * 高亮落在可视区外，用户看不到自己在选哪一条，回车却会选中它。
 *
 * 与 `select` 非虚拟模式、`cascader` 面板、`time-picker` 三列同源。
 * ⚠️ happy-dom 不做布局，须**原型级前置打桩**（每项 32px、下拉高 240px）。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdAutoComplete from "../src/components/base/auto-complete/auto-complete.vue";

const ITEM_HEIGHT = 32;
const DROPDOWN_HEIGHT = 240;

let wrapper: VueWrapper | null = null;
const saved: Record<string, PropertyDescriptor | undefined> = {};

beforeEach(() => {
  saved.offsetTop = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetTop");
  saved.offsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
  saved.clientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");
  Object.defineProperty(HTMLElement.prototype, "offsetTop", {
    configurable: true,
    get(this: HTMLElement) {
      const parent = this.parentElement;
      if (!parent) return 0;
      return Array.prototype.indexOf.call(parent.children, this) * ITEM_HEIGHT;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get: () => ITEM_HEIGHT,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => DROPDOWN_HEIGHT,
  });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.replaceChildren();
  for (const [key, desc] of Object.entries(saved)) {
    if (desc) Object.defineProperty(HTMLElement.prototype, key, desc);
  }
});

function dropdown(): HTMLElement {
  return document.body.querySelector<HTMLElement>(".yd-auto-complete__dropdown")!;
}

function activeText(): string | undefined {
  return dropdown()
    .querySelector<HTMLElement>(".yd-auto-complete__option--active")
    ?.textContent?.trim();
}

/** 40 条建议（超过一屏 240/32 = 7.5 条） */
function makeOptions() {
  return Array.from({ length: 40 }, (_, i) => ({ label: `Suggestion${i}`, value: `s${i}` }));
}

async function openAndFocus() {
  wrapper = mount(YdAutoComplete, { props: { options: makeOptions() }, attachTo: document.body });
  const input = wrapper.find("input");
  await input.trigger("focus");
  await nextTick();
  await nextTick();
}

async function press(key: string) {
  await wrapper!.find("input").trigger("keydown", { key });
  await nextTick();
  await nextTick();
}

describe("auto-complete 下拉滚动跟随", () => {
  test("连按 20 次 ArrowDown 后下拉必须滚过", async () => {
    await openAndFocus();
    // 正向前提：选项是全量渲染的（不是虚拟列表）
    expect(dropdown().querySelectorAll(".yd-auto-complete__option").length).toBe(40);
    expect(dropdown().scrollTop).toBe(0);

    for (let i = 0; i < 20; i++) await press("ArrowDown");

    expect(activeText()).toBe("Suggestion20");
    expect(dropdown().scrollTop).toBeGreaterThan(0);
    expect(dropdown().scrollTop).toBe(20 * ITEM_HEIGHT + ITEM_HEIGHT - DROPDOWN_HEIGHT);
  });

  test("正向对照：高亮仍在首屏时不产生多余滚动", async () => {
    await openAndFocus();
    for (let i = 0; i < 3; i++) await press("ArrowDown");

    expect(activeText()).toBe("Suggestion3");
    expect(dropdown().scrollTop).toBe(0);
  });

  test("ArrowUp 回到可视区上方时下拉回滚", async () => {
    await openAndFocus();
    for (let i = 0; i < 20; i++) await press("ArrowDown");
    expect(dropdown().scrollTop).toBeGreaterThan(0);

    for (let i = 0; i < 20; i++) await press("ArrowUp");

    expect(activeText()).toBe("Suggestion0");
    expect(dropdown().scrollTop).toBe(0);
  });
});
