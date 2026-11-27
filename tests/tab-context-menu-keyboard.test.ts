/**
 * 标签页右键菜单的键盘可达性（第一百九十五轮）。
 *
 * 背景：`tab-context-menu.vue` 渲染的是 `role="menu"` + 6 个
 * `role="menuitem"`，但打开后**焦点停在 `<body>`**、容器也没有任何
 * 按键处理 —— 键盘用户 Tab 进来只能从头逐个穿过，按 Escape 关不掉。
 * 同族 `context-menu.vue` 两件事都做了（打开即 `focus()` 首项 +
 * `@keydown` 处理 Escape / 方向键），**同族只差一处就是遗漏信号**。
 *
 * ⚠️ 组件根是 `<Teleport to="body">`，`wrapper.find()` 恒为 `null` ——
 * 所有断言必须走 `document`，否则会得到「元素不存在」的假失败，或更糟：
 * 负向断言恒真而看不出问题（组件的真实渲染位置不在 wrapper 里）。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import TabContextMenu from "../src/components/navigation/tabs/tab-context-menu.vue";
import { resetEscapeLayers } from "../src/composables/use-escape-layer";

const BASE_PROPS = { style: { left: "10px", top: "10px" } };

function mountMenu(visible = true) {
  return mount(TabContextMenu, {
    props: { ...BASE_PROPS, visible },
    attachTo: document.body,
  });
}

function menuItems() {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'));
}

function menuEl() {
  return document.querySelector<HTMLElement>('[role="menu"]')!;
}

let wrapper: VueWrapper | null = null;

beforeEach(() => {
  resetEscapeLayers();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

describe("YdTabContextMenu 键盘可达性", () => {
  test("打开后焦点落在首个菜单项上", async () => {
    wrapper = mountMenu();
    await nextTick();
    await nextTick();

    const items = menuItems();
    expect(items.length, "菜单项必须真实渲染，否则后续断言是空验证").toBe(6);
    expect(document.activeElement).toBe(items[0]);
    expect(items[0]!.getAttribute("role")).toBe("menuitem");
  });

  test("Escape 在菜单容器上关闭菜单", async () => {
    wrapper = mountMenu();
    await nextTick();

    menuEl().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();

    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  test("方向键在菜单项之间移动焦点（Home / End / 上下 / 回绕）", async () => {
    wrapper = mountMenu();
    await nextTick();
    await nextTick();

    const items = menuItems();
    expect(items.length).toBe(6);
    const press = async (key: string) => {
      menuEl().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
      await nextTick();
    };

    await press("ArrowDown");
    expect(document.activeElement).toBe(items[1]);
    await press("End");
    expect(document.activeElement).toBe(items[5]);
    await press("ArrowDown");
    expect(document.activeElement, "末项向下应回绕到首项").toBe(items[0]);
    await press("ArrowUp");
    expect(document.activeElement, "首项向上应回绕到末项").toBe(items[5]);
    await press("Home");
    expect(document.activeElement).toBe(items[0]);
  });

  test("菜单项 tabindex 为 -1（roving tabindex，Tab 不会在项间逐个停留）", async () => {
    wrapper = mountMenu();
    await nextTick();

    const items = menuItems();
    expect(items.length).toBe(6);
    expect(items.every((el) => el.getAttribute("tabindex") === "-1")).toBe(true);
  });

  test("正对照：Enter / Space 仍触发 select（键盘激活未被破坏）", async () => {
    wrapper = mountMenu();
    await nextTick();
    await nextTick();

    const items = menuItems();
    expect(items.length).toBe(6);
    items[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await nextTick();

    expect(wrapper.emitted("select")).toHaveLength(1);
  });
});
