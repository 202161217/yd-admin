/**
 * YdMention 与 YdTour 测试（P4.5）
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdMention from "../src/components/base/mention/mention.vue";
import YdTour from "../src/components/feedback/tour/tour.vue";

describe("YdMention", () => {
  const options = [{ value: "alice" }, { value: "bob" }, { value: "alina" }];

  function setInput(wrapper: ReturnType<typeof mount>, value: string, caret: number) {
    const input = wrapper.find("input");
    (input.element as HTMLInputElement).value = value;
    (input.element as HTMLInputElement).setSelectionRange(caret, caret);
    return input;
  }

  test("typing prefix opens dropdown with filtered options", async () => {
    const wrapper = mount(YdMention, { props: { options, modelValue: "" } });
    const input = setInput(wrapper, "hi @al", 6);
    await input.trigger("input");
    await wrapper.setProps({ modelValue: "hi @al" });
    const opts = wrapper.findAll(".yd-mention__option");
    expect(opts.length).toBe(2); // alice / alina
  });

  test("no prefix means no dropdown", async () => {
    const wrapper = mount(YdMention, { props: { options, modelValue: "" } });
    const input = setInput(wrapper, "plain text", 10);
    await input.trigger("input");
    expect(wrapper.find(".yd-mention__dropdown").exists()).toBe(false);
  });

  test("enter selects highlighted option into value", async () => {
    const wrapper = mount(YdMention, { props: { options, modelValue: "" } });
    const input = setInput(wrapper, "hi @al", 6);
    await input.trigger("input");
    await wrapper.setProps({ modelValue: "hi @al" });
    await input.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("update:modelValue")![1]).toEqual(["hi @alice "]);
    expect(wrapper.emitted("select")![0][0]).toMatchObject({ value: "alice" });
  });

  test("arrow navigation keeps highlighted option scrolled into view", async () => {
    const scrollSpy = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
    const wrapper = mount(YdMention, { props: { options, modelValue: "" } });
    const input = setInput(wrapper, "@", 1);
    await input.trigger("input");
    await wrapper.setProps({ modelValue: "@" });
    await input.trigger("keydown", { key: "ArrowDown" });
    const highlighted = wrapper.findAll(".yd-mention__option--highlighted");
    expect(highlighted.length).toBe(1);
    expect(highlighted[0]!.text()).toContain("bob");
    expect(scrollSpy).toHaveBeenCalledWith({ block: "nearest" });
    scrollSpy.mockRestore();
  });

  test("search event carries pattern", async () => {
    const wrapper = mount(YdMention, { props: { options, modelValue: "" } });
    const input = setInput(wrapper, "@bo", 3);
    await input.trigger("input");
    await wrapper.setProps({ modelValue: "@bo" });
    expect(wrapper.emitted("search")![0]).toEqual(["bo", "@"]);
  });
});

describe("YdTour", () => {
  const steps = [
    { target: "#step-a", title: "第一步", description: "说明 A" },
    { title: "无目标步骤" },
    { target: "#step-b", title: "第三步" },
  ];

  test("closed by default", () => {
    const wrapper = mount(YdTour, { props: { steps }, attachTo: document.body });
    expect(wrapper.find(".yd-tour").exists()).toBe(false);
    wrapper.unmount();
  });

  test("renders current step with title and indicator", async () => {
    const wrapper = mount(YdTour, {
      props: { steps, modelValue: true },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    const q = (sel: string) => document.body.querySelector(sel)?.textContent ?? "";
    expect(q(".yd-tour__panel-title")).toBe("第一步");
    expect(q(".yd-tour__panel-indicator")).toContain("1 / 3");
    wrapper.unmount();
  });

  test("next advances and finish emits finish", async () => {
    const wrapper = mount(YdTour, {
      props: { steps, modelValue: true },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    const btns = Array.from(document.body.querySelectorAll<HTMLElement>(".yd-tour__panel-btn"));
    btns[0]!.click();
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:current")![0]).toEqual([1]);
    wrapper.unmount();
  });

  test("finish on last step closes and emits finish", async () => {
    const wrapper = mount(YdTour, {
      props: { steps, modelValue: true, startCurrent: 2 },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    const btns = Array.from(document.body.querySelectorAll<HTMLElement>(".yd-tour__panel-btn"));
    btns[btns.length - 1]!.click();
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("finish")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([false]);
    wrapper.unmount();
  });
});
