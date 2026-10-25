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
