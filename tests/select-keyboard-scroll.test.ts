/**
 * `YdSelect` 的键盘导航在**非虚拟模式**下必须把焦点项滚进可视区。
 *
 * `scrollToIndex` 的首句是 `if (!shouldUseVirtualScroll) return` —— 只服务虚拟列表。
 * 而默认阈值是 100 项：一个 30 项的下拉走非虚拟分支（全量渲染），连按 20 次
 * ArrowDown 后 `focusedIndex` 走到 19、`--focused` 高亮正确，但 `scrollTop` 恒为 0
 * —— 焦点在可视区外，用户看不到自己在选什么。`dropdownHeight` 默认 240px、
 * `optionHeight` 36px，一屏仅约 6.7 项。
 *
 * ⚠️ happy-dom 不做布局，须在**原型级前置打桩**（每项 36px、视口 240px），
 * 否则组件读到的 `offsetTop` / `clientHeight` 全是 0 —— 打了也等于没测。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSelect from "../src/components/base/select/select.vue";

const OPTION_HEIGHT = 36;
const LIST_HEIGHT = 240;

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
      return Array.prototype.indexOf.call(parent.children, this) * OPTION_HEIGHT;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get: () => OPTION_HEIGHT,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => LIST_HEIGHT,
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

function list(): HTMLElement {
  return document.body.querySelector<HTMLElement>(".yd-select__list")!;
}

function focusedText(): string | undefined {
  return list()
    .querySelector<HTMLElement>(".yd-select__option--focused")
    ?.textContent?.replace("✓", "")
    .trim();
}

function makeOptions(n: number) {
  return Array.from({ length: n }, (_, i) => ({ label: `Option${i}`, value: i }));
}

async function open(n = 30) {
  wrapper = mount(YdSelect, { props: { options: makeOptions(n) }, attachTo: document.body });
  await wrapper.trigger("click");
  await nextTick();
  await nextTick();
}

async function pressDown(times: number) {
  const display = wrapper!.find(".yd-select__display");
  for (let i = 0; i < times; i++) {
    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    // 虚拟模式按 scrollTop 算可见区间，而程序化改 scrollTop 不派发 scroll 事件
    list().dispatchEvent(new Event("scroll"));
    await nextTick();
  }
  // scrollToIndex 在 nextTick 里执行
  await nextTick();
}

describe("select 非虚拟模式的键盘滚动", () => {
  test("30 项（非虚拟）连按 20 次 ArrowDown，列表必须滚过", async () => {
    await open(30);
    // 正向前提：确认真的没走虚拟分支（否则测的是另一条通路）
    expect(list().querySelectorAll(".yd-select__option").length).toBe(30);
    expect(list().scrollTop).toBe(0);

    await pressDown(20);

    expect(focusedText()).toBe("Option19");
    expect(list().scrollTop).toBeGreaterThan(0);
    // 焦点项必须完整落在视口内
    const top = 19 * OPTION_HEIGHT;
    expect(list().scrollTop).toBe(top + OPTION_HEIGHT - LIST_HEIGHT);
  });

  test("正向对照：焦点仍在首屏时不产生多余滚动", async () => {
    await open(30);
    await pressDown(3);

    expect(focusedText()).toBe("Option2");
    expect(list().scrollTop).toBe(0);
  });

  test("ArrowUp 回到可视区上方时列表回滚", async () => {
    await open(30);
    await pressDown(20);
    const scrolledDown = list().scrollTop;
    expect(scrolledDown).toBeGreaterThan(0);

    const display = wrapper!.find(".yd-select__display");
    for (let i = 0; i < 20; i++) {
      await display.trigger("keydown", { key: "ArrowUp" });
      await nextTick();
    }
    await nextTick();

    expect(focusedText()).toBe("Option0");
    expect(list().scrollTop).toBe(0);
  });

  test("虚拟模式（强制开启）仍然滚动", async () => {
    wrapper = mount(YdSelect, {
      props: { options: makeOptions(60), virtualScroll: true, optionHeight: OPTION_HEIGHT },
      attachTo: document.body,
    });
    await wrapper.trigger("click");
    await nextTick();
    await nextTick();

    expect(list().querySelectorAll(".yd-select__option").length).toBeLessThan(60);

    await pressDown(40);

    expect(focusedText()).toBe("Option39");
    expect(list().scrollTop).toBeGreaterThan(0);
  });
});
