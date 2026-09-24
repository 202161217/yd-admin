/**
 * YdDropdown navigation component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdDropdown", () => {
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

  test("renders trigger slot", () => {
    wrapper = mount(YdDropdown, {
      slots: { default: "<button>Open</button>" },
    });
    expect(wrapper.text()).toContain("Open");
  });

  test("triggerLabel sets aria-label", () => {
    wrapper = mount(YdDropdown, {
      props: { triggerLabel: "Menu" },
    });
    expect(wrapper.find("[role='button']").attributes("aria-label")).toBe("Menu");
  });

  test("trigger has aria-haspopup and role", () => {
    wrapper = mount(YdDropdown, {
      props: { triggerLabel: "Menu" },
    });
    expect(wrapper.find("[role='button']").exists()).toBe(true);
    expect(wrapper.find("[aria-haspopup='true']").exists()).toBe(true);
  });

  test("click trigger opens menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
    expect(wrapper.emitted("open")).toBeTruthy();
  });

  test("click trigger closes menu on second click", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("menu renders items", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelectorAll(".yd-dropdown__item").length).toBe(3);
  });

  test("menu renders dividers", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__divider")).not.toBeNull();
  });

  test("disabled item has disabled class", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const disabled = document.body.querySelector(".yd-dropdown__item--disabled");
    expect(disabled).not.toBeNull();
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
  });

  test("clicking enabled item emits select and closes", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const editItem = Array.from(document.body.querySelectorAll(".yd-dropdown__item")).find((el) =>
      el.textContent?.includes("Edit"),
    ) as HTMLElement;
    editItem.click();
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0][0]).toEqual(
      expect.objectContaining({ key: "edit", label: "Edit" }),
    );
  });

  test("menu has role menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector("[role='menu']");
    expect(menu).not.toBeNull();
  });

  test("items have role menuitem", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menuitems = document.body.querySelectorAll("[role='menuitem']");
    expect(menuitems.length).toBe(3);
  });

  test("aria-expanded toggles on click", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    const trigger = wrapper.find("[role='button']");
    expect(trigger.attributes("aria-expanded")).toBe("false");
    await trigger.trigger("click");
    await nextTick();
    expect(trigger.attributes("aria-expanded")).toBe("true");
  });

  test("click outside closes menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    document.body.click();
    await nextTick();
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("hover trigger opens on mouseenter", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "hover", items },
    });
    await wrapper.find("[role='button']").trigger("mouseenter");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("Escape key closes menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("item has aria-disabled when disabled", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const disabledItem = document.body.querySelector(".yd-dropdown__item--disabled");
    expect(disabledItem?.getAttribute("aria-disabled")).toBe("true");
  });

  test("empty items renders empty menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items: [] },
    });
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("exposed open() method opens menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    wrapper.vm.open();
    await nextTick();
    expect(document.body.querySelector(".yd-dropdown__menu")).not.toBeNull();
  });

  test("exposed close() method closes menu", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    wrapper.vm.open();
    await nextTick();
    wrapper.vm.close();
    await nextTick();
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("exposed getVisible tracks state", async () => {
    wrapper = mount(YdDropdown, {
      props: { trigger: "click", items },
    });
    expect(wrapper.vm.getVisible()).toBe(false);
    wrapper.vm.open();
    await nextTick();
    expect(wrapper.vm.getVisible()).toBe(true);
  });
});
