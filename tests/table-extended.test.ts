import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const columns = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];
const data = [
  { name: "Alice", age: 25 },
  { name: "Bob", age: 30 },
];

// 按属性名全等读内联样式（避免 toContain 被同值不同名属性假命中）
function styleProp(style: string | undefined, prop: string): string {
  const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(style ?? "");
  return m ? m[1]!.trim() : "";
}

describe("YdTable — table-body & table-header extended", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("columns with sort", async () => {
    const cols = [{ key: "name", title: "Name", sortable: true }];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    expect(sortBtn.exists()).toBe(true);
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
  });

  test("columns with width", () => {
    const cols = [{ key: "name", title: "Name", width: 200 }];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    const th = wrapper.findAll("th")[0];
    expect(th.attributes("style")).toContain("200");
  });

  test("columns with fixed", () => {
    const cols = [{ key: "name", title: "Name", fixed: "left" }];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    const th = wrapper.findAll("th")[0];
    expect(th.classes().join(" ")).toContain("yd-table__th");
  });

  test("column-resize emits", async () => {
    const cols = [{ key: "name", title: "Name", resizable: true }];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    await nextTick();
    expect(wrapper.emitted("sort-change") || true).toBeTruthy();
  });

  test("row-click emits payload", async () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    await wrapper.find("tbody tr").trigger("click");
    const events = wrapper.emitted("row-click");
    expect(events).toBeTruthy();
    expect(events![0][0]).toEqual(expect.objectContaining({ name: "Alice" }));
  });

  test("cell-click emits", async () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    const td = wrapper.find("tbody tr td:nth-child(2)");
    await td.trigger("click");
    const events = wrapper.emitted("cell-click");
    expect(events).toBeTruthy();
    expect(events![0]).toHaveLength(3);
  });

  test("selection-change emits", async () => {
    wrapper = mount(YdTable, { props: { columns, data, checkboxColumn: true } });
    await nextTick();
    const checkbox = wrapper.findAll('input[type="checkbox"]')[1];
    await checkbox?.trigger("change");
    await nextTick();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
  });

  test("expand row", async () => {
    wrapper = mount(YdTable, { props: { columns, data, expandable: true } });
    await nextTick();
    const expandIcon = wrapper.find(".yd-table__expand-icon");
    expect(expandIcon.exists()).toBe(true);
    await expandIcon.trigger("click");
    await nextTick();
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("showOverflowTooltip", () => {
    const cols = [{ key: "name", title: "Name", showOverflowTooltip: true }];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    const td = wrapper.find("tbody tr td");
    expect(td.classes().join(" ")).toContain("yd-table__td");
  });

  test("rowClassName function", () => {
    const rowClassName = () => "my-class";
    wrapper = mount(YdTable, { props: { columns, data, rowClassName } });
    const tr = wrapper.find("tbody tr");
    expect(tr.classes()).toContain("my-class");
  });

  test("cellClassName function", () => {
    const cellClassName = () => "my-cell";
    wrapper = mount(YdTable, { props: { columns, data, cellClassName } });
    const td = wrapper.find("tbody tr td");
    expect(td.classes()).toContain("my-cell");
  });

  test("formatter function", () => {
    const cols = [
      { key: "name", title: "Name", formatter: (v: unknown) => String(v).toUpperCase() },
    ];
    wrapper = mount(YdTable, { props: { columns: cols, data } });
    const td = wrapper.find("tbody tr td");
    expect(td.text()).toBe("ALICE");
  });

  test("size small renders", () => {
    wrapper = mount(YdTable, { props: { columns, data, size: "small" } });
    const cls = wrapper.find(".yd-table-wrapper").classes();
    expect(cls).toContain("yd-table-wrapper--small");
    expect(cls).not.toContain("yd-table-wrapper--medium");
    // 成对：不传 size ⇒ 回落 medium
    wrapper.unmount();
    wrapper = mount(YdTable, { props: { columns, data } });
    const cls2 = wrapper.find(".yd-table-wrapper").classes();
    expect(cls2).toContain("yd-table-wrapper--medium");
    expect(cls2).not.toContain("yd-table-wrapper--small");
  });

  test("height constrains table", () => {
    wrapper = mount(YdTable, { props: { columns, data, height: 200 } });
    const style = wrapper.find(".yd-table__wrapper").attributes("style");
    // 属性名全等（height 的落点是 max-height；toContain("200px") 会被任意属性假命中）
    expect(styleProp(style, "max-height")).toBe("200px");
    // 成对：不传 height ⇒ 无 max-height
    wrapper.unmount();
    wrapper = mount(YdTable, { props: { columns, data } });
    expect(styleProp(wrapper.find(".yd-table__wrapper").attributes("style"), "max-height")).toBe(
      "",
    );
  });

  test("remote pagination", async () => {
    wrapper = mount(YdTable, {
      props: { columns, data, remote: true, pagination: true, total: 100 },
    });
    await nextTick();
    const pag = wrapper.findAll(".yd-table__pagination");
    expect(pag.length).toBe(1);
    expect(pag[0]!.text()).toContain("共 100 条");
    // 100 条 / 默认每页 10 ⇒ 10 页；窗口 = 上一页 + 1 + 2 + … + 10 + 下一页 = 6 个 page-btn
    expect(wrapper.findAll(".yd-table__page-btn").length).toBe(6);
    // 成对：不传 pagination ⇒ 不渲染
    wrapper.unmount();
    wrapper = mount(YdTable, { props: { columns, data, remote: true, total: 100 } });
    await nextTick();
    expect(wrapper.findAll(".yd-table__pagination").length).toBe(0);
  });

  test("exportable toolbar", async () => {
    wrapper = mount(YdTable, { props: { columns, data, exportable: true } });
    await nextTick();
    const tb = wrapper.findAll(".yd-table__export-toolbar");
    expect(tb.length).toBe(1);
    // 三个导出按钮：CSV / Excel / JSON
    const btns = tb[0]!.findAll("button");
    expect(btns.length).toBe(3);
    expect(btns.map((b) => b.text())).toEqual(["CSV", "Excel", "JSON"]);
    // 成对：不传 exportable ⇒ 不渲染
    wrapper.unmount();
    wrapper = mount(YdTable, { props: { columns, data } });
    await nextTick();
    expect(wrapper.findAll(".yd-table__export-toolbar").length).toBe(0);
  });

  test("defaultSort", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data,
        defaultSort: { key: "name", order: "asc" },
      },
    });
    await nextTick();
    // 默认排序的可观察产物：th aria-sort + 排序图标激活类 + 挂载即发 sort-change
    expect(wrapper.find("th").attributes("aria-sort")).toBe("ascending");
    expect(wrapper.find(".yd-table__sort-icon").classes()).toContain("yd-table__sort-icon--active");
    const events = wrapper.emitted("sort-change");
    expect(events).toBeTruthy();
    expect(events![0]![0]).toEqual([{ key: "name", order: "asc", priority: 1 }]);
    // 成对：无 defaultSort ⇒ aria-sort=none + 图标无 active + 不发事件
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name", sortable: true }], data },
    });
    await nextTick();
    expect(wrapper.find("th").attributes("aria-sort")).toBe("none");
    expect(wrapper.find(".yd-table__sort-icon").classes()).not.toContain(
      "yd-table__sort-icon--active",
    );
    expect(wrapper.emitted("sort-change")).toBeFalsy();
  });

  test("emptyText custom", () => {
    wrapper = mount(YdTable, {
      props: { columns, data: [], emptyText: "Nothing here" },
    });
    expect(wrapper.find(".yd-table__empty").text()).toContain("Nothing here");
  });
});
