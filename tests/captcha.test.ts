/**
 * YdCaptcha captcha component tests.
 */
import { describe, expect, test, vi, afterEach, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdCaptcha from "../src/components/base/captcha/captcha.vue";

beforeEach(() => {
  if (!window.crypto) {
    Object.defineProperty(window, "crypto", {
      value: {
        getRandomValues: (arr: Uint32Array) => {
          arr[0] = Math.floor(Math.random() * 0xffffffff);
          return arr;
        },
      },
    });
  } else {
    window.crypto.getRandomValues = (arr: Uint32Array) => {
      arr[0] = Math.floor(Math.random() * 0xffffffff);
      return arr;
    };
  }
  HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
    fillStyle: "",
    fillRect: vi.fn(),
    strokeStyle: "",
    lineWidth: 0,
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    font: "",
    textBaseline: "",
    fillText: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
  }) as any;
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("YdCaptcha", () => {
  test("renders canvas in client mode and emits change on mount", () => {
    const wrapper = mount(YdCaptcha);
    expect(wrapper.find(".yd-captcha__canvas").exists()).toBe(true);
    expect(wrapper.emitted("change")).toBeTruthy();
    expect(wrapper.emitted("change")![0][0].length).toBe(4);
  });

  test("renders image when src is provided", () => {
    const wrapper = mount(YdCaptcha, {
      props: { src: "https://example.com/captcha.png" },
    });
    expect(wrapper.find(".yd-captcha__image").exists()).toBe(true);
    expect(wrapper.find(".yd-captcha__image").attributes("src")).toBe(
      "https://example.com/captcha.png",
    );
  });

  test("server mode without src shows placeholder", () => {
    const wrapper = mount(YdCaptcha, {
      props: { mode: "server" },
    });
    expect(wrapper.find(".yd-captcha__placeholder").exists()).toBe(true);
  });

  test("server mode with src renders image", () => {
    const wrapper = mount(YdCaptcha, {
      props: { mode: "server", src: "https://example.com/captcha.png" },
    });
    expect(wrapper.find(".yd-captcha__image").exists()).toBe(true);
  });

  test("refresh regenerates the code", async () => {
    const wrapper = mount(YdCaptcha);
    const firstCode = wrapper.emitted("change")![0][0] as string;
    (wrapper.vm as any).refresh();
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("change")!.length).toBeGreaterThanOrEqual(2);
    const secondCode = wrapper.emitted("change")!.at(-1)![0] as string;
    expect(secondCode.length).toBe(4);
    expect(secondCode).not.toBe(firstCode);
  });

  test("click triggers refresh", async () => {
    const wrapper = mount(YdCaptcha);
    await wrapper.find(".yd-captcha").trigger("click");
    expect(wrapper.emitted("change")!.length).toBeGreaterThanOrEqual(2);
  });

  test("enter and space trigger refresh", async () => {
    const wrapper = mount(YdCaptcha);
    await wrapper.find(".yd-captcha").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("change")!.length).toBeGreaterThanOrEqual(2);
    const count = wrapper.emitted("change")!.length;
    await wrapper.find(".yd-captcha").trigger("keydown", { key: " " });
    expect(wrapper.emitted("change")!.length).toBeGreaterThanOrEqual(count + 1);
  });

  test("server mode refresh is a no-op", async () => {
    const wrapper = mount(YdCaptcha, {
      props: { mode: "server", src: "https://example.com/captcha.png" },
    });
    const count = (wrapper.emitted("change") ?? []).length;
    (wrapper.vm as any).refresh();
    expect((wrapper.emitted("change") ?? []).length).toBe(count);
  });

  test("ttl clears the code after expiry", async () => {
    vi.useFakeTimers();
    const wrapper = mount(YdCaptcha, { props: { ttl: 5 } });
    expect(wrapper.emitted("change")![0][0]).toBeTruthy();
    await vi.advanceTimersByTimeAsync(5000);
    const codes = (wrapper.emitted("change") ?? []).map((e) => e[0] as string);
    expect(codes).toContain("");
  });

  test("generates custom length codes", () => {
    const wrapper = mount(YdCaptcha, { props: { length: 6 } });
    expect(wrapper.emitted("change")![0][0].length).toBe(6);
  });

  test("watch redraws when props change", async () => {
    const wrapper = mount(YdCaptcha, { props: { length: 4 } });
    const count = wrapper.emitted("change")!.length;
    await wrapper.setProps({ length: 5 });
    expect(wrapper.emitted("change")!.length).toBeGreaterThan(count);
    expect(wrapper.emitted("change")!.at(-1)![0].length).toBe(5);
  });

  test("watch on server mode clears generatedCode", async () => {
    const wrapper = mount(YdCaptcha, { props: { mode: "client" } });
    const count = wrapper.emitted("change")!.length;
    await wrapper.setProps({ mode: "server" });
    expect((wrapper.emitted("change") ?? []).length).toBe(count);
  });

  test("onUnmounted cleans up the ttl timer", () => {
    vi.useFakeTimers();
    const wrapper = mount(YdCaptcha, { props: { ttl: 10 } });
    wrapper.unmount();
    expect(() => vi.advanceTimersByTimeAsync(20000)).not.toThrow();
  });

  test("canvas attributes", () => {
    const wrapper = mount(YdCaptcha, { props: { width: 200, height: 60 } });
    const canvas = wrapper.find(".yd-captcha__canvas");
    expect(canvas.attributes("width")).toBe("200");
    expect(canvas.attributes("height")).toBe("60");
    expect(canvas.attributes("role")).toBe("img");
  });

  test("uses provided code prop in client mode", () => {
    const wrapper = mount(YdCaptcha, { props: { code: "ABCD" } });
    expect(wrapper.emitted("change")![0][0]).toBe("ABCD");
  });
});
