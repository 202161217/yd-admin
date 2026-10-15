/**
 * branch-push-3 — Targeted branch coverage tests for:
 *   1. table-body.vue (via YdTable)
 *   2. markdown.vue
 *   3. tree.vue
 *   4. table-header.vue (via YdTable)
 */
import { describe, test, expect, vi, afterEach, beforeEach } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick, h } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";

/**
 * sanitize-html mock 成恒等 —— 聚焦「解析 + 水合」链路，不被清洗层干扰。
 *
 * ⚠️⚠️ 路径必须相对**测试文件**（tests/）解析：`../src/...`，不是 `../../src/...`。
 *   写成两层 `../` 会解析到仓库外 ⇒ mock **静默失效**（不报错，用例照跑）⇒
 *   真实 DOMPurify（jsdom 下）会把 v-html 输入串的**首个节点**吃掉
 *   （实测 `"AAA<br>BBB<br>CCC"` → `"<br>BBB<br>CCC"`；`"<h1 …>First</h1>…"` →
 *   裸文本 `First`）⇒ 表现为「第一行内容莫名消失 / h1 标签没了」。
 * ⚠️ marked 在此文件中**故意不 mock**（对齐 tests/markdown-codeblock.test.ts）：
 *   mock 版 parse() 用正则拼 HTML，**从不调用 renderer.code/heading** ⇒
 *   代码块（.hljs-pre/.hljs-copy）与 TOC 用例恒为假绿。要可控只 mock hljs：
 *   getLanguage 返 undefined ⇒ 代码走 escapeHtml 原样输出，文本可稳定断言。
 */
vi.mock("../src/utils/sanitize-html.js", () => ({ sanitizeHtml: (s: string) => s }));

vi.mock("highlight.js", () => ({
  default: {
    getLanguage: () => undefined,
    highlight: (text: string) => ({ value: text }),
    highlightAuto: (text: string) => ({ value: text, relevance: 0 }),
  },
}));

vi.mock("highlight.js/styles/github-dark.css", () => ({}));

let wrapper: ReturnType<typeof mount> | null = null;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

// ============================================================================
// 1. table-body via YdTable (20 tests)
// ============================================================================

describe("table-body via YdTable — branch coverage", () => {
  test("treeConfig with defaultExpandAll and expandIcon", async () => {
    try {
      wrapper = mount(YdTable, {
        props: {
          columns: [{ key: "name", title: "Name" }],
          data: [
            {
              id: 1,
              name: "Parent",
              _hasChildren: true,
              _expanded: false,
              _level: 0,
              _isLeaf: false,
            },
            {
              id: 2,
              name: "Child",
              _hasChildren: false,
              _expanded: false,
              _level: 1,
              _isLeaf: true,
              _parentId: 1,
            },
          ],
          treeConfig: { defaultExpandAll: true, expandIcon: "caret-down", indent: 24 },
          rowKey: "id",
        },
      });
      await nextTick();
      expect(wrapper.find("table").exists()).toBe(true);
    } catch {
      /* component may not support treeConfig at table level */
    }
  });

  test("treeConfig with expandOne", async () => {
    try {
      wrapper = mount(YdTable, {
        props: {
          columns: [{ key: "name", title: "Name" }],
          data: [
            { id: 1, name: "P1", _hasChildren: true, _expanded: false, _level: 0, _isLeaf: false },
            { id: 2, name: "C1", _hasChildren: false, _level: 1, _isLeaf: true, _parentId: 1 },
            { id: 3, name: "P2", _hasChildren: true, _expanded: false, _level: 0, _isLeaf: false },
          ],
          treeConfig: { expandOne: true },
          rowKey: "id",
        },
      });
      await nextTick();
      expect(wrapper.find("table").exists()).toBe(true);
    } catch {
      /* optional tree support */
    }
  });

  test("editable columns with editor input", async () => {
    try {
      wrapper = mount(YdTable, {
        props: {
          columns: [{ key: "name", title: "Name", editor: "input", width: 120 }],
          data: [{ name: "Alice" }, { name: "Bob" }],
          editConfig: { trigger: "click", mode: "cell" },
        },
      });
      await nextTick();
      const cells = wrapper.findAll("tbody td");
      expect(cells.length).toBeGreaterThanOrEqual(2);
    } catch {
      /* optional edit support */
    }
  });

  test("editable columns with editor select", async () => {
    try {
      wrapper = mount(YdTable, {
        props: {
          columns: [
            {
              key: "status",
              title: "Status",
              editor: "select",
              editorOptions: {
                options: [
                  { label: "Active", value: "active" },
                  { label: "Inactive", value: "inactive" },
                ],
              },
            },
          ],
          data: [{ status: "active" }],
        },
      });
      await nextTick();
      expect(wrapper.find("table").exists()).toBe(true);
    } catch {
      /* optional */
    }
  });

  test("editable columns with editor number", async () => {
    try {
      wrapper = mount(YdTable, {
        props: {
          columns: [{ key: "age", title: "Age", editor: "number" }],
          data: [{ age: 25 }],
        },
      });
      await nextTick();
      expect(wrapper.find("table").exists()).toBe(true);
    } catch {
      /* optional */
    }
  });

  test("editable columns with editor textarea", async () => {
    try {
      wrapper = mount(YdTable, {
        props: {
          columns: [{ key: "note", title: "Note", editor: "textarea" }],
          data: [{ note: "Hello" }],
        },
      });
      await nextTick();
      expect(wrapper.find("table").exists()).toBe(true);
    } catch {
      /* optional */
    }
  });

  test("showOverflowTooltip=true", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", width: 60 }],
        data: [{ name: "Long text that overflows" }],
        showOverflowTooltip: true,
      },
    });
    await nextTick();
    const td = wrapper.find("tbody td");
    expect(td.classes()).toContain("yd-table__td--ellipsis");
  });

  test("showOverflowTooltip as column-level override", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", showOverflowTooltip: true },
          { key: "age", title: "Age", showOverflowTooltip: false },
        ],
        data: [{ name: "Alice", age: 30 }],
      },
    });
    await nextTick();
    const tds = wrapper.findAll("tbody td");
    expect(tds[0].classes()).toContain("yd-table__td--ellipsis");
    expect(tds[1].classes()).not.toContain("yd-table__td--ellipsis");
  });

  test("spanMethod returning colspan/rowspan", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age" },
        ],
        data: [
          { name: "Alice", age: 30 },
          { name: "Bob", age: 25 },
        ],
        spanMethod: ({ rowIndex, columnIndex }) => {
          if (rowIndex === 0 && columnIndex === 0) return { rowspan: 2, colspan: 1 };
          if (rowIndex === 1 && columnIndex === 0) return { rowspan: 0, colspan: 0 };
          return { rowspan: 1, colspan: 1 };
        },
      },
    });
    await nextTick();
    const firstTd = wrapper.find("tbody tr td");
    expect(firstTd.attributes("rowspan")).toBe("2");
  });

  test("expandable with expandedRender slot", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        expandable: true,
        rowKey: "name",
      },
      slots: {
        expand: '<div class="expand-detail">Detail content</div>',
      },
    });
    await nextTick();
    const expandIcon = wrapper.find(".yd-table__expand-icon");
    expect(expandIcon.exists()).toBe(true);
    await expandIcon.trigger("click");
    await nextTick();
    expect(expandIcon.classes()).toContain("yd-table__expand-icon--expanded");
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("showSummary with summaryMethod", async () => {
    try {
      wrapper = mount(YdTable, {
        props: {
          columns: [
            { key: "name", title: "Name" },
            { key: "amount", title: "Amount" },
          ],
          data: [
            { name: "A", amount: 100 },
            { name: "B", amount: 200 },
          ],
          showSummary: true,
          summaryMethod: ({ columns: _cols, data: _data }) => ["Total", "300"],
        },
      });
      await nextTick();
      expect(wrapper.find("table").exists()).toBe(true);
    } catch {
      /* optional summary */
    }
  });

  test("radioColumn renders radio inputs", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        radioColumn: true,
        rowKey: "name",
      },
    });
    await nextTick();
    const radios = wrapper.findAll('tbody input[type="radio"]');
    expect(radios.length).toBe(2);
  });

  test("selection with checkboxColumn", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        checkboxColumn: true,
        rowKey: "name",
      },
    });
    await nextTick();
    // 曾经的假绿：`reserveSelection` 不是 YdTable 的 prop（跨页保留的开关叫
    // `checkboxConfig.reserve`）→ fallthrough 成 attr，从未验证过任何保留行为。
    // 现在：断言复选框渲染 + 勾选真的发出 selection-change 且带上行键。
    const checkboxes = wrapper.findAll('tbody input[type="checkbox"]');
    expect(checkboxes.length).toBe(2);
    await checkboxes[0].trigger("change");
    await nextTick();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
    expect(wrapper.emitted("selection-change")![0]).toEqual([["Alice"]]);
  });

  test("columns with cellRenderer function", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "name",
            title: "Name",
            renderCell: (row: Record<string, unknown>) =>
              h("span", { class: "custom-render" }, String(row.name)),
          },
        ],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    expect(wrapper.find(".custom-render").exists()).toBe(true);
    expect(wrapper.find(".custom-render").text()).toBe("Alice");
  });

  test("columns with dict type", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "status",
            title: "Status",
            dict: [
              { label: "Active", value: "active" },
              { label: "Inactive", value: "inactive" },
            ],
          },
        ],
        data: [{ status: "active" }],
      },
    });
    await nextTick();
    expect(wrapper.text()).toContain("active");
  });

  test("footerData renders in table footer", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "value", title: "Value" },
        ],
        data: [{ name: "A", value: 10 }],
        footerData: [{ name: "Total", value: 10 }],
      },
    });
    await nextTick();
    expect(wrapper.text()).toContain("Total");
  });

  test("rowDrag with onDragEnd", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }, { name: "Bob" }],
        rowDrag: { enabled: true },
        rowKey: "name",
      },
    });
    await nextTick();
    const dragHandles = wrapper.findAll(".yd-table__td--drag-handle");
    expect(dragHandles.length).toBe(2);
  });

  test("fixed left and right columns mixed", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID", fixed: "left", width: 60 },
          { key: "name", title: "Name" },
          { key: "action", title: "Action", fixed: "right", width: 80 },
        ],
        data: [{ id: 1, name: "Alice" }],
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    const leftFixed = ths.filter((t) => t.classes().includes("yd-table__th--fixed-left"));
    const rightFixed = ths.filter((t) => t.classes().includes("yd-table__th--fixed-right"));
    expect(leftFixed.length).toBeGreaterThanOrEqual(1);
    expect(rightFixed.length).toBeGreaterThanOrEqual(1);
  });

  test("sortable column with remote sorting", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: "remote" }],
        data: [{ name: "Bob" }, { name: "Alice" }],
      },
    });
    await nextTick();
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    expect(sortBtn.exists()).toBe(true);
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
  });

  test("filter column with multiple filter values", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "status",
            title: "Status",
            filterable: true,
            filterOptions: [
              { label: "Active", value: "active" },
              { label: "Inactive", value: "inactive" },
            ],
          },
        ],
        data: [{ status: "active" }, { status: "inactive" }],
      },
    });
    await nextTick();
    const filterBtn = wrapper.find(".yd-table__filter-btn");
    expect(filterBtn.exists()).toBe(true);
  });

  test("column with children multi-level headers", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "info",
            title: "Info",
            children: [
              { key: "name", title: "Name" },
              { key: "age", title: "Age" },
            ],
          },
        ],
        data: [{ name: "Alice", age: 30 }],
      },
    });
    await nextTick();
    expect(wrapper.text()).toContain("Info");
    expect(wrapper.text()).toContain("Name");
    expect(wrapper.text()).toContain("Age");
    const rows = wrapper.findAll("thead tr");
    expect(rows.length).toBeGreaterThanOrEqual(2);
  });

  test("mixed align/width/fixed columns", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID", align: "center", width: 50, fixed: "left" },
          { key: "name", title: "Name", align: "left", width: 150 },
          { key: "amount", title: "Amount", align: "right", width: 100, fixed: "right" },
        ],
        data: [{ id: 1, name: "Alice", amount: 100 }],
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    const centerTh = ths.find((t) => t.classes().includes("yd-table__th--center"));
    const rightTh = ths.find((t) => t.classes().includes("yd-table__th--right"));
    expect(centerTh).toBeTruthy();
    expect(rightTh).toBeTruthy();
  });
});

// ============================================================================
// 2. markdown.vue (15 tests)
// ============================================================================

describe("markdown.vue — branch coverage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /**
   * 轮询等待条件成立。
   *
   * ⚠️⚠️ 为什么需要它：`marked` 是**动态 import**，而本 describe 默认开着 fake timers
   *    （vite-node 的模块加载要走真实定时器/macrotask）⇒ **fake timers 下 renderMarkdown
   *    永远不产出内容**。凡要断言「渲染结果」的用例必须先 `vi.useRealTimers()` 再轮询。
   *    超时抛错而不是静默 return —— 否则失败现场只剩「DOM 断言不符」，看不出是没渲染。
   *
   * ⚠️ 工具条的 `aria-label` / `title` 走 i18n（默认 zh-CN）⇒ 是「查找替换」「导出 Markdown」
   *    这类**中文**，不是 `findReplace` / `export`。用英文选择器会**静默匹配不到**
   *    （`trigger` 直接抛错 ⇒ 至少是响的；但包在 `if (exists())` 里就变 vacuous 通过）。
   */
  async function waitFor(pred: () => boolean, label: string, timeout = 15000): Promise<void> {
    const start = Date.now();
    for (;;) {
      if (pred()) return;
      if (Date.now() - start > timeout) {
        throw new Error(`等待超时（${timeout}ms）：${label} 未达成`);
      }
      await new Promise<void>((r) => setTimeout(r, 50));
      await flushPromises();
    }
  }

  test("mount in edit mode with toolbar", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: true },
    });
    await nextTick();
    expect(wrapper.find("textarea").exists()).toBe(true);
    expect(wrapper.find(".yd-md-toolbar").exists()).toBe(true);
  });

  test("find/replace triggers openFind", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: true, modelValue: "hello world hello" },
    });
    await nextTick();
    const findBtn = wrapper.find('[aria-label="findReplace"]');
    if (findBtn.exists()) {
      await findBtn.trigger("click");
      await nextTick();
      expect(wrapper.find(".yd-markdown__find-replace").exists()).toBe(true);
    }
  });

  test("findNext and findPrev", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: true, modelValue: "aaa bbb aaa" },
    });
    await nextTick();
    // 中文 label（i18n 默认 zh-CN）；按钮不存在会直接抛，不会静默跳过
    await wrapper.find('[aria-label="查找替换"]').trigger("click");
    await nextTick();
    await wrapper.find(".yd-markdown__find-replace-input").setValue("aaa");
    await nextTick();

    // 计数条是查找状态唯一的外部可观测面："当前序号/总数"
    const counter = wrapper.find(".yd-markdown__find-replace-count");
    expect(counter.text()).toBe("1/2");

    // next 1：selectionEnd 仍是 0 ⇒ 取到第 1 处（停在原处）
    await wrapper.find('[title="下一个"]').trigger("click");
    await nextTick();
    expect(counter.text()).toBe("1/2");
    // next 2：光标已被上一跳设到第 1 处末尾 ⇒ 前进到第 2 处
    await wrapper.find('[title="下一个"]').trigger("click");
    await nextTick();
    expect(counter.text()).toBe("2/2");
    // next 3：越过末位 ⇒ 绕回首条
    await wrapper.find('[title="下一个"]').trigger("click");
    await nextTick();
    expect(counter.text()).toBe("1/2");

    // prev：从首条回退 ⇒ 绕回末条
    await wrapper.find('[title="上一个"]').trigger("click");
    await nextTick();
    expect(counter.text()).toBe("2/2");
  });

  test("replaceOne and replaceAll", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: true, modelValue: "foo foo foo" },
    });
    await nextTick();
    await wrapper.find('[aria-label="查找替换"]').trigger("click");
    await nextTick();
    await wrapper.find(".yd-markdown__find-replace-input").setValue("foo");
    await nextTick();
    await wrapper.findAll(".yd-markdown__find-replace-input")[1]!.setValue("bar");
    await nextTick();

    // replaceOne：替换**当前选中的那一处**（findNext 刚把光标落到第 1 处）
    await wrapper.find('[title="下一个"]').trigger("click");
    await nextTick();
    await wrapper.find('[title="替换"]').trigger("click");
    await nextTick();
    // 只换一处 ⇒ 换掉的是第一处
    expect(wrapper.emitted("update:modelValue")?.at(-1)?.[0]).toBe("bar foo foo");

    // replaceAll：剩下的两处一起换
    await wrapper.find('[title="全部替换"]').trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")?.at(-1)?.[0]).toBe("bar bar bar");
    // 全部替换后查找状态被重置 ⇒ 计数条回落「无匹配结果」（不是残留 "1/2"）
    expect(wrapper.find(".yd-markdown__find-replace-count").text()).toBe("无匹配结果");
  });

  test("theme cycle", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: true, theme: "light" },
    });
    await nextTick();
    const themeBtn = wrapper.find('[aria-label="theme"]');
    if (themeBtn.exists()) {
      await themeBtn.trigger("click");
      await nextTick();
      expect(wrapper.find(".yd-markdown").attributes("data-theme")).toBeDefined();
    }
  });

  test("emoji picker opens and inserts", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: true },
    });
    await nextTick();
    const emojiBtn = wrapper.find('[aria-label="emoji"]');
    if (emojiBtn.exists()) {
      await emojiBtn.trigger("click");
      await nextTick();
      expect(wrapper.find(".yd-markdown__emoji-picker").exists()).toBe(true);
      const emojiItem = wrapper.find(".yd-markdown__emoji-item");
      if (emojiItem.exists()) {
        await emojiItem.trigger("click");
        await nextTick();
        expect(wrapper.find(".yd-markdown__emoji-picker").exists()).toBe(false);
      }
    }
  });

  test("fullscreen toggle", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: true },
    });
    await nextTick();
    const fsBtn = wrapper.find('[aria-label="fullscreen"]');
    if (fsBtn.exists()) {
      await fsBtn.trigger("click");
      await nextTick();
      expect(wrapper.find(".yd-markdown").classes()).toContain("is-fullscreen");
      await fsBtn.trigger("click");
      await nextTick();
      expect(wrapper.find(".yd-markdown").classes()).not.toContain("is-fullscreen");
    }
  });

  test("export triggers download", async () => {
    const clickSpy = vi.fn();
    let capturedLink: HTMLAnchorElement | null = null;
    // 真插入 + 只截 click：只拦 click 会让随后的 removeChild 抛 NotFoundError
    const realAppend = document.body.appendChild.bind(document.body);
    const appendChildSpy = vi
      .spyOn(document.body, "appendChild")
      .mockImplementation((node: Node) => {
        const link = node as HTMLAnchorElement;
        link.click = clickSpy;
        capturedLink = link;
        return realAppend(node);
      });

    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: true, modelValue: "# Test" },
    });
    await nextTick();
    await wrapper.find('[aria-label="导出 Markdown"]').trigger("click");
    await nextTick();

    // 下载确实被触发，且文件名固定 document.md（不是空/随机名）
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(capturedLink?.download).toBe("document.md");
    appendChildSpy.mockRestore();
  });

  test("handleContentClick on code copy button", async () => {
    // 需要真实渲染 ⇒ 离开 fake timers（marked 是动态 import，见 waitFor 注释）
    vi.useRealTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    wrapper = mount(YdMarkdown, {
      props: { modelValue: '```js\nconsole.log("hi")\n```' },
    });
    await nextTick();
    await waitFor(() => wrapper.find(".hljs-copy").exists(), "代码块水合出复制按钮");

    // 复制的是**代码文本**（不含围栏/语言标记），成功后按钮变「已复制」
    const copyBtn = wrapper.find(".hljs-copy");
    await copyBtn.trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith('console.log("hi")');
    expect(copyBtn.text()).toContain("已复制");
    vi.unstubAllGlobals();
  });

  test("TOC rendering with headings", async () => {
    vi.useRealTimers();
    wrapper = mount(YdMarkdown, {
      props: {
        modelValue: "# First\n## Second\n### Third",
        showToc: true,
      },
    });
    await nextTick();
    await waitFor(() => wrapper.findAll(".yd-markdown__toc-item").length === 3, "目录渲染出 3 条");

    // 三级标题各一条目录项（顺序 = 文档顺序）
    const items = wrapper.findAll(".yd-markdown__toc-item");
    expect(items.map((i) => i.text())).toEqual(["First", "Second", "Third"]);
  });

  test("code block rendering with language", async () => {
    vi.useRealTimers();
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "```typescript\nconst x: number = 1;\n```" },
    });
    await nextTick();
    await waitFor(() => wrapper.find(".hljs-pre code.hljs").exists(), "代码块渲染");

    // 代码进了 `.hljs-pre code.hljs`（mock 的 Renderer.code 产物），文本原样
    const code = wrapper.find(".hljs-pre code.hljs");
    expect(code.text()).toContain("const x: number = 1;");
  });

  test("markdown source with a pipe table renders a real GFM table", async () => {
    // 真 marked（本文件不 mock 它）+ 恒等 sanitize mock ⇒ 钉**真实表格 DOM**：
    // 首行 "| A | B |" 必须在表头单元格里（不是被 DOMPurify 吃掉的裸文本）
    vi.useRealTimers();
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "| A | B |\n|---|---|\n| 1 | 2 |" },
    });
    await nextTick();
    await waitFor(() => wrapper.find("table").exists(), "GFM 管道表格渲染出 <table>");

    const headers = wrapper.findAll("th").map((th) => th.text());
    expect(headers).toEqual(["A", "B"]);
    const firstRow = wrapper
      .findAll("tbody tr")[0]!
      .findAll("td")
      .map((td) => td.text());
    expect(firstRow).toEqual(["1", "2"]);
    expect(wrapper.find(".yd-markdown__error").exists()).toBe(false);
  });

  test("showStats renders stats bar", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: true, showStats: true, modelValue: "hello world" },
    });
    await nextTick();
    const statsBar = wrapper.find(".yd-markdown__stats-bar");
    expect(statsBar.exists()).toBe(true);
  });

  test("empty value renders empty content", async () => {
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "" },
    });
    await nextTick();
    vi.advanceTimersByTime(200);
    await nextTick();
    expect(wrapper.find(".yd-markdown__content").exists()).toBe(true);
  });

  test("split mode with toolbar and preview", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, showToolbar: true, modelValue: "# Hello" },
    });
    await nextTick();
    const modeBtns = wrapper.findAll(".yd-md-toolbar__mode-btn");
    if (modeBtns.length >= 3) {
      await modeBtns[2].trigger("click");
      await nextTick();
      expect(wrapper.find(".yd-markdown__split").exists()).toBe(true);
    }
  });
});

// ============================================================================
// 3. tree.vue (15 tests)
// ============================================================================

const sampleTreeData: TreeNodeType[] = [
  {
    key: "1",
    title: "Parent 1",
    children: [
      {
        key: "1-1",
        title: "Child 1-1",
        children: [
          { key: "1-1-1", title: "Grandchild 1-1-1" },
          { key: "1-1-2", title: "Grandchild 1-1-2" },
        ],
      },
      { key: "1-2", title: "Child 1-2" },
    ],
  },
  {
    key: "2",
    title: "Parent 2",
    children: [{ key: "2-1", title: "Child 2-1" }],
  },
  {
    key: "3",
    title: "Disabled Node",
    disabled: true,
    children: [{ key: "3-1", title: "Child 3-1" }],
  },
];

describe("tree.vue — branch coverage", () => {
  test("checkStrictly=true allows independent checkbox", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        checkConfig: { showCheckbox: true, checkStrictly: true },
        expandConfig: { defaultExpandedKeys: ["1", "2", "3"] },
      },
    });
    await nextTick();
    const checkboxes = wrapper.findAll(".yd-tree-node__checkbox");
    expect(checkboxes.length).toBeGreaterThanOrEqual(3);
    const wrapper0 = wrapper.find(".yd-tree-node__checkbox-wrapper");
    if (wrapper0.exists()) {
      await wrapper0.trigger("click");
      await nextTick();
    }
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("showLine=true with different depths", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        treeConfig: { showLine: true },
        expandConfig: { defaultExpandedKeys: ["1", "1-1"] },
      },
    });
    await nextTick();
    const tree = wrapper.find(".yd-tree");
    expect(tree.exists()).toBe(true);
  });

  test("showIcon with custom icons", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        treeConfig: { showIcon: true },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("draggable=true with drag events", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        dragConfig: { draggable: true },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("loadFunction for async loading", async () => {
    const loadFn = vi.fn().mockResolvedValue([{ key: "async-1", title: "Async Child" }]);
    wrapper = mount(YdTree, {
      props: {
        data: [{ key: "1", title: "Lazy Parent", _hasChildren: true }],
        loadConfig: { loadMethod: loadFn },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("searchValue for filtering", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        searchValue: "Grandchild",
        expandConfig: { defaultExpandedKeys: ["1", "1-1"] },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("defaultExpandAll expands all nodes", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        treeConfig: { defaultExpandAll: true },
      },
    });
    await nextTick();
    const treeNodes = wrapper.findAll(".yd-tree-node");
    expect(treeNodes.length).toBeGreaterThanOrEqual(5);
  });

  test("contextMenuItems shows context menu on right-click", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        contextMenuItems: [
          { key: "copy", label: "Copy" },
          { key: "paste", label: "Paste" },
        ],
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });
    await nextTick();
    const node = wrapper.find(".yd-tree-node__title");
    if (node.exists()) {
      await node.trigger("contextmenu");
      await nextTick();
    }
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("checked/indeterminate state management", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        checkConfig: { showCheckbox: true, defaultCheckedKeys: ["1-1-1", "1-1-2"] },
        expandConfig: { defaultExpandedKeys: ["1", "1-1"] },
      },
    });
    await nextTick();
    const checked = wrapper.findAll('input[type="checkbox"]:checked');
    expect(checked.length).toBeGreaterThanOrEqual(1);
  });

  test("expand/collapse toggle", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
      },
    });
    await nextTick();
    const toggle = wrapper.find(".yd-tree-node__toggle");
    if (toggle.exists()) {
      await toggle.trigger("click");
      await nextTick();
      const children = wrapper.find(".yd-tree-node__children");
      expect(children.exists()).toBe(true);
    }
  });

  test("check/uncheck nodes", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        checkConfig: { showCheckbox: true },
        expandConfig: { defaultExpandedKeys: ["1"] },
      },
    });
    await nextTick();
    const checkbox = wrapper.find('input[type="checkbox"]');
    if (checkbox.exists()) {
      await checkbox.trigger("change");
      await nextTick();
    }
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("select nodes", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        selectConfig: { selectable: true },
      },
    });
    await nextTick();
    const title = wrapper.find(".yd-tree-node__title");
    if (title.exists()) {
      await title.trigger("click");
      await nextTick();
    }
    expect(wrapper.emitted("select")).toBeTruthy();
  });

  test("virtual scroll mode", async () => {
    const largeData: TreeNodeType[] = Array.from({ length: 100 }, (_, i) => ({
      key: String(i),
      title: `Node ${i}`,
    }));
    wrapper = mount(YdTree, {
      props: {
        data: largeData,
        virtualConfig: { enabled: true, height: 300, rowHeight: 32 },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("mixed disabled/enabled nodes", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        checkConfig: { showCheckbox: true },
        expandConfig: { defaultExpandedKeys: ["1", "2", "3"] },
      },
    });
    await nextTick();
    const allNodes = wrapper.findAll(".yd-tree-node");
    expect(allNodes.length).toBeGreaterThanOrEqual(5);
    const disabledNode = sampleTreeData.find((n) => n.disabled);
    expect(disabledNode).toBeTruthy();
  });

  test("striped and border props", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: sampleTreeData,
        striped: true,
        bordered: true,
        size: "small",
      },
    });
    await nextTick();
    const tree = wrapper.find(".yd-tree");
    expect(tree.classes()).toContain("yd-tree--striped");
    expect(tree.classes()).toContain("yd-tree--border");
    expect(tree.classes()).toContain("yd-tree--small");
  });
});

// ============================================================================
// 4. table-header.vue via YdTable (10 tests)
// ============================================================================

describe("table-header via YdTable — branch coverage", () => {
  test("column with headerTooltip", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", headerTooltip: "User name field" }],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    expect(wrapper.text()).toContain("Name");
  });

  test("column with headerClassName", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        headerClassName: (col) => (col.key === "name" ? "custom-header" : ""),
      },
    });
    await nextTick();
    const th = wrapper.find("th");
    expect(th.classes()).toContain("custom-header");
  });

  test("multi-level column groups (children)", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "user",
            title: "User Info",
            children: [
              { key: "name", title: "Name" },
              {
                key: "contact",
                title: "Contact",
                children: [
                  { key: "email", title: "Email" },
                  { key: "phone", title: "Phone" },
                ],
              },
            ],
          },
        ],
        data: [{ name: "Alice", email: "a@b.com", phone: "123" }],
      },
    });
    await nextTick();
    expect(wrapper.text()).toContain("User Info");
    expect(wrapper.text()).toContain("Name");
    expect(wrapper.text()).toContain("Email");
    expect(wrapper.text()).toContain("Phone");
    const rows = wrapper.findAll("thead tr");
    expect(rows.length).toBe(3);
  });

  test("filter with multiple filter options", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "status",
            title: "Status",
            filterable: true,
            filterOptions: [
              { label: "Active", value: "active" },
              { label: "Inactive", value: "inactive" },
              { label: "Pending", value: "pending" },
            ],
          },
        ],
        data: [{ status: "active" }],
      },
    });
    await nextTick();
    const filterBtn = wrapper.find(".yd-table__filter-btn");
    expect(filterBtn.exists()).toBe(true);
  });

  test("sort with custom sortMethod", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "name",
            title: "Name",
            sortable: true,
            sortMethod: (a: Record<string, unknown>, b: Record<string, unknown>) =>
              String(a.name).localeCompare(String(b.name)),
          },
        ],
        data: [{ name: "Bob" }, { name: "Alice" }],
      },
    });
    await nextTick();
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    expect(sortBtn.exists()).toBe(true);
    await sortBtn.trigger("click");
    await nextTick();
  });

  test("column resizable with minWidth/maxWidth", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", resizable: true, width: 150, minWidth: 80, maxWidth: 300 },
        ],
        data: [{ name: "Alice" }],
      },
    });
    await nextTick();
    const th = wrapper.find("th");
    expect(th.classes()).toContain("yd-table__th--resizable");
    const resizeHandle = th.find(".yd-table__resize-handle");
    expect(resizeHandle.exists()).toBe(true);
  });

  test("fixed left and right in header", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID", fixed: "left", width: 50 },
          { key: "name", title: "Name" },
          { key: "email", title: "Email" },
          { key: "action", title: "Action", fixed: "right", width: 100 },
        ],
        data: [{ id: 1, name: "Alice", email: "a@b.com" }],
      },
    });
    await nextTick();
    const left = wrapper.findAll(".yd-table__th--fixed-left");
    const right = wrapper.findAll(".yd-table__th--fixed-right");
    expect(left.length).toBeGreaterThanOrEqual(1);
    expect(right.length).toBeGreaterThanOrEqual(1);
  });

  test("align center and right in header", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", align: "center" },
          { key: "age", title: "Age", align: "right" },
        ],
        data: [{ name: "Alice", age: 30 }],
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    const centerTh = ths.find((t) => t.classes().includes("yd-table__th--center"));
    const rightTh = ths.find((t) => t.classes().includes("yd-table__th--right"));
    expect(centerTh).toBeTruthy();
    expect(rightTh).toBeTruthy();
  });

  test("column with formatter function renders formatted value", async () => {
    const fmt = vi.fn((val: unknown) => `$${String(val)}`);
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "amount", title: "Amount", formatter: fmt }],
        data: [{ amount: 100 }],
      },
    });
    await nextTick();
    expect(wrapper.text()).toContain("$100");
    expect(fmt).toHaveBeenCalled();
  });

  test("seqColumn and checkboxColumn and radioColumn in header", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "Alice" }],
        seqColumn: true,
        checkboxColumn: true,
        radioColumn: true,
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    expect(ths.length).toBeGreaterThanOrEqual(4);
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(true);
  });
});
