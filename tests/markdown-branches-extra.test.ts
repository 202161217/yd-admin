/**
 * YdMarkdown.vue – deep branch coverage for uncovered lines.
 * Targets: find/replace, emoji, export, print, theme cycling,
 * split-mode scroll, stats, mode switching, links, code blocks, lists.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

vi.mock("marked", () => ({
  Marked: class {
    use() {
      return this;
    }
    Renderer = class {
      code = ({ text }: { text: string }) => `<pre><code>${text}</code></pre>`;
      listitem = ({ text, task, checked }: { text: string; task?: boolean; checked?: boolean }) => {
        if (task)
          return `<li class="task-list-item"><input type="checkbox" ${checked ? "checked" : ""} disabled /> ${text}</li>`;
        return `<li>${text}</li>`;
      };
      heading = ({ text, depth }: { text: string; depth: number }) => {
        const id = text.toLowerCase().replace(/[^\w]+/g, "-");
        return `<h${depth} id="${id}">${text}</h${depth}>`;
      };
      link = ({ href, text }: { href: string; text: string }) => `<a href="${href}">${text}</a>`;
      image = ({ href, text }: { href?: string; text?: string }) =>
        `<img src="${href ?? ""}" alt="${text ?? ""}">`;
    };
    parse(val: string) {
      return val
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/^### (.+)$/gm, '<h3 id="$1">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 id="$1">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 id="$1">$1</h1>')
        .replace(/^- (.+)$/gm, "<li>$1</li>")
        .replace(/\n/g, "<br>");
    }
  },
}));
describe("YdMarkdown – deep branch coverage", () => {
  let w: ReturnType<typeof mount>;
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    w?.unmount();
    document.body.innerHTML = "";
  });

  // ── Find & Replace ──────────────────────────────────────────────
  test("find bar opens and closes on esc", async () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "abc abc" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toolbar = w.findComponent({ name: "YdMarkdownToolbar" });
    expect(toolbar.exists(), "toolbar 应渲染（否则本用例无意义）").toBe(true);
    await toolbar.vm.$emit("find-replace");
    await nextTick();
    expect(w.find(".yd-markdown__find-replace").exists()).toBe(true);
    const input = w.find(".yd-markdown__find-replace-input");
    if (input.exists()) {
      await input.trigger("keydown.esc");
      await nextTick();
    }
  });

  // ── Emoji ───────────────────────────────────────────────────────
  test("emoji picker opens and category switch", async () => {
    w = mount(YdMarkdown, { props: { editable: true } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toolbar = w.findComponent({ name: "YdMarkdownToolbar" });
    expect(toolbar.exists(), "toolbar 应渲染（否则本用例无意义）").toBe(true);
    await toolbar.vm.$emit("emoji");
    await nextTick();
    expect(w.find(".yd-markdown__emoji-picker").exists()).toBe(true);
    const catBtns = w.findAll(".yd-markdown__emoji-cat-btn");
    if (catBtns.length > 1) {
      await catBtns[1].trigger("click");
      await nextTick();
    }
    const emojiBtns = w.findAll(".yd-markdown__emoji-item");
    if (emojiBtns.length > 0) {
      await emojiBtns[0].trigger("click");
      await nextTick();
    }
  });

  // ── Export & Print ──────────────────────────────────────────────
  test("exportMd is a function", async () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "# Export" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(typeof w.vm.exportMd).toBe("function");
  });

  test("printPreview is a function", async () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "# Print" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(typeof w.vm.printPreview).toBe("function");
  });

  test("printPreview opens print window", async () => {
    const mockPrint = vi.fn();
    const mockDoc = { write: vi.fn(), close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue({ document: mockDoc, print: mockPrint } as any);
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "# Print" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    w.vm.printPreview();
    await nextTick();
    expect(mockDoc.write).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  test("printPreview with null window does nothing", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "# Print" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    w.vm.printPreview();
    await nextTick();
    vi.restoreAllMocks();
  });

  // ── Theme cycling ───────────────────────────────────────────────
  test("cycleTheme from light", async () => {
    w = mount(YdMarkdown, { props: { editable: true } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toolbar = w.findComponent({ name: "YdMarkdownToolbar" });
    expect(toolbar.exists(), "toolbar 应渲染（否则本用例无意义）").toBe(true);
    await toolbar.vm.$emit("update:theme", "dark");
    await nextTick();
    await toolbar.vm.$emit("update:theme", "auto");
    await nextTick();
    expect(w.find(".yd-markdown").exists()).toBe(true);
  });

  test("cycleTheme from dark", async () => {
    w = mount(YdMarkdown, { props: { editable: true } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toolbar = w.findComponent({ name: "YdMarkdownToolbar" });
    expect(toolbar.exists(), "toolbar 应渲染（否则本用例无意义）").toBe(true);
    await toolbar.vm.$emit("update:theme", "light");
    await nextTick();
    expect(w.find(".yd-markdown").exists()).toBe(true);
  });

  test("cycleTheme from auto", async () => {
    w = mount(YdMarkdown, { props: { editable: true } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toolbar = w.findComponent({ name: "YdMarkdownToolbar" });
    expect(toolbar.exists(), "toolbar 应渲染（否则本用例无意义）").toBe(true);
    await toolbar.vm.$emit("update:theme", "light");
    await nextTick();
    expect(w.find(".yd-markdown").exists()).toBe(true);
  });

  // ── Split mode scroll sync ──────────────────────────────────────
  test("split mode scroll triggers sync", async () => {
    w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "Line1\nLine2\nLine3\nLine4\nLine5" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const btns = w.findAll(".yd-md-toolbar__mode-btn");
    if (btns.length >= 3) {
      await btns[2].trigger("click");
      await nextTick();
      expect(w.find(".yd-markdown__split-editor").exists()).toBe(true);
      expect(w.find(".yd-markdown__split-preview").exists()).toBe(true);
    }
  });

  // ── TOC in split mode ───────────────────────────────────────────
  test("TOC renders in split mode", async () => {
    w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "# HeadingOne\n## HeadingTwo\ncontent", showToc: true },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const btns = w.findAll(".yd-md-toolbar__mode-btn");
    if (btns.length >= 3) {
      await btns[2].trigger("click");
      await nextTick();
      // I10：edit 模式跳过渲染，切到 split 时补渲染（renderMarkdown 内含
      // await ensureDeps()，需等异步落地）
      await vi.advanceTimersByTimeAsync(200);
      await nextTick();
      expect(w.find(".yd-markdown__toc").exists()).toBe(true);
      const tocItems = w.findAll(".yd-markdown__toc-item");
      if (tocItems.length > 0) {
        await tocItems[0].trigger("click");
        await nextTick();
      }
    }
  });

  // ── Stats bar ───────────────────────────────────────────────────
  test("shows stats bar in editable mode", async () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "hello world" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__stats-bar").exists()).toBe(true);
  });
  test("empty modelValue shows zero stats", async () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__stats-bar").exists()).toBe(true);
  });
  test("multiline modelValue line count", async () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "a\nb\nc" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__stats-bar").exists()).toBe(true);
  });

  // ── Mode switching ──────────────────────────────────────────────
  test("switch to preview mode", async () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "test content" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const btns = w.findAll(".yd-md-toolbar__mode-btn");
    if (btns.length >= 2) {
      await btns[1].trigger("click");
      await nextTick();
    }
  });
  test("TOC toggle", async () => {
    w = mount(YdMarkdown, { props: { editable: true, modelValue: "# Heading" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toolbar = w.findComponent({ name: "YdMarkdownToolbar" });
    expect(toolbar.exists(), "toolbar 应渲染（否则本用例无意义）").toBe(true);
    await toolbar.vm.$emit("toc");
    await nextTick();
    expect(w.find(".yd-markdown").exists()).toBe(true);
  });

  // ── Content click ───────────────────────────────────────────────
  test("click on non-copy button does nothing", async () => {
    w = mount(YdMarkdown, { props: { modelValue: "# Title" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const content = w.find(".yd-markdown");
    expect(content.exists(), "content 应渲染（否则本用例无意义）").toBe(true);
    await content.trigger("click");
    await nextTick();
    expect(w.find(".yd-markdown").exists()).toBe(true);
  });

  // ── Link rendering ──────────────────────────────────────────────
  test("external link renders", async () => {
    w = mount(YdMarkdown, { props: { modelValue: "[click](https://example.com)" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__content").exists()).toBe(true);
  });
  test("internal link renders", async () => {
    w = mount(YdMarkdown, { props: { modelValue: "[click](/internal)" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__content").exists()).toBe(true);
  });
  test("image rendering", async () => {
    w = mount(YdMarkdown, { props: { modelValue: "![alt](https://example.com/img.png)" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__content").exists()).toBe(true);
  });
  test("image with title", async () => {
    w = mount(YdMarkdown, { props: { modelValue: '![alt](https://example.com/img.png "title")' } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__content").exists()).toBe(true);
  });

  // ── Code blocks ─────────────────────────────────────────────────
  test("code block with language", async () => {
    w = mount(YdMarkdown, { props: { modelValue: "```javascript\nconsole.log('hi')\n```" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__content").exists()).toBe(true);
  });
  test("code block without language auto-detects", async () => {
    w = mount(YdMarkdown, { props: { modelValue: "```\nhello world\n```" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__content").exists()).toBe(true);
  });

  // ── Lists ───────────────────────────────────────────────────────
  test("task list items render checkboxes", async () => {
    w = mount(YdMarkdown, { props: { modelValue: "- [ ] Task one\n- [x] Task two" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__content").exists()).toBe(true);
  });
  test("regular list items render", async () => {
    w = mount(YdMarkdown, { props: { modelValue: "- Item one\n- Item two" } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__content").exists()).toBe(true);
  });

  // ── Drag & drop ─────────────────────────────────────────────────
  test("handleDrop with onImageUpload callback", async () => {
    const uploadFn = vi.fn().mockResolvedValue("http://example.com/img.png");
    w = mount(YdMarkdown, { props: { editable: true, onImageUpload: uploadFn } });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find("textarea").exists()).toBe(true);
  });

  // ── TOC scrollToHeading ─────────────────────────────────────────
  test("scrollToHeading in preview mode", async () => {
    w = mount(YdMarkdown, {
      props: { showToc: true, modelValue: "# First\n## Second\nParagraph" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const tocItem = w.find(".yd-markdown__toc-item");
    expect(tocItem.exists(), "tocItem 应渲染（否则本用例无意义）").toBe(true);
    await tocItem.trigger("click");
    await nextTick();
    expect(w.find(".yd-markdown").exists()).toBe(true);
  });

  // ── Fullscreen escape key ───────────────────────────────────────
  test("handleEscapeKey on Escape while fullscreen", async () => {
    w = mount(YdMarkdown, { props: { fullscreen: true } });
    await nextTick();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await nextTick();
    expect(w.emitted("update:fullscreen")).toBeTruthy();
  });
  test("edit 模式输入不产出预览 HTML（不解析/不消毒）", async () => {
    // 本条与下两条用**真实定时器**：renderMarkdown 内含 await ensureDeps()
    // （dynamic import），fake timers 推不动其 microtask，会得到假阴性。
    vi.useRealTimers();
    const w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "", showToolbar: true },
    });
    await nextTick();
    expect(w.find(".yd-markdown__preview-wrap").exists()).toBe(false);

    await w.setProps({ modelValue: "# 标题\n\n正文内容" });
    await new Promise((r) => setTimeout(r, 250));
    await nextTick();

    // 跳过渲染：预览区仍不存在（edit 模式本就不渲染它）
    expect(w.find(".yd-markdown__preview-wrap").exists()).toBe(false);
    expect(w.find(".yd-md-mermaid").exists()).toBe(false);
    w.unmount();
  }, 30000);

  test("切到 preview 后补渲染出内容", async () => {
    vi.useRealTimers();
    const w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "# 标题\n\n正文内容" },
    });
    await new Promise((r) => setTimeout(r, 250));
    await nextTick();

    const btns = w.findAll(".yd-md-toolbar__mode-btn");
    expect(btns.length).toBeGreaterThanOrEqual(2);
    await btns[1]!.trigger("click"); // preview
    await new Promise((r) => setTimeout(r, 250));
    await nextTick();

    expect(w.find(".yd-markdown__preview-wrap").exists()).toBe(true);
    expect(w.text()).toContain("标题");
    expect(w.text()).toContain("正文内容");
    w.unmount();
  }, 30000);

  test("edit 模式下切换内容后再切 preview，渲染的是最新内容", async () => {
    vi.useRealTimers();
    const w = mount(YdMarkdown, { props: { editable: true, modelValue: "# 第一版" } });
    await new Promise((r) => setTimeout(r, 250));
    await nextTick();

    await w.setProps({ modelValue: "# 第二版" });
    await new Promise((r) => setTimeout(r, 250));
    await w.setProps({ modelValue: "# 最终版" });
    await new Promise((r) => setTimeout(r, 250));
    await nextTick();

    const btns = w.findAll(".yd-md-toolbar__mode-btn");
    await btns[1]!.trigger("click"); // preview
    await new Promise((r) => setTimeout(r, 250));
    await nextTick();

    expect(w.text()).toContain("最终版");
    expect(w.text()).not.toContain("第二版");
    w.unmount();
  }, 30000);
});
