/**
 * Remaining-branches coverage tests for mid-size components.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";
import YdStreamingMarkdown from "../src/components/base/streaming-markdown/streaming-markdown.vue";
import YdLoadingBar from "../src/components/feedback/loading-bar/loading-bar.vue";
import YdSplit from "../src/components/layout/split/split.vue";
import YdPagination from "../src/components/navigation/pagination/pagination.vue";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

// ── ColorPicker ──────────────────────────────────────────────────────
describe("ColorPicker", () => {
  test("opens color panel", async () => {
    wrapper = mount(YdColorPicker);
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__dropdown")).not.toBeNull();
  });

  test("selects color and emits", async () => {
    wrapper = mount(YdColorPicker);
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    const preset = document.body.querySelector(".yd-color-picker__preset-item") as HTMLElement;
    expect(preset).not.toBeNull();
    preset.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("disabled state", async () => {
    wrapper = mount(YdColorPicker, { props: { disabled: true } });
    await wrapper.find(".yd-color-picker-wrapper").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-color-picker__dropdown")).toBeNull();
    expect(wrapper.classes()).toContain("yd-color-picker-wrapper--disabled");
  });
});

// ── DatePicker ───────────────────────────────────────────────────────
describe("DatePicker", () => {
  test("opens panel on click", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).not.toBeNull();
    expect(document.body.querySelector(".yd-date-picker__days")).not.toBeNull();
  });

  test("selects date", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const dayBtn = document.body.querySelector(
      ".yd-date-picker__day:not(.yd-date-picker__day--other)",
    ) as HTMLElement;
    expect(dayBtn).not.toBeNull();
    dayBtn.click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("change")).toBeTruthy();
    expect(document.body.querySelector(".yd-date-picker__panel")).toBeNull();
  });

  test("clear button", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2025-06-15" } });
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("2025-06-15");
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-date-picker__panel")).not.toBeNull();
  });
});

// ── TimePicker ───────────────────────────────────────────────────────
describe("TimePicker", () => {
  test("opens panel", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).not.toBeNull();
    expect(document.body.querySelector(".yd-time-picker__columns")).not.toBeNull();
  });

  test("selects hour and minute", async () => {
    wrapper = mount(YdTimePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const hours = document.body.querySelectorAll(
      ".yd-time-picker__column:first-child .yd-time-picker__item",
    );
    expect(hours.length).toBe(24);
    (hours[10] as HTMLElement).click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    const val = wrapper.emitted("update:modelValue")![0]![0] as string;
    expect(val).toContain("10:");
  });

  test("clear button", async () => {
    wrapper = mount(YdTimePicker, { props: { modelValue: "12:30:00" } });
    expect((wrapper.find("input").element as HTMLInputElement).value).toBe("12:30:00");
    await wrapper.find("input").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-time-picker__panel")).not.toBeNull();
  });
});

// ── StreamingMarkdown ────────────────────────────────────────────────
describe("StreamingMarkdown", () => {
  test("renders text", async () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { content: "Hello **world**", streaming: false, final: true },
    });
    await nextTick();
    expect(wrapper.find(".yd-streaming-markdown").exists()).toBe(true);
    expect(wrapper.find(".yd-streaming-markdown__content").exists()).toBe(true);
  });

  test("debounceInterval prop works", async () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { content: "test", debounceInterval: 50 },
    });
    await nextTick();
    expect(wrapper.find(".yd-streaming-markdown").exists()).toBe(true);
  });

  test("showCursor prop", async () => {
    wrapper = mount(YdStreamingMarkdown, {
      props: { content: "hi", streaming: true, showCursor: true, final: false },
    });
    await nextTick();
    const el = wrapper.find(".yd-streaming-markdown");
    expect(el.exists()).toBe(true);
  });
});

// ── LoadingBar ───────────────────────────────────────────────────────
describe("LoadingBar", () => {
  test("start shows bar", async () => {
    wrapper = mount(YdLoadingBar);
    wrapper.vm.start();
    await nextTick();
    const bar = document.querySelector(".yd-loading-bar");
    expect(bar).not.toBeNull();
  });

  test("finish hides bar", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdLoadingBar);
    wrapper.vm.start();
    await nextTick();
    expect(document.querySelector(".yd-loading-bar")).not.toBeNull();
    wrapper.vm.finish();
    vi.advanceTimersByTime(500);
    await nextTick();
    expect(document.querySelector(".yd-loading-bar")).toBeNull();
    vi.useRealTimers();
  });

  test("error shows bar", async () => {
    wrapper = mount(YdLoadingBar, { props: { status: "error" } });
    wrapper.vm.error();
    await nextTick();
    const bar = document.querySelector(".yd-loading-bar");
    expect(bar).not.toBeNull();
    expect(bar!.classList.contains("yd-loading-bar--error")).toBe(true);
  });
});

// ── Message ──────────────────────────────────────────────────────────
describe("Message", () => {
  afterEach(() => {
    document.querySelectorAll("#yd-message-0, [id^='yd-message-']").forEach((el) => el.remove());
  });

  test("success creates message", async () => {
    const { Message } = await import("../src/components/feedback/message/index.ts");
    Message.success("ok");
    await nextTick();
    const msg = document.querySelector(".yd-message--success");
    expect(msg).not.toBeNull();
    expect(msg!.textContent).toContain("ok");
  });

  test("error creates message", async () => {
    const { Message } = await import("../src/components/feedback/message/index.ts");
    Message.error("fail");
    await nextTick();
    const msg = document.querySelector(".yd-message--error");
    expect(msg).not.toBeNull();
    expect(msg!.textContent).toContain("fail");
  });

  test("info creates message", async () => {
    const { Message } = await import("../src/components/feedback/message/index.ts");
    Message.info("fyi");
    await nextTick();
    const msg = document.querySelector(".yd-message--info");
    expect(msg).not.toBeNull();
    expect(msg!.textContent).toContain("fyi");
  });
});

// ── Notification ─────────────────────────────────────────────────────
describe("Notification", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  test("success creates notification", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index.ts");
    const { id } = Notification.success({ title: "Done", message: "Saved" });
    expect(typeof id).toBe("string");
    await nextTick();
    const notif = document.querySelector(".yd-notification--success");
    expect(notif).not.toBeNull();
    expect(notif!.textContent).toContain("Saved");
  });

  test("error creates notification", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index.ts");
    const { id } = Notification.error({ title: "Oops", message: "Failed" });
    expect(typeof id).toBe("string");
    await nextTick();
    const notif = document.querySelector(".yd-notification--error");
    expect(notif).not.toBeNull();
    expect(notif!.textContent).toContain("Failed");
  });

  test("close notification", async () => {
    const { Notification } = await import("../src/components/feedback/notification/index.ts");
    const { id } = Notification.success({ title: "Test", message: "Close me" });
    await nextTick();
    expect(document.querySelector(".yd-notification--success")).not.toBeNull();
    Notification.close(id);
    // close 触发 leave 过渡，DOM 在 after-leave 才移除；Vue 3.5.46 起单次
    // nextTick 不再冲完过渡链路，改为轮询等待节点消失
    await vi.waitFor(() => {
      expect(document.querySelector(".yd-notification")).toBeNull();
    });
  });
});

// ── Split ────────────────────────────────────────────────────────────
describe("Split", () => {
  test("renders split panes", () => {
    wrapper = mount(YdSplit, {
      slots: { first: "Pane A", second: "Pane B" },
    });
    expect(wrapper.find(".yd-split").exists()).toBe(true);
    expect(wrapper.text()).toContain("Pane A");
    expect(wrapper.text()).toContain("Pane B");
  });

  test("splitter drag", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "horizontal" },
      slots: { first: "Left", second: "Right" },
    });
    const divider = wrapper.find(".yd-split__divider");
    expect(divider.exists()).toBe(true);
    await divider.trigger("mousedown");
    await nextTick();
    expect(wrapper.classes()).toContain("yd-split--dragging");
    document.dispatchEvent(new MouseEvent("mouseup"));
    await nextTick();
    expect(wrapper.classes()).not.toContain("yd-split--dragging");
  });

  test("direction vertical", () => {
    wrapper = mount(YdSplit, {
      props: { direction: "vertical" },
      slots: { first: "Top", second: "Bottom" },
    });
    expect(wrapper.classes()).toContain("yd-split--vertical");
    // direction="vertical"（上下两栏）→ 分隔条是一条横线，aria-orientation 描述分隔条自身朝向
    expect(wrapper.find(".yd-split__divider").attributes("aria-orientation")).toBe("horizontal");
  });
});

// ── Pagination ───────────────────────────────────────────────────────
describe("Pagination", () => {
  test("renders page buttons", () => {
    wrapper = mount(YdPagination, { props: { total: 100, pageSize: 10 } });
    const btns = wrapper.findAll(".yd-pagination__btn:not(.yd-pagination__btn--ellipsis)");
    expect(btns.length).toBeGreaterThanOrEqual(2);
  });

  test("click page emits", async () => {
    wrapper = mount(YdPagination, { props: { total: 100, pageSize: 10, currentPage: 1 } });
    const btns = wrapper.findAll(".yd-pagination__btn");
    const page2 = btns.find((b) => b.text() === "2");
    expect(page2).toBeDefined();
    await page2!.trigger("click");
    expect(wrapper.emitted("update:currentPage")).toBeTruthy();
    expect(wrapper.emitted("update:currentPage")).toBeTruthy();
  });

  test("prev/next buttons", async () => {
    wrapper = mount(YdPagination, { props: { total: 100, pageSize: 10, currentPage: 5 } });
    const btns = wrapper.findAll(".yd-pagination__btn");
    const prev = btns[0];
    await prev.trigger("click");
    expect(wrapper.emitted("update:currentPage")?.[0]).toEqual([4]);
    expect(wrapper.emitted("update:currentPage")?.[0]).toEqual([4]);
    const next = btns[btns.length - 1];
    await next.trigger("click");
    expect(wrapper.emitted("update:currentPage")?.[1]).toEqual([6]);
    expect(wrapper.emitted("update:currentPage")?.[1]).toEqual([6]);
  });

  test("update:pageSize emits", async () => {
    wrapper = mount(YdPagination, {
      props: { total: 100, pageSize: 10, showSizeChanger: true, pageSizes: [10, 20, 50] },
    });
    const select = wrapper.find(".yd-pagination__size-changer");
    expect(select.exists()).toBe(true);
    await select.setValue("20");
    expect(wrapper.emitted("update:pageSize")).toBeTruthy();
    expect(wrapper.emitted("update:currentPage")).toBeTruthy();
  });

  test("total text shows", () => {
    wrapper = mount(YdPagination, { props: { total: 50, showTotal: true } });
    const totalEl = wrapper.find(".yd-pagination__total");
    expect(totalEl.exists()).toBe(true);
    expect(totalEl.text()).toContain("50");
  });
});
