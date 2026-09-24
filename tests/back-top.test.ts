import { describe, it, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h, nextTick } from "vue";
import YdBackTop from "../src/components/navigation/back-top/back-top.vue";

/**
 * Helpers to drive the rAF-based scroll animation deterministically.
 * The component derives `start` from the first rAF timestamp, so we fully
 * control elapsed time by passing timestamps to captured callbacks.
 */
let rafQueue: Array<(ts: number) => void> = [];
let rafId = 0;
function installRafStub() {
  rafQueue = [];
  // @ts-expect-error override for test
  globalThis.requestAnimationFrame = (cb: (ts: number) => void) => {
    rafId += 1;
    rafQueue.push(cb);
    return rafId;
  };
  // @ts-expect-error override for test
  globalThis.cancelAnimationFrame = () => {
    rafQueue = [];
  };
}
function flushRaf(ts: number) {
  const q = rafQueue;
  rafQueue = [];
  q.forEach((cb) => cb(ts));
}

function setWindowScroll(value: number) {
  document.documentElement.scrollTop = value;
  // body.scrollTop kept in sync for the fallback getter
  document.body.scrollTop = value;
  window.dispatchEvent(new Event("scroll"));
}

describe("YdBackTop", () => {
  beforeEach(() => {
    installRafStub();
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("S1-happy: becomes visible after scrolling past `height` and emits click on activate", async () => {
    const wrapper = mount(YdBackTop, { props: { height: 400 } });
    await flushPromises();

    // Initially hidden (no scroll)
    expect((wrapper.vm as any).visible).toBe(false);

    setWindowScroll(500);
    await nextTick();
    expect((wrapper.vm as any).visible).toBe(true);

    await wrapper.find(".yd-back-top").trigger("click");
    expect(wrapper.emitted("click")).toBeTruthy();
    expect(wrapper.emitted("click")![0][0]).toBeInstanceOf(MouseEvent);
  });

  it("S2-edge: duration=0 jumps to top instantly (no animation)", async () => {
    const wrapper = mount(YdBackTop, { props: { height: 0, duration: 0 } });
    await flushPromises();

    setWindowScroll(800);
    await nextTick();
    expect((wrapper.vm as any).visible).toBe(true);

    await wrapper.find(".yd-back-top").trigger("click");
    // Instant jump: scrollTop must already be 0 synchronously after click
    expect(document.documentElement.scrollTop).toBe(0);
    expect(document.body.scrollTop).toBe(0);
  });

  it("S2-edge: height=0 makes the button visible immediately on mount", async () => {
    const wrapper = mount(YdBackTop, { props: { height: 0 } });
    await flushPromises();
    expect((wrapper.vm as any).visible).toBe(true);
  });

  it("S3-regression: respects a custom `target` scroll container instead of window", async () => {
    const container = document.createElement("div");
    Object.defineProperty(container, "scrollTop", {
      value: 0,
      writable: true,
      configurable: true,
    });
    document.body.appendChild(container);

    const wrapper = mount(YdBackTop, {
      props: { height: 200, target: undefined as unknown as string, duration: 0 },
      attachTo: document.body,
    });
    // Manually point at the container by setting the target prop via a selector
    container.id = "bt-container";
    await wrapper.setProps({ target: "#bt-container" });
    await flushPromises();

    // Scrolling the WINDOW should NOT reveal it (target is the container)
    setWindowScroll(1000);
    await nextTick();
    expect((wrapper.vm as any).visible).toBe(false);

    // Scrolling the CONTAINER should reveal it
    container.scrollTop = 600;
    container.dispatchEvent(new Event("scroll"));
    await nextTick();
    expect((wrapper.vm as any).visible).toBe(true);

    document.body.removeChild(container);
  });

  it("S4-method: exposed back()/scrollToTop() scroll to top and visible getter works", async () => {
    const wrapper = mount(YdBackTop, { props: { height: 0, duration: 0 } });
    await flushPromises();

    setWindowScroll(700);
    await nextTick();
    expect((wrapper.vm as any).visible).toBe(true);

    // Programmatic API (the "相关方法")
    (wrapper.vm as any).back();
    expect(document.documentElement.scrollTop).toBe(0);

    setWindowScroll(300);
    await nextTick();
    (wrapper.vm as any).scrollToTop();
    expect(document.documentElement.scrollTop).toBe(0);
  });

  it("S5-animated: default duration eases scroll to 0 via rAF", async () => {
    const wrapper = mount(YdBackTop, {
      props: { height: 0, duration: 1000 },
    });
    await flushPromises();

    setWindowScroll(1000);
    await nextTick();

    await wrapper.find(".yd-back-top").trigger("click");
    // Drive the rAF loop: start at t=0, mid at t=500, end at t=1000
    flushRaf(0);
    flushRaf(500);
    expect(document.documentElement.scrollTop).toBeGreaterThan(0);
    expect(document.documentElement.scrollTop).toBeLessThan(1000);
    flushRaf(1000);
    expect(document.documentElement.scrollTop).toBe(0);
  });

  it("renders default chevron-up icon when no slot provided", async () => {
    const wrapper = mount(YdBackTop, { props: { height: 0 } });
    await flushPromises();
    expect(wrapper.find(".yd-back-top__inner svg").exists()).toBe(true);
  });

  it("renders custom slot content when provided", async () => {
    const Comp = defineComponent({
      components: { YdBackTop },
      setup: () => () => h(YdBackTop, { height: 0 }, { default: () => "UP" }),
    });
    const wrapper = mount(Comp);
    await flushPromises();
    expect(wrapper.text()).toContain("UP");
  });
});
