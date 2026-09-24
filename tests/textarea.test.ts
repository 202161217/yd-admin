/**
 * YdTextarea textarea component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTextarea from "../src/components/base/textarea/textarea.vue";

describe("YdTextarea", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("renders textarea with placeholder", () => {
    const wrapper = mount(YdTextarea, {
      props: { placeholder: "Enter text..." },
    });
    const ta = wrapper.find("textarea");
    expect(ta.attributes("placeholder")).toBe("Enter text...");
  });

  test("modelValue binds to textarea value", () => {
    const wrapper = mount(YdTextarea, {
      props: { modelValue: "hello" },
    });
    expect(wrapper.find("textarea").element.value).toBe("hello");
  });

  test("disabled sets disabled attribute", () => {
    const wrapper = mount(YdTextarea, { props: { disabled: true } });
    expect(wrapper.find("textarea").attributes("disabled")).toBeDefined();
  });

  test("readonly sets readonly attribute", () => {
    const wrapper = mount(YdTextarea, { props: { readonly: true } });
    expect(wrapper.find("textarea").attributes("readonly")).toBeDefined();
  });

  test("rows attribute applied", () => {
    const wrapper = mount(YdTextarea, { props: { rows: 5 } });
    expect(wrapper.find("textarea").attributes("rows")).toBe("5");
  });

  test("rows not applied when autosize is true", () => {
    const wrapper = mount(YdTextarea, { props: { autosize: true } });
    expect(wrapper.find("textarea").attributes("rows")).toBeUndefined();
  });

  test("maxlength attribute applied", () => {
    const wrapper = mount(YdTextarea, {
      props: { maxlength: 100, showWordLimit: true },
    });
    expect(wrapper.find("textarea").attributes("maxlength")).toBe("100");
  });

  test("showWordLimit with maxlength displays count", () => {
    const wrapper = mount(YdTextarea, {
      props: { modelValue: "abc", maxlength: 10, showWordLimit: true },
    });
    expect(wrapper.find(".yd-textarea__word-limit").text()).toBe("3/10");
  });

  test("showWordLimit without maxlength hides counter", () => {
    const wrapper = mount(YdTextarea, {
      props: { showWordLimit: true },
    });
    expect(wrapper.find(".yd-textarea__word-limit").exists()).toBe(false);
  });

  test("error message displays", () => {
    const wrapper = mount(YdTextarea, {
      props: { error: "Required field" },
    });
    const msg = wrapper.find(".yd-textarea__message");
    expect(msg.text()).toBe("Required field");
    expect(msg.classes()).toContain("yd-textarea__message--error");
  });

  test("hint message displays", () => {
    const wrapper = mount(YdTextarea, {
      props: { hint: "Help text" },
    });
    const msg = wrapper.find(".yd-textarea__message");
    expect(msg.text()).toBe("Help text");
    expect(msg.classes()).not.toContain("yd-textarea__message--error");
  });

  test("error takes precedence over hint", () => {
    const wrapper = mount(YdTextarea, {
      props: { error: "Error!", hint: "Hint" },
    });
    expect(wrapper.find(".yd-textarea__message").text()).toBe("Error!");
  });

  test("input emits update:modelValue and input", async () => {
    const wrapper = mount(YdTextarea);
    await wrapper.find("textarea").setValue("new text");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["new text"]);
    expect(wrapper.emitted("input")![0]).toEqual(["new text"]);
  });

  test("change emits change event", async () => {
    const wrapper = mount(YdTextarea);
    await wrapper.find("textarea").trigger("change");
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("focus emits focus event", async () => {
    const wrapper = mount(YdTextarea);
    await wrapper.find("textarea").trigger("focus");
    expect(wrapper.emitted("focus")).toBeTruthy();
  });

  test("blur emits blur event", async () => {
    const wrapper = mount(YdTextarea);
    await wrapper.find("textarea").trigger("blur");
    expect(wrapper.emitted("blur")).toBeTruthy();
  });

  test("variant class applies", () => {
    for (const v of ["outlined", "default", "bordered", "filled", "underlined"]) {
      const wrapper = mount(YdTextarea, { props: { variant: v } });
      const el = wrapper.find(".yd-textarea-wrapper");
      expect(el.exists()).toBe(true);
    }
  });

  test("size class applies", () => {
    for (const s of ["small", "medium", "large"]) {
      const wrapper = mount(YdTextarea, { props: { size: s } });
      expect(wrapper.find(".yd-textarea-wrapper").classes()).toContain(`yd-textarea-wrapper--${s}`);
    }
  });

  test("exposed focus and blur methods", async () => {
    const wrapper = mount(YdTextarea);
    document.body.appendChild(wrapper.element);
    wrapper.vm.focus();
    await nextTick();
    expect(document.activeElement?.tagName).toBe("TEXTAREA");
    wrapper.vm.blur();
    await nextTick();
  });
});
