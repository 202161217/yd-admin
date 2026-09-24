/**
 * YdContextMenu feedback component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdContextMenu from "../src/components/feedback/context-menu/context-menu.vue";

describe("YdContextMenu", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const items = [
    { key: "copy", label: "Copy" },
    { key: "paste", label: "Paste" },
    { key: "cut", label: "Cut", disabled: true },
  ];

  test("renders", async () => {
    wrapper = mount(YdContextMenu, { props: { visible: true, items } });
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu")).not.toBeNull();
  });

  test("show/hide via props", async () => {
    wrapper = mount(YdContextMenu, { props: { visible: true, items } });
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu")).not.toBeNull();

    await wrapper.setProps({ visible: false });
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu")).toBeNull();
  });

  test("x/y positioning", async () => {
    wrapper = mount(YdContextMenu, {
      props: { visible: true, items, x: 100, y: 200 },
    });
    await nextTick();
    const menu = document.body.querySelector(".yd-context-menu") as HTMLElement;
    expect(menu).not.toBeNull();
    expect(menu.style.left).toBe("100px");
    expect(menu.style.top).toBe("200px");
    expect(menu.style.position).toBe("fixed");
  });

  test("items render", async () => {
    wrapper = mount(YdContextMenu, { props: { visible: true, items } });
    await nextTick();
    const menuItems = document.body.querySelectorAll(".yd-context-menu__item");
    expect(menuItems.length).toBe(3);
    expect(menuItems[0].textContent).toContain("Copy");
    expect(menuItems[1].textContent).toContain("Paste");
    expect(menuItems[2].textContent).toContain("Cut");
  });

  test("click item emits select", async () => {
    wrapper = mount(YdContextMenu, { props: { visible: true, items } });
    await nextTick();
    const copyItem = Array.from(document.body.querySelectorAll(".yd-context-menu__item")).find(
      (el) => el.textContent?.includes("Copy"),
    ) as HTMLElement;
    copyItem.click();
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0][0]).toEqual(
      expect.objectContaining({ key: "copy", label: "Copy" }),
    );
  });

  test("click outside closes", async () => {
    wrapper = mount(YdContextMenu, { props: { visible: true, items } });
    await nextTick();
    const outside = document.createElement("div");
    document.body.appendChild(outside);
    outside.click();
    await nextTick();
    expect(wrapper.emitted("update:visible")).toBeTruthy();
    const lastEmit = wrapper.emitted("update:visible")!;
    expect(lastEmit[lastEmit.length - 1][0]).toBe(false);
  });

  test("disabled item", async () => {
    wrapper = mount(YdContextMenu, { props: { visible: true, items } });
    await nextTick();
    const disabledItem = document.body.querySelector(".yd-context-menu__item--disabled");
    expect(disabledItem).not.toBeNull();
    expect(disabledItem!.textContent).toContain("Cut");
    expect(disabledItem!.getAttribute("aria-disabled")).toBe("true");
  });

  test("divider renders", async () => {
    const itemsWithDivider = [
      { key: "copy", label: "Copy" },
      { separator: true },
      { key: "paste", label: "Paste" },
    ];
    wrapper = mount(YdContextMenu, {
      props: { visible: true, items: itemsWithDivider },
    });
    await nextTick();
    const separator = document.body.querySelector(".yd-context-menu__separator");
    expect(separator).not.toBeNull();
  });

  test("close on Escape", async () => {
    wrapper = mount(YdContextMenu, { props: { visible: true, items } });
    await nextTick();
    const menu = document.body.querySelector(".yd-context-menu") as HTMLElement;
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
    await nextTick();
    expect(wrapper.emitted("update:visible")).toBeTruthy();
    const lastEmit = wrapper.emitted("update:visible")!;
    expect(lastEmit[lastEmit.length - 1][0]).toBe(false);
  });
});
