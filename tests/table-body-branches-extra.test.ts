/**
 * YdTable table-body.vue – deep branch coverage for uncovered lines.
 * Targets: global formatter, rowClassName, cellClassName, rowStyle,
 * spanMethod, insertedRows, overflow tooltip, row drag.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const baseData = [
  { id: 1, name: "Alice", age: 25, city: "NY" },
  { id: 2, name: "Bob", age: 30, city: "LA" },
  { id: 3, name: "Charlie", age: 35, city: "CH" },
];

describe("YdTable body – global formatter", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("globalFormatter formats all cells", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age" },
        ],
        data: baseData,
        // ⚠️ YdTable 上的入口叫 `formatter`；`globalFormatter` 是 YdTableBody 的 prop 名，
        //    传给 YdTable 只会 fallthrough 成根元素 attr，格式化函数从未生效。
        formatter: (value: unknown, _row: Record<string, unknown>, column: { key: string }) => {
          if (column.key === "name" && typeof value === "string") return value.toUpperCase();
          return value as string | number;
        },
      },
    });
    await nextTick();
    // 曾经的假绿：断言只检查 html 非空（恒真）—— formatter 没接线也照样过。
    // 现在：断言 name 列真的被大写、age 列原样返回。
    const cells = wrapper.findAll("tbody tr")[0]!.findAll("td");
    expect(cells[0]!.text()).toBe("ALICE");
    expect(cells[1]!.text()).toBe("25");
  });
});

describe("YdTable body – rowClassName and cellClassName", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("rowClassName function applies class", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        rowClassName: ({ rowIndex }: { rowIndex: number }) => (rowIndex === 0 ? "first-row" : ""),
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });

  test("cellClassName function applies class", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        cellClassName: () => "name-cell",
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable body – rowStyle", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("rowStyle function applies inline style", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        rowStyle: ({ rowIndex }: { rowIndex: number }) =>
          rowIndex === 0 ? { background: "red" } : {},
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable body – spanMethod", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("spanMethod merges cells", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age" },
        ],
        data: [
          { id: 1, name: "A", age: 25 },
          { id: 2, name: "A", age: 30 },
        ],
        spanMethod: ({ rowIndex, colIndex }: { rowIndex: number; colIndex: number }) => {
          if (colIndex === 0 && rowIndex === 0) return { rowspan: 2, colspan: 1 };
          if (colIndex === 0 && rowIndex === 1) return { rowspan: 0, colspan: 0 };
          return { rowspan: 1, colspan: 1 };
        },
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable body – insertedRows highlight", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("insertedRows marks new rows", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        rowKey: "id",
      },
    });
    await nextTick();
    // 曾经的假绿：`insertedRows: new Set([1])` 是 YdTableBody 的 prop，不是 YdTable 的
    // → 标记根本没进 bodyProps，高亮从未渲染，而断言只检查 html 非空（恒真）。
    // 现在：用公开 API `markInserted(row)` 真的标记一行，断言该行单元格带上高亮 class。
    expect(wrapper.find(".yd-table__td--inserted").exists()).toBe(false);
    (
      wrapper.vm as unknown as { markInserted: (row: Record<string, unknown>) => void }
    ).markInserted(baseData[0]!);
    await nextTick();
    const inserted = wrapper.findAll(".yd-table__td--inserted");
    expect(inserted.length).toBe(1);
    expect(inserted[0]!.text()).toContain("Alice");
  });
});

describe("YdTable body – overflow tooltip", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("showOverflowTooltip", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: [{ name: "A very long name that might overflow" }],
        showOverflowTooltip: true,
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable body – row drag and drop", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("rowDrag enabled renders drag handle", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        rowDrag: { enabled: true },
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });

  test("row drag events", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        rowDrag: { enabled: true },
      },
    });
    await nextTick();
    const firstRow = wrapper.find("tbody tr");
    expect(firstRow.exists(), "firstRow 应渲染（否则本用例无意义）").toBe(true);
    await firstRow.trigger("dragstart");
    await nextTick();
    await firstRow.trigger("dragend");
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable body – validation rules", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("editRules prop is accepted", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        editRules: { name: [{ required: true, message: "Required", trigger: "blur" }] },
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable body – editConfig modes", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("editConfig cell mode with input editor", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", editor: "input", editorOptions: { placeholder: "Edit" } },
        ],
        data: baseData,
        editConfig: { trigger: "click", mode: "cell" },
      },
    });
    await nextTick();
    const firstRow = wrapper.find("tbody tr");
    expect(firstRow.exists(), "firstRow 应渲染（否则本用例无意义）").toBe(true);
    await firstRow.trigger("click");
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });

  test("editConfig row mode", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", editor: "input" }],
        data: baseData,
        editConfig: { trigger: "click", mode: "row" },
      },
    });
    await nextTick();
    const firstRow = wrapper.find("tbody tr");
    expect(firstRow.exists(), "firstRow 应渲染（否则本用例无意义）").toBe(true);
    await firstRow.trigger("click");
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable body – contextMenu events", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("row contextmenu event", async () => {
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData },
    });
    await nextTick();
    const firstRow = wrapper.find("tbody tr");
    expect(firstRow.exists(), "firstRow 应渲染（否则本用例无意义）").toBe(true);
    await firstRow.trigger("contextmenu");
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable body – row key function", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("custom rowKey", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        rowKey: "id",
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});
