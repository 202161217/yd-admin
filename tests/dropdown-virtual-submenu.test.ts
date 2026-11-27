/**
 * YdDropdown —— 子菜单必须两条渲染分支都生效。
 *
 * 虚拟模式（条目数 > `virtualThreshold`）此前只渲染了子菜单**箭头**：`handleSubmenuEnter`
 * 照常把 `submenuTarget` 置上、`submenuStyle` 照常算好，但整个 `<Teleport>` 写在
 * 非虚拟分支的 `<template v-else>` 里 —— 没有任何节点去消费这份状态。
 * 后果是虚拟模式下 hover 子菜单项**完全没有反应**，而同一份数据在非虚拟模式正常。
 *
 * 这正是「功能开关不该改变行为语义」那条判据的模板面：`virtualThreshold` 只应影响
 * 渲染多少个条目，不应让子菜单整个消失。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";
import type { DropdownItem } from "../src/components/navigation/dropdown/dropdown.vue";

function withChild(first = true): DropdownItem[] {
  return Array.from({ length: 150 }, (_, i) => ({
    key: `k${i}`,
    label: `Item ${i}`,
    ...(i === 0 && first ? { children: [{ key: "c0", label: "Child" }] } : {}),
  }));
}

describe("YdDropdown – submenu in both render branches", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  async function hoverArrow() {
    const arrow = document.body.querySelector(".yd-dropdown__item-arrow") as HTMLElement;
    expect(arrow).not.toBeNull();
    vi.useFakeTimers();
    arrow.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    vi.advanceTimersByTime(20);
    vi.useRealTimers();
    await nextTick();
    await nextTick();
  }

  test("virtual mode opens the submenu", async () => {
    const wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: withChild(), submenuDelay: 0 },
    });
    wrappers.push(wrapper);
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();

    // 确认真的走了虚拟分支
    expect(document.body.querySelector(".yd-dropdown__virtual-container")).not.toBeNull();

    await hoverArrow();

    const menus = document.body.querySelectorAll(".yd-dropdown__menu");
    expect(menus.length).toBe(2);
    // 子菜单里必须真的有子项
    const submenu = menus[menus.length - 1]!;
    expect(submenu.textContent).toContain("Child");
  });

  test("non-virtual mode still opens the submenu", async () => {
    const wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: withChild(), submenuDelay: 0, virtualThreshold: 1000 },
    });
    wrappers.push(wrapper);
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();

    expect(document.body.querySelector(".yd-dropdown__virtual-container")).toBeNull();

    await hoverArrow();

    const menus = document.body.querySelectorAll(".yd-dropdown__menu");
    expect(menus.length).toBe(2);
    expect(menus[menus.length - 1]!.textContent).toContain("Child");
  });

  test("clicking a submenu child emits select and closes", async () => {
    const wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: withChild(), submenuDelay: 0 },
    });
    wrappers.push(wrapper);
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    await hoverArrow();

    const menus = document.body.querySelectorAll(".yd-dropdown__menu");
    const child = Array.from(menus[menus.length - 1]!.querySelectorAll('[role="menuitem"]')).find(
      (el) => el.textContent?.includes("Child"),
    ) as HTMLElement;
    expect(child).toBeDefined();
    child.click();
    await nextTick();

    expect(wrapper.emitted("select")![0]).toEqual([{ key: "c0", label: "Child" }]);
    expect(wrapper.emitted("close")).toBeDefined();
  });

  test("switching items clears a stale submenu", async () => {
    const wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: withChild(), submenuDelay: 0 },
    });
    wrappers.push(wrapper);
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    await hoverArrow();
    expect(document.body.querySelectorAll(".yd-dropdown__menu").length).toBe(2);

    // 换成没有子项的数据：残留的子菜单必须消失
    await wrapper.setProps({ items: withChild(false) });
    await nextTick();

    expect(document.body.querySelectorAll(".yd-dropdown__menu").length).toBe(1);
  });
});
