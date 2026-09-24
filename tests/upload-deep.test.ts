/**
 * YdUpload deep branch coverage tests.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdUpload from "../src/components/base/upload/upload.vue";

describe("YdUpload deep", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("dragover shows drop zone", async () => {
    wrapper = mount(YdUpload);
    const trigger = wrapper.find(".yd-upload__trigger");
    await trigger.trigger("dragover");
    expect(trigger.classes()).toContain("yd-upload__trigger--dragover");
  });

  test("dragleave hides drop zone", async () => {
    wrapper = mount(YdUpload);
    const trigger = wrapper.find(".yd-upload__trigger");
    await trigger.trigger("dragover");
    await trigger.trigger("dragleave");
    expect(trigger.classes()).not.toContain("yd-upload__trigger--dragover");
  });

  test("drop triggers upload via processFiles", async () => {
    wrapper = mount(YdUpload);
    const trigger = wrapper.find(".yd-upload__trigger");
    const file = new File(["data"], "dropped.png", { type: "image/png" });
    const dataTransfer = { files: [file] };
    await trigger.trigger("drop", { dataTransfer });
    expect(wrapper.emitted("update:fileList")).toBeTruthy();
  });

  test("file size limit rejects large files", async () => {
    wrapper = mount(YdUpload, { props: { maxSize: 0.001 } });
    const input = wrapper.find("input");
    const largeFile = new File(["x".repeat(10000)], "big.bin", {
      type: "application/octet-stream",
    });
    Object.defineProperty(input.element, "files", { value: [largeFile] });
    await input.trigger("change");
    expect(wrapper.emitted("exceed")).toBeTruthy();
  });

  test("accept prop filters unmatched file types", async () => {
    wrapper = mount(YdUpload, { props: { accept: "image/*" } });
    const input = wrapper.find("input");
    const textFile = new File(["text"], "notes.txt", { type: "text/plain" });
    Object.defineProperty(input.element, "files", { value: [textFile] });
    await input.trigger("change");
    expect(wrapper.emitted("exceed")).toBeTruthy();
  });

  test("accept prop accepts matching file types", async () => {
    wrapper = mount(YdUpload, { props: { accept: "image/*" } });
    const input = wrapper.find("input");
    const imgFile = new File(["img"], "photo.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [imgFile] });
    await input.trigger("change");
    expect(wrapper.emitted("update:fileList")).toBeTruthy();
  });

  test("accept prop with exact mime type match", async () => {
    wrapper = mount(YdUpload, { props: { accept: "application/pdf" } });
    const input = wrapper.find("input");
    const pdf = new File(["pdf"], "doc.pdf", { type: "application/pdf" });
    Object.defineProperty(input.element, "files", { value: [pdf] });
    await input.trigger("change");
    expect(wrapper.emitted("update:fileList")).toBeTruthy();
  });

  test("accept prop with dot-extension match", async () => {
    wrapper = mount(YdUpload, { props: { accept: ".png,.jpg" } });
    const input = wrapper.find("input");
    const jpgFile = new File(["img"], "photo.jpg", { type: "image/jpeg" });
    Object.defineProperty(input.element, "files", { value: [jpgFile] });
    await input.trigger("change");
    expect(wrapper.emitted("update:fileList")).toBeTruthy();
  });

  test("beforeUpload hook returns false cancels upload", async () => {
    const beforeUpload = vi.fn(() => false);
    wrapper = mount(YdUpload, { props: { beforeUpload } });
    const input = wrapper.find("input");
    const file = new File(["test"], "reject.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    expect(beforeUpload).toHaveBeenCalled();
    expect(wrapper.emitted("update:fileList")).toBeFalsy();
  });

  test("beforeUpload hook returns Promise resolving false", async () => {
    const beforeUpload = vi.fn(() => Promise.resolve(false));
    wrapper = mount(YdUpload, { props: { beforeUpload } });
    const input = wrapper.find("input");
    const file = new File(["test"], "async-reject.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    await nextTick();
    expect(beforeUpload).toHaveBeenCalled();
    expect(wrapper.emitted("update:fileList")).toBeFalsy();
  });

  test("beforeUpload hook throws cancels upload", async () => {
    const beforeUpload = vi.fn(() => {
      throw new Error("rejected");
    });
    wrapper = mount(YdUpload, { props: { beforeUpload } });
    const input = wrapper.find("input");
    const file = new File(["test"], "error.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    await nextTick();
    expect(wrapper.emitted("update:fileList")).toBeFalsy();
  });

  test("onUploadSuccess via customRequest", async () => {
    const customRequest = vi.fn(() => Promise.resolve({ url: "https://example.com/file.png" }));
    wrapper = mount(YdUpload, { props: { customRequest } });
    const input = wrapper.find("input");
    const file = new File(["data"], "upload.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    await nextTick();
    await nextTick();
    await nextTick();
    expect(customRequest).toHaveBeenCalled();
    const calls = wrapper.emitted("update:fileList")!;
    expect(calls.length).toBeGreaterThanOrEqual(1);
  });

  test("onUploadError via customRequest rejection", async () => {
    const customRequest = vi.fn(() => Promise.reject(new Error("network")));
    wrapper = mount(YdUpload, { props: { customRequest } });
    const input = wrapper.find("input");
    const file = new File(["data"], "fail.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    await nextTick();
    await nextTick();
    await nextTick();
    expect(customRequest).toHaveBeenCalled();
    const calls = wrapper.emitted("update:fileList")!;
    expect(calls.length).toBeGreaterThanOrEqual(1);
  });

  test("afterUpload validation failure sets error", async () => {
    const customRequest = vi.fn(() => Promise.resolve({ url: "u" }));
    const afterUpload = vi.fn(() =>
      Promise.resolve({ success: false, message: "server rejected" }),
    );
    wrapper = mount(YdUpload, { props: { customRequest, afterUpload } });
    const input = wrapper.find("input");
    const file = new File(["data"], "v.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    await nextTick();
    await nextTick();
    expect(wrapper.emitted("validate-error")).toBeTruthy();
  });

  test("afterUpload success calls validation", async () => {
    const customRequest = vi.fn(() => Promise.resolve({ url: "req-url" }));
    const afterUpload = vi.fn(() => Promise.resolve({ success: true, url: "server-url" }));
    wrapper = mount(YdUpload, { props: { customRequest, afterUpload } });
    const input = wrapper.find("input");
    const file = new File(["data"], "ok.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    await nextTick();
    await nextTick();
    expect(customRequest).toHaveBeenCalled();
    expect(afterUpload).toHaveBeenCalled();
  });

  test("afterUpload throws triggers catch branch", async () => {
    const customRequest = vi.fn(() => Promise.resolve({ url: "u" }));
    const afterUpload = vi.fn(() => {
      throw new Error("validation crash");
    });
    wrapper = mount(YdUpload, { props: { customRequest, afterUpload } });
    const input = wrapper.find("input");
    const file = new File(["data"], "crash.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    await nextTick();
    await nextTick();
    expect(customRequest).toHaveBeenCalled();
    expect(afterUpload).toHaveBeenCalled();
  });

  test("mockUpload 显式开启后走 timer 假成功路径（R5.1）", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdUpload, { props: { mockUpload: true } });
    const input = wrapper.find("input");
    const file = new File(["data"], "timer.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    expect(wrapper.emitted("update:fileList")).toBeTruthy();
    vi.advanceTimersByTime(3500);
    await nextTick();
    vi.useRealTimers();
    const lastChange = wrapper.emitted("change")!.at(-1)![0] as { status: string };
    expect(lastChange.status).toBe("success");
  });

  test("默认无 customRequest 置 error 并告警，不再假成功（R5.1）", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.useFakeTimers();
    wrapper = mount(YdUpload);
    const input = wrapper.find("input");
    const file = new File(["data"], "no-handler.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    const lastChange = wrapper.emitted("change")!.at(-1)![0] as {
      status: string;
      errorMessage?: string;
    };
    expect(lastChange.status).toBe("error");
    expect(lastChange.errorMessage).toBeTruthy();
    expect(warnSpy).toHaveBeenCalled();
    // 不会有延时假成功：推进时间后状态仍为 error
    vi.advanceTimersByTime(5000);
    await nextTick();
    vi.useRealTimers();
    const still = wrapper.emitted("change")!.at(-1)![0] as { status: string };
    expect(still.status).toBe("error");
    warnSpy.mockRestore();
  });

  test("drop on disabled upload does nothing", async () => {
    wrapper = mount(YdUpload, { props: { disabled: true } });
    const trigger = wrapper.find(".yd-upload__trigger");
    const file = new File(["data"], "no.png", { type: "image/png" });
    await trigger.trigger("drop", { dataTransfer: { files: [file] } });
    expect(wrapper.emitted("update:fileList")).toBeFalsy();
  });

  test("maxCount emits exceed for each extra file", async () => {
    wrapper = mount(YdUpload, {
      props: {
        maxCount: 2,
        fileList: [
          { uid: "1", name: "a.png", size: 100, status: "success" },
          { uid: "2", name: "b.png", size: 100, status: "success" },
        ],
      },
    });
    const input = wrapper.find("input");
    const file = new File(["data"], "c.png", { type: "image/png" });
    Object.defineProperty(input.element, "files", { value: [file] });
    await input.trigger("change");
    expect(wrapper.emitted("exceed")).toBeTruthy();
  });

  test("getFileIcon returns specific icon for known extension", () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [
          { uid: "1", name: "video.mp4", size: 1024, status: "success" },
          { uid: "2", name: "audio.mp3", size: 1024, status: "success" },
          { uid: "3", name: "archive.zip", size: 1024, status: "success" },
          { uid: "4", name: "spreadsheet.xlsx", size: 1024, status: "success" },
          { uid: "5", name: "doc.docx", size: 1024, status: "success" },
          { uid: "6", name: "ppt.pptx", size: 1024, status: "success" },
          { uid: "7", name: "image.webp", size: 1024, status: "success" },
          { uid: "8", name: "unknown.xyz", size: 1024, status: "success" },
        ],
      },
    });
    expect(wrapper.findAll(".yd-upload__file").length).toBe(8);
  });

  test("formatSize KB branch for medium files", () => {
    wrapper = mount(YdUpload, {
      props: {
        fileList: [{ uid: "1", name: "mid.bin", size: 50000, status: "success" }],
      },
    });
    expect(wrapper.text()).toContain("48.8 KB");
  });
});
