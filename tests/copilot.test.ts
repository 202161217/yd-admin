/**
 * YdCopilot 测试 — 触发球 / 抽屉开合（Teleport 到 body）、R12-2 的
 * variant 形态、Esc 与焦点圈闭、内置 ChatPage 默认组合。
 *
 * 面板经 Teleport 渲染到 body，故断言统一走 document.querySelector。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { YdCopilot } from "../src/components/base/copilot/index";

/** 与 use-focus-trap 的 FOCUSABLE_SELECTOR 保持一致 */
const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

const panel = () => document.querySelector<HTMLElement>(".yd-copilot__drawer");
const focusables = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE));

// 面板 Teleport 到 body：某个用例中途失败会漏掉 unmount，残留节点会让后续
// querySelector 命中旧面板、把一次真实失败放大成一片级联失败。每个用例后清场。
afterEach(() => {
  document.body.innerHTML = "";
});

function keydown(el: HTMLElement, key: string, shiftKey = false): KeyboardEvent {
  const ev = new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true });
  el.dispatchEvent(ev);
  return ev;
}

describe("YdCopilot — 开合", () => {
  test("trigger emits update:modelValue and drawer opens via v-model", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: false },
      attachTo: document.body,
      slots: { default: "<div class='chat-slot'>hi</div>" },
    });
    expect(wrapper.find(".yd-copilot__trigger").exists()).toBe(true);
    expect(panel()).toBeNull();

    await wrapper.find(".yd-copilot__trigger").trigger("click");
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual([true]);

    // 模拟 v-model 同步后抽屉出现（Teleport 到 body）
    await wrapper.setProps({ modelValue: true });
    expect(panel()).not.toBeNull();
    wrapper.unmount();
  });

  test("closes drawer via close button", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true },
      attachTo: document.body,
    });
    const close = document.querySelector(".yd-copilot__close");
    expect(close).not.toBeNull();
    (close as HTMLElement).click();
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual([false]);
    wrapper.unmount();
  });

  test("showTrigger=false 时不渲染触发球（由业务自行控制开合）", () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true, showTrigger: false },
      attachTo: document.body,
      slots: { default: "<div>x</div>" },
    });
    expect(wrapper.find(".yd-copilot__trigger").exists()).toBe(false);
    expect(panel()).not.toBeNull();
    wrapper.unmount();
  });
});

describe("YdCopilot — variant 形态（R12-2）", () => {
  test("默认 panel：根类带 --panel，宽度经内联 CSS 变量传入", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true, width: 520 },
      attachTo: document.body,
      slots: { default: "<div>x</div>" },
    });
    expect(wrapper.find(".yd-copilot").classes()).toContain("yd-copilot--panel");
    // 宽度改由 CSS 变量承载，移动端断点才能覆盖（内联 width 会压过媒体查询）
    expect(panel()?.style.getPropertyValue("--yd-copilot-width")).toBe("520px");
    wrapper.unmount();
  });

  test("variant=popover：根类带 --popover，不再使用 panel 类", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true, variant: "popover" },
      attachTo: document.body,
      slots: { default: "<div>x</div>" },
    });
    const classes = wrapper.find(".yd-copilot").classes();
    expect(classes).toContain("yd-copilot--popover");
    expect(classes).not.toContain("yd-copilot--panel");
    wrapper.unmount();
  });

  test("触发球 aria-expanded 随展开状态翻转，并声明 aria-haspopup=dialog", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: false },
      attachTo: document.body,
      slots: { default: "<div>x</div>" },
    });
    const trigger = wrapper.find(".yd-copilot__trigger");
    expect(trigger.attributes("aria-expanded")).toBe("false");
    expect(trigger.attributes("aria-haspopup")).toBe("dialog");

    await wrapper.setProps({ modelValue: true });
    expect(trigger.attributes("aria-expanded")).toBe("true");
    wrapper.unmount();
  });

  test("面板声明 role=dialog / aria-modal / aria-label", () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true, title: "问答助手" },
      attachTo: document.body,
      slots: { default: "<div>x</div>" },
    });
    expect(panel()?.getAttribute("role")).toBe("dialog");
    expect(panel()?.getAttribute("aria-modal")).toBe("true");
    expect(panel()?.getAttribute("aria-label")).toBe("问答助手");
    wrapper.unmount();
  });
});

describe("YdCopilot — Esc 与焦点圈闭（R12-2）", () => {
  test("Esc 关闭面板", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true },
      attachTo: document.body,
      slots: { default: "<div>x</div>" },
    });
    keydown(panel()!, "Escape");
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([false]);
    wrapper.unmount();
  });

  test("closeOnEsc=false 时 Esc 不关闭", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true, closeOnEsc: false },
      attachTo: document.body,
      slots: { default: "<div>x</div>" },
    });
    keydown(panel()!, "Escape");
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    wrapper.unmount();
  });

  test("点击遮罩关闭；closeOnOverlay=false 时不关闭", async () => {
    const overlayOf = () => document.querySelector<HTMLElement>(".yd-copilot__overlay");
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true },
      attachTo: document.body,
      slots: { default: "<div>x</div>" },
    });
    overlayOf()!.click();
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([false]);
    await wrapper.setProps({ modelValue: true, closeOnOverlay: false });
    overlayOf()!.click();
    expect(wrapper.emitted("update:modelValue")?.length).toBe(1);
    wrapper.unmount();
  });

  test("Tab 在面板内圈闭：末位回首位、Shift+Tab 首位到末位", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true },
      attachTo: document.body,
      slots: { default: "<button class='f1'>1</button><button class='f2'>2</button>" },
    });
    const el = panel()!;
    const list = focusables(el);
    expect(list.length).toBeGreaterThanOrEqual(3); // 关闭按钮 + f1 + f2

    list.at(-1)!.focus();
    expect(keydown(el, "Tab").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(list[0]);

    list[0]!.focus();
    expect(keydown(el, "Tab", true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(list.at(-1));
    wrapper.unmount();
  });

  test("打开时焦点移入面板首个可聚焦元素，关闭时归还触发球", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: false },
      attachTo: document.body,
      slots: { default: "<button class='f1'>1</button>" },
    });
    const trigger = wrapper.find(".yd-copilot__trigger").element as HTMLElement;
    trigger.focus();

    await wrapper.setProps({ modelValue: true });
    await nextTick();
    // WAI-ARIA dialog pattern：焦点落到面板内第一个可聚焦元素（标题栏关闭按钮）
    expect(document.activeElement).toBe(focusables(panel()!)[0]);

    await wrapper.setProps({ modelValue: false });
    await nextTick();
    expect(document.activeElement).toBe(trigger);
    wrapper.unmount();
  });

  test("emit open / close 生命周期事件", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: false },
      attachTo: document.body,
      slots: { default: "<div>x</div>" },
    });
    await wrapper.setProps({ modelValue: true });
    expect(wrapper.emitted("open")).toHaveLength(1);
    await wrapper.setProps({ modelValue: false });
    expect(wrapper.emitted("close")).toHaveLength(1);
    wrapper.unmount();
  });
});

describe("YdCopilot — 内置默认组合（R12-2）", () => {
  test("未提供插槽时内置 YdChatPage，且关掉侧边栏", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true, messages: [{ id: "m1", role: "user", content: "你好" }] },
      attachTo: document.body,
    });
    const el = panel()!;
    // 形态修饰类挂在组件根元素上（根元素不参与 Teleport，抽屉才是 Teleport 出去的）
    expect(wrapper.find(".yd-copilot").classes()).toContain("yd-copilot--builtin");
    expect(el.querySelector(".yd-chat-page")).not.toBeNull();
    expect(el.querySelector(".yd-chat-page__sidebar")).toBeNull();
    wrapper.unmount();
  });

  test("内置模式不渲染自带标题栏，关闭按钮并入 ChatPage 头部", () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true, title: "内置标题" },
      attachTo: document.body,
    });
    const el = panel()!;
    // 避免上下两条标题栏
    expect(el.querySelector(".yd-copilot__header")).toBeNull();
    expect(el.querySelector(".yd-chat-page__header")).not.toBeNull();
    // 关闭入口仍然存在（注入 header-right 插槽）
    const close = el.querySelector(".yd-copilot__close");
    expect(close).not.toBeNull();
    expect(close?.closest(".yd-chat-page__header-right")).not.toBeNull();
    // 标题透传给 ChatPage
    expect(el.querySelector(".yd-chat-page__title")?.textContent).toBe("内置标题");
    wrapper.unmount();
  });

  test("提供插槽时走插槽模式，渲染自带标题栏", () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true },
      attachTo: document.body,
      slots: { default: "<div class='mine'>自定义</div>" },
    });
    const el = panel()!;
    expect(wrapper.find(".yd-copilot").classes()).not.toContain("yd-copilot--builtin");
    expect(el.querySelector(".yd-copilot__header")).not.toBeNull();
    expect(el.querySelector(".mine")).not.toBeNull();
    expect(el.querySelector(".yd-chat-page")).toBeNull();
    wrapper.unmount();
  });

  test("showHeader=false 关掉自带标题栏（插槽模式）", () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true, showHeader: false },
      attachTo: document.body,
      slots: { default: "<div class='mine'>x</div>" },
    });
    expect(panel()!.querySelector(".yd-copilot__header")).toBeNull();
    wrapper.unmount();
  });

  test("内置 ChatPage 的 send 事件转发为 Copilot 的 send", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true },
      attachTo: document.body,
    });
    const chatPage = wrapper.findComponent({ name: "YdChatPage" });
    expect(chatPage.exists()).toBe(true);
    const files: File[] = [];
    chatPage.vm.$emit("send", "问题内容", files);
    await nextTick();
    expect(wrapper.emitted("send")?.[0]).toEqual(["问题内容", files]);
    wrapper.unmount();
  });

  test("models 为空不显示模型选择器，非空才显示", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true },
      attachTo: document.body,
    });
    const chatPage = wrapper.findComponent({ name: "YdChatPage" });
    expect(chatPage.props("showModelSelector")).toBe(false);

    await wrapper.setProps({ models: ["gpt-4o", "claude"] });
    expect(chatPage.props("showModelSelector")).toBe(true);
    expect(chatPage.props("models")).toEqual(["gpt-4o", "claude"]);
    wrapper.unmount();
  });

  test("size 透传给内置 YdChatPage（ComponentSize 档位）", async () => {
    const wrapper = mount(YdCopilot, {
      props: { modelValue: true, size: "small" },
      attachTo: document.body,
    });
    const chatPage = wrapper.findComponent({ name: "YdChatPage" });
    expect(chatPage.props("size")).toBe("small");
    // 档位落到根元素的形态修饰类上（YdChatPage 用 ns.m(size)）
    expect(chatPage.classes()).toContain("yd-chat-page--small");
    wrapper.unmount();
  });
});
