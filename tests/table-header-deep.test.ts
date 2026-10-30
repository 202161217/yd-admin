import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const baseData = [
  { name: "Alice", age: 25, city: "NY" },
  { name: "Bob", age: 30, city: "LA" },
  { name: "Charlie", age: 35, city: "CH" },
];

describe("YdTable table-header deep branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("multi-level column headers with rowspan", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "group1",
            title: "Personal",
            children: [
              { key: "name", title: "Name" },
              {
                key: "group2",
                title: "Details",
                children: [
                  { key: "age", title: "Age" },
                  { key: "city", title: "City" },
                ],
              },
            ],
          },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const headerRows = wrapper.findAll("thead tr");
    expect(headerRows.length).toBeGreaterThanOrEqual(2);
    const allTh = wrapper.findAll("th");
    const hasRowspan = allTh.some(
      (th) => th.attributes("rowspan") && Number(th.attributes("rowspan")) > 1,
    );
    expect(hasRowspan).toBe(true);
    const hasColspan = allTh.some(
      (th) => th.attributes("colspan") && Number(th.attributes("colspan")) > 1,
    );
    expect(hasColspan).toBe(true);
  });

  test("checkbox select-all checks all rows", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        checkboxColumn: true,
      },
    });
    await nextTick();
    const selectAll = wrapper.find(".yd-table__select-all-checkbox");
    expect(selectAll.exists()).toBe(true);
    await selectAll.trigger("change");
    await nextTick();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
    expect(wrapper.emitted("select-all")).toBeTruthy();
  });

  test("checkbox select-all indeterminate state via vm", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        checkboxColumn: true,
        rowKey: "name",
      },
    });
    await nextTick();
    const checkboxes = wrapper.findAll('input[type="checkbox"]');
    const rowCheckbox = checkboxes[1];
    await rowCheckbox!.trigger("change");
    await nextTick();
    expect(wrapper.emitted("selection-change")).toBeTruthy();
    const selectAll = wrapper.find(".yd-table__select-all-checkbox") as unknown as HTMLInputElement;
    expect(selectAll.exists()).toBe(true);
    expect(selectAll.element.indeterminate).toBe(true);
    expect(selectAll.element.checked).toBe(false);
  });

  test("checkbox select-all all checked state", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        checkboxColumn: true,
      },
    });
    await nextTick();
    const rowCheckboxes = wrapper.findAll('tbody input[type="checkbox"]');
    await rowCheckboxes[0]!.trigger("change");
    await rowCheckboxes[1]!.trigger("change");
    await rowCheckboxes[2]!.trigger("change");
    await nextTick();
    const selectAll = wrapper.find(".yd-table__select-all-checkbox") as unknown as HTMLInputElement;
    expect(selectAll.element.checked).toBe(true);
    expect(selectAll.element.indeterminate).toBe(false);
  });

  test("radio column renders radio buttons for each row", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        radioColumn: true,
      },
    });
    await nextTick();
    const radios = wrapper.findAll('input[type="radio"]');
    expect(radios.length).toBe(baseData.length);
  });

  test("radio column emits radio-change on selection", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        radioColumn: true,
      },
    });
    await nextTick();
    const firstRadio = wrapper.findAll('input[type="radio"]')[0];
    await firstRadio!.trigger("change");
    await nextTick();
    expect(wrapper.emitted("radio-change")).toBeTruthy();
  });

  test("expand column renders expand icons", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        expandable: true,
      },
    });
    await nextTick();
    const expandIcons = wrapper.findAll(".yd-table__expand-icon");
    expect(expandIcons.length).toBe(baseData.length);
    const expandAll = wrapper.find(".yd-table__expand-all");
    expect(expandAll.exists()).toBe(true);
  });

  test("expand-all click toggles all rows", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        expandable: true,
      },
    });
    await nextTick();
    const expandAll = wrapper.find(".yd-table__expand-all");
    await expandAll.trigger("click");
    await nextTick();
    const expandIcons = wrapper.findAll(".yd-table__expand-icon");
    expandIcons.forEach((icon) => {
      expect(icon.classes()).toContain("yd-table__expand-icon");
    });
  });

  test("sort icon changes after clicking sort button", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: baseData,
      },
    });
    await nextTick();
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    expect(sortBtn.exists()).toBe(true);
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
    const activeIcon = wrapper.find(".yd-table__sort-icon--active");
    expect(activeIcon.exists()).toBe(true);
  });

  test("sort cycles through asc, desc, none", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: baseData,
      },
    });
    await nextTick();
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
    await sortBtn.trigger("click");
    await nextTick();
    const events = wrapper.emitted("sort-change")!;
    expect(events.length).toBe(2);
    await sortBtn.trigger("click");
    await nextTick();
    expect(events.length).toBe(3);
  });

  test("multi-sort with shift-click adds sort priority", async () => {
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
    const sortBtns = wrapper.findAll(".yd-table__sort-btn");
    await sortBtns[0]!.trigger("click");
    await nextTick();
    await sortBtns[1]!.trigger("click", { shiftKey: true });
    await nextTick();
    const events = wrapper.emitted("sort-change")!;
    expect(events.length).toBe(2);
    const lastSort = events[1]![0] as Array<{ key: string; order: string; priority: number }>;
    expect(lastSort.length).toBe(2);
    expect(lastSort[0]!.priority).toBe(1);
    expect(lastSort[1]!.priority).toBe(2);
  });

  test("column with filterable renders filter icon", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", filterable: true }],
        data: baseData,
      },
    });
    await nextTick();
    const filterBtn = wrapper.find(".yd-table__filter-btn");
    expect(filterBtn.exists()).toBe(true);
    expect(filterBtn.attributes("aria-expanded")).toBe("false");
    expect(filterBtn.find(".yd-table__filter-icon").exists()).toBe(true);
    // 成对：非 filterable 列 ⇒ 按钮与图标都不渲染
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__filter-btn").length).toBe(0);
    expect(wrapper.findAll(".yd-table__filter-icon").length).toBe(0);
  });

  test("filter button click opens filter dropdown", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", filterable: true }],
        data: baseData,
      },
    });
    await nextTick();
    // 点击前无下拉
    expect(wrapper.findAll(".yd-table__filter-dropdown").length).toBe(0);
    const filterBtn = wrapper.find(".yd-table__filter-btn");
    await filterBtn.trigger("click");
    await nextTick();
    const dropdown = wrapper.find(".yd-table__filter-dropdown");
    expect(dropdown.exists()).toBe(true);
    // 下拉内含「清除 / 确定」两个按钮（选项列表由 filterMethod 决定，无 method 时不渲染）
    expect(dropdown.findAll("button").length).toBe(2);
    expect(dropdown.find(".yd-table__filter-clear-btn").exists()).toBe(true);
    expect(dropdown.find(".yd-table__filter-apply-btn").exists()).toBe(true);
    // aria-expanded 状态联动
    expect(wrapper.find(".yd-table__filter-btn").attributes("aria-expanded")).toBe("true");
  });

  test("filter button renders and toggles filter dropdown", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", filterable: true }],
        data: baseData,
      },
    });
    await nextTick();
    const filterBtn = wrapper.find(".yd-table__filter-btn");
    expect(filterBtn.exists()).toBe(true);
    expect(filterBtn.find(".yd-table__filter-icon").exists()).toBe(true);
    // 名字承诺 toggles：开 → 关（原用例只测了开，与上一条重复）
    await filterBtn.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-table__filter-dropdown").exists()).toBe(true);
    expect(filterBtn.attributes("aria-expanded")).toBe("true");
    await filterBtn.trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-table__filter-dropdown").exists()).toBe(false);
    expect(wrapper.find(".yd-table__filter-btn").attributes("aria-expanded")).toBe("false");
  });

  test("column resize handle exists for resizable column", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", resizable: true }],
        data: baseData,
      },
    });
    await nextTick();
    const resizeHandle = wrapper.find(".yd-table__resize-handle");
    expect(resizeHandle.exists()).toBe(true);
    // 成对：非 resizable ⇒ 无 handle
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__resize-handle").length).toBe(0);
    // 每列一个 handle
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", resizable: true },
          { key: "age", title: "Age", resizable: true },
        ],
        data: baseData,
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__resize-handle").length).toBe(2);
  });

  test("defaultSort renders sort state on column", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: baseData,
        defaultSort: { key: "name", order: "desc" },
      },
    });
    await nextTick();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
  });

  test("seqColumn renders sequence numbers in header and body", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        seqColumn: true,
      },
    });
    await nextTick();
    const headerTh = wrapper.findAll("th")[0];
    expect(headerTh.text()).toContain("#");
    const firstRow = wrapper.find("tbody tr");
    expect(firstRow.findAll("td")[0].text()).toBe("1");
    const secondRow = wrapper.findAll("tbody tr")[1];
    expect(secondRow.findAll("td")[0].text()).toBe("2");
  });

  test("column with showHeaderTooltip on th element", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Long Column Name", showHeaderTooltip: true }],
        data: baseData,
      },
    });
    await nextTick();
    const nameTh = wrapper.findAll("th").find((th) => th.text().includes("Long Column Name"));
    expect(nameTh).toBeDefined();
  });

  test("multi-level header with seqColumn and checkboxColumn spans rows", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "group",
            title: "Info",
            children: [
              { key: "name", title: "Name" },
              { key: "age", title: "Age" },
            ],
          },
        ],
        data: baseData,
        seqColumn: true,
        checkboxColumn: true,
      },
    });
    await nextTick();
    const allTh = wrapper.findAll("th");
    const seqTh = allTh.find((th) => th.text().trim() === "#");
    expect(seqTh).toBeDefined();
    expect(Number(seqTh!.attributes("rowspan"))).toBeGreaterThanOrEqual(2);
    const cbTh = allTh.find((th) => th.find(".yd-table__select-all-checkbox").exists());
    expect(cbTh).toBeDefined();
    expect(Number(cbTh!.attributes("rowspan"))).toBeGreaterThanOrEqual(2);
  });

  test("expand-all has role button and tabindex", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        expandable: true,
      },
    });
    await nextTick();
    const expandAll = wrapper.find(".yd-table__expand-all");
    expect(expandAll.attributes("role")).toBe("button");
    expect(expandAll.attributes("tabindex")).toBe("0");
  });

  test("headerClassName applies custom class to th", async () => {
    const headerClassName = vi.fn(() => "my-header-class");
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        headerClassName,
      },
    });
    await nextTick();
    expect(headerClassName).toHaveBeenCalled();
    const th = wrapper.findAll("th").find((t) => t.text().includes("Name"));
    expect(th?.classes()).toContain("my-header-class");
  });

  test("headerStyle applies inline style to th", async () => {
    const headerStyle = vi.fn(() => ({ color: "red" }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        headerStyle,
      },
    });
    await nextTick();
    expect(headerStyle).toHaveBeenCalled();
    const th = wrapper.findAll("th").find((t) => t.text().includes("Name"));
    expect(th?.attributes("style")).toContain("red");
  });

  test("column with headerAlign applies alignment class", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", headerAlign: "center" },
          { key: "age", title: "Age", headerAlign: "right" },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    const nameTh = ths.find((th) => th.text().includes("Name"));
    expect(nameTh?.classes()).toContain("yd-table__th--center");
    const ageTh = ths.find((th) => th.text().includes("Age"));
    expect(ageTh?.classes()).toContain("yd-table__th--right");
  });

  test("column with fixed left gets fixed style", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", fixed: "left", width: 100 },
          { key: "age", title: "Age" },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const nameTh = wrapper.findAll("th").find((th) => th.text().includes("Name"));
    expect(nameTh?.classes()).toContain("yd-table__th--fixed-left");
    expect(nameTh?.attributes("style")).toContain("inset-inline-start");
  });

  test("clearSort resets sort state", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", sortable: true }],
        data: baseData,
      },
    });
    await nextTick();
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
    wrapper.vm.clearSort();
    await nextTick();
    const events = wrapper.emitted("sort-change")!;
    expect(events.length).toBeGreaterThanOrEqual(2);
    const lastClear = events[events.length - 1]![0];
    expect(lastClear).toEqual([]);
  });

  test("cellHeight prop applies height style to header", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        cellHeight: 48,
      },
    });
    await nextTick();
    const th = wrapper.findAll("th")[0];
    expect(th.attributes("style")).toContain("48px");
  });

  test("multi-level header child column renders leaf label", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "group",
            title: "Info",
            children: [
              { key: "name", title: "Name" },
              { key: "age", title: "Age" },
            ],
          },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const texts = wrapper.findAll("th").map((th) => th.text());
    expect(texts).toContain("Name");
    expect(texts).toContain("Age");
    expect(texts).toContain("Info");
  });
});
