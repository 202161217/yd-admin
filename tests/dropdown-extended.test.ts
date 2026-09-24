/**
 * YdDropdown extended navigation component tests — deeper branch coverage.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";

describe("YdDropdown extended", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const items = [
    { label: "Edit", key: "edit" },
    { label: "Delete", key: "delete", disabled: true },
    { type: "divider" as const, key: "d1" },
    { label: "Copy", key: "copy" },
  ];

  const itemsWithSubmenu = [
    {
      label: "Share",
      key: "share",
      children: [
        { label: "Email", key: "email" },
        { label: "Slack", key: "slack" },
      ],
    },
    { label: "Export", key: "export" },
  ];

  const itemsWithIcon = [
    { label: "Edit", key: "edit", icon: "edit" },
    { label: "Delete", key: "delete", icon: "trash" },
  ];

  const itemsWithBadge = [
    { label: "Inbox", key: "inbox", badge: 3 },
    { label: "Sent", key: "sent", badge: 1 },
  ];

  test("submenu items render", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: itemsWithSubmenu },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const shareItem = Array.from(document.body.querySelectorAll(".yd-dropdown__item")).find((el) =>
      el.textContent?.includes("Share"),
    ) as HTMLElement;
    expect(shareItem).toBeDefined();
    expect(shareItem.querySelector(".yd-dropdown__item-arrow")).not.toBeNull();
  });

  test("hover trigger opens on mouseenter", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "hover", items },
    });
    await wrapper.find("[role='button']").trigger("mouseenter");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("hover trigger closes on mouseleave with delay", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdDropdown, {
      props: { trigger: "hover", items },
    });
    await wrapper.find("[role='button']").trigger("mouseenter");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();

    await wrapper.find("[role='button']").trigger("mouseleave");
    await nextTick();
    // Menu should still be visible before timer fires
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();

    vi.advanceTimersByTime(250);
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).toBeNull();
    vi.useRealTimers();
  });

  test("items with icons render icon class", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: itemsWithIcon },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const icons = document.body.querySelectorAll(".yd-dropdown__item-icon");
    expect(icons.length).toBe(2);
    expect(icons[0].textContent).toBe("edit");
    expect(icons[1].textContent).toBe("trash");
  });

  test("items with badges render badge", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: itemsWithBadge },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const badges = document.body.querySelectorAll(".yd-dropdown__item-badge");
    expect(badges.length).toBe(2);
    expect(badges[0].textContent).toBe("3");
    expect(badges[1].textContent).toBe("1");
  });

  test("scroll 'close' prop closes on scroll", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, scrollBehavior: "close" },
    });
    wrapper.vm.open();
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();

    document.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(150);
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).toBeNull();
    vi.useRealTimers();
  });

  test("scroll 'reposition' prop does not close on scroll", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, scrollBehavior: "reposition" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();

    window.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(150);
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
    vi.useRealTimers();
  });

  test("placement positions menu", async () => {
    for (const placement of ["bottom-start", "top-start", "right-start", "left-start"]) {
      wrapper = mount(YdDropdown, {
        props: { trigger: "click", items, placement },
      });
      await wrapper.find("[role='button']").trigger("click");
      await nextTick();
      expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
      wrapper.unmount();
      document.body.innerHTML = "";
    }
  });

  test("keyboard navigation ArrowDown/ArrowUp", async () => {
    const kbdItems = [
      { label: "Alpha", key: "a" },
      { label: "Beta", key: "b" },
      { label: "Gamma", key: "c" },
    ];
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: kbdItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    expect(menu).not.toBeNull();
    menu.focus();

    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
    await nextTick();
    let highlighted = document.body.querySelector(".yd-dropdown__item--highlighted");
    expect(highlighted).not.toBeNull();
    expect(highlighted!.textContent).toContain("Alpha");

    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
    await nextTick();
    highlighted = document.body.querySelector(".yd-dropdown__item--highlighted");
    expect(highlighted).not.toBeNull();
    expect(highlighted!.textContent).toContain("Beta");

    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }),
    );
    await nextTick();
    highlighted = document.body.querySelector(".yd-dropdown__item--highlighted");
    expect(highlighted).not.toBeNull();
    expect(highlighted!.textContent).toContain("Alpha");
  });

  test("Escape closes menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();

    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).toBeNull();
    expect(wrapper.emitted("close")).toBeTruthy();
  });
});
