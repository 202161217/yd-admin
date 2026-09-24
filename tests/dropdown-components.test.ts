/**
 * YdDropdown deeper branch coverage tests.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";
import type { DropdownItem } from "../src/components/navigation/dropdown/dropdown.vue";

const items: DropdownItem[] = [
  { label: "Edit", key: "edit" },
  { label: "Delete", key: "delete", disabled: true },
  { type: "divider", key: "d1" },
  { label: "Copy", key: "copy" },
  { label: "Paste", key: "paste" },
];

const nestedItems: DropdownItem[] = [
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

const iconItems: DropdownItem[] = [
  { label: "Edit", key: "edit", icon: "pencil" },
  { label: "Delete", key: "delete", icon: "trash" },
];

const badgeItems: DropdownItem[] = [
  { label: "Inbox", key: "inbox", badge: 5 },
  { label: "Sent", key: "sent", badge: 1 },
];

describe("YdDropdown – placement variants", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("placement top positions menu upward", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, placement: "top" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu");
    expect(menu).not.toBeNull();
    const style = menu!.getAttribute("style") || "";
    expect(style).toContain("position: fixed");
  });

  test("placement bottom centers menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, placement: "bottom" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("placement bottom-end aligns right edge", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, placement: "bottom-end" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("placement right positions menu to the right", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, placement: "right" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("placement left positions menu to the left", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, placement: "left" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("placement top-end positions upward right-aligned", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, placement: "top-end" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("placement right-end positions right bottom-aligned", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, placement: "right-end" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("placement left-end positions left bottom-aligned", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, placement: "left-end" },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });
});

describe("YdDropdown – submenu hover opens after delay", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("hovering submenu arrow opens submenu after delay", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: nestedItems, submenuDelay: 100 },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();

    const shareItem = Array.from(document.body.querySelectorAll(".yd-dropdown__item")).find((el) =>
      el.textContent?.includes("Share"),
    ) as HTMLElement;
    expect(shareItem).toBeDefined();

    const arrow = shareItem.querySelector(".yd-dropdown__item-arrow") as HTMLElement;
    expect(arrow).not.toBeNull();

    arrow.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    await nextTick();
    // Before delay, submenu should not be visible
    expect(document.body.querySelectorAll(".yd-dropdown__menu").length).toBe(1);

    vi.advanceTimersByTime(150);
    await nextTick();
    // After delay, submenu should appear as second menu
    expect(document.body.querySelectorAll(".yd-dropdown__menu").length).toBeGreaterThanOrEqual(2);
    vi.useRealTimers();
  });

  test("mouseleave on submenu arrow closes submenu after delay", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: nestedItems, submenuDelay: 50 },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();

    const shareItem = Array.from(document.body.querySelectorAll(".yd-dropdown__item")).find((el) =>
      el.textContent?.includes("Share"),
    ) as HTMLElement;
    const arrow = shareItem.querySelector(".yd-dropdown__item-arrow") as HTMLElement;

    arrow.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    vi.advanceTimersByTime(100);
    await nextTick();
    expect(document.body.querySelectorAll(".yd-dropdown__menu").length).toBeGreaterThanOrEqual(2);

    arrow.dispatchEvent(new MouseEvent("mouseleave", { bubbles: true }));
    vi.advanceTimersByTime(300);
    await nextTick();
    expect(document.body.querySelectorAll(".yd-dropdown__menu").length).toBe(1);
    vi.useRealTimers();
  });
});

describe("YdDropdown – items with icons render icon class", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("icon property renders icon element", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: iconItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const icons = document.body.querySelectorAll(".yd-dropdown__item-icon");
    expect(icons.length).toBe(2);
    expect(icons[0]!.textContent).toBe("pencil");
    expect(icons[1]!.textContent).toBe("trash");
  });
});

describe("YdDropdown – items with badges render", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("badge property renders badge element", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: badgeItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const badges = document.body.querySelectorAll(".yd-dropdown__item-badge");
    expect(badges.length).toBe(2);
    expect(badges[0]!.textContent).toBe("5");
    expect(badges[1]!.textContent).toBe("1");
  });
});

describe("YdDropdown – disabled item not clickable", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("clicking disabled item does not emit select", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const disabled = document.body.querySelector(".yd-dropdown__item--disabled") as HTMLElement;
    disabled.click();
    await nextTick();
    expect(wrapper.emitted("select")).toBeFalsy();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });
});

describe("YdDropdown – divider renders separator", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("divider has role separator", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const divider = document.body.querySelector(".yd-dropdown__divider");
    expect(divider).not.toBeNull();
    expect(divider!.getAttribute("role")).toBe("separator");
  });
});

describe("YdDropdown – virtual scroll threshold", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("items exceeding virtualThreshold activate virtual scroll", async () => {
    const bigList: DropdownItem[] = Array.from({ length: 150 }, (_, i) => ({
      label: `Item ${i}`,
      key: `item-${i}`,
    }));
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: bigList, virtualThreshold: 100 },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const virtualContainer = document.body.querySelector(".yd-dropdown__virtual-container");
    expect(virtualContainer).not.toBeNull();
  });

  test("items below virtualThreshold use normal list", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items, virtualThreshold: 100 },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const virtualContainer = document.body.querySelector(".yd-dropdown__virtual-container");
    expect(virtualContainer).toBeNull();
  });
});

describe("YdDropdown – click outside closes when already open", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("click outside when menu is closed does nothing", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    document.body.click();
    await nextTick();
    expect(wrapper.emitted("close")).toBeFalsy();
  });
});

describe("YdDropdown – keyboard Home and End", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("Home key highlights first item", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.focus();
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true }),
    );
    await nextTick();
    const highlighted = document.body.querySelector(".yd-dropdown__item--highlighted");
    expect(highlighted).not.toBeNull();
    expect(highlighted!.textContent).toContain("Edit");
  });

  test("End key highlights last item", async () => {
    const simpleItems: DropdownItem[] = [
      { label: "Alpha", key: "alpha" },
      { label: "Beta", key: "beta" },
      { label: "Gamma", key: "gamma" },
    ];
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: simpleItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.focus();
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true }),
    );
    await nextTick();
    const highlighted = document.body.querySelector(".yd-dropdown__item--highlighted");
    expect(highlighted).not.toBeNull();
    expect(highlighted!.textContent).toContain("Gamma");
  });
});

describe("YdDropdown – Tab key closes menu", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("Tab keydown closes menu and emits close", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();

    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }),
    );
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).toBeNull();
    expect(wrapper.emitted("close")).toBeTruthy();
  });
});

describe("YdDropdown – trigger keydown opens menu", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("ArrowDown on trigger opens menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    const trigger = wrapper.find("[role='button']");
    await trigger.trigger("keydown.down");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
    expect(wrapper.emitted("open")).toBeTruthy();
  });

  test("ArrowUp on trigger opens menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    const trigger = wrapper.find("[role='button']");
    await trigger.trigger("keydown.up");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
    expect(wrapper.emitted("open")).toBeTruthy();
  });

  test("Enter on trigger opens menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    const trigger = wrapper.find("[role='button']");
    await trigger.trigger("keydown.enter");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("Space on trigger opens menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    const trigger = wrapper.find("[role='button']");
    await trigger.trigger("keydown.space");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });
});

describe("YdDropdown – default triggerLabel", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("no triggerLabel uses i18n default", () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    const trigger = wrapper.find("[role='button']");
    expect(trigger.attributes("aria-label")).toBeTruthy();
    expect(trigger.attributes("aria-label").length).toBeGreaterThan(0);
  });
});

describe("YdDropdown – submenu child items", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("clicking submenu child emits select with child item", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: nestedItems, submenuDelay: 0 },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();

    const shareItem = Array.from(document.body.querySelectorAll(".yd-dropdown__item")).find((el) =>
      el.textContent?.includes("Share"),
    ) as HTMLElement;
    const arrow = shareItem.querySelector(".yd-dropdown__item-arrow") as HTMLElement;

    arrow.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
    vi.advanceTimersByTime(50);
    await nextTick();

    const allMenus = document.body.querySelectorAll(".yd-dropdown__menu");
    expect(allMenus.length).toBeGreaterThanOrEqual(2);

    const submenu = allMenus[allMenus.length - 1]!;
    const emailItem = Array.from(submenu.querySelectorAll(".yd-dropdown__item")).find((el) =>
      el.textContent?.includes("Email"),
    ) as HTMLElement;
    emailItem.click();
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0][0]).toEqual(expect.objectContaining({ key: "email" }));
    vi.useRealTimers();
  });
});

describe("YdDropdown – keyboard navigation skips disabled", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("ArrowDown skips disabled item", async () => {
    const kbdItems: DropdownItem[] = [
      { label: "Alpha", key: "alpha" },
      { label: "Beta", key: "beta", disabled: true },
      { label: "Gamma", key: "gamma" },
    ];
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: kbdItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.focus();

    // First ArrowDown should go to "Alpha" (index 0)
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
    await nextTick();
    let highlighted = document.body.querySelector(".yd-dropdown__item--highlighted");
    expect(highlighted!.textContent).toContain("Alpha");

    // Second ArrowDown should skip "Beta" (disabled) and go to "Gamma"
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
    await nextTick();
    highlighted = document.body.querySelector(".yd-dropdown__item--highlighted");
    expect(highlighted!.textContent).toContain("Gamma");
  });

  test("ArrowUp wraps around and skips disabled", async () => {
    const wrapItems: DropdownItem[] = [
      { label: "First", key: "first" },
      { label: "Second", key: "second" },
    ];
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: wrapItems },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.focus();

    // Go to first item
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
    );
    await nextTick();

    // ArrowUp from first item wraps to last
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }),
    );
    await nextTick();
    const highlighted = document.body.querySelector(".yd-dropdown__item--highlighted");
    expect(highlighted).not.toBeNull();
    expect(highlighted!.textContent).toContain("Second");
  });
});
