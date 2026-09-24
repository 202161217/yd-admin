/**
 * YdContextMenu 补充测试 — 覆盖子菜单展开/选择、键盘导航、外部 contextmenu 关闭等分支。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdContextMenu from "../src/components/feedback/context-menu/context-menu.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const itemsWithChildren = [
  {
    key: "file",
    label: "文件",
    children: [
      { key: "new", label: "新建" },
      { key: "open", label: "打开" },
    ],
  },
  { key: "paste", label: "粘贴" },
];

function items() {
  return Array.from(document.body.querySelectorAll(".yd-context-menu__item")) as HTMLElement[];
}

function findByText(text: string) {
  return items().find((el) => el.textContent?.includes(text))!;
}

function fire(el: HTMLElement, type: string) {
  el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
}

describe("YdContextMenu (extra)", () => {
  test("clicking item with children toggles its submenu open", async () => {
    const wrapper = mount(YdContextMenu, {
      props: { visible: true, items: itemsWithChildren },
      attachTo: document.body,
    });
    await nextTick();
    fire(findByText("文件"), "click");
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu__submenu")).not.toBeNull();
    wrapper.unmount();
  });

  test("clicking the same children item again closes its submenu", async () => {
    const wrapper = mount(YdContextMenu, {
      props: { visible: true, items: itemsWithChildren },
      attachTo: document.body,
    });
    await nextTick();
    fire(findByText("文件"), "click");
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu__submenu")).not.toBeNull();
    fire(findByText("文件"), "click");
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu__submenu")).toBeNull();
    wrapper.unmount();
  });

  test("selecting a child item emits select and closes the menu", async () => {
    const wrapper = mount(YdContextMenu, {
      props: { visible: true, items: itemsWithChildren },
      attachTo: document.body,
    });
    await nextTick();
    fire(findByText("文件"), "click");
    await nextTick();
    const child = items().find((el) => el.textContent?.includes("新建"))!;
    fire(child, "click");
    await nextTick();
    expect(wrapper.emitted("select")![0][0]).toEqual(
      expect.objectContaining({ key: "new", label: "新建" }),
    );
    expect(wrapper.emitted("update:visible")![0][0]).toBe(false);
    wrapper.unmount();
  });

  test("hovering item with children opens its submenu", async () => {
    const wrapper = mount(YdContextMenu, {
      props: { visible: true, items: itemsWithChildren },
      attachTo: document.body,
    });
    await nextTick();
    fire(findByText("文件"), "mouseenter");
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu__submenu")).not.toBeNull();
    wrapper.unmount();
  });

  test("keyboard ArrowRight opens submenu, ArrowLeft closes it", async () => {
    const wrapper = mount(YdContextMenu, {
      props: { visible: true, items: itemsWithChildren },
      attachTo: document.body,
    });
    await nextTick();
    const menu = document.body.querySelector(".yd-context-menu") as HTMLElement;
    // focus first item (file) then open with ArrowRight
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    await nextTick();
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu__submenu")).not.toBeNull();

    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    await nextTick();
    expect(document.body.querySelector(".yd-context-menu__submenu")).toBeNull();
    wrapper.unmount();
  });

  test("external contextmenu event closes the menu", async () => {
    const wrapper = mount(YdContextMenu, {
      props: { visible: true, items: itemsWithChildren },
      attachTo: document.body,
    });
    await nextTick();
    const outside = document.createElement("div");
    document.body.appendChild(outside);
    outside.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    await nextTick();
    expect(wrapper.emitted("update:visible")![0][0]).toBe(false);
    wrapper.unmount();
  });

  test("selecting a leaf item emits select and closes the menu", async () => {
    const wrapper = mount(YdContextMenu, {
      props: { visible: true, items: [{ key: "paste", label: "粘贴" }] },
      attachTo: document.body,
    });
    await nextTick();
    fire(findByText("粘贴"), "click");
    await nextTick();
    expect(wrapper.emitted("select")![0][0]).toEqual(expect.objectContaining({ key: "paste" }));
    expect(wrapper.emitted("update:visible")![0][0]).toBe(false);
    wrapper.unmount();
  });
});
