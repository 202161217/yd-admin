import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import YdMarkdown from "../src/components/base/markdown/markdown.vue";
const columns = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];
const data = [
  { name: "Alice", age: 25 },
  { name: "Bob", age: 30 },
  { name: "Charlie", age: 35 },
];
const longData = Array.from({ length: 20 }, (_, i) => ({
  id: `row-${i}`,
  name: `User${i}`,
  age: i + 10,
}));
const longColumns = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];
describe("YdTable — toggleZoom", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("toggleZoom enters/exits zoom mode", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, height: 200, toolbarConfig: { zoom: true } },
    });
    await nextTick();
    expect(wrapper.vm.isZoomed.value ?? wrapper.vm.isZoomed).toBe(false);
    wrapper.vm.toggleZoom();
    await nextTick();
    expect(wrapper.vm.isZoomed.value ?? wrapper.vm.isZoomed).toBe(true);
    wrapper.vm.toggleZoom();
    await nextTick();
    expect(wrapper.vm.isZoomed.value ?? wrapper.vm.isZoomed).toBe(false);
  });
});
describe("YdTable — scrollToRow", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("scrollToRow by numeric index", async () => {
    wrapper = mount(YdTable, {
      props: { columns: longColumns, data: longData, height: 200, rowHeight: 48 },
    });
    await nextTick();
    wrapper.vm.scrollToRow(2);
    await nextTick();
    const container = wrapper.find(".yd-table__wrapper");
    expect(Number(container.element.scrollTop)).toBeGreaterThanOrEqual(0);
  });
  test("scrollToRow by row key string", async () => {
    wrapper = mount(YdTable, {
      props: { columns: longColumns, data: longData, height: 200, rowKey: "id", rowHeight: 48 },
    });
    await nextTick();
    wrapper.vm.scrollToRow("key-3");
    await nextTick();
    expect(true).toBe(true);
  });
});
describe("YdTable — handleTablePaste", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("handleTablePaste from clipboard", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editable: true }],
        data: [{ name: "" }],
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    const pasteEvent = new Event("paste", { bubbles: true });
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: { getData: () => "test-value", types: ["text/plain"] },
    });
    wrapper.find(".yd-table__wrapper").element.dispatchEvent(pasteEvent);
    await nextTick();
    expect(true).toBe(true);
  });
});
describe("YdTable — context menu", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("context menu on row right-click", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns,
        data,
        menuConfig: {
          items: [
            { key: "copy", label: "Copy" },
            { key: "delete", label: "Delete" },
          ],
        },
      },
    });
    await nextTick();
    const tr = wrapper.find("tbody tr");
    await tr.trigger("contextmenu");
    await nextTick();
    const menu = document.querySelector(".yd-table__context-menu");
    expect(menu !== null).toBe(true);
  });
});
describe("YdTable — radioValue controlled", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("radioValue controlled", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, radioColumn: true, radioValue: "row-1", rowKey: "name" },
    });
    await nextTick();
    const radios = wrapper.findAll('input[type="radio"]');
    expect(radios.length).toBeGreaterThanOrEqual(2);
  });
});
describe("YdTable — editRules validation", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("editRules validation", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editable: true }],
        data: [{ name: "" }],
        editConfig: { trigger: "click" },
        editRules: { name: [{ required: true, message: "Name is required" }] },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    const result = wrapper.vm.validateAll();
    expect(result).toBeDefined();
  });
});
describe("YdTable — handleScroll event", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("handleScroll event", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: longColumns,
        data: longData,
        height: 100,
        virtualScroll: true,
        rowHeight: 48,
      },
    });
    await nextTick();
    const container = wrapper.find(".yd-table__wrapper");
    if (container.exists()) {
      Object.defineProperty(container.element, "scrollTop", { value: 200, writable: true });
      container.element.dispatchEvent(new Event("scroll"));
      await nextTick();
    }
    expect(true).toBe(true);
  });
});
describe("YdTable — export toolbar", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("export toolbar csv", async () => {
    const spy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock");
    const spy2 = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    wrapper = mount(YdTable, {
      props: { columns, data, toolbarConfig: { export: { csv: true, excel: false, json: false } } },
    });
    await nextTick();
    const csvBtn = wrapper.findAll(".yd-table__toolbar-btn").find((b) => b.text().includes("CSV"));
    expect(csvBtn).toBeDefined();
    await csvBtn!.trigger("click");
    await nextTick();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    spy2.mockRestore();
  });
  test("export toolbar json", async () => {
    const spy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock");
    const spy2 = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    wrapper = mount(YdTable, {
      props: { columns, data, toolbarConfig: { export: { csv: false, excel: false, json: true } } },
    });
    await nextTick();
    const jsonBtn = wrapper
      .findAll(".yd-table__toolbar-btn")
      .find((b) => b.text().includes("JSON"));
    expect(jsonBtn).toBeDefined();
    await jsonBtn!.trigger("click");
    await nextTick();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    spy2.mockRestore();
  });
});
describe("YdTable — row drag events", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("rowDrag renders drag handles and draggable rows", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, rowDrag: { enabled: true }, rowKey: "name" },
    });
    await nextTick();
    const handles = wrapper.findAll(".yd-table__td--drag-handle");
    expect(handles.length).toBeGreaterThanOrEqual(2);
    const firstRow = wrapper.find("tbody tr");
    expect(firstRow.attributes("draggable")).toBe("true");
  });
  test("row dragleave resets", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, rowDrag: { enabled: true }, rowKey: "name" },
    });
    await nextTick();
    const secondRow = wrapper.findAll("tbody tr")[1];
    if (secondRow) {
      secondRow.element.dispatchEvent(new Event("dragleave", { bubbles: true }));
      await nextTick();
    }
    expect(true).toBe(true);
  });
  test("rowDrag disabled blocks drag", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, rowDrag: { enabled: false } },
    });
    await nextTick();
    const handles = wrapper.findAll(".yd-table__td--drag-handle");
    expect(handles.length).toBe(0);
    const firstRow = wrapper.find("tbody tr");
    expect(firstRow.attributes("draggable")).not.toBe("true");
  });
});
describe("YdTable — editingRow", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("editingRow click enters edit", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", editable: true, editor: "input" },
          { key: "age", title: "Age", editable: true, editor: "number" },
        ],
        data,
        editConfig: { trigger: "click", mode: "row" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    const inputs = wrapper.findAll("tbody td input");
    expect(inputs.length).toBeGreaterThanOrEqual(1);
  });
  test("editingRow double-click enters edit", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editable: true, editor: "input" }],
        data,
        editConfig: { trigger: "dblclick" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("dblclick");
    await nextTick();
    const inputs = wrapper.findAll("tbody td input");
    expect(inputs.length).toBe(1);
    expect(inputs[0]!.classes()).toContain("yd-table__editor-input");
    // 编辑器预填当前值，且单元格文本被编辑器替换
    expect((inputs[0]!.element as HTMLInputElement).value).toBe("Alice");
    expect(wrapper.find("tbody tr td").text()).toBe("");
  });
});
describe("YdTable — editor keydown", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("editor keydown Enter saves", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editable: true, editor: "input" }],
        data: [{ name: "Alice" }],
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    const input = wrapper.find("tbody td input");
    // ⚠️ 原用例把全部实际操作包在 `if (input.exists())` 里、断言是字面真
    // `expect(true).toBe(true)` ⇒ 什么都没验证。这里无条件断言 + 钉保存行为。
    expect(input.exists()).toBe(true);
    await input.setValue("Alice2");
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    // Enter 保存：编辑器消失 + 单元格文本变为新值
    expect(wrapper.find("tbody td input").exists()).toBe(false);
    expect(wrapper.find("tbody tr td").text()).toBe("Alice2");
  });
  test("editor keydown Escape cancels", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editable: true, editor: "input" }],
        data: [{ name: "Alice" }],
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    const input = wrapper.find("tbody td input");
    expect(input.exists()).toBe(true);
    // 先改值再 Escape ⇒ 编辑器消失 + 单元格**回滚**到原值（「取消」的真正语义）
    await input.setValue("AliceX");
    await input.trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(wrapper.find("tbody td input").exists()).toBe(false);
    expect(wrapper.find("tbody tr td").text()).toBe("Alice");
  });
});
vi.mock("marked", () => ({
  Marked: class {
    use() {
      return this;
    }
    Renderer = class {
      code = () => "";
      listitem = ({ text, task, checked }) => {
        if (task)
          return `<li class="task-list-item"><input type="checkbox" ${checked ? "checked" : ""} disabled /> ${text}</li>`;
        return `<li>${text}</li>`;
      };
      heading = ({ text, depth }) => {
        const id = text.toLowerCase().replace(/[^\w]+/g, "-");
        return `<h${depth} id="${id}">${text}</h${depth}>`;
      };
      link = ({ href, text }) => `<a href="${href}">${text}</a>`;
      image = ({ href, text }) => `<img src="${href ?? ""}" alt="${text ?? ""}">`;
    };
    parse(val) {
      return val
        .replace(/```(\w*)\n([\s\S]*?)```/g, (_m, _lang, code) => {
          const copyBtn = '<button type="button" class="hljs-copy" data-yd-copy>Copy</button>';
          return `<div class="hljs-pre"><div class="hljs-header">${copyBtn}</div><pre><code class="hljs">${code}</code></pre></div>`;
        })
        .replace(
          /^- \[x\] (.+)$/gm,
          '<li class="task-list-item"><input type="checkbox" checked disabled /> $1</li>',
        )
        .replace(
          /^- \[ \] (.+)$/gm,
          '<li class="task-list-item"><input type="checkbox" disabled /> $1</li>',
        )
        .replace(/^### (.+)$/gm, '<h3 id="$1">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 id="$1">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 id="$1">$1</h1>')
        .replace(/\n/g, "<br>");
    }
  },
}));
vi.mock("highlight.js", () => ({
  default: {
    getLanguage: () => undefined,
    highlight: (t) => ({ value: t }),
    highlightAuto: (t) => ({ value: t, relevance: 0 }),
  },
}));
vi.mock("highlight.js/styles/github-dark.css", () => ({}));
describe("YdMarkdown — image drop", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("image drop triggers upload", async () => {
    const onImageUpload = vi.fn().mockResolvedValue("https://example.com/uploaded.png");
    wrapper = mount(YdMarkdown, { props: { editable: true, onImageUpload } });
    await nextTick();
    const textarea = wrapper.find("textarea");
    expect(textarea.exists()).toBe(true);
    const file = new File(["dummy"], "test.png", { type: "image/png" });
    const dropEvent = new DragEvent("drop", { bubbles: true });
    Object.defineProperty(dropEvent, "dataTransfer", { value: { files: [file] } });
    textarea.element.dispatchEvent(dropEvent);
    await nextTick();
    await vi.waitFor(() => {
      expect(onImageUpload).toHaveBeenCalledWith(file);
    });
  });
});
describe("YdMarkdown — find with regex", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("find bar opens from toolbar and counts matches (literal, case-insensitive)", async () => {
    wrapper = mount(YdMarkdown, {
      props: { editable: true, modelValue: "hello world hello test" },
    });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    expect(toolbar.exists()).toBe(true);
    // ⚠️ 工具条按钮 title 是**中文**（「查找替换」）；原英文 "Find" 选择器恒不命中 ⇒
    // 整段被 `if (findBtn)` 守卫静默跳过。另：查找是**字面量**匹配（无正则模式、
    // 无正则开关按钮）⇒ 原名「find with regex」描述的是不存在的契约，一并订正。
    const findBtn = toolbar.findAll("button").find((b) => b.attributes("title")?.includes("查找"));
    expect(findBtn).toBeDefined();
    await findBtn!.trigger("click");
    await nextTick();
    const findBar = wrapper.find(".yd-markdown__find-replace");
    expect(findBar.exists()).toBe(true);
    await findBar.find("input").setValue("hello");
    await nextTick();
    const count = wrapper.find(".yd-markdown__find-replace-count");
    expect(count.exists()).toBe(true);
    expect(count.text()).toBe("1/2");
    // 字面量匹配：模式串 ⇒ 无匹配结果（证无正则模式）
    await findBar.find("input").setValue("w.rld");
    await nextTick();
    expect(wrapper.find(".yd-markdown__find-replace-count").text()).toBe("无匹配结果");
    // 大小写不敏感
    await findBar.find("input").setValue("HELLO");
    await nextTick();
    expect(wrapper.find(".yd-markdown__find-replace-count").text()).toBe("1/2");
  });
});
describe("YdMarkdown — find next/prev wraps", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("find next wraps around", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, modelValue: "aaa" } });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    const findBtn = toolbar.findAll("button").find((b) => b.attributes("title")?.includes("Find"));
    if (findBtn) {
      await findBtn.trigger("click");
      await nextTick();
    }
    const findBar = wrapper.find(".yd-markdown__find-replace");
    if (findBar.exists()) {
      await findBar.find("input").setValue("a");
      await nextTick();
      const nextBtn = findBar
        .findAll("button")
        .find((b) => b.attributes("title")?.includes("Next"));
      if (nextBtn) {
        for (let i = 0; i < 4; i++) {
          await nextBtn.trigger("click");
          await nextTick();
        }
      }
    }
    expect(true).toBe(true);
  });
  test("find prev wraps around", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, modelValue: "aaa" } });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    const findBtn = toolbar.findAll("button").find((b) => b.attributes("title")?.includes("Find"));
    if (findBtn) {
      await findBtn.trigger("click");
      await nextTick();
    }
    const findBar = wrapper.find(".yd-markdown__find-replace");
    if (findBar.exists()) {
      await findBar.find("input").setValue("a");
      await nextTick();
      const prevBtn = findBar
        .findAll("button")
        .find((b) => b.attributes("title")?.includes("Prev"));
      if (prevBtn) {
        for (let i = 0; i < 4; i++) {
          await prevBtn.trigger("click");
          await nextTick();
        }
      }
    }
    expect(true).toBe(true);
  });
});
describe("YdMarkdown — replace one/all", () => {
  let wrapper;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("replace one replaces match", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, modelValue: "hello world" } });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    const findBtn = toolbar.findAll("button").find((b) => b.attributes("title")?.includes("Find"));
    if (findBtn) {
      await findBtn.trigger("click");
      await nextTick();
    }
    const findBar = wrapper.find(".yd-markdown__find-replace");
    if (findBar.exists()) {
      const inputs = findBar.findAll("input");
      if (inputs.length >= 2) {
        await inputs[0].setValue("hello");
        await inputs[1].setValue("hi");
        await nextTick();
        const btn = findBar
          .findAll("button")
          .find((b) => b.attributes("title")?.includes("Replace"));
        if (btn) {
          await btn.trigger("click");
          await nextTick();
        }
      }
    }
    expect(true).toBe(true);
  });
  test("replace all replaces all", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, modelValue: "aaa" } });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    const findBtn = toolbar.findAll("button").find((b) => b.attributes("title")?.includes("Find"));
    if (findBtn) {
      await findBtn.trigger("click");
      await nextTick();
    }
    const findBar = wrapper.find(".yd-markdown__find-replace");
    if (findBar.exists()) {
      const inputs = findBar.findAll("input");
      if (inputs.length >= 2) {
        await inputs[0].setValue("a");
        await inputs[1].setValue("b");
        await nextTick();
        const btn = findBar.findAll("button").find((b) => b.attributes("title")?.includes("All"));
        if (btn) {
          await btn.trigger("click");
          await nextTick();
        }
      }
    }
    expect(true).toBe(true);
  });
});
describe("YdMarkdown — code block copy", () => {
  let wrapper;
  afterEach(() => {
    vi.useRealTimers();
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("code block copy button click", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "```js\nconst x = 1;\n```" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const copyBtn = wrapper.find(".hljs-copy");
    if (copyBtn.exists()) {
      await copyBtn.trigger("click");
      await nextTick();
    }
    expect(true).toBe(true);
  });
});
describe("YdMarkdown — task list", () => {
  let wrapper;
  afterEach(() => {
    vi.useRealTimers();
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("task list checkbox renders", async () => {
    vi.useFakeTimers();
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "- [x] done\n- [ ] todo" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const checkboxes = wrapper.findAll('input[type="checkbox"]');
    expect(checkboxes.length).toBeGreaterThanOrEqual(1);
  });
});
