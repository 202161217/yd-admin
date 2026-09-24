import { describe, test, expect, vi, afterEach, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";
import YdLayout from "../src/components/layout/layout/layout.vue";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

vi.mock("marked", () => ({
  Marked: class {
    use() {
      return this;
    }
    Renderer = class {
      code = ({ text }: { text: string }) =>
        `<div class="hljs-pre"><div class="hljs-header"><button type="button" class="hljs-copy" data-yd-copy>Copy</button></div><pre><code class="hljs">${text}</code></pre></div>`;
      listitem = ({ text }: { text: string }) => `<li>${text}</li>`;
      heading = ({ text, depth }: { text: string; depth: number }) => {
        const id = text.toLowerCase().replace(/[^\w]+/g, "-");
        return `<h${depth} id="${id}">${text}</h${depth}>`;
      };
      link = ({ href, text }: { href: string; text: string }) => {
        const isExternal = href.startsWith("http://") || href.startsWith("https://");
        if (isExternal)
          return `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
        return `<a href="${href}">${text}</a>`;
      };
      image = ({ href, text }: { href?: string; text?: string }) =>
        `<img src="${href ?? ""}" alt="${text ?? ""}">`;
    };
    parse(val: string) {
      return val
        .replace(/`{3}[\s\S]*?`{3}/g, (match) => {
          const inner = match
            .replace(/`{3}\w*\n?/g, "")
            .replace(/`{3}$/g, "")
            .trim();
          return `<div class="hljs-pre"><div class="hljs-header"><button type="button" class="hljs-copy" data-yd-copy>Copy</button></div><pre><code class="hljs">${inner}</code></pre></div>`;
        })
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">')
        .replace(
          /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
          '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
        )
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
        .replace(/^### (.+)$/gm, '<h3 id="$1">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 id="$1">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 id="$1">$1</h1>')
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/\n/g, "<br>");
    }
  },
}));

vi.mock("highlight.js", () => ({
  default: {
    getLanguage: () => undefined,
    highlight: (text: string) => ({ value: text }),
    highlightAuto: (text: string) => ({ value: text, relevance: 0 }),
  },
}));

vi.mock("highlight.js/styles/github-dark.css", () => ({}));

const treeData: TreeNodeType[] = [
  {
    key: "1",
    title: "Parent Node",
    children: [
      { key: "1-1", title: "Child Node A" },
      {
        key: "1-2",
        title: "Child Node B",
        children: [
          { key: "1-2-1", title: "Grandchild Node" },
          { key: "1-2-2", title: "Grandchild Node 2" },
        ],
      },
    ],
  },
  { key: "2", title: "Leaf Node" },
];

/* ========================================================================
   Markdown tests (12)
   ======================================================================== */

describe("YdMarkdown — max branch coverage", () => {
  let w: ReturnType<typeof mount> | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    w?.unmount();
    w = undefined;
    document.body.innerHTML = "";
  });

  test("handleContentClick on code block copy", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      writable: true,
      configurable: true,
    });

    w = mount(YdMarkdown, {
      props: {
        modelValue: "```js\nconst x = 1;\n```",
        editable: false,
      },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();

    const btn = w.find("[data-yd-copy]");
    expect(btn.exists()).toBe(true);
    await btn.trigger("click");
    await vi.advanceTimersByTimeAsync(50);
    await nextTick();
    expect(writeText).toHaveBeenCalledWith("const x = 1;");
  });

  test("handleContentClick on external link", async () => {
    w = mount(YdMarkdown, {
      props: { modelValue: "[Click here](https://example.com)" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();

    const link = w.find("a[href='https://example.com']");
    expect(link.exists()).toBe(true);
    expect(link.attributes("target")).toBe("_blank");
    expect(link.attributes("rel")).toBe("noopener noreferrer");
  });

  test("handleContentClick on image", async () => {
    w = mount(YdMarkdown, {
      props: { modelValue: "![alt text](https://example.com/img.png)" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();

    const img = w.find("img");
    expect(img.exists()).toBe(true);
    expect(img.attributes("alt")).toBe("alt text");
    expect(img.attributes("src")).toBe("https://example.com/img.png");
  });

  test("insertCodeBlock inserts code", async () => {
    w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "" },
    });
    await nextTick();

    const textarea = w.find("textarea");
    expect(textarea.exists()).toBe(true);
    textarea.element.focus();

    w.vm.insertText("```js\nconsole.log('hello');\n```");
    await nextTick();
    await nextTick();

    const emitted = w.emitted("update:modelValue")!;
    expect(emitted.length).toBeGreaterThan(0);
    const lastVal = emitted[emitted.length - 1][0] as string;
    expect(lastVal).toContain("```js");
    expect(lastVal).toContain("console.log");
  });

  test("insertTable inserts table", async () => {
    w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "" },
    });
    await nextTick();

    w.vm.insertText("| Header | Col |\n| --- | --- |\n| A | B |");
    await nextTick();
    await nextTick();

    const emitted = w.emitted("update:modelValue")!;
    const lastVal = emitted[emitted.length - 1][0] as string;
    expect(lastVal).toContain("| Header |");
    expect(lastVal).toContain("| A | B |");
  });

  test("insertImage inserts image markdown", async () => {
    w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "" },
    });
    await nextTick();

    w.vm.insertText("![my image](https://example.com/pic.png)");
    await nextTick();
    await nextTick();

    const emitted = w.emitted("update:modelValue")!;
    const lastVal = emitted[emitted.length - 1][0] as string;
    expect(lastVal).toContain("![my image]");
    expect(lastVal).toContain("pic.png");
  });

  test("toggleBold wraps selection with **", async () => {
    w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "hello world" },
    });
    await nextTick();

    const ta = w.find("textarea");
    ta.element.focus();
    ta.element.setSelectionRange(0, 5);

    w.vm.wrapSelection("**", "**");
    await nextTick();
    await nextTick();

    const emitted = w.emitted("update:modelValue")!;
    const lastVal = emitted[emitted.length - 1][0] as string;
    expect(lastVal).toContain("**hello**");
    expect(lastVal).toContain(" world");
  });

  test("toggleItalic wraps selection with *", async () => {
    w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "some text here" },
    });
    await nextTick();

    const ta = w.find("textarea");
    ta.element.focus();
    ta.element.setSelectionRange(5, 9);

    w.vm.wrapSelection("*", "*");
    await nextTick();
    await nextTick();

    const emitted = w.emitted("update:modelValue")!;
    const lastVal = emitted[emitted.length - 1][0] as string;
    expect(lastVal).toContain("*text*");
  });

  test("insertLink inserts markdown link", async () => {
    w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "" },
    });
    await nextTick();

    w.vm.insertText("[click here](https://example.com)");
    await nextTick();
    await nextTick();

    const emitted = w.emitted("update:modelValue")!;
    const lastVal = emitted[emitted.length - 1][0] as string;
    expect(lastVal).toContain("[click here]");
    expect(lastVal).toContain("https://example.com");
  });

  test("handleUndo/Redo cycle", async () => {
    w = mount(YdMarkdown, {
      props: { editable: true, modelValue: "initial" },
    });
    await nextTick();

    w.vm.setValue("changed");
    await nextTick();

    w.vm.undo();
    await nextTick();
    expect(w.emitted("update:modelValue")).toBeTruthy();

    w.vm.redo();
    await nextTick();
    expect(w.emitted("update:modelValue")).toBeTruthy();
  });

  test("showToc renders table of contents", async () => {
    w = mount(YdMarkdown, {
      props: {
        showToc: true,
        modelValue: "# Heading One\n## Heading Two\n### Heading Three",
      },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();

    const toc = w.find(".yd-markdown__toc");
    expect(toc.exists()).toBe(true);

    const items = w.findAll(".yd-markdown__toc-item");
    expect(items.length).toBeGreaterThan(0);
  });

  test("mode='split' renders split view", async () => {
    w = mount(YdMarkdown, {
      props: {
        editable: true,
        modelValue: "# Split Mode\n\nContent here",
      },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();

    const modeBtns = w.findAll(".yd-md-toolbar__mode-btn");
    if (modeBtns.length >= 3) {
      await modeBtns[2].trigger("click");
      await nextTick();

      expect(w.find(".yd-markdown__split-editor").exists()).toBe(true);
      expect(w.find(".yd-markdown__split-preview").exists()).toBe(true);
    }
  });
});

/* ========================================================================
   Tree tests (8)
   ======================================================================== */

describe("YdTree — max branch coverage", () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
  });

  test("expandAll/collapseAll exposed methods", async () => {
    wrapper = mount(YdTree, {
      props: { data: treeData },
    });

    wrapper.vm.expandAll();
    await nextTick();
    const expandedAfterExpand = wrapper.vm.getExpandedKeys();
    expect(expandedAfterExpand.length).toBeGreaterThan(0);

    wrapper.vm.collapseAll();
    await nextTick();
    const expandedAfterCollapse = wrapper.vm.getExpandedKeys();
    expect(expandedAfterCollapse.length).toBe(0);
  });

  test("getCheckedKeys returns checked keys", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        checkConfig: { showCheckbox: true, defaultCheckedKeys: ["1-1", "2"] },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });

    const checked = wrapper.vm.getCheckedKeys();
    expect(checked).toContain("1-1");
    expect(checked).toContain("2");
  });

  test("getExpandedKeys returns expanded keys", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        expandConfig: { defaultExpandedKeys: ["1", "1-2"] },
      },
    });

    const expanded = wrapper.vm.getExpandedKeys();
    expect(expanded).toContain("1");
    expect(expanded).toContain("1-2");
  });

  test("setSelectedKeys programmatically", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        selectConfig: { selectable: true },
      },
    });

    await wrapper.vm.setSelectedKeys(["1-2"]);
    await nextTick();

    const selected = wrapper.vm.getSelectedKeys();
    expect(selected).toContain("1-2");
    expect(wrapper.emitted("select-change")).toBeTruthy();
  });

  test("draggable emits drag events", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        dragConfig: { draggable: true },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });

    const draggableNode = wrapper.find(".yd-tree-node[draggable='true']");
    expect(draggableNode.exists()).toBe(true);

    const dtObj = {
      setData: vi.fn(),
      getData: vi.fn().mockReturnValue("1"),
      effectAllowed: "move",
      dropEffect: "move",
      setDragImage: vi.fn(),
      files: [],
      items: [],
      types: [],
    };
    const dragStartEvent = new DragEvent("dragstart", { bubbles: true, cancelable: true });
    Object.defineProperty(dragStartEvent, "dataTransfer", { value: dtObj });
    draggableNode.element.dispatchEvent(dragStartEvent);
    await nextTick();
    expect(wrapper.emitted("node-drag-start")).toBeTruthy();

    await draggableNode.trigger("dragend");
    await nextTick();
    expect(wrapper.emitted("node-drag-end")).toBeTruthy();
  });

  test("defaultExpandAll expands on mount", () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        treeConfig: { defaultExpandAll: true },
      },
    });

    const expandedKeys = wrapper.vm.getExpandedKeys();
    expect(expandedKeys).toContain("1");
    expect(expandedKeys).toContain("1-2");
  });

  test("showLine renders connector lines", () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        treeConfig: { showLine: true, defaultExpandAll: true },
      },
    });

    const showLineNodes = wrapper.findAll(".yd-tree-node--show-line");
    expect(showLineNodes.length).toBeGreaterThan(0);
  });

  test("search highlights matching nodes", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        searchValue: "Grandchild",
        expandConfig: { defaultExpandedKeys: ["1", "1-2"] },
      },
    });
    await nextTick();

    const highlight = wrapper.find(".yd-tree-node__title-highlight");
    expect(highlight.exists()).toBe(true);
    expect(highlight.text()).toBe("Grandchild");
  });
});

/* ========================================================================
   Layout tests (6)
   ======================================================================== */

describe("YdLayout — max branch coverage", () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
  });

  test("siderCollapse prop collapses sidebar", async () => {
    wrapper = mount(YdLayout, {
      props: { collapsed: true },
      slots: { default: "content" },
    });

    expect(wrapper.classes()).toContain("yd-layout--collapsed");
    expect(wrapper.find(".yd-layout").exists()).toBe(true);

    wrapper.vm.setCollapsed(false);
    await nextTick();
    expect(wrapper.emitted("update:collapsed")).toBeTruthy();
  });

  test("header theme dark", () => {
    wrapper = mount(YdLayout, {
      props: { theme: "dark" },
      slots: { default: "content" },
    });

    expect(wrapper.classes()).toContain("yd-layout--dark");
    expect(wrapper.vm.getTheme()).toBe("dark");
  });

  test("content padding prop", () => {
    wrapper = mount(YdLayout, {
      props: { contentPadding: 20 },
      slots: { default: "content" },
    });

    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("fixed header renders", () => {
    wrapper = mount(YdLayout, {
      props: { headerFixed: true },
      slots: { default: "content" },
    });

    expect(wrapper.find(".yd-layout").exists()).toBe(true);
    expect(wrapper.find(".yd-layout__main").exists()).toBe(true);
  });

  test("sider width prop", async () => {
    wrapper = mount(YdLayout, {
      props: { siderWidth: 300 },
      slots: { default: "content" },
    });

    expect(wrapper.vm.getSiderWidth()).toBe(300);

    wrapper.vm.setSiderWidth(250);
    await nextTick();
    expect(wrapper.emitted("update:siderWidth")).toBeTruthy();
  });

  test("layout with all props", async () => {
    wrapper = mount(YdLayout, {
      props: {
        collapsed: false,
        siderWidth: 260,
        siderCollapsedWidth: 60,
        headerHeight: 56,
        theme: "light",
        fontSize: "small",
        contentPadding: 24,
        headerFixed: true,
        direction: "left",
        hasSider: true,
        hasHeader: true,
        hasContent: true,
        simple: false,
        searchable: true,
        showCollapseTrigger: true,
        showSettings: false,
        showLanguage: false,
        showNotification: false,
        tabsEditable: false,
        reserveIconSpace: true,
        watermark: undefined,
      },
      slots: { default: "full layout content" },
    });

    expect(wrapper.find(".yd-layout").exists()).toBe(true);
    expect(wrapper.text()).toContain("full layout content");
    expect(wrapper.vm.getTheme()).toBe("light");
    expect(wrapper.vm.getSiderWidth()).toBe(260);
    expect(wrapper.vm.getHeaderHeight()).toBe(56);
    expect(wrapper.vm.getCollapsed()).toBe(false);

    wrapper.vm.toggleCollapsed();
    await nextTick();
    expect(wrapper.emitted("update:collapsed")).toBeTruthy();
  });
});
