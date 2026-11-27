import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdWatermark from "../src/components/data-display/watermark/watermark.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

function mountWatermark(props: Record<string, unknown> = {}, slots = {}) {
  return mount(YdWatermark, {
    props: props as any,
    slots,
    attachTo: document.body,
  });
}

describe("YdWatermark deep", () => {
  test("renders watermark container", () => {
    wrapper = mountWatermark({ content: "Test" });
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("content prop renders text", async () => {
    wrapper = mountWatermark({ content: "MyWatermark" });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("image watermark", async () => {
    wrapper = mountWatermark({
      image: "https://example.com/logo.png",
      imageWidth: 100,
      imageHeight: 50,
    });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("font size prop", async () => {
    wrapper = mountWatermark({ content: "X", fontSize: 20 });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("font color prop", async () => {
    wrapper = mountWatermark({ content: "X", fontColor: "#ff0000" });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("rotate prop", async () => {
    wrapper = mountWatermark({ content: "X", rotate: 45 });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("gap prop", async () => {
    wrapper = mountWatermark({ content: "X", gapX: 100, gapY: 100 });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("offset prop", async () => {
    wrapper = mountWatermark({ content: "X", offsetX: 50, offsetY: 50 });
    await nextTick();
    // 生效判据在 translate 偏移量上，见 watermark-props-wiring.test.ts；
    // 这里只保留「带 offset 也能正常出图」的冒烟断言
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
    expect(wrapper.find(".yd-watermark__overlay").exists()).toBe(true);
  });

  test("zIndex prop", async () => {
    wrapper = mountWatermark({ content: "X", zIndex: 999 });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("multiple lines", async () => {
    wrapper = mountWatermark({ content: "line1 line2" });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("empty content uses i18n fallback", async () => {
    wrapper = mountWatermark({ content: "" });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("disabled hides overlay", async () => {
    wrapper = mountWatermark({ content: "X", disabled: true });
    await nextTick();
    expect(wrapper.find(".yd-watermark__overlay").exists()).toBe(false);
  });

  test("visible false hides overlay", async () => {
    wrapper = mountWatermark({ content: "X", visible: false });
    await nextTick();
    expect(wrapper.find(".yd-watermark__overlay").exists()).toBe(false);
  });

  test("default slot renders", () => {
    wrapper = mountWatermark({}, { default: "<div class='child'>content</div>" });
    expect(wrapper.find(".child").exists()).toBe(true);
  });

  test("position prop", async () => {
    wrapper = mountWatermark({ content: "X", position: "center" });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });

  test("opacity prop", async () => {
    wrapper = mountWatermark({ content: "X", opacity: 0.5 });
    await nextTick();
    expect(wrapper.find(".yd-watermark").exists()).toBe(true);
  });
});
