/**
 * 浮层反馈组件测试 — tooltip / popover / popconfirm / drawer。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { mount, type VueWrapper } from "@vue/test-utils";
import YdTooltip from "../src/components/feedback/tooltip/tooltip.vue";
import YdPopover from "../src/components/feedback/popover/popover.vue";
import YdPopconfirm from "../src/components/feedback/popconfirm/popconfirm.vue";
import YdDrawer from "../src/components/feedback/drawer/drawer.vue";

function makeTransitionStub() {
  const emits: Array<(event: string) => void> = [];
  const stub = defineComponent({
    name: "TransitionStub",
    emits: ["after-leave", "after-enter"],
    setup(_props, { emit, slots }) {
      emits.push(emit);
      return () => h("div", slots.default?.() ?? []);
    },
  });
  return { stub, emits };
}

function tick() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** 统一登记并在 afterEach 卸载：只清 body.innerHTML 会把仍挂载的浮层组件
 * 留在已删除的 DOM 上，其 pending 的 Transition 离场补丁会在后续用例的
 * 调度里对 null 父节点 insertBefore（Vitest 报未处理拒绝）。 */
const wrappers: VueWrapper[] = [];

function doMount(...args: Parameters<typeof mount>) {
  const w = mount(...args);
  wrappers.push(w);
  return w;
}

afterEach(() => {
  for (const w of wrappers.splice(0)) w.unmount();
  document.body.innerHTML = "";
});

// ─── YdTooltip ─────────────────────────────────────────────────────────

describe("YdTooltip", () => {
  test("shows on hover and hides on leave (delay 0)", async () => {
    const wrapper = doMount(YdTooltip, {
      props: { content: "tip", delay: 0 },
      slots: { default: "<button>btn</button>" },
    });
    await wrapper.find(".yd-tooltip__trigger").trigger("mouseenter");
    await tick();
    const tip = document.body.querySelector(".yd-tooltip") as HTMLElement;
    expect(tip).not.toBeNull();
    expect(tip.textContent).toContain("tip");
    expect(tip.className).toContain("yd-tooltip--top");

    await wrapper.find(".yd-tooltip__trigger").trigger("mouseleave");
    await tick();
    expect(document.body.querySelector(".yd-tooltip")).toBeNull();
  });

  test("click trigger toggles visibility", async () => {
    const wrapper = doMount(YdTooltip, {
      props: { trigger: "click", delay: 0, placement: "bottom" },
      slots: { default: "<span>t</span>" },
    });
    await wrapper.find(".yd-tooltip__trigger").trigger("click");
    await tick();
    const tip = document.body.querySelector(".yd-tooltip") as HTMLElement;
    expect(tip).not.toBeNull();
    expect(tip.className).toContain("yd-tooltip--bottom");
    expect(tip.querySelector(".yd-tooltip__arrow--bottom")).not.toBeNull();

    await wrapper.find(".yd-tooltip__trigger").trigger("click");
    await tick();
    expect(document.body.querySelector(".yd-tooltip")).toBeNull();
  });

  test("content slot overrides the content prop", async () => {
    const wrapper = doMount(YdTooltip, {
      props: { content: "fallback", delay: 0 },
      slots: { default: "<i>t</i>", content: "<b>custom</b>" },
    });
    await wrapper.find(".yd-tooltip__trigger").trigger("mouseenter");
    await tick();
    expect(document.body.querySelector(".yd-tooltip")!.textContent).toContain("custom");
    expect(document.body.querySelector(".yd-tooltip")!.textContent).not.toContain("fallback");
  });
});

// ─── YdPopover ─────────────────────────────────────────────────────────

describe("YdPopover", () => {
  test("shows on hover with title and content", async () => {
    const wrapper = doMount(YdPopover, {
      props: { title: "Title", delay: 0 },
      slots: { trigger: "<button>open</button>", content: "<p>body</p>" },
    });
    await wrapper.find(".yd-popover__wrapper").trigger("mouseenter");
    await tick();
    const pop = document.body.querySelector(".yd-popover") as HTMLElement;
    expect(pop).not.toBeNull();
    expect(pop.querySelector(".yd-popover__title")!.textContent).toBe("Title");
    expect(pop.querySelector(".yd-popover__inner")!.textContent).toBe("body");
    expect(pop.className).toContain("yd-popover--top");
  });

  test("keepAlive keeps the popover in DOM after first show", async () => {
    const wrapper = doMount(YdPopover, {
      props: { delay: 0 },
      slots: { trigger: "<button>open</button>", content: "<p>body</p>" },
    });
    await wrapper.find(".yd-popover__wrapper").trigger("mouseenter");
    await tick();
    expect(document.body.querySelector(".yd-popover")).not.toBeNull();
    await wrapper.find(".yd-popover__wrapper").trigger("mouseleave");
    await tick();
    const pop = document.body.querySelector(".yd-popover") as HTMLElement;
    expect(pop).not.toBeNull();
    expect(pop.style.display).toBe("none");
  });

  test("controlled visible prop renders the popup", async () => {
    mount(YdPopover, {
      props: { visible: true },
      slots: { trigger: "<button>open</button>", content: "<p>body</p>" },
    });
    await tick();
    const pop = document.body.querySelector(".yd-popover") as HTMLElement;
    expect(pop).not.toBeNull();
    expect(pop.style.display).not.toBe("none");
  });

  test("exposes show/hide/toggle", async () => {
    const wrapper = doMount(YdPopover, {
      props: { delay: 0 },
      slots: { trigger: "<button>open</button>", content: "<p>body</p>" },
    });
    const vm = wrapper.vm as any;
    vm.show();
    await tick();
    expect(document.body.querySelector(".yd-popover")).not.toBeNull();
    vm.hide();
    await tick();
    // keepAlive 默认 true：关闭后仍在 DOM 中，但 display:none
    const pop = document.body.querySelector(".yd-popover") as HTMLElement;
    expect(pop).not.toBeNull();
    expect(pop.style.display).toBe("none");
    vm.toggle();
    await tick();
    expect(document.body.querySelector(".yd-popover")!.style.display).not.toBe("none");
  });

  test("click trigger toggles the popover", async () => {
    const wrapper = doMount(YdPopover, {
      props: { trigger: "click", delay: 0 },
      slots: { trigger: "<button>open</button>", content: "<p>body</p>" },
    });
    await wrapper.find(".yd-popover__wrapper").trigger("click");
    await tick();
    const open = document.body.querySelector(".yd-popover") as HTMLElement;
    expect(open).not.toBeNull();
    expect(open.style.display).not.toBe("none");
    await wrapper.find(".yd-popover__wrapper").trigger("click");
    await tick();
    const closed = document.body.querySelector(".yd-popover") as HTMLElement;
    expect(closed).not.toBeNull();
    expect(closed.style.display).toBe("none");
  });

  test("controlled mode emits update:visible", async () => {
    const wrapper = doMount(YdPopover, {
      props: { visible: false, trigger: "click", delay: 0 },
      slots: { trigger: "<button>open</button>", content: "<p>body</p>" },
    });
    await wrapper.find(".yd-popover__wrapper").trigger("click");
    await tick();
    expect(wrapper.emitted("update:visible")).toBeTruthy();
    expect(wrapper.emitted("update:visible")!.at(-1)).toEqual([true]);
  });

  test("destroyOnClose removes the popover from DOM on close", async () => {
    const wrapper = doMount(YdPopover, {
      props: { destroyOnClose: true, trigger: "click", delay: 0 },
      slots: { trigger: "<button>open</button>", content: "<p>body</p>" },
    });
    await wrapper.find(".yd-popover__wrapper").trigger("click");
    await tick();
    expect(document.body.querySelector(".yd-popover")).not.toBeNull();
    await wrapper.find(".yd-popover__wrapper").trigger("click");
    await tick();
    expect(document.body.querySelector(".yd-popover")).toBeNull();
  });

  test("interactive hover stays open over the popup and closes on popup leave", async () => {
    const wrapper = doMount(YdPopover, {
      props: { trigger: "hover", delay: 50 },
      slots: { trigger: "<button>open</button>", content: "<p>body</p>" },
    });
    await wrapper.find(".yd-popover__wrapper").trigger("mouseenter");
    await new Promise((r) => setTimeout(r, 60));
    const pop = document.body.querySelector(".yd-popover") as HTMLElement;
    expect(pop).not.toBeNull();

    // 离开触发器 → 宽限定时器挂起；进入气泡本身取消它，保持打开
    await wrapper.find(".yd-popover__wrapper").trigger("mouseleave");
    pop.dispatchEvent(new MouseEvent("mouseenter"));
    await new Promise((r) => setTimeout(r, 70));
    expect(document.body.querySelector(".yd-popover")).not.toBeNull();

    // 离开气泡本身 → 宽限后关闭（keepAlive 保留元素但隐藏）
    pop.dispatchEvent(new MouseEvent("mouseleave"));
    await new Promise((r) => setTimeout(r, 70));
    const closed = document.body.querySelector(".yd-popover") as HTMLElement;
    expect(closed).not.toBeNull();
    expect(closed.style.display).toBe("none");
  });
});

// ─── YdPopconfirm ──────────────────────────────────────────────────────

describe("YdPopconfirm", () => {
  test("opens dialog on click and confirms", async () => {
    const wrapper = doMount(YdPopconfirm, {
      props: { title: "Sure?", confirmText: "OK", cancelText: "No" },
      slots: { default: "<button>del</button>" },
    });
    await wrapper.find(".yd-popconfirm").trigger("click");
    await tick();
    const dialog = document.body.querySelector(".yd-popconfirm__popover") as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute("role")).toBe("dialog");
    expect(dialog.textContent).toContain("Sure?");
    const buttons = dialog.querySelectorAll(".yd-button");
    expect(buttons[0].textContent).toBe("No");
    expect(buttons[1].textContent).toBe("OK");

    (buttons[1] as HTMLElement).click();
    await tick();
    expect(wrapper.emitted("confirm")).toBeTruthy();
    expect(document.body.querySelector(".yd-popconfirm__popover")).toBeNull();
  });

  test("cancel emits cancel and closes", async () => {
    const wrapper = doMount(YdPopconfirm, { slots: { default: "<button>del</button>" } });
    await wrapper.find(".yd-popconfirm").trigger("click");
    await tick();
    const dialog = document.body.querySelector(".yd-popconfirm__popover") as HTMLElement;
    (dialog.querySelector(".yd-button") as HTMLElement).click();
    await tick();
    expect(wrapper.emitted("cancel")).toBeTruthy();
    expect(wrapper.emitted("confirm")).toBeFalsy();
  });

  test("hideIcon removes the question mark", async () => {
    const wrapper = doMount(YdPopconfirm, {
      props: { hideIcon: true },
      slots: { default: "<button>del</button>" },
    });
    await wrapper.find(".yd-popconfirm").trigger("click");
    await tick();
    const dialog = document.body.querySelector(".yd-popconfirm__popover") as HTMLElement;
    expect(dialog.querySelector(".yd-popconfirm__icon")).toBeNull();
  });

  test("enter key opens the dialog", async () => {
    const wrapper = doMount(YdPopconfirm, { slots: { default: "<button>del</button>" } });
    await wrapper.find(".yd-popconfirm").trigger("keydown.enter");
    await tick();
    expect(document.body.querySelector(".yd-popconfirm__popover")).not.toBeNull();
  });

  test("space key opens the dialog", async () => {
    const wrapper = doMount(YdPopconfirm, { slots: { default: "<button>del</button>" } });
    await wrapper.find(".yd-popconfirm").trigger("keydown.space");
    await tick();
    expect(document.body.querySelector(".yd-popconfirm__popover")).not.toBeNull();
  });
});

// ─── YdDrawer ──────────────────────────────────────────────────────────

describe("YdDrawer", () => {
  test("renders overlay with placement, title and width", () => {
    const wrapper = doMount(YdDrawer, {
      props: { modelValue: true, title: "Panel", width: 300, teleport: false },
    });
    const drawer = wrapper.find(".yd-drawer");
    expect(drawer.classes()).toContain("yd-drawer--right");
    expect(drawer.attributes("style")).toContain("width: 300px");
    expect(wrapper.find(".yd-drawer__title").text()).toBe("Panel");
  });

  test("close button emits update:modelValue and close", async () => {
    const wrapper = doMount(YdDrawer, {
      props: { modelValue: true, teleport: false },
    });
    await wrapper.find(".yd-drawer__close").trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([false]);
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("mask click closes when maskClosable", async () => {
    const wrapper = doMount(YdDrawer, {
      props: { modelValue: true, maskClosable: true, teleport: false },
    });
    await wrapper.find(".yd-drawer__overlay").trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([false]);
  });

  test("escape key closes the drawer", async () => {
    const wrapper = doMount(YdDrawer, {
      props: { modelValue: true, teleport: false },
    });
    // happy-dom 不触发 Transition after-enter，而 document 级监听由 onAfterEnter
    // 注册 —— 手动补一次（等价于真实浏览器里动画结束后的状态）
    const internals = wrapper.vm.$ as unknown as {
      setupState: { onAfterEnter?: () => void };
    };
    internals.setupState.onAfterEnter?.();
    // Esc 由 use-overlay 的 trapFocus 在 document 上监听（焦点落在 body 时元素级收不到）
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([false]);
  });

  test("mask click ignored when maskClosable false", async () => {
    const wrapper = doMount(YdDrawer, {
      props: { modelValue: true, maskClosable: false, teleport: false },
    });
    await wrapper.find(".yd-drawer__overlay").trigger("click");
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("vertical placement uses height style", () => {
    const wrapper = doMount(YdDrawer, {
      props: { modelValue: true, placement: "bottom", width: 200, teleport: false },
    });
    const drawer = wrapper.find(".yd-drawer");
    expect(drawer.classes()).toContain("yd-drawer--bottom");
    expect(drawer.attributes("style")).toContain("height: 200px");
  });

  test("footer buttons confirm and cancel", async () => {
    const wrapper = doMount(YdDrawer, {
      props: {
        modelValue: true,
        showFooter: true,
        cancelText: "C",
        confirmText: "O",
        teleport: false,
      },
    });
    const buttons = wrapper.findAll(".yd-button");
    // 先确认：confirm 不关闭抽屉
    await buttons[1].trigger("click");
    expect(wrapper.emitted("confirm")).toBeTruthy();
    expect(wrapper.find(".yd-drawer").exists()).toBe(true);

    // 再取消：cancel 关闭抽屉并发射事件
    await buttons[0].trigger("click");
    expect(wrapper.emitted("cancel")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual([false]);
  });

  test("loading shows the spin overlay", () => {
    const wrapper = doMount(YdDrawer, {
      props: { modelValue: true, loading: true, teleport: false },
    });
    expect(wrapper.find(".yd-drawer__loading").exists()).toBe(true);
  });

  test("exposed open/close control visibility", async () => {
    const wrapper = doMount(YdDrawer, { props: { modelValue: false, teleport: false } });
    expect(wrapper.find(".yd-drawer").exists()).toBe(false);
    (wrapper.vm as any).open();
    await tick();
    expect(wrapper.find(".yd-drawer").exists()).toBe(true);
    (wrapper.vm as any).close();
    await tick();
    expect(wrapper.find(".yd-drawer").exists()).toBe(false);
  });

  test("teleports to body by default and emits open/close on transitions", async () => {
    const { stub, emits } = makeTransitionStub();
    const wrapper = doMount(YdDrawer, {
      props: { modelValue: true },
      global: { stubs: { transition: stub } },
    });
    expect(document.body.querySelector(".yd-drawer")).not.toBeNull();
    // emits[0] 是外层抽屉过渡；emits[1] 是加载中过渡
    emits[0]("after-enter");
    expect(wrapper.emitted("open")).toBeTruthy();
  });
});
