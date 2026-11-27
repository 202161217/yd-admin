import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h, nextTick, type VNode } from "vue";
import YdImage from "../src/components/data-display/image/image.vue";
import YdImagePreviewGroup from "../src/components/data-display/image/image-preview-group.vue";

/**
 * 组内 `src` 与 `images` 不严格相等时的预览定位。
 *
 * 索引是**组内共享**的一份状态，只有点击时才重新定位。旧实现仅在 `indexOf > -1`
 * 时写入索引，未命中就沿用上一次的值 —— 于是点第 2 张会弹出第 1 张的预览
 * （带缓存查询串 `?v=2`、`images` 运行时收缩都能触发）。
 */

const overlaySrc = () =>
  document.body.querySelector(".yd-image__preview-img")?.getAttribute("src") ?? null;
const counterText = () =>
  document.body.querySelector(".yd-image__preview-counter")?.textContent?.replace(/\s+/g, " ") ??
  null;
const navVisible = () => document.body.querySelector(".yd-image__preview-nav--next") !== null;

async function closePreview() {
  const btn = document.body.querySelector(".yd-image__preview-close") as HTMLElement | null;
  if (btn) btn.click();
  await nextTick();
}

function mountGroup(images: string[], srcs: string[]) {
  return mount(YdImagePreviewGroup, {
    props: { images },
    slots: {
      default: (): VNode[] => srcs.map((src) => h(YdImage, { src })),
    },
    attachTo: document.body,
  });
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdImage 预览组：本图不在组内", () => {
  test("src 带查询串不匹配 images 时，预览显示的是被点的那张而不是上一张", async () => {
    const wrapper = mountGroup(["/a.jpg", "/b.jpg", "/c.jpg"], ["/a.jpg", "/b.jpg?v=2"]);
    await nextTick();
    const imgs = wrapper.findAll(".yd-image");

    await imgs[0]!.trigger("click");
    await nextTick();
    expect(overlaySrc()).toBe("/a.jpg");
    await closePreview();

    // 关键断言：反例下这里会拿到 "/a.jpg"（上一张的索引被沿用）
    await imgs[1]!.trigger("click");
    await nextTick();
    expect(overlaySrc()).toBe("/b.jpg?v=2");

    wrapper.unmount();
  });

  test("本图不在组内时不显示计数器与左右切换（0 / N 是无意义信息）", async () => {
    const wrapper = mountGroup(["/a.jpg", "/b.jpg", "/c.jpg"], ["/x.jpg"]);
    await nextTick();

    await wrapper.findAll(".yd-image")[0]!.trigger("click");
    await nextTick();

    expect(overlaySrc()).toBe("/x.jpg");
    expect(navVisible()).toBe(false);
    expect(counterText()).toBeNull();

    wrapper.unmount();
  });

  test("images 运行时收缩导致索引越界时，预览回落本图而不是别的图", async () => {
    const wrapper = mountGroup(["/a.jpg", "/b.jpg", "/c.jpg"], ["/a.jpg", "/b.jpg", "/c.jpg"]);
    await nextTick();
    const imgs = wrapper.findAll(".yd-image");

    await imgs[2]!.trigger("click");
    await nextTick();
    expect(overlaySrc()).toBe("/c.jpg");
    await closePreview();

    // 索引 2 此刻越界（组只剩 1 张），点第 2 张（不在组内）必须显示它自己
    await wrapper.setProps({ images: ["/a.jpg"] });
    await nextTick();
    await imgs[1]!.trigger("click");
    await nextTick();
    expect(overlaySrc()).toBe("/b.jpg");

    wrapper.unmount();
  });

  test("正对照：组内完全匹配时仍按索引定位且可左右切换", async () => {
    const wrapper = mountGroup(["/a.jpg", "/b.jpg", "/c.jpg"], ["/a.jpg", "/b.jpg", "/c.jpg"]);
    await nextTick();
    const imgs = wrapper.findAll(".yd-image");

    await imgs[1]!.trigger("click");
    await nextTick();
    expect(overlaySrc()).toBe("/b.jpg");
    expect(counterText()).toBe("2 / 3");

    (document.body.querySelector(".yd-image__preview-nav--next") as HTMLElement).click();
    await nextTick();
    expect(overlaySrc()).toBe("/c.jpg");
    expect(counterText()).toBe("3 / 3");

    (document.body.querySelector(".yd-image__preview-nav--prev") as HTMLElement).click();
    await nextTick();
    expect(overlaySrc()).toBe("/b.jpg");

    wrapper.unmount();
  });
});
