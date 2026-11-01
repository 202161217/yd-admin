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
    const container = wrapper.find(".yd-table__wrapper");
    expect(container.exists()).toBe(true);

    // 行键命中 → 滚到该行顶边（getRowOffset(3) = 3 × rowHeight）。
    // ⚠️ 原用例传的是 "key-3"，而数据的 rowKey 是 `row-0…row-19` —— 键根本不存在，
    //    `scrollToRow` 走 `rowIndex < 0` 早退，什么都没发生，所以只能靠恒真断言混过去。
    wrapper.vm.scrollToRow("row-3");
    await nextTick();
    expect(container.element.scrollTop).toBe(3 * 48);

    // 键不存在 → 早退，滚动位置保持原样（既不归零，也不跳到最后一行）
    wrapper.vm.scrollToRow("no-such-row");
    await nextTick();
    expect(container.element.scrollTop).toBe(3 * 48);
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
        // ⚠️ 原用例只给了 `editable: true`，没给 `editor`。`handleCellClick` 的编辑闸门是
        //    `editConfig.trigger === "click" && column.editor` —— 缺 `editor` 时点击根本不进
        //    编辑态，`editingCell` 恒为 null，`handleTablePaste` 第一行就 return，
        //    整个粘贴链路一次都没跑到（这正是它能靠恒真断言混过去的原因）。
        columns: [{ key: "name", title: "Name", editable: true, editor: "input" }],
        data: [{ id: 1, name: "" }],
        rowKey: "id",
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    const td = wrapper.find("tbody tr td");
    await td.trigger("click");
    await nextTick();
    expect(wrapper.find("tbody td input").exists()).toBe(true);

    const pasteEvent = new Event("paste", { bubbles: true });
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: { getData: () => "test-value", types: ["text/plain"] },
    });
    wrapper.find(".yd-table__wrapper").element.dispatchEvent(pasteEvent);
    await nextTick();

    // 粘贴的真实契约：值经 `handleEditSave` 落库（emit `edit`）并关闭编辑态。
    const edits = wrapper.emitted("edit") ?? [];
    expect(edits).toHaveLength(1);
    expect((edits[0]![1] as { key: string }).key).toBe("name");
    expect(edits[0]![2]).toBe("test-value");
    expect(edits[0]![3]).toBe("");
    expect(wrapper.emitted("edit-end")).toHaveLength(1);
    // 编辑态已关闭（编辑器消失）且单元格显示新值
    expect(wrapper.find("tbody td input").exists()).toBe(false);
    expect(wrapper.find("tbody tr td").text()).toBe("test-value");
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
    // 手动控制帧边界：`handleScroll` 把状态更新合流进一个 rAF，直接断言「派发后立刻变」
    // 会把实现细节写错（真实浏览器里也要等下一帧）。
    const frames: FrameRequestCallback[] = [];
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      frames.push(cb);
      return frames.length;
    });
    try {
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
      // 无守卫：虚拟滚动模式必然渲染滚动容器，`if (container.exists())` 会让断言再次
      // 变成「条件不成立就静默通过」。
      expect(container.exists()).toBe(true);
      expect(wrapper.findAll(".yd-table__tr")[0]!.text()).toContain("User0");

      Object.defineProperty(container.element, "scrollTop", { value: 960, writable: true });
      container.element.dispatchEvent(new Event("scroll"));
      // 合流：帧末之前不更新（同帧多次 scroll 只排一个 rAF）
      expect(frames).toHaveLength(1);
      expect(wrapper.findAll(".yd-table__tr")[0]!.text()).toContain("User0");

      for (const cb of frames.splice(0)) cb(0);
      await nextTick();

      // 帧末：scrollTop 进入窗口计算 → 可视区间前移，顶部行变为 User15
      //（960 / 48 = 20，再减 overscan 5 ⇒ startIndex 15），User0 已移出渲染区间。
      const rows = wrapper.findAll(".yd-table__tr");
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0]!.text()).toContain("User15");
      expect(wrapper.text()).not.toContain("User0");
    } finally {
      rafSpy.mockRestore();
    }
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
    // 无守卫：`rowDrag.enabled` 时三行必然渲染
    const rows = wrapper.findAll("tbody tr");
    expect(rows).toHaveLength(3);
    const secondRow = rows[1]!;

    // dragover 把该行标记为放置目标 → 带 `--drag-over` 类（视觉反馈）
    secondRow.element.dispatchEvent(new Event("dragover", { bubbles: true }));
    await nextTick();
    expect(wrapper.findAll("tbody tr")[1]!.classes()).toContain("yd-table__tr--drag-over");

    // dragleave 复位：目标行失去高亮，其它行从未被标记
    secondRow.element.dispatchEvent(new Event("dragleave", { bubbles: true }));
    await nextTick();
    expect(wrapper.findAll("tbody tr")[1]!.classes()).not.toContain("yd-table__tr--drag-over");
    expect(wrapper.findAll(".yd-table__tr--drag-over")).toHaveLength(0);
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
    // ⚠️ 工具条 title 是中文（`t("markdown.findReplace")` = 「查找替换」）。
    //    原用例找的是 "Find"，恒不命中 ⇒ `if (findBtn)` 把整段静默跳过。
    const findBtn = toolbar.findAll("button").find((b) => b.attributes("title")?.includes("查找"));
    expect(findBtn).toBeDefined();
    await findBtn!.trigger("click");
    await nextTick();
    const findBar = wrapper.find(".yd-markdown__find-replace");
    expect(findBar.exists()).toBe(true);
    await findBar.find("input").setValue("a");
    await nextTick();
    const count = () => wrapper.find(".yd-markdown__find-replace-count").text();
    expect(count()).toBe("1/3");

    const textarea = wrapper.find("textarea").element as HTMLTextAreaElement;
    // 同样中文：`markdown.findNext` = 「下一个」
    const nextBtn = findBar.findAll("button").find((b) => b.attributes("title") === "下一个");
    expect(nextBtn).toBeDefined();

    // 「下一个」的真实语义：选中**下一个匹配**，并在末尾环绕回第一个。
    // 首次：findIndex 为 0、光标在文末(3) ⇒ 找不到 pos >= 3 ⇒ 环绕到 pos 0。
    const expected = [
      { count: "1/3", start: 0, end: 1 },
      { count: "2/3", start: 1, end: 2 },
      { count: "3/3", start: 2, end: 3 },
      { count: "1/3", start: 0, end: 1 }, // 第 4 次环绕
    ];
    for (const step of expected) {
      await nextBtn!.trigger("click");
      await nextTick();
      expect(count()).toBe(step.count);
      expect(textarea.selectionStart).toBe(step.start);
      expect(textarea.selectionEnd).toBe(step.end);
    }
  });
  test("find prev wraps around", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, modelValue: "aaa" } });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    const findBtn = toolbar.findAll("button").find((b) => b.attributes("title")?.includes("查找"));
    expect(findBtn).toBeDefined();
    await findBtn!.trigger("click");
    await nextTick();
    const findBar = wrapper.find(".yd-markdown__find-replace");
    expect(findBar.exists()).toBe(true);
    await findBar.find("input").setValue("a");
    await nextTick();
    const count = () => wrapper.find(".yd-markdown__find-replace-count").text();
    expect(count()).toBe("1/3");

    const textarea = wrapper.find("textarea").element as HTMLTextAreaElement;
    // `markdown.findPrev` = 「上一个」
    const prevBtn = findBar.findAll("button").find((b) => b.attributes("title") === "上一个");
    expect(prevBtn).toBeDefined();

    // 「上一个」从末尾反向走：3/3 → 2/3 → 1/3 → 环绕回 3/3
    const expected = [
      { count: "3/3", start: 2, end: 3 },
      { count: "2/3", start: 1, end: 2 },
      { count: "1/3", start: 0, end: 1 },
      { count: "3/3", start: 2, end: 3 }, // 第 4 次环绕
    ];
    for (const step of expected) {
      await prevBtn!.trigger("click");
      await nextTick();
      expect(count()).toBe(step.count);
      expect(textarea.selectionStart).toBe(step.start);
      expect(textarea.selectionEnd).toBe(step.end);
    }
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
    const findBtn = toolbar.findAll("button").find((b) => b.attributes("title")?.includes("查找"));
    expect(findBtn).toBeDefined();
    await findBtn!.trigger("click");
    await nextTick();
    const findBar = wrapper.find(".yd-markdown__find-replace");
    expect(findBar.exists()).toBe(true);
    const inputs = findBar.findAll("input");
    expect(inputs.length).toBeGreaterThanOrEqual(2);
    await inputs[0]!.setValue("hello");
    await inputs[1]!.setValue("hi");
    await nextTick();

    const textarea = wrapper.find("textarea").element as HTMLTextAreaElement;
    const btn = (title: string) =>
      findBar.findAll("button").find((b) => b.attributes("title") === title);
    // 「替换」/「全部替换」都是中文 title
    expect(btn("替换")).toBeDefined();
    expect(btn("全部替换")).toBeDefined();

    // ⚠️ 「替换」只替换**当前选中**的匹配（`handleReplaceOne` 先看 selection 是否命中），
    //    所以必须先「下一个」把匹配选中，否则它会静默不替换、只推进光标。
    await btn("下一个")!.trigger("click");
    await nextTick();
    expect(textarea.selectionStart).toBe(0);
    expect(textarea.selectionEnd).toBe(5);

    await btn("替换")!.trigger("click");
    await nextTick();

    // 只替换一个：文本变成 "hi world"，其余不变；同时 v-model 回抛
    expect(textarea.value).toBe("hi world");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["hi world"]);
    // 替换后重算匹配：原 "hello" 已消失
    expect(wrapper.find(".yd-markdown__find-replace-count").text()).toBe("无匹配结果");
  });
  test("replace all replaces all", async () => {
    wrapper = mount(YdMarkdown, { props: { editable: true, modelValue: "aaa" } });
    await nextTick();
    const toolbar = wrapper.find("[role=toolbar]");
    const findBtn = toolbar.findAll("button").find((b) => b.attributes("title")?.includes("查找"));
    expect(findBtn).toBeDefined();
    await findBtn!.trigger("click");
    await nextTick();
    const findBar = wrapper.find(".yd-markdown__find-replace");
    expect(findBar.exists()).toBe(true);
    const inputs = findBar.findAll("input");
    expect(inputs.length).toBeGreaterThanOrEqual(2);
    await inputs[0]!.setValue("a");
    await inputs[1]!.setValue("b");
    await nextTick();
    expect(wrapper.find(".yd-markdown__find-replace-count").text()).toBe("1/3");

    const textarea = wrapper.find("textarea").element as HTMLTextAreaElement;
    const replaceAllBtn = findBar
      .findAll("button")
      .find((b) => b.attributes("title") === "全部替换");
    expect(replaceAllBtn).toBeDefined();
    await replaceAllBtn!.trigger("click");
    await nextTick();

    // 全部替换：3 处全变，并回抛 v-model
    expect(textarea.value).toBe("bbb");
    expect(wrapper.emitted("update:modelValue")!.at(-1)).toEqual(["bbb"]);
    // 替换后匹配数清零（缓存被重置）
    expect(wrapper.find(".yd-markdown__find-replace-count").text()).toBe("无匹配结果");
  });
});
describe("YdMarkdown — code block copy", () => {
  let wrapper;
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    wrapper?.unmount();
    document.body.innerHTML = "";
  });
  test("code block copy button click", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    // ⚠️ 代码块前面必须有一个顶层节点（这里用标题）。原因：本文件的 `marked` 替身没有
    //    `lexer`/`parser`，`buildMarkdownBlocks` 会退回**整篇**渲染，而 happy-dom 的
    //    DOMPurify 会剥掉片段里**第一个顶层元素**的标签（见 utils/sanitize-html.ts 头注）。
    //    若围栏是第一个节点，`.hljs-pre` 的 class 会被剥掉，而 `handleContentClick`
    //    正是靠 `btn.closest(".hljs-pre")` 找代码文本 —— 于是点击合法地早退。
    //    真浏览器没有该缺陷；块级渲染路径也用标记 div 绕开了它。
    wrapper = mount(YdMarkdown, {
      props: { modelValue: "# Title\n\n```js\nconst x = 1;\n```" },
    });
    await vi.advanceTimersByTimeAsync(200);
    await nextTick();
    const copyBtn = wrapper.find(".hljs-copy");
    // 无守卫：渲染完成后复制按钮必然存在
    expect(copyBtn.exists()).toBe(true);
    expect(wrapper.find(".hljs-pre").exists()).toBe(true);
    // 初始文案来自 marked 替身（硬编码 "Copy"），不是组件 i18n —— 故只断言非空，
    // 真正由组件驱动的文案在点击后（`t("markdown.copied")`）与复位后（`t("markdown.copy")`）。
    expect(copyBtn.text()).toBe("Copy");

    await copyBtn.trigger("click");
    await vi.advanceTimersByTimeAsync(0);
    await nextTick();

    // 复制载荷 = 代码块 textContent（trim 掉围栏尾换行），且按钮进入「已复制」态
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith("const x = 1;");
    expect(copyBtn.text()).toBe("已复制");

    // 2s 后文案复位（setTimeout 在 handleContentClick 里）
    await vi.advanceTimersByTimeAsync(2000);
    expect(copyBtn.text()).toBe("复制");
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
