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
