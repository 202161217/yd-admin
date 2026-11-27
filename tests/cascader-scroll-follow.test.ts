/**
 * `YdCascader` 的列（`max-height: 240px; overflow-y: auto`）必须把当前项滚进视野。
 *
 * 三个入口各自成立、彼此独立：
 * 1. **打开时**：`initActivePath` 只回填 `activePath`（高亮类挂对），列位置不动 ——
 *    已选值在第 40 项之后时，打开面板看不到自己选了什么；
 * 2. **方向键**：`focusIndex` / `--highlight` 正确，列纹丝不动，用户看不到焦点；
 * 3. **搜索模式**：`searchHighlightIndex` 同理，而搜索结果的容器也有 max-height。
 *
 * 与 `select` 非虚拟模式、`time-picker` 三列同源：控件「有了状态但没有跟随的视口」。
 * ⚠️ happy-dom 不做布局，须**原型级前置打桩**（每项 36px、列高 240px）。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";

const OPTION_HEIGHT = 36;
const PANEL_HEIGHT = 240;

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
    get: () => PANEL_HEIGHT,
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

/** 40 个一级选项（超过一屏 240/36 ≈ 6.7 项） */
function makeOptions() {
  return Array.from({ length: 40 }, (_, i) => ({ label: `Option${i}`, value: `v${i}` }));
}

function firstPanel(): HTMLElement {
  return document.body.querySelector<HTMLElement>(".yd-cascader__panel")!;
}

async function pressKey(key: string) {
  await wrapper!.find(".yd-cascader__input").trigger("keydown", { key });
  await nextTick();
  await nextTick();
}

describe("cascader 列滚动跟随", () => {
  test("键盘打开后连续 ArrowDown 20 次，列必须滚过", async () => {
    wrapper = mount(YdCascader, { props: { options: makeOptions() }, attachTo: document.body });
    await pressKey("ArrowDown"); // 打开
    expect(firstPanel().scrollTop).toBe(0);

    for (let i = 0; i < 20; i++) await pressKey("ArrowDown");

    const highlighted = firstPanel().querySelector(".yd-cascader__option--highlight");
    expect(highlighted?.textContent?.replace("›", "").trim()).toBe("Option20");
    expect(firstPanel().scrollTop).toBeGreaterThan(0);
    expect(firstPanel().scrollTop).toBe(20 * OPTION_HEIGHT + OPTION_HEIGHT - PANEL_HEIGHT);
  });

  test("正向对照：焦点在首屏时不产生多余滚动", async () => {
    wrapper = mount(YdCascader, { props: { options: makeOptions() }, attachTo: document.body });
    await pressKey("ArrowDown");
    for (let i = 0; i < 3; i++) await pressKey("ArrowDown");

    const highlighted = firstPanel().querySelector(".yd-cascader__option--highlight");
    expect(highlighted?.textContent?.replace("›", "").trim()).toBe("Option3");
    expect(firstPanel().scrollTop).toBe(0);
  });

  test("已选值在第 30 项时，打开面板即滚到它（点击打开）", async () => {
    wrapper = mount(YdCascader, {
      props: { options: makeOptions(), modelValue: ["v30"] },
      attachTo: document.body,
    });
    await wrapper.find(".yd-cascader__input").trigger("click");
    await nextTick();
    await nextTick();
    await nextTick();

    const panel = firstPanel();
    expect(panel.scrollTop).toBeGreaterThan(0);
    const active = panel.querySelector(".yd-cascader__option--active");
    expect(active?.textContent?.replace("›", "").trim()).toBe("Option30");
    // 选中项完整落在视口内
    expect(panel.scrollTop).toBe(30 * OPTION_HEIGHT + OPTION_HEIGHT - PANEL_HEIGHT);
  });

  test("正向对照：已选值在首屏时打开不产生多余滚动", async () => {
    wrapper = mount(YdCascader, {
      props: { options: makeOptions(), modelValue: ["v2"] },
      attachTo: document.body,
    });
    await wrapper.find(".yd-cascader__input").trigger("click");
    await nextTick();
    await nextTick();
    await nextTick();

    expect(firstPanel().scrollTop).toBe(0);
  });
});
