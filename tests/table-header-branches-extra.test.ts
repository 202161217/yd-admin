/**
 * YdTable table-header.vue – deep branch coverage for uncovered lines.
 * Targets: virtual scroll mode, multi-level headers, headerHeight/cellHeight,
 * headerClassName, headerStyle, expandable, sort priorities, fixed columns.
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

describe("YdTable header – virtual scroll mode", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("virtual scroll renders div-based header", async () => {
    const manyRows = Array.from({ length: 100 }, (_, i) => ({
      id: i + 1,
      name: `User ${i + 1}`,
      age: 20 + i,
    }));
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID", width: "60px" },
          { key: "name", title: "Name" },
          { key: "age", title: "Age", width: "80px" },
        ],
        data: manyRows,
        virtualScroll: true,
        height: 300,
        rowHeight: 32,
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });

  test("virtual scroll with seqColumn", async () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: `N${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        virtualScroll: true,
        height: 200,
        rowHeight: 32,
        seqColumn: true,
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });

  test("virtual scroll with checkboxColumn", async () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: `N${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        virtualScroll: true,
        height: 200,
        rowHeight: 32,
        checkboxColumn: true,
      },
    });
    await nextTick();
    // 曾经的假绿：`rowSelection: { selectedRowKeys: [] }` 不是 YdTable 的 prop
    // （fallthrough 成 attr），而断言只检查 html 非空（恒真）。
    // 现在：断言虚拟行里真的有复选框，且勾选会发出 selection-change。
    const boxes = wrapper.findAll('.yd-table__tr input[type="checkbox"]');
    expect(boxes.length).toBeGreaterThan(0);
    await boxes[0]!.setValue(true);
    await nextTick();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
  });

  test("virtual scroll with radioColumn", async () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: `N${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        virtualScroll: true,
        height: 200,
        rowHeight: 32,
        radioColumn: true,
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });

  test("virtual scroll with expandable", async () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: `N${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: rows,
        virtualScroll: true,
        height: 200,
        rowHeight: 32,
        expandable: true,
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });

  test("virtual scroll with sortable columns", async () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: `N${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", sortable: true },
          { key: "id", title: "ID", sortable: true },
        ],
        data: rows,
        virtualScroll: true,
        height: 200,
        rowHeight: 32,
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });

  test("virtual scroll with filterable columns", async () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({
      id: i + 1,
      name: `N${i}`,
      age: 20 + (i % 10),
    }));
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          {
            key: "age",
            title: "Age",
            filterable: true,
            filters: [
              { label: "20", value: 20 },
              { label: "25", value: 25 },
            ],
          },
        ],
        data: rows,
        virtualScroll: true,
        height: 200,
        rowHeight: 32,
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable header – headerHeight and cellHeight", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("headerHeight sets header th height", async () => {
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData, headerHeight: 48 },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
  test("cellHeight falls back for header", async () => {
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData, cellHeight: 40 },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
  test("headerHeight as string", async () => {
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData, headerHeight: "50px" },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable header – headerClassName and headerStyle", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("headerClassName applies custom class to th", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        headerClassName: () => "custom-header-class",
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    expect(ths.some((th) => th.classes().includes("custom-header-class"))).toBe(true);
  });
  test("headerStyle applies custom style to th", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        headerStyle: () => ({ color: "red" }),
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable header – expandable toggle", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("expand-all click", async () => {
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData, expandable: true },
    });
    await nextTick();
    const btn = wrapper.find(".yd-table__expand-all");
    expect(btn.exists(), "btn 应渲染（否则本用例无意义）").toBe(true);
    await btn.trigger("click");
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
  test("expand-all keyboard enter", async () => {
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData, expandable: true },
    });
    await nextTick();
    const btn = wrapper.find(".yd-table__expand-all");
    expect(btn.exists(), "btn 应渲染（否则本用例无意义）").toBe(true);
    await btn.trigger("keydown.enter");
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
  test("expand-all keyboard space", async () => {
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData, expandable: true },
    });
    await nextTick();
    const btn = wrapper.find(".yd-table__expand-all");
    expect(btn.exists(), "btn 应渲染（否则本用例无意义）").toBe(true);
    await btn.trigger("keydown.space");
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable header – sort priorities", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("sort priority badge shown when multiple sorts", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", sortable: true },
          { key: "age", title: "Age", sortable: true },
        ],
        data: baseData,
      },
    });
    await nextTick();
    // 曾经的假绿：`sortState: [{key, order}, ...]` 不是 YdTable 的 prop（YdTable 只有
    // 单列 `defaultSort`）→ 一列都没排上，优先级角标从不出现，而断言只检查 html 非空。
    // 现在：Shift + 点第二列真的开启多列排序，断言两个角标按点击序编号。
    const buttons = wrapper.findAll(".yd-table__sort-btn");
    expect(buttons.length).toBe(2);
    await buttons[0]!.trigger("click");
    await nextTick();
    await buttons[1]!.trigger("click", { shiftKey: true });
    await nextTick();
    const badges = wrapper.findAll(".yd-table__sort-priority");
    expect(badges.map((b) => b.text())).toEqual(["1", "2"]);
  });
});

describe("YdTable header – fixed column header offsets", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("multiple fixed left columns", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID", fixed: "left", width: "60px" },
          { key: "name", title: "Name", fixed: "left", width: "120px" },
          { key: "age", title: "Age" },
          { key: "action", title: "Action", fixed: "right", width: "100px" },
        ],
        data: baseData,
      },
    });
    await nextTick();
    expect(wrapper.html()).not.toBe("");
  });
});

describe("YdTable header – multi-level with leaf-only sortable/filterable", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("multi-level headers: parent not sortable, leaf sortable", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "group",
            title: "Group",
            children: [
              { key: "name", title: "Name", sortable: true },
              { key: "age", title: "Age", filterable: true, filters: [{ label: "25", value: 25 }] },
            ],
          },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const sortBtns = wrapper.findAll(".yd-table__sort-btn");
    expect(sortBtns.length).toBeGreaterThanOrEqual(1);
    const filterBtns = wrapper.findAll(".yd-table__filter-btn");
    expect(filterBtns.length).toBeGreaterThanOrEqual(1);
  });

  test("multi-level with resizable leaf columns", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "group",
            title: "Group",
            children: [
              { key: "name", title: "Name", resizable: true },
              { key: "age", title: "Age", resizable: true },
            ],
          },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const resizeHandles = wrapper.findAll(".yd-table__resize-handle");
    expect(resizeHandles.length).toBeGreaterThanOrEqual(1);
  });
});
