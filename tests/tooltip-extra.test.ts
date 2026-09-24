/**
 * YdTooltip 补充测试 — 覆盖 hover/click 触发、4 种 placement 样式、
 * content slot、visible 切换等分支（核心逻辑在 usePopper/usePopperPosition）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTooltip from "../src/components/feedback/tooltip/tooltip.vue";

/** 等待 show/hide 的延迟定时器（默认 delay=200ms） */
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));

afterEach(() => {
  document.body.innerHTML = "";
});

function popup() {
  return document.body.querySelector(".yd-tooltip") as HTMLElement | null;
}

describe("YdTooltip (extra)", () => {
  test("hover trigger shows the popup on mouseenter and hides on mouseleave", async () => {
    const wrapper = mount(YdTooltip, {
      props: { content: "Hello", trigger: "hover" },
      slots: { default: "<span class='trig'>x</span>" },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    const wrap = wrapper.find(".yd-tooltip__trigger");
    await wrap.trigger("mouseenter");
    await wait();
    expect(popup()).not.toBeNull();
    expect(popup()!.textContent).toContain("Hello");
    await wrap.trigger("mouseleave");
    await wrapper.vm.$nextTick();
    expect(popup()).toBeNull();
    wrapper.unmount();
  });

  test("click trigger toggles popup on click", async () => {
    const wrapper = mount(YdTooltip, {
      props: { content: "Hi", trigger: "click" },
      slots: { default: "<span class='trig'>x</span>" },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    const wrap = wrapper.find(".yd-tooltip__trigger");
    await wrap.trigger("click");
    await wait();
    expect(popup()).not.toBeNull();
    await wrap.trigger("click");
    await wait();
    expect(popup()).toBeNull();
    wrapper.unmount();
  });

  test.each(["top", "bottom", "left", "right"] as const)(
    "placement %s applies the correct modifier class",
    async (placement) => {
      const wrapper = mount(YdTooltip, {
        props: { content: "P", placement },
        slots: { default: "<span>x</span>" },
        attachTo: document.body,
      });
      await wrapper.vm.$nextTick();
      await wrapper.find(".yd-tooltip__trigger").trigger("mouseenter");
      await wait();
      expect(popup()!.className).toContain(`yd-tooltip--${placement}`);
      wrapper.unmount();
    },
  );

  test("content slot overrides the content prop", async () => {
    const wrapper = mount(YdTooltip, {
      props: { content: "fallback" },
      slots: { default: "<span>x</span>", content: "<b class='custom-c'>custom</b>" },
      attachTo: document.body,
    });
    await wrapper.vm.$nextTick();
    await wrapper.find(".yd-tooltip__trigger").trigger("mouseenter");
    await wait();
    const p = popup()!;
    expect(p.querySelector(".custom-c")).not.toBeNull();
    expect(p.textContent).toContain("custom");
    wrapper.unmount();
  });
});
