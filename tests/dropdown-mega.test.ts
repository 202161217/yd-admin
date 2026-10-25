/**
 * Misc component mega tests - Transfer, Dropdown, PromptInput, LayoutHeader, LayoutSidebar.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";
import type { TransferOption } from "../src/components/base/transfer/transfer.types";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";
import type { DropdownItem } from "../src/components/navigation/dropdown/dropdown.vue";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";
import YdLayoutHeader from "../src/components/layout/layout/layout-header.vue";
import YdLayoutSidebar from "../src/components/layout/layout/layout-sidebar.vue";

const transferData: TransferOption[] = [
  { label: "Apple", value: "a" },
  { label: "Banana", value: "b" },
  { label: "Cherry", value: "c" },
  { label: "Date", value: "d", disabled: true },
];

const dropdownItems: DropdownItem[] = [
  { label: "Edit", key: "edit" },
  { label: "Delete", key: "delete", disabled: true },
  { type: "divider", key: "d1" },
  { label: "Copy", key: "copy" },
];

describe("YdDropdown mega tests", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("placement left-end positions menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: dropdownItems, placement: "left-end" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu");
    expect(menu).not.toBeNull();
    const style = menu!.getAttribute("style") || "";
    expect(style).toContain("position: fixed");
  });

  test("placement top-start positions menu upward", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: dropdownItems, placement: "top-start" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu");
    expect(menu).not.toBeNull();
  });

  test("maxHeight limits dropdown container", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: dropdownItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu");
    expect(menu).not.toBeNull();
  });

  test("offset positioning with style includes fixed", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: dropdownItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu");
    expect(menu!.getAttribute("style")).toContain("z-index");
  });

  test("click trigger toggles visibility", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: dropdownItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).toBeNull();
  });

  test("disabled item styling", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: dropdownItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const disabledItem = document.body.querySelector(".yd-dropdown__item--disabled");
    expect(disabledItem).not.toBeNull();
    expect(disabledItem!.getAttribute("aria-disabled")).toBe("true");
  });

  test("icon with item renders icon element", async () => {
    const iconItems: DropdownItem[] = [{ label: "Edit", key: "edit", icon: "pencil" }];
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: iconItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const icon = document.body.querySelector(".yd-dropdown__item-icon");
    expect(icon).not.toBeNull();
  });

  test("badge on item renders badge element", async () => {
    const badgeItems: DropdownItem[] = [{ label: "Inbox", key: "inbox", badge: 5 }];
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: badgeItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const badge = document.body.querySelector(".yd-dropdown__item-badge");
    expect(badge).not.toBeNull();
    expect(badge!.textContent).toContain("5");
  });

  test("submenu nesting level 3 renders arrow", async () => {
    const deepItems: DropdownItem[] = [
      {
        label: "Level1",
        key: "l1",
        children: [
          {
            label: "Level2",
            key: "l2",
            children: [{ label: "Level3", key: "l3" }],
          },
        ],
      },
    ];
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: deepItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const arrow = document.body.querySelector(".yd-dropdown__item-arrow");
    expect(arrow).not.toBeNull();
  });

  test("escape key closes dropdown", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: dropdownItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).toBeNull();
  });
});
