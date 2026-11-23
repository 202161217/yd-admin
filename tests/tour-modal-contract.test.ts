/**
 * YdTour 的模态契约（第四十六轮）。
 *
 * 引导层是「遮罩 + 面板」的模态浮层：遮罩挡住了页面，读屏与键盘也必须
 * 真的被挡在里面。修复前面板是裸 div —— 无 dialog 语义、Escape 无效、
 * Tab 能穿透到遮罩背后。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTour from "../src/components/feedback/tour/tour.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

function mountTour(extra: Record<string, unknown> = {}) {
  wrapper = mount(YdTour, {
    props: {
      modelValue: true,
      steps: [
        { target: "", title: "第一步", description: "说明文字" },
        { target: "", title: "第二步", description: "再说明" },
      ],
      ...extra,
    },
    attachTo: document.body,
  });
  return wrapper;
}

function panel(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>(".yd-tour__panel");
}

describe("YdTour modal semantics", () => {
  test("the panel is a labelled modal dialog", async () => {
    mountTour();
    await nextTick();
    const p = panel();
    expect(p, "panel must render").not.toBeNull();
    expect(p!.getAttribute("role")).toBe("dialog");
    expect(p!.getAttribute("aria-modal")).toBe("true");

    // 标题有 id 并被 aria-labelledby 引用（不是靠 aria-label 硬拼）
    const labelledBy = p!.getAttribute("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    const titleEl = document.getElementById(labelledBy!);
    expect(titleEl, "aria-labelledby must resolve").not.toBeNull();
    expect(titleEl!.textContent).toBe("第一步");
  });

  test("falls back to a localized name when the step has no title", async () => {
    wrapper = mount(YdTour, {
      props: { modelValue: true, steps: [{ target: "", description: "无标题" }] },
      attachTo: document.body,
    });
    await nextTick();
    const p = panel()!;
    expect(p.getAttribute("aria-labelledby")).toBeNull();
    expect(p.getAttribute("aria-label")).toBeTruthy();
  });

  test("opens with focus inside the panel", async () => {
    mountTour();
    await nextTick();
    await nextTick();
    const p = panel()!;
    expect(document.activeElement, "focus must move into the tour").not.toBe(document.body);
    expect(p.contains(document.activeElement)).toBe(true);
  });

  test("Escape closes the tour", async () => {
    const w = mountTour();
    await nextTick();
    panel()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    expect(w.emitted("update:modelValue")!.at(-1)).toEqual([false]);
    expect(w.emitted("close")).toBeTruthy();
  });

  test("Tab is trapped inside the panel", async () => {
    mountTour();
    await nextTick();
    const p = panel()!;
    const buttons = Array.from(p.querySelectorAll<HTMLElement>("button"));
    expect(buttons.length, "tour panel has at least next/close").toBeGreaterThan(1);

    const last = buttons[buttons.length - 1]!;
    last.focus();
    const ev = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    p.dispatchEvent(ev);
    await nextTick();
    expect(ev.defaultPrevented, "Tab on the last control must wrap").toBe(true);
    expect(p.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(buttons[0]);
  });

  test("closing returns focus to the opener", async () => {
    const opener = document.createElement("button");
    opener.textContent = "open";
    document.body.appendChild(opener);
    opener.focus();
    expect(document.activeElement).toBe(opener);

    wrapper = mount(YdTour, {
      props: { modelValue: false, steps: [{ target: "", title: "T" }] },
      attachTo: document.body,
    });
    await wrapper.setProps({ modelValue: true });
    await nextTick();
    await nextTick();
    expect(document.activeElement).not.toBe(opener);

    await wrapper.setProps({ modelValue: false });
    await nextTick();
    expect(document.activeElement, "focus must be restored on close").toBe(opener);
    opener.remove();
  });
});
