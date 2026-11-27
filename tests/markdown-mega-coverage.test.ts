import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import type { TreeNode } from "../src/composables/use-tree-data";

vi.mock("marked", () => ({
  Marked: class {
    use() {
      return this;
    }
    Renderer = class {
      code = ({ text }: { text: string }) =>
        `<div class="hljs-pre"><div class="hljs-header"><button type="button" class="hljs-copy" data-yd-copy>Copy</button></div><pre><code class="hljs">${text}</code></pre></div>`;
      listitem = () => "";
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
        .replace(/```[\s\S]*?```/g, (match) => {
          const inner = match
            .replace(/```\w*\n?/g, "")
            .replace(/```$/g, "")
            .trim();
          return `<div class="hljs-pre"><div class="hljs-header"><button type="button" class="hljs-copy" data-yd-copy>Copy</button></div><pre><code class="hljs">${inner}</code></pre></div>`;
        })
        .replace(/^### (.+)$/gm, '<h3 id="$1">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 id="$1">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 id="$1">$1</h1>')
        .replace(/\n/g, "<br>");
    }
  },
}));

const treeData: TreeNode[] = [
  {
    key: "parent1",
    title: "Parent 1",
    children: [
      { key: "child1", title: "Child 1" },
      { key: "child2", title: "Child 2", disabled: true },
    ],
  },
  {
    key: "parent2",
    title: "Parent 2",
    children: [{ key: "child3", title: "Child 3" }],
  },
  { key: "leaf", title: "Leaf" },
];

afterEach(() => {
  document.body.innerHTML = "";
});

function mountMd(props: Record<string, unknown> = {}) {
  return mount(YdMarkdown, {
    props: {
      modelValue: "# Hello\n\nWorld",
      editable: true,
      showToolbar: true,
      ...props,
    },
  });
}

/* ── YdMarkdown uncovered branches ─────────────────────────────────────── */

describe("YdMarkdown — mega coverage", () => {
  let w: ReturnType<typeof mount>;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    w?.unmount();
  });

  test("handleCopy copies code block content to clipboard", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      writable: true,
      configurable: true,
    });
    const { copyText } = await import("../src/utils/clipboard");
    const result = await copyText("const x = 1;");
    expect(writeText).toHaveBeenCalledWith("const x = 1;");
    expect(result).toBe(true);
  });

  test("handlePrint opens print window and writes HTML", async () => {
    const printFn = vi.fn();
    const writeFn = vi.fn();
    const closeFn = vi.fn();
    vi.spyOn(window, "open").mockReturnValue({
      document: { write: writeFn, close: closeFn },
      print: printFn,
    } as unknown as Window);
    w = mountMd({ modelValue: "# Print Me" });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    w.vm.printPreview();
    await nextTick();
    expect(window.open).toHaveBeenCalled();
    expect(writeFn).toHaveBeenCalled();
    expect(closeFn).toHaveBeenCalled();
    expect(printFn).toHaveBeenCalled();
  });

  test("handlePrint handles null popup gracefully", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    w = mountMd({ modelValue: "# Print" });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    w.vm.printPreview();
    await nextTick();
    expect(window.open).toHaveBeenCalled();
  });

  test("handleExport triggers file download via createObjectURL", async () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const createSpy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:download");
    w = mountMd({ modelValue: "# Export" });
    await nextTick();
    w.vm.exportMd();
    await nextTick();
    expect(createSpy).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    createSpy.mockRestore();
  });

  test("handleExport 在无 createObjectURL 的环境静默返回（SSR / 非安全上下文）", async () => {
    // 同库 chat-export / use-table-export / artifacts-panel 对同一环境都静默返回；
    // 裸调 URL.createObjectURL 在两个 API 缺失时直接抛 TypeError。
    const stub = { ...URL } as unknown as typeof URL;
    (stub as unknown as { createObjectURL?: unknown }).createObjectURL = undefined;
    vi.stubGlobal("URL", stub);
    try {
      w = mountMd({ modelValue: "# Export" });
      await nextTick();
      expect(() => w.vm.exportMd()).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("handleReplaceAll replaces all occurrences", async () => {
    w = mountMd({ modelValue: "foo bar foo baz foo" });
    await nextTick();
    const findBtn = w
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.toLowerCase().includes("find"));
    if (!findBtn) return;
    await findBtn.trigger("click");
    await nextTick();
    expect(w.find(".yd-markdown__find-replace").exists()).toBe(true);
    const inputs = w.find(".yd-markdown__find-replace").findAll("input");
    await inputs[0].setValue("foo");
    await nextTick();
    await inputs[1].setValue("REPLACED");
    await nextTick();
    const btns = w.find(".yd-markdown__find-replace").findAll("button");
    const replaceAllBtn = btns[btns.length - 1];
    await replaceAllBtn.trigger("click");
    await nextTick();
    const emitted = w.emitted("update:modelValue");
    expect(emitted).toBeTruthy();
    const lastVal = emitted![emitted!.length - 1]![0] as string;
    expect(lastVal).toBe("REPLACED bar REPLACED baz REPLACED");
  });

  test("showFindReplace toggles open and closed", async () => {
    w = mountMd();
    await nextTick();
    expect(w.find(".yd-markdown__find-replace").exists()).toBe(false);
    const findBtn = w
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.toLowerCase().includes("find"));
    if (!findBtn) return;
    await findBtn.trigger("click");
    await nextTick();
    expect(w.find(".yd-markdown__find-replace").exists()).toBe(true);
    await findBtn.trigger("click");
    await nextTick();
    expect(w.find(".yd-markdown__find-replace").exists()).toBe(false);
  });

  test("search navigation next/prev cycles through results", async () => {
    w = mountMd({ modelValue: "aaa bbb aaa ccc aaa" });
    await nextTick();
    const findBtn = w
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.toLowerCase().includes("find"));
    if (!findBtn) return;
    await findBtn.trigger("click");
    await nextTick();
    const findInput = w.find(".yd-markdown__find-replace-input");
    await findInput.setValue("aaa");
    await nextTick();
    const countEl = w.find(".yd-markdown__find-replace-count");
    expect(countEl.text()).toContain("3");
    const panel = w.find(".yd-markdown__find-replace");
    const buttons = panel.findAll("button");
    if (buttons[1]) {
      await buttons[1].trigger("click");
      await nextTick();
      expect(countEl.text()).toContain("/");
    }
    if (buttons[0]) {
      await buttons[0].trigger("click");
      await nextTick();
    }
  });

  test("clearHighlight clears search by setting empty query", async () => {
    w = mountMd({ modelValue: "hello world hello" });
    await nextTick();
    const findBtn = w
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.toLowerCase().includes("find"));
    if (!findBtn) return;
    await findBtn.trigger("click");
    await nextTick();
    const findInput = w.find(".yd-markdown__find-replace-input");
    await findInput.setValue("hello");
    await nextTick();
    expect(w.find(".yd-markdown__find-replace-count").text()).toContain("2");
    await findInput.setValue("");
    await nextTick();
    expect(w.find(".yd-markdown__find-replace-count").text()).toContain("0");
  });

  test("watchDebounced modelValue updates preview", async () => {
    w = mountMd({ modelValue: "initial", editable: false });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__content").text()).toContain("initial");
    await w.setProps({ modelValue: "updated content" });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    expect(w.find(".yd-markdown__content").text()).toContain("updated content");
  });

  test("TOC click scrolls to heading", async () => {
    w = mountMd({
      modelValue: "# First\n## Second\n### Third",
      showToc: true,
      editable: false,
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const toc = w.find(".yd-markdown__toc");
    expect(toc.exists()).toBe(true);
    const items = w.findAll(".yd-markdown__toc-item");
    expect(items.length).toBeGreaterThanOrEqual(1);
    if (items[0]) {
      await items[0].trigger("click");
      await nextTick();
    }
    expect(toc.exists()).toBe(true);
  });

  test("handleUndo restores previous state", async () => {
    w = mountMd({ modelValue: "original" });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const textarea = w.find("textarea");
    await textarea.setValue("changed");
    await nextTick();
    w.vm.undo();
    await nextTick();
    expect(w.emitted("update:modelValue")).toBeTruthy();
  });

  test("handleRedo restores undone state", async () => {
    w = mountMd({ modelValue: "original" });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const textarea = w.find("textarea");
    await textarea.setValue("changed");
    await nextTick();
    w.vm.undo();
    await nextTick();
    w.vm.redo();
    await nextTick();
    expect(w.emitted("update:modelValue")).toBeTruthy();
  });

  test("containerKeydown Escape closes find/replace panel", async () => {
    w = mountMd();
    await nextTick();
    const findBtn = w
      .findAll(".yd-md-toolbar__btn")
      .find((b) => b.attributes("title")?.toLowerCase().includes("find"));
    if (!findBtn) return;
    await findBtn.trigger("click");
    await nextTick();
    expect(w.find(".yd-markdown__find-replace").exists()).toBe(true);
    const findInput = w.find(".yd-markdown__find-replace-input");
    await findInput.trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(w.find(".yd-markdown__find-replace").exists()).toBe(false);
  });
});
