/**
 * 小型反馈组件测试 — result / skeleton / message / notification。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import YdResult from "../src/components/feedback/result/result.vue";
import YdSkeleton from "../src/components/feedback/skeleton/skeleton.vue";
import YdMessage from "../src/components/feedback/message/message.vue";
import YdNotification from "../src/components/feedback/notification/notification.vue";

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

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.useRealTimers();
});

// ─── YdResult ──────────────────────────────────────────────────────────

describe("YdResult", () => {
  test("renders status class and title/subtitle", () => {
    const wrapper = mount(YdResult, {
      props: { status: "success", title: "Done", subTitle: "OK" },
    });
    expect(wrapper.classes()).toContain("yd-result--success");
    expect(wrapper.find(".yd-result__title").text()).toBe("Done");
    expect(wrapper.find(".yd-result__subtitle").text()).toBe("OK");
  });

  test("status maps to icons and colors", () => {
    const s = mount(YdResult, { props: { status: "success" } });
    expect(s.find(".yd-result__icon").attributes("style")).toContain("var(--yd-color-success)");
    const e = mount(YdResult, { props: { status: "error" } });
    expect(e.find(".yd-result__icon").attributes("style")).toContain("var(--yd-color-error)");
    const w = mount(YdResult, { props: { status: "warning" } });
    expect(w.find(".yd-result__icon").attributes("style")).toContain("var(--yd-color-warning)");
    const i = mount(YdResult, { props: { status: "info" } });
    expect(i.find(".yd-result__icon").attributes("style")).toContain("var(--yd-color-info)");
  });

  test("404/403/500 use info icon with muted/warning/error colors", () => {
    const r = mount(YdResult, { props: { status: "404" } });
    expect(r.find(".yd-result__icon").attributes("style")).toContain("var(--yd-color-muted-fg)");
    const b = mount(YdResult, { props: { status: "500" } });
    expect(b.find(".yd-result__icon").attributes("style")).toContain("var(--yd-color-error)");
  });

  test("renders default slot content and extra slot", () => {
    const wrapper = mount(YdResult, {
      props: { status: "info" },
      slots: { default: "<p>detail</p>", extra: "<button>more</button>" },
    });
    expect(wrapper.find(".yd-result__content").text()).toBe("detail");
    expect(wrapper.find(".yd-result__extra").exists()).toBe(true);
  });
});

// ─── YdSkeleton ────────────────────────────────────────────────────────

describe("YdSkeleton", () => {
  test("renders title and rows by default with animated class", () => {
    const wrapper = mount(YdSkeleton);
    expect(wrapper.classes()).toContain("yd-skeleton--animated");
    expect(wrapper.find(".yd-skeleton__title").exists()).toBe(true);
    expect(wrapper.findAll(".yd-skeleton__row").length).toBe(3);
  });

  test("last row uses lastRowWidth style", () => {
    const wrapper = mount(YdSkeleton, { props: { rows: 3, lastRowWidth: "80%" } });
    const rows = wrapper.findAll(".yd-skeleton__row");
    expect(rows[2].attributes("style")).toContain("width: 80%");
    expect(rows[0].attributes("style")).toBeUndefined();
  });

  test("lastRowWidth 100% omits the width style", () => {
    const wrapper = mount(YdSkeleton, { props: { rows: 2, lastRowWidth: "100%" } });
    const rows = wrapper.findAll(".yd-skeleton__row");
    expect(rows[1].attributes("style")).toBeUndefined();
  });

  test("avatar supports boolean / number / string", () => {
    const bool = mount(YdSkeleton, { props: { avatar: true } });
    expect(bool.find(".yd-skeleton__avatar").exists()).toBe(true);
    const num = mount(YdSkeleton, { props: { avatar: 50 } });
    const st = num.find(".yd-skeleton__avatar").attributes("style");
    expect(st).toContain("width: 50px");
    expect(st).toContain("height: 50px");
    const str = mount(YdSkeleton, { props: { avatar: "64px" } });
    expect(str.find(".yd-skeleton__avatar").attributes("style")).toContain("width: 64px");
  });

  test("title width/height props apply", () => {
    const wrapper = mount(YdSkeleton, { props: { titleWidth: "80%", titleHeight: "30px" } });
    const st = wrapper.find(".yd-skeleton__title").attributes("style");
    expect(st).toContain("width: 80%");
    expect(st).toContain("height: 30px");
  });

  test("loading=false renders the default slot", () => {
    const wrapper = mount(YdSkeleton, {
      props: { loading: false },
      slots: { default: "<b>content</b>" },
    });
    expect(wrapper.find("b").text()).toBe("content");
    expect(wrapper.find(".yd-skeleton__title").exists()).toBe(false);
  });
});

// ─── YdMessage ─────────────────────────────────────────────────────────

describe("YdMessage", () => {
  test("renders content and type class with offset style", () => {
    const wrapper = mount(YdMessage, {
      props: { variant: "success", content: "Saved", offset: 20 },
    });
    expect(wrapper.find(".yd-message").classes()).toContain("yd-message--success");
    expect(wrapper.find(".yd-message__content").text()).toBe("Saved");
    expect(wrapper.find(".yd-message").attributes("style")).toContain("top: 20px");
  });

  test("close button hides the message", async () => {
    const wrapper = mount(YdMessage, {
      props: { closable: true, duration: 0 },
      global: { stubs: { transition: makeTransitionStub().stub } },
    });
    expect(wrapper.find(".yd-message__close").exists()).toBe(true);
    await wrapper.find(".yd-message__close").trigger("click");
    expect(wrapper.find(".yd-message").exists()).toBe(false);
  });

  test("auto-closes after duration and emits destroy on leave", async () => {
    vi.useFakeTimers();
    const { stub, emits } = makeTransitionStub();
    const wrapper = mount(YdMessage, {
      props: { duration: 1000 },
      global: { stubs: { transition: stub } },
    });
    await vi.advanceTimersByTimeAsync(1000);
    expect(wrapper.find(".yd-message").exists()).toBe(false);

    emits[0]("after-leave");
    expect(wrapper.emitted("destroy")).toBeTruthy();
  });

  test("duration 0 keeps the message visible", async () => {
    vi.useFakeTimers();
    const wrapper = mount(YdMessage, { props: { duration: 0 } });
    await vi.advanceTimersByTimeAsync(5000);
    expect(wrapper.find(".yd-message").exists()).toBe(true);
  });

  test("unmount clears the pending close timer", async () => {
    vi.useFakeTimers();
    const wrapper = mount(YdMessage, { props: { duration: 1000 } });
    // 挂载时确实排了一个关闭定时器（否则本用例无意义）
    expect(vi.getTimerCount()).toBe(1);
    wrapper.unmount();
    // onUnmounted 里 clearTimeout 掉它：定时器队列清空，跑过原定时点也不会再触发 destroy
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.emitted("destroy")).toBeFalsy();
  });
});

// ─── YdNotification ────────────────────────────────────────────────────

describe("YdNotification", () => {
  test("renders title, message, type class and offset", () => {
    const wrapper = mount(YdNotification, {
      props: { title: "Notice", message: "body", variant: "warning", offset: 10 },
    });
    expect(wrapper.find(".yd-notification").classes()).toContain("yd-notification--warning");
    expect(wrapper.find(".yd-notification__title").text()).toBe("Notice");
    expect(wrapper.find(".yd-notification__content").text()).toBe("body");
    expect(wrapper.find(".yd-notification").attributes("style")).toContain("top: 10px");
  });

  test("falls back to translated title and hides content when empty", () => {
    const wrapper = mount(YdNotification, { props: { title: "", message: "" } });
    expect(wrapper.find(".yd-notification__title").text().length).toBeGreaterThan(0);
    expect(wrapper.find(".yd-notification__content").exists()).toBe(false);
  });

  test("close button hides and emits destroy on leave", async () => {
    const { stub, emits } = makeTransitionStub();
    const wrapper = mount(YdNotification, {
      props: { duration: 0, closable: true },
      global: { stubs: { transition: stub } },
    });
    await wrapper.find(".yd-notification__close").trigger("click");
    expect(wrapper.find(".yd-notification").exists()).toBe(false);
    emits[0]("after-leave");
    expect(wrapper.emitted("destroy")).toBeTruthy();
  });

  test("auto-closes after duration", async () => {
    vi.useFakeTimers();
    const wrapper = mount(YdNotification, { props: { duration: 200 } });
    await vi.advanceTimersByTimeAsync(200);
    expect(wrapper.find(".yd-notification").exists()).toBe(false);
  });

  test("unmount clears the pending close timer", async () => {
    vi.useFakeTimers();
    const wrapper = mount(YdNotification, { props: { duration: 1000 } });
    // 挂载时确实排了一个关闭定时器（否则本用例无意义）
    expect(vi.getTimerCount()).toBe(1);
    wrapper.unmount();
    // onUnmounted 里 clearTimeout 掉它：定时器队列清空，跑过原定时点也不会再触发 destroy
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrapper.emitted("destroy")).toBeFalsy();
  });
});
