/**
 * YdAttachmentPreview 组件测试 — 覆盖 File 对象支持、名称/类型派生、删除事件
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdAttachmentPreview from "../src/components/base/attachment-preview/attachment-preview.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdAttachmentPreview — File support", () => {
  test("derives name and size from File object", () => {
    const file = new File(["hello"], "readme.txt", { type: "text/plain" });
    const wrapper = mount(YdAttachmentPreview, { props: { file } });
    expect(wrapper.find(".yd-attachment-preview__file-name").text()).toBe("readme.txt");
    expect(wrapper.find(".yd-attachment-preview__file-size").text()).toContain("B");
  });

  test("creates object url for image file when available", () => {
    const createSpy = vi.spyOn(URL, "createObjectURL").mockImplementation(() => "blob:mock-url");
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const file = new File(["data"], "photo.png", { type: "image/png" });
    const wrapper = mount(YdAttachmentPreview, { props: { file } });
    expect(createSpy).toHaveBeenCalled();
    expect(wrapper.find(".yd-attachment-preview__image").attributes("src")).toBe("blob:mock-url");
    wrapper.unmount();
    expect(revokeSpy).toHaveBeenCalledWith("blob:mock-url");
    createSpy.mockRestore();
    revokeSpy.mockRestore();
  });

  test("revokes stale object url and rebuilds when file prop changes", async () => {
    let seq = 0;
    const urls = ["blob:url-1", "blob:url-2"];
    const createSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockImplementation(() => urls[seq++ % urls.length]!);
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const file1 = new File(["a"], "a.png", { type: "image/png" });
    const file2 = new File(["b"], "b.png", { type: "image/png" });
    const wrapper = mount(YdAttachmentPreview, { props: { file: file1 } });
    expect(wrapper.find(".yd-attachment-preview__image").attributes("src")).toBe("blob:url-1");

    await wrapper.setProps({ file: file2 });
    expect(revokeSpy).toHaveBeenCalledWith("blob:url-1");
    expect(wrapper.find(".yd-attachment-preview__image").attributes("src")).toBe("blob:url-2");
    wrapper.unmount();
    expect(revokeSpy).toHaveBeenCalledWith("blob:url-2");
    createSpy.mockRestore();
    revokeSpy.mockRestore();
  });

  test("falls back to file row when URL.createObjectURL unavailable", () => {
    const original = URL.createObjectURL.bind(URL);
    // @ts-expect-error 测试环境移除实现
    URL.createObjectURL = undefined;
    const file = new File(["data"], "photo.png", { type: "image/png" });
    const wrapper = mount(YdAttachmentPreview, { props: { file } });
    expect(wrapper.find(".yd-attachment-preview__file").exists()).toBe(true);
    URL.createObjectURL = original;
  });

  test("emits remove", async () => {
    const wrapper = mount(YdAttachmentPreview, {
      props: { name: "a.txt", fileSize: 10 },
    });
    await wrapper.find(".yd-attachment-preview__remove-btn").trigger("click");
    expect(wrapper.emitted("remove")).toBeTruthy();
  });

  test("hide remove button when removable is false", () => {
    const wrapper = mount(YdAttachmentPreview, {
      props: { name: "a.txt", removable: false },
    });
    expect(wrapper.find(".yd-attachment-preview__remove-btn").exists()).toBe(false);
  });
});

describe("YdAttachmentPreview — chip 变体（R10）", () => {
  test("chip 渲染单行胶囊并展示文件名", () => {
    const file = new File(["data"], "report.pdf", { type: "application/pdf" });
    const wrapper = mount(YdAttachmentPreview, {
      props: { file, variant: "chip" },
    });
    expect(wrapper.classes()).toContain("yd-attachment-preview--chip");
    expect(wrapper.find(".yd-attachment-preview__chip-name").text()).toBe("report.pdf");
    // chip 不复用 card 的文件行/图片容器
    expect(wrapper.find(".yd-attachment-preview__file").exists()).toBe(false);
    expect(wrapper.find(".yd-attachment-preview__image-wrapper").exists()).toBe(false);
  });

  test("chip 图片走 28px 缩略图且不渲染预览弹窗", async () => {
    const createSpy = vi.spyOn(URL, "createObjectURL").mockImplementation(() => "blob:chip-img");
    const file = new File(["data"], "pic.png", { type: "image/png" });
    const wrapper = mount(YdAttachmentPreview, {
      props: { file, variant: "chip" },
    });
    const thumb = wrapper.find(".yd-attachment-preview__chip-thumb");
    expect(thumb.exists()).toBe(true);
    expect(thumb.attributes("src")).toBe("blob:chip-img");
    // chip 不可点击预览
    await thumb.trigger("click");
    expect(document.querySelector(".yd-attachment-preview__modal")).toBeNull();
    createSpy.mockRestore();
  });

  test("chip 移除按钮派发 remove", async () => {
    const wrapper = mount(YdAttachmentPreview, {
      props: { name: "a.txt", variant: "chip" },
    });
    await wrapper.find(".yd-attachment-preview__chip-remove").trigger("click");
    expect(wrapper.emitted("remove")).toBeTruthy();
  });

  test("chip 下 removable=false 隐藏移除按钮", () => {
    const wrapper = mount(YdAttachmentPreview, {
      props: { name: "a.txt", variant: "chip", removable: false },
    });
    expect(wrapper.find(".yd-attachment-preview__chip-remove").exists()).toBe(false);
  });

  test("未传 variant 时默认 card 变体（向后兼容）", () => {
    const wrapper = mount(YdAttachmentPreview, { props: { name: "a.txt" } });
    expect(wrapper.classes()).not.toContain("yd-attachment-preview--chip");
    expect(wrapper.find(".yd-attachment-preview__file").exists()).toBe(true);
  });
});
