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
