/**
 * YdUpload upload component tests.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdUpload from "../src/components/base/upload/upload.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdUpload", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders trigger area", () => {
    wrapper = mount(YdUpload);
    expect(wrapper.find(".yd-upload__trigger").exists()).toBe(true);
  });

  test("tip text renders", () => {
    wrapper = mount(YdUpload, { props: { tip: "Max 5MB" } });
    expect(wrapper.find(".yd-upload__tip").text()).toBe("Max 5MB");
  });

  test("disabled prevents click", async () => {
    wrapper = mount(YdUpload, { props: { disabled: true } });
    const trigger = wrapper.find(".yd-upload__trigger");
    expect(trigger.classes()).toContain("yd-upload__trigger--disabled");
  });

  test("file list renders existing files", () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [
          { uid: "1", name: "test.png", size: 1024, status: "success" },
          { uid: "2", name: "doc.pdf", size: 2048, status: "uploading" },
        ],
      },
    });
    expect(wrapper.text()).toContain("test.png");
    expect(wrapper.text()).toContain("doc.pdf");
  });

  test("remove button removes file", async () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [{ uid: "1", name: "test.png", size: 1024, status: "success" }],
      },
    });
    const removeBtn = wrapper.find(".yd-upload__file-remove");
    await removeBtn.trigger("click");
    expect(wrapper.emitted("update:fileList")![0][0]).toEqual([]);
    expect(wrapper.emitted("remove")).toBeTruthy();
  });

  test("success status icon", () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [{ uid: "1", name: "test.png", size: 1024, status: "success" }],
      },
    });
    expect(wrapper.find(".yd-upload__file-status--success").exists()).toBe(true);
  });

  test("error status icon", () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [
          {
            uid: "1",
            name: "test.png",
            size: 1024,
            status: "error",
            errorMessage: "Upload failed",
          },
        ],
      },
    });
    expect(wrapper.find(".yd-upload__file-status--error").exists()).toBe(true);
  });

  test("uploading status shows progress bar", () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [{ uid: "1", name: "test.png", size: 1024, status: "uploading" }],
      },
    });
    // uploading 状态现在显示进度条而非 spinner
    expect(wrapper.find(".yd-upload__file-progress-bar").exists()).toBe(true);
    expect(wrapper.find(".yd-upload__file-percent").exists()).toBe(true);
  });

  test("file size is displayed", () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [{ uid: "1", name: "test.png", size: 2048, status: "success" }],
      },
    });
    expect(wrapper.text()).toContain("2.0 KB");
  });

  test("file size displays bytes for small files", () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [{ uid: "1", name: "test.txt", size: 512, status: "success" }],
      },
    });
    expect(wrapper.text()).toContain("512 B");
  });

  test("file size displays MB for large files", () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [{ uid: "1", name: "big.zip", size: 5 * 1024 * 1024, status: "success" }],
      },
    });
    expect(wrapper.text()).toContain("5.0 MB");
  });

  test("multiple prop sets input", () => {
    wrapper = mount(YdUpload, { props: { multiple: true } });
    expect(wrapper.find("input[multiple]").exists()).toBe(true);
  });

  test("accept prop sets input", () => {
    wrapper = mount(YdUpload, { props: { accept: ".png,.jpg" } });
    expect(wrapper.find("input").attributes("accept")).toBe(".png,.jpg");
  });

  test("maxCount emits exceed", async () => {
    wrapper = mount(YdUpload, {
      props: {
        maxCount: 1,
        fileList: [{ uid: "1", name: "existing.png", size: 100, status: "success" }],
      },
    });
    const input = wrapper.find("input[type='file']");
    const file = new File(["test"], "new.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    expect(wrapper.emitted("exceed")).toBeTruthy();
  });

  test("exposed triggerBrowse", async () => {
    wrapper = mount(YdUpload);
    const clickSpy = vi.fn();
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const originalClick = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = clickSpy;
    wrapper.vm.triggerBrowse();
    HTMLInputElement.prototype.click = originalClick;
    expect(clickSpy).toHaveBeenCalled();
  });

  test("exposed clearFiles", async () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [{ uid: "1", name: "test.png", size: 1024, status: "success" }],
      },
    });
    wrapper.vm.clearFiles();
    expect(wrapper.emitted("update:fileList")![0][0]).toEqual([]);
  });

  test("beforeUpload cancel prevents upload", async () => {
    wrapper = mount(YdUpload, {
      props: {
        beforeUpload: () => false,
      },
    });
    const input = wrapper.find("input[type='file']");
    const file = new File(["test"], "test.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    expect(wrapper.emitted("update:fileList")).toBeFalsy();
  });

  test("dragover class applies on drag", async () => {
    wrapper = mount(YdUpload);
    const trigger = wrapper.find(".yd-upload__trigger");
    await trigger.trigger("dragover");
    expect(trigger.classes()).toContain("yd-upload__trigger--dragover");
  });

  test("dragleave removes class", async () => {
    wrapper = mount(YdUpload);
    const trigger = wrapper.find(".yd-upload__trigger");
    await trigger.trigger("dragover");
    await trigger.trigger("dragleave");
    expect(trigger.classes()).not.toContain("yd-upload__trigger--dragover");
  });
});
