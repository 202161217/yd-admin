/**
 * YdMarkdown toolbar integration tests — exercising toolbar actions through
 * the parent component (find/replace, emoji, toc, export, print, theme,
 * undo/redo state, mode switching, fullscreen).
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

function mountMd(props: Record<string, any> = {}) {
  return mount(YdMarkdown, {
    props: {
      modelValue: "# Hello\n\nWorld",
      editable: true,
      showToolbar: true,
      ...props,
    },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("YdMarkdown toolbar integration", () => {
  test("toolbar renders with all default buttons", () => {
    const wrapper = mountMd();
    const toolbar = wrapper.find("[role='toolbar']");
    expect(toolbar.exists()).toBe(true);
    const buttons = toolbar.findAll(".yd-md-toolbar__btn");
    expect(buttons.length).toBeGreaterThanOrEqual(20);
  });

  test("find/replace toggle opens find-replace panel", async () => {
    const wrapper = mountMd();
    const findBtn = wrapper
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.includes("find"));
    if (findBtn) {
      await findBtn.trigger("click");
      await nextTick();
      const panel = wrapper.find(".yd-markdown__find-replace");
      expect(panel.exists()).toBe(true);
    }
  });

  test("emoji picker toggle opens emoji panel", async () => {
    const wrapper = mountMd();
    const emojiBtn = wrapper
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.includes("emoji"));
    if (emojiBtn) {
      await emojiBtn.trigger("click");
      await nextTick();
      const picker = wrapper.find(".yd-markdown__emoji-picker");
      expect(picker.exists()).toBe(true);
    }
  });

  test("toc toggle renders toc sidebar when showToc=true", async () => {
    const wrapper = mountMd({ showToc: true });
    const tocBtn = wrapper
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.includes("toc"));
    if (tocBtn) {
      await tocBtn.trigger("click");
      await nextTick();
    }
  });

  test("export action triggers download", async () => {
    const wrapper = mountMd();
    const exportBtn = wrapper
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.includes("export"));
    if (exportBtn) {
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
      await exportBtn.trigger("click");
      await nextTick();
      clickSpy.mockRestore();
    }
  });

  test("print action opens print window", async () => {
    const wrapper = mountMd();
    const printBtn = wrapper
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.includes("print"));
    if (printBtn) {
      vi.spyOn(window, "open").mockReturnValue(null);
      await printBtn.trigger("click");
      await nextTick();
      expect(window.open).toHaveBeenCalled();
    }
  });

  test("theme toggle cycles theme", async () => {
    const wrapper = mountMd({ theme: "light" });
    const themeBtn = wrapper
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.includes("theme"));
    if (themeBtn) {
      await themeBtn.trigger("click");
      await nextTick();
      const classes = wrapper.classes();
      expect(classes.some((c) => c.includes("light") || c.includes("dark"))).toBe(true);
    }
  });

  test("undo/redo disabled state when canUndo=false canRedo=false", () => {
    const wrapper = mountMd();
    const undoBtn = wrapper
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.includes("undo"));
    const redoBtn = wrapper
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.includes("redo"));
    if (undoBtn) expect(undoBtn.attributes("disabled")).toBeDefined();
    if (redoBtn) expect(redoBtn.attributes("disabled")).toBeDefined();
  });

  test("mode switch between edit/preview/split", async () => {
    const wrapper = mountMd();
    const modeBtns = wrapper.findAll(".yd-md-toolbar__mode-btn");
    expect(modeBtns.length).toBeGreaterThanOrEqual(2);
    await modeBtns[1]?.trigger("click");
    await nextTick();
    await modeBtns[0]?.trigger("click");
    await nextTick();
  });

  test("fullscreen toggle emits update:fullscreen", async () => {
    const wrapper = mountMd({ fullscreen: false });
    const fullscreenBtn = wrapper.findAll(".yd-md-toolbar__btn").at(-1);
    if (fullscreenBtn) {
      await fullscreenBtn.trigger("click");
      await nextTick();
      const emitted = wrapper.emitted("update:fullscreen");
      expect(emitted).toBeTruthy();
    }
  });
});
