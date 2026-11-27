/**
 * YdImage 组件测试 — 加载/错误状态、预览弹层、预览组导航。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import YdImage from "../src/components/data-display/image/image.vue";
import { IMAGE_PREVIEW_GROUP_KEY, IMAGE_PREVIEW_INDEX_KEY } from "../src/constants/injection-keys";

afterEach(() => {
  document.body.innerHTML = "";
  document.body.style.overflow = "";
});

describe("YdImage", () => {
  test("renders the image with the given src and alt", () => {
    const wrapper = mount(YdImage, { props: { src: "a.png", alt: "pic" } });
    const img = wrapper.find("img");
    expect(img.attributes("src")).toBe("a.png");
    expect(img.attributes("alt")).toBe("pic");
  });

  test("shows the loading spinner until the image loads", () => {
    const wrapper = mount(YdImage, { props: { src: "a.png" } });
    expect(wrapper.find(".yd-image__loading").exists()).toBe(true);
  });

  test("removes the loading state and emits load once loaded", async () => {
    const wrapper = mount(YdImage, { props: { src: "a.png" } });
    await wrapper.find("img").trigger("load");
    expect(wrapper.find(".yd-image__loading").exists()).toBe(false);
    expect(wrapper.emitted("load")).toBeTruthy();
  });

  test("shows the fallback and emits error on image error", async () => {
    const wrapper = mount(YdImage, { props: { src: "broken.png" } });
    await wrapper.find("img").trigger("error");
    expect(wrapper.find(".yd-image__fallback").exists()).toBe(true);
    expect(wrapper.emitted("error")).toBeTruthy();
  });

  test("clicking a valid image opens the preview and emits click", async () => {
    const wrapper = mount(YdImage, { props: { src: "a.png" } });
    await wrapper.find("img").trigger("load");
    await wrapper.find(".yd-image").trigger("click");
    expect(wrapper.emitted("click")).toBeTruthy();
    expect(document.body.querySelector(".yd-image__preview")).not.toBeNull();
    // 打开状态直接结束会泄漏全局滚动锁计数（useBodyScrollLock 是模块级 refcount），
    // 后续用例的锁断言会读到错误状态 —— 必须显式解挂
    wrapper.unmount();
  });

  test("clicking a broken image does not open the preview", async () => {
    const wrapper = mount(YdImage, { props: { src: "broken.png" } });
    await wrapper.find("img").trigger("error");
    await wrapper.find(".yd-image").trigger("click");
    expect(document.body.querySelector(".yd-image__preview")).toBeNull();
  });

  test("preview=false disables the preview overlay and opening", async () => {
    const wrapper = mount(YdImage, { props: { src: "a.png", preview: false } });
    await wrapper.find("img").trigger("load");
    expect(wrapper.find(".yd-image__preview-overlay").exists()).toBe(false);
    await wrapper.find(".yd-image").trigger("click");
    expect(document.body.querySelector(".yd-image__preview")).toBeNull();
  });

  test("closes the preview when the backdrop is clicked", async () => {
    const wrapper = mount(YdImage, { props: { src: "a.png" } });
    await wrapper.find("img").trigger("load");
    await wrapper.find(".yd-image").trigger("click");
    document.body.querySelector(".yd-image__preview")!.dispatchEvent(new MouseEvent("click"));
    await nextTick();
    expect(document.body.querySelector(".yd-image__preview")).toBeNull();
  });

  test("preview dialog declares aria-modal and locks body scroll while open", async () => {
    const wrapper = mount(YdImage, { props: { src: "a.png" } });
    await wrapper.find("img").trigger("load");
    await wrapper.find(".yd-image").trigger("click");
    const preview = document.body.querySelector(".yd-image__preview") as HTMLElement;
    expect(preview.getAttribute("role")).toBe("dialog");
    expect(preview.getAttribute("aria-modal")).toBe("true");
    expect(preview.getAttribute("aria-label")).toBeTruthy();
    expect(document.body.style.overflow).toBe("hidden");
    // Escape 关闭
    preview.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    expect(document.body.querySelector(".yd-image__preview")).toBeNull();
    expect(document.body.style.overflow).not.toBe("hidden");
  });

  test("closing the preview restores focus to the source image", async () => {
    const wrapper = mount(YdImage, { props: { src: "a.png" }, attachTo: document.body });
    await wrapper.find("img").trigger("load");
    await wrapper.find(".yd-image").trigger("click");
    const closeBtn = document.body.querySelector(".yd-image__preview-close") as HTMLButtonElement;
    expect(document.activeElement).toBe(closeBtn);
    closeBtn.click();
    await nextTick();
    expect(document.activeElement).toBe(wrapper.find("img").element);
    wrapper.unmount();
  });

  test("navigates through a preview group", async () => {
    const wrapper = mount(YdImage, {
      props: { src: "b.png" },
      global: {
        provide: {
          [IMAGE_PREVIEW_GROUP_KEY]: ref(["a.png", "b.png", "c.png"]),
          [IMAGE_PREVIEW_INDEX_KEY]: ref(0),
        },
      },
    });
    await wrapper.find("img").trigger("load");
    await wrapper.find(".yd-image").trigger("click");
    const body = document.body;
    expect(body.querySelector(".yd-image__preview-counter")!.textContent).toContain("2");
    (body.querySelector(".yd-image__preview-nav--next") as HTMLElement).click();
    await nextTick();
    expect(body.querySelector(".yd-image__preview-img")!.getAttribute("src")).toBe("c.png");
    expect(body.querySelector(".yd-image__preview-counter")!.textContent).toContain("3");
    (body.querySelector(".yd-image__preview-nav--prev") as HTMLElement).click();
    await nextTick();
    expect(body.querySelector(".yd-image__preview-img")!.getAttribute("src")).toBe("b.png");
  });

  test("applies fit, rounded and preview classes", () => {
    const wrapper = mount(YdImage, { props: { src: "a.png", fit: "contain", rounded: true } });
    expect(wrapper.find(".yd-image--fit-contain").exists()).toBe(true);
    expect(wrapper.find(".yd-image--rounded").exists()).toBe(true);
    expect(wrapper.find(".yd-image--preview").exists()).toBe(true);
  });

  test("converts numeric width and height to pixels", () => {
    const wrapper = mount(YdImage, {
      props: { src: "a.png", width: 100, height: 50, fit: "contain" },
    });
    const style = wrapper.find("img").attributes("style");
    expect(style).toContain("width: 100px");
    expect(style).toContain("height: 50px");
    expect(style).toContain("object-fit: contain");
  });
});

describe("YdImage — 预览大图的 alt（第一百九十一轮）", () => {
  // 缩略图一直有 :alt="alt"，预览层却漏了 —— 读屏在预览态只听得到 URL 文件名。
  const openPreview = async (props: Record<string, unknown> = {}) => {
    const wrapper = mount(YdImage, { props: { src: "a.png", ...props } });
    await wrapper.find("img").trigger("load");
    await wrapper.find(".yd-image").trigger("click");
    await nextTick();
    const img = document.body.querySelector(".yd-image__preview-img");
    return { wrapper, img };
  };

  test("非组模式：预览大图沿用自身的 alt", async () => {
    const { wrapper, img } = await openPreview({ alt: "示例图片" });
    expect(img).not.toBeNull();
    expect(img!.getAttribute("alt")).toBe("示例图片");
    wrapper.unmount();
    document.body.innerHTML = "";
  });

  test("alt 为空时渲染空串而非缺属性（读屏跳过，不朗读文件名）", async () => {
    const { wrapper, img } = await openPreview();
    expect(img!.hasAttribute("alt")).toBe(true);
    expect(img!.getAttribute("alt")).toBe("");
    wrapper.unmount();
    document.body.innerHTML = "";
  });

  test("组模式滑到别的图：不套用当前缩略图的 alt", async () => {
    const wrapper = mount(YdImage, {
      props: { src: "b.png", alt: "第二张" },
      global: {
        provide: {
          [IMAGE_PREVIEW_GROUP_KEY]: ref(["a.png", "b.png", "c.png"]),
          [IMAGE_PREVIEW_INDEX_KEY]: ref(0),
        },
      },
    });
    await wrapper.find("img").trigger("load");
    await wrapper.find(".yd-image").trigger("click");
    await nextTick();
    const body = document.body;
    // 起始就是自身 b.png —— 沿用 "第二张"
    expect(body.querySelector(".yd-image__preview-img")!.getAttribute("alt")).toBe("第二张");
    (body.querySelector(".yd-image__preview-nav--next") as HTMLElement).click();
    await nextTick();
    const img = body.querySelector(".yd-image__preview-img")!;
    expect(img.getAttribute("src")).toBe("c.png");
    expect(img.getAttribute("alt")).toBe("");
    wrapper.unmount();
    document.body.innerHTML = "";
  });
});
