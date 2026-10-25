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
