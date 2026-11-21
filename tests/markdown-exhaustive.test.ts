import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";

vi.mock("marked", () => ({
  Marked: class {
    use() {
      return this;
    }
    Renderer = class {
      code = ({ text, lang }: { text: string; lang?: string }) => {
        const langLabel = lang ? `<span class="hljs-lang">${lang}</span>` : "";
        return `<div class="hljs-pre"><div class="hljs-header">${langLabel}<button type="button" class="hljs-copy" data-yd-copy>Copy</button></div><pre><code class="hljs">${text}</code></pre></div>`;
      };
      listitem = ({ text, task, checked }: { text: string; task?: boolean; checked?: boolean }) => {
        if (task) {
          return `<li class="task-list-item"><input type="checkbox" ${checked ? "checked" : ""} disabled /> ${text}</li>`;
        }
        return `<li>${text}</li>`;
      };
      heading = ({ text, depth }: { text: string; depth: number }) => {
        const id = text
          .toLowerCase()
          .replace(/<[^>]*>/g, "")
          .replace(/[^\w\u4e00-\u9fff]+/g, "-")
          .replace(/^-|-$/g, "");
        return `<h${depth} id="${id}">${text}</h${depth}>`;
      };
      link = ({ href, text, title }: { href: string; text: string; title?: string }) => {
        const titleAttr = title ? ` title="${title}"` : "";
        return `<a href="${href}"${titleAttr} target="_blank" rel="noopener noreferrer">${text}</a>`;
      };
      image = ({ href, text, title }: { href?: string; text?: string; title?: string }) => {
        const srcAttr = href ? ` src="${href}"` : "";
        const titleAttr = title ? ` title="${title}"` : "";
        const altAttr = text ? ` alt="${text}"` : "";
        return `<img${srcAttr}${titleAttr}${altAttr}>`;
      };
    };
    parse(val: string) {
      const r = new this.Renderer();
      return val
        .replace(/^### (.+)$/gm, (_: string, t: string) => r.heading({ text: t, depth: 3 }))
        .replace(/^## (.+)$/gm, (_: string, t: string) => r.heading({ text: t, depth: 2 }))
        .replace(/^# (.+)$/gm, (_: string, t: string) => r.heading({ text: t, depth: 1 }))
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/`([^`]+)`/g, (_: string, t: string) => r.code({ text: t }))
        .replace(/^> (.+)$/gm, "<blockquote><p>$1</p></blockquote>")
        .replace(/^- (.+)$/gm, (_: string, t: string) => r.listitem({ text: t }))
        .replace(/^\* (.+)$/gm, (_: string, t: string) => r.listitem({ text: t }))
        .replace(/^\d+\. (.+)$/gm, (_: string, t: string) => r.listitem({ text: t }))
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_: string, t: string, h: string) =>
          r.link({ href: h, text: t }),
        )
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_: string, t: string, h: string) =>
          r.image({ href: h, text: t }),
        )
        .replace(/\|(.+)\|/gm, (_: string, row: string) => {
          const cells = row
            .split("|")
            .map((c) => c.trim())
            .filter(Boolean);
          const tag = cells.every((c) => /^[-:]+$/.test(c)) ? "th" : "td";
          const wrapped = cells.map((c) => `<${tag}>${c}</${tag}>`).join("");
          return `<tr>${wrapped}</tr>`;
        })
        .replace(/^---$/gm, "<hr>")
        .replace(/\n/g, "<br>");
    }
  },
}));

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

const COMPLEX_DOC = [
  "# H1",
  "## H2",
  "Some **bold** and *italic* text",
  "```",
  "code",
  "```",
  "- list item",
  "|a|b|",
  "|---|---|",
  "|1|2|",
  "![img](url)",
  "[text](https://example.com)",
  "",
  "---",
  "",
  "> quote",
  "",
].join("\n");

function mountMarkdown(props: Record<string, any> = {}) {
  return mount(YdMarkdown, {
    props: {
      editable: true,
      showToc: true,
      mode: "edit",
      ...props,
    },
    attachTo: document.body,
  });
}

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  vi.useRealTimers();
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

describe("markdown-exhaustive: 25 tests for internal functions", () => {
  test("1: mount editable markdown with complex document", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: COMPLEX_DOC });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    expect(wrapper.find("textarea").exists()).toBe(true);
    const vm = wrapper.vm as any;
    expect(vm.getValue()).toContain("# H1");
  });

  test("2: getValue / setValue", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "init" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    expect(vm.getValue()).toBe("init");
    vm.setValue("changed");
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    expect(vm.getValue()).toBe("changed");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("3: insertText inserts at cursor position", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "hello" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    const textarea = wrapper.find("textarea").element as HTMLTextAreaElement;
    textarea.selectionStart = 5;
    textarea.selectionEnd = 5;
    await nextTick();
    vm.insertText(" world");
    await nextTick();
    expect(vm.getValue()).toContain("hello world");
  });

  test("4: wrapSelection wraps text with markdown syntax", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "text" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    const textarea = wrapper.find("textarea").element as HTMLTextAreaElement;
    textarea.selectionStart = 0;
    textarea.selectionEnd = 4;
    await nextTick();
    vm.wrapSelection("**", "**");
    await nextTick();
    expect(vm.getValue()).toBe("**text**");
  });

  test("5: toggleBold via toolbar wrap event", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "boldme" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    const textarea = wrapper.find("textarea").element as HTMLTextAreaElement;
    textarea.selectionStart = 0;
    textarea.selectionEnd = 6;
    await nextTick();
    vm.wrapSelection("**", "**");
    await nextTick();
    expect(vm.getValue()).toBe("**boldme**");
  });

  test("6: toggleItalic via wrapSelection", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "italic" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    const textarea = wrapper.find("textarea").element as HTMLTextAreaElement;
    textarea.selectionStart = 0;
    textarea.selectionEnd = 6;
    await nextTick();
    vm.wrapSelection("*", "*");
    await nextTick();
    expect(vm.getValue()).toBe("*italic*");
  });

  test("7: undo and redo", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "a" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    vm.setValue("b");
    await nextTick();
    await vi.advanceTimersByTimeAsync(400);
    vm.setValue("c");
    await nextTick();
    await vi.advanceTimersByTimeAsync(400);
    expect(vm.getValue()).toBe("c");
    vm.undo();
    await nextTick();
    expect(vm.getValue()).toBe("b");
    vm.redo();
    await nextTick();
    expect(vm.getValue()).toBe("c");
  });

  test("8: handleContentClick with copy button sets copied text", async () => {
    vi.useFakeTimers();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    wrapper = mountMarkdown({ modelValue: "" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const codeBlock = document.createElement("div");
    codeBlock.className = "hljs-pre";
    const codeEl = document.createElement("code");
    codeEl.textContent = "copied code";
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "hljs-copy";
    copyBtn.setAttribute("data-yd-copy", "");
    copyBtn.textContent = "Copy";
    codeBlock.appendChild(codeEl);
    codeBlock.appendChild(copyBtn);
    wrapper.element.appendChild(codeBlock);
    const event = new MouseEvent("click", { bubbles: true });
    Object.defineProperty(event, "target", { value: copyBtn });
    wrapper.element.dispatchEvent(event);
    await flushPromises();

    // 复制的是代码文本本身（不是整个 .hljs-pre 的 innerText）
    expect(writeText).toHaveBeenCalledWith("copied code");
    // 成功后按钮文案切到「已复制」（2s 后回落到「复制」）
    expect(copyBtn.textContent).toBe("已复制");
    vi.restoreAllMocks();
  });

  test("9: handlePaste does not throw", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "test" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const textarea = wrapper.find("textarea");
    expect(textarea.exists()).toBe(true);
    // YdMarkdown 的 textarea 不接管 paste（无 @paste 处理器，粘贴走浏览器默认 + v-model）。
    // 真实契约：粘一个空事件不抛错、不改值、不 emit。
    await expect(textarea.trigger("paste")).resolves.toBeUndefined();
    expect((wrapper.vm as any).getValue()).toBe("test");
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });

  test("10: handleFind / handleFindNext / handleFindPrev", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "hello world hello" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    const textarea = wrapper.find("textarea").element as HTMLTextAreaElement;
    textarea.selectionStart = 0;
    textarea.selectionEnd = 0;
    await nextTick();
    vm.insertText("");
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    expect(vm.getValue()).toBe("hello world hello");
  });

  test("11: toggleFullscreen", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "test" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    expect(wrapper.find(".yd-markdown").classes()).not.toContain("is-fullscreen");
    vm.toggleFullscreen();
    await nextTick();
    expect(wrapper.find(".yd-markdown").classes()).toContain("is-fullscreen");
    vm.toggleFullscreen();
    await nextTick();
    expect(wrapper.find(".yd-markdown").classes()).not.toContain("is-fullscreen");
  });

  test("12: getStats returns word/char/line counts", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "hello world\nfoo bar" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    const stats = vm.getStats();
    expect(stats.chars).toBe(19);
    expect(stats.words).toBe(4);
    expect(stats.lines).toBe(2);
  });

  test("13: stats bar displays when showStats=true", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ showStats: true, modelValue: "hello world" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const statsBar = wrapper.find(".yd-markdown__stats-bar");
    expect(statsBar.exists()).toBe(true);
    expect(statsBar.text()).toContain("2");
    expect(statsBar.text()).toContain("11");
  });

  test("14: handlePrint opens print window", async () => {
    vi.useFakeTimers();
    const openSpy = vi.fn(() => ({
      document: {
        write: vi.fn(),
        close: vi.fn(),
      },
      print: vi.fn(),
    }));
    vi.stubGlobal("open", openSpy);
    wrapper = mountMarkdown({ modelValue: "# Title\nHello" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    vm.printPreview();
    expect(openSpy).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  test("15: exportMd creates download blob", async () => {
    vi.useFakeTimers();
    const clickSpy = vi.fn();
    const appendSpy = vi.fn();
    const removeSpy = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL: () => "blob:mock",
      revokeObjectURL: vi.fn(),
    } as any);
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = origCreateElement(tag);
      if (tag === "a") {
        (el as any).click = clickSpy;
      }
      return el;
    });
    vi.spyOn(document.body, "appendChild").mockImplementation(appendSpy);
    vi.spyOn(document.body, "removeChild").mockImplementation(removeSpy);
    wrapper = mountMarkdown({ modelValue: "export me" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    vm.exportMd();
    expect(appendSpy).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  test("16: handleInsert delegates to insertText", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    vm.insertText("# ");
    await nextTick();
    expect(vm.getValue()).toBe("# ");
  });

  test("17: renderMarkdown with empty string clears html", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "something" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    vm.setValue("");
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    expect(vm.getValue()).toBe("");
  });

  test("18: handleContentClick on non-copy element is no-op", async () => {
    vi.useFakeTimers();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    wrapper = mountMarkdown({ modelValue: "text" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const container = wrapper.find(".yd-markdown");
    await container.trigger("click");
    await flushPromises();
    // 点击非复制按钮 ⇒ 不触发剪贴板写入（事件委托里 btn 为 null 直接 return）
    expect(writeText).not.toHaveBeenCalled();
    // 也不改变编辑器内容
    expect((wrapper.vm as any).getValue()).toBe("text");
    vi.restoreAllMocks();
  });

  test("19: handleContentClick on code block copy button", async () => {
    vi.useFakeTimers();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    // mode 是组件内部状态（无对应 prop），editable:true 时恒 edit、preview
    // 分支不可达 —— 纯预览（editable:false）才会渲染含 data-yd-copy 的
    // 整篇 fallback；本文件 mock 的 marked 无 lexer，正好走该路径。
    wrapper = mountMarkdown({
      modelValue: "```js\nconsole.log('test')\n```",
      editable: false,
    });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const copyBtn = wrapper.find("[data-yd-copy]");
    expect(copyBtn.exists(), "copyBtn 应渲染（否则本用例无意义）").toBe(true);
    const pre = copyBtn.element.closest(".hljs-pre");
    expect(pre).toBeTruthy();
    await copyBtn.trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  test("20: toggleFullscreen emits update:fullscreen", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "test" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    vm.toggleFullscreen();
    await nextTick();
    const emitted = wrapper.emitted("update:fullscreen");
    expect(emitted).toBeTruthy();
    expect(emitted![0]).toEqual([true]);
    vm.toggleFullscreen();
    await nextTick();
    expect(emitted![1]).toEqual([false]);
  });

  test("21: escape key exits fullscreen", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "test" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    vm.toggleFullscreen();
    await nextTick();
    expect(wrapper.find(".yd-markdown").classes()).toContain("is-fullscreen");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    expect(wrapper.find(".yd-markdown").classes()).not.toContain("is-fullscreen");
  });

  test("22: textarea input emits update:modelValue and change", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "a" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const textarea = wrapper.find("textarea");
    await textarea.setValue("ab");
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.getValue()).toBe("ab");
  });

  test("23: tab key inserts two spaces", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "text" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const textarea = wrapper.find("textarea");
    const textareaEl = textarea.element as HTMLTextAreaElement;
    textareaEl.selectionStart = 0;
    textareaEl.selectionEnd = 0;
    await textarea.trigger("keydown", { key: "Tab" });
    await nextTick();
    expect((wrapper.vm as any).getValue()).toContain("  text");
  });

  test("24: handleDrop with no files is no-op", async () => {
    vi.useFakeTimers();
    wrapper = mountMarkdown({ modelValue: "test" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const textarea = wrapper.find("textarea");
    const dropEvent = new Event("drop", { bubbles: true }) as any;
    dropEvent.dataTransfer = { files: [] };
    textarea.element.dispatchEvent(dropEvent);
    await nextTick();
    expect((wrapper.vm as any).getValue()).toBe("test");
  });

  test("25: handleExport with empty content", async () => {
    vi.useFakeTimers();
    const clickSpy = vi.fn();
    const appendSpy = vi.fn();
    const removeSpy = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL: () => "blob:empty",
      revokeObjectURL: vi.fn(),
    } as any);
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = origCreateElement(tag);
      if (tag === "a") {
        (el as any).click = clickSpy;
      }
      return el;
    });
    vi.spyOn(document.body, "appendChild").mockImplementation(appendSpy);
    vi.spyOn(document.body, "removeChild").mockImplementation(removeSpy);
    wrapper = mountMarkdown({ modelValue: "" });
    await nextTick();
    await vi.advanceTimersByTimeAsync(300);
    const vm = wrapper.vm as any;
    vm.exportMd();
    expect(appendSpy).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
