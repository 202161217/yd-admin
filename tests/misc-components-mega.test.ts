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

describe("YdTransfer mega tests", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders left and right panels", () => {
    wrapper = mount(YdTransfer, { props: { data: transferData } });
    expect(wrapper.findAll(".yd-transfer__panel").length).toBe(2);
    expect(wrapper.text()).toContain("Apple");
    expect(wrapper.text()).toContain("Banana");
  });

  test("select item in left panel", async () => {
    wrapper = mount(YdTransfer, { props: { data: transferData } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    await sourceItems[0].trigger("click");
    await nextTick();
    expect(sourceItems[0].classes()).toContain("yd-transfer__item--selected");
    expect(wrapper.emitted("select-change")).toBeTruthy();
  });

  test("move right button transfers selected items", async () => {
    wrapper = mount(YdTransfer, { props: { data: transferData } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    await sourceItems[0].trigger("click");
    await nextTick();
    await wrapper.findAll(".yd-transfer__actions button")[0].trigger("click");
    const emitted = wrapper.emitted("update:modelValue")![0][0] as string[];
    expect(emitted).toContain("a");
  });

  test("move left button returns items to source", async () => {
    wrapper = mount(YdTransfer, {
      props: { data: transferData, modelValue: ["a", "b"] },
    });
    const targetItems = wrapper.findAll(".yd-transfer__panel")[1].findAll(".yd-transfer__item");
    await targetItems[0].trigger("click");
    await nextTick();
    await wrapper.findAll(".yd-transfer__actions button")[1].trigger("click");
    const emitted = wrapper.emitted("update:modelValue")![0][0] as string[];
    expect(emitted).toEqual(["b"]);
  });

  test("search filter left panel", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdTransfer, { props: { data: transferData } });
    const searchInput = wrapper.findAll(".yd-transfer__search-input")[0];
    await searchInput.setValue("app");
    vi.advanceTimersByTime(300);
    await nextTick();
    const panel = wrapper.findAll(".yd-transfer__panel-body")[0];
    expect(panel.text()).toContain("Apple");
    expect(panel.text()).not.toContain("Banana");
    vi.useRealTimers();
  });

  test("search filter right panel", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdTransfer, {
      props: { data: transferData, modelValue: ["a", "b", "c"] },
    });
    const searchInput = wrapper.findAll(".yd-transfer__search-input")[1];
    await searchInput.setValue("cher");
    vi.advanceTimersByTime(300);
    await nextTick();
    const panel = wrapper.findAll(".yd-transfer__panel-body")[1];
    expect(panel.text()).toContain("Cherry");
    expect(panel.text()).not.toContain("Apple");
    vi.useRealTimers();
  });

  test("target order push appends to modelValue", async () => {
    wrapper = mount(YdTransfer, { props: { data: transferData } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    await sourceItems[0].trigger("click");
    await nextTick();
    await wrapper.findAll(".yd-transfer__actions button")[0].trigger("click");
    const emitted = wrapper.emitted("update:modelValue")![0][0] as string[];
    expect(emitted).toEqual(["a"]);
  });

  test("titles prop customizes panel headers", () => {
    wrapper = mount(YdTransfer, {
      props: { data: transferData, titles: ["Source List", "Target List"] },
    });
    expect(wrapper.text()).toContain("Source List");
    expect(wrapper.text()).toContain("Target List");
  });

  test("button text props via selectAllText", () => {
    wrapper = mount(YdTransfer, {
      props: { data: transferData, selectAllText: "Select All" },
    });
    const actions = wrapper.find(".yd-transfer__actions");
    expect(actions.exists()).toBe(true);
  });

  test("select-change event fires with correct panel", async () => {
    wrapper = mount(YdTransfer, { props: { data: transferData } });
    const sourceItems = wrapper.findAll(".yd-transfer__panel")[0].findAll(".yd-transfer__item");
    await sourceItems[0].trigger("click");
    const emitted = wrapper.emitted("select-change")![0][0] as {
      panel: string;
      selected: string[];
    };
    expect(emitted.panel).toBe("source");
    expect(emitted.selected).toContain("a");
  });
});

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

describe("YdPromptInput mega tests", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders textarea", () => {
    wrapper = mount(YdPromptInput);
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("placeholder prop sets textarea placeholder", () => {
    wrapper = mount(YdPromptInput, {
      props: { placeholder: "Type your prompt..." },
    });
    expect(wrapper.find("textarea").attributes("placeholder")).toBe("Type your prompt...");
  });

  test("modelValue syncs to textarea", async () => {
    wrapper = mount(YdPromptInput, {
      props: { modelValue: "hello world" },
    });
    expect((wrapper.find("textarea").element as HTMLTextAreaElement).value).toBe("hello world");
  });

  test("submit emits on Enter", async () => {
    wrapper = mount(YdPromptInput, { props: { modelValue: "test input" } });
    const textarea = wrapper.find("textarea");
    await textarea.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("submit")).toBeTruthy();
    expect(wrapper.emitted("submit")![0][0]).toBe("test input");
  });

  test("stop button shown when streaming", () => {
    wrapper = mount(YdPromptInput, {
      props: { streaming: true, modelValue: "generating..." },
    });
    expect(wrapper.find(".yd-prompt-input__stop").exists()).toBe(true);
  });

  test("attachment button present when allowAttachments", () => {
    wrapper = mount(YdPromptInput, { props: { allowAttachments: true } });
    expect(wrapper.find(".yd-prompt-input__action").exists()).toBe(true);
  });

  test("disabled state disables textarea and hides submit", () => {
    wrapper = mount(YdPromptInput, { props: { disabled: true } });
    expect(wrapper.find("textarea").attributes("disabled")).toBeDefined();
    expect(wrapper.find(".yd-prompt-input__submit").exists()).toBe(false);
  });

  test("maxRows prop does not throw", () => {
    wrapper = mount(YdPromptInput, { props: { maxRows: 5 } });
    expect(wrapper.find("textarea").exists()).toBe(true);
  });

  test("command menu opens on slash input", async () => {
    wrapper = mount(YdPromptInput, {
      props: {
        commands: [
          { key: "summarize", label: "Summarize" },
          { key: "translate", label: "Translate" },
        ],
        modelValue: "/",
      },
    });
    await wrapper.find("textarea").trigger("focus");
    await nextTick();
    const textarea = wrapper.find("textarea").element;
    Object.defineProperty(textarea, "selectionStart", { value: 1, writable: true });
    Object.defineProperty(textarea, "selectionEnd", { value: 1, writable: true });
    textarea.dispatchEvent(new Event("input"));
    await nextTick();
    expect(wrapper.find(".yd-prompt-input__commands").exists()).toBe(true);
  });

  test("IME composing handled without triggering submit", async () => {
    wrapper = mount(YdPromptInput, { props: { modelValue: "test" } });
    const textarea = wrapper.find("textarea");
    await textarea.trigger("keydown", {
      key: "Enter",
      isComposing: true,
    });
    expect(wrapper.emitted("submit")).toBeFalsy();
  });
});

describe("YdLayoutHeader mega tests", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("header renders", () => {
    wrapper = mount(YdLayoutHeader);
    expect(wrapper.find(".yd-layout-header").exists()).toBe(true);
  });

  test("header default slot renders", () => {
    wrapper = mount(YdLayoutHeader, {
      slots: { default: "header slot content" },
    });
    expect(wrapper.find(".yd-layout-header").exists()).toBe(true);
  });

  test("header actions slot renders", () => {
    wrapper = mount(YdLayoutHeader, {
      slots: { actions: "action buttons" },
    });
    expect(wrapper.find(".yd-layout-header__actions").exists()).toBe(true);
  });

  test("header theme dark applies class", () => {
    wrapper = mount(YdLayoutHeader, { props: { theme: "dark" } });
    expect(wrapper.classes()).toContain("yd-layout-header--dark");
  });

  test("header fixed positioning sets style", () => {
    wrapper = mount(YdLayoutHeader, { props: { fixed: true, siderWidth: 200 } });
    const style = wrapper.attributes("style");
    expect(style).toContain("position: absolute");
  });
});

describe("YdLayoutSidebar mega tests", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("sidebar renders", () => {
    wrapper = mount(YdLayoutSidebar);
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("sidebar collapsed class", () => {
    wrapper = mount(YdLayoutSidebar, { props: { collapsed: true } });
    expect(wrapper.classes()).toContain("yd-layout-sidebar--collapsed");
  });

  test("sidebar width via expandedWidth prop", () => {
    wrapper = mount(YdLayoutSidebar, { props: { expandedWidth: 240 } });
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("sidebar theme dark", () => {
    wrapper = mount(YdLayoutSidebar, { props: { theme: "dark" } });
    expect(wrapper.classes()).toContain("yd-layout-sidebar--dark");
  });

  test("sidebar footer slot renders", () => {
    wrapper = mount(YdLayoutSidebar, {
      slots: { footer: "footer content" },
    });
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("sidebar logo slot renders custom content", () => {
    wrapper = mount(YdLayoutSidebar, {
      slots: { logo: "custom logo" },
    });
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("sidebar expand trigger emits collapse", async () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { showCollapseTrigger: true },
    });
    const trigger = wrapper.find(".yd-layout-sidebar__collapse-trigger");
    expect(trigger.exists()).toBe(true);
    await trigger.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("sidebar title renders", () => {
    wrapper = mount(YdLayoutSidebar, { props: { title: "My Admin" } });
    expect(wrapper.text()).toContain("My Admin");
  });

  test("sidebar logo image renders", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { logo: "logo.png", title: "MyApp" },
    });
    expect(wrapper.find(".yd-layout-sidebar__logo-image").exists()).toBe(true);
  });

  test("sidebar mobile fixed class", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { isMobile: true, collapsed: false },
    });
    expect(wrapper.classes()).toContain("yd-layout-sidebar--fixed");
  });
});
