/**
 * YdSelect allowCreate 测试（P4.4，对标 EP allow-create）
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdSelect from "../src/components/base/select/select.vue";

const baseOptions = [
  { label: "Apple", value: "apple" },
  { label: "Banana", value: "banana" },
];

function openAndType(wrapper: ReturnType<typeof mount>, text: string) {
  const input = wrapper.find("input");
  (input.element as HTMLInputElement).value = text;
  void input.trigger("input");
  void input.trigger("keydown", { key: "ArrowDown" });
}

describe("YdSelect allowCreate", () => {
  test("single mode: enter creates new value and emits create", async () => {
    const wrapper = mount(YdSelect, {
      props: { options: baseOptions, filterable: true, allowCreate: true, modelValue: "" },
    });
    openAndType(wrapper, "cherry");
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["cherry"]);
    expect(wrapper.emitted("create")![0]).toEqual(["cherry"]);
    expect(wrapper.emitted("change")![0]).toEqual(["cherry"]);
  });

  test("multiple mode: enter appends created value", async () => {
    const wrapper = mount(YdSelect, {
      props: {
        options: baseOptions,
        filterable: true,
        allowCreate: true,
        multiple: true,
        modelValue: ["apple"],
      },
    });
    openAndType(wrapper, "kiwi");
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["apple", "kiwi"]]);
    expect(wrapper.emitted("create")![0]).toEqual(["kiwi"]);
  });

  test("without allowCreate, empty dropdown does not emit", async () => {
    const wrapper = mount(YdSelect, {
      props: { options: baseOptions, filterable: true, modelValue: "" },
    });
    openAndType(wrapper, "durian");
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  test("exact match is selected instead of creating", async () => {
    const wrapper = mount(YdSelect, {
      props: { options: baseOptions, filterable: true, allowCreate: true, modelValue: "" },
    });
    openAndType(wrapper, "apple");
    await wrapper.find("input").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["apple"]);
    expect(wrapper.emitted("create")).toBeUndefined();
  });
});
