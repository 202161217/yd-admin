import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdContextMenu from "../src/components/feedback/context-menu/context-menu.vue";

describe("YdContextMenu deep", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const items = [
    { key: "copy", label: "Copy" },
    { key: "paste", label: "Paste" },
  ];

  test("custom width/height", async () => {
    wrapper = mount(YdContextMenu, {
      props: { visible: true, items, x: 50, y: 50 },
    });
    await nextTick();
    const menu = document.body.querySelector(".yd-context-menu") as HTMLElement;
    expect(menu).not.toBeNull();
    expect(menu.style.position).toBe("fixed");
    expect(menu.style.left).toBe("50px");
    expect(menu.style.top).toBe("50px");
  });

  test("submenu items render", async () => {
    const itemsWithSub = [
      {
        key: "file",
        label: "File",
        children: [{ key: "open", label: "Open" }],
      },
    ];
    wrapper = mount(YdContextMenu, {
      props: { visible: true, items: itemsWithSub },
    });
    await nextTick();
    const arrow = document.body.querySelector(".yd-context-menu__item-arrow");
    expect(arrow).not.toBeNull();
  });

  test("item with icon renders icon", async () => {
    const itemsWithIcon = [{ key: "copy", label: "Copy", icon: "copy" }];
    wrapper = mount(YdContextMenu, {
      props: { visible: true, items: itemsWithIcon },
    });
    await nextTick();
    const icon = document.body.querySelector(".yd-context-menu__item-icon");
    expect(icon).not.toBeNull();
  });

  test("item with keyboard shortcut", async () => {
    const itemsWithShortcut = [{ key: "copy", label: "Copy", shortcut: "Ctrl+C" }];
    wrapper = mount(YdContextMenu, {
      props: { visible: true, items: itemsWithShortcut },
    });
    await nextTick();
    const shortcut = document.body.querySelector(".yd-context-menu__item-shortcut");
    expect(shortcut).not.toBeNull();
    expect(shortcut!.textContent).toContain("Ctrl+C");
  });

  test("multiple items with different types", async () => {
    const mixed = [
      { key: "copy", label: "Copy" },
      { separator: true },
      { key: "cut", label: "Cut", disabled: true },
    ];
    wrapper = mount(YdContextMenu, {
      props: { visible: true, items: mixed },
    });
    await nextTick();
    const separator = document.body.querySelector(".yd-context-menu__separator");
    expect(separator).not.toBeNull();
    const disabled = document.body.querySelector(".yd-context-menu__item--disabled");
    expect(disabled).not.toBeNull();
  });

  test("update:visible false on item click", async () => {
    wrapper = mount(YdContextMenu, {
      props: { visible: true, items },
    });
    await nextTick();
    const item = Array.from(document.body.querySelectorAll(".yd-context-menu__item")).find((el) =>
      el.textContent?.includes("Copy"),
    ) as HTMLElement;
    item.click();
    await nextTick();
    const emits = wrapper.emitted("update:visible");
    expect(emits).toBeTruthy();
    expect(emits![emits!.length - 1][0]).toBe(false);
  });
});
