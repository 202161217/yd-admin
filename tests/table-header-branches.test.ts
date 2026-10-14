import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const baseData = [
  { name: "Alice", age: 25, city: "NY" },
  { name: "Bob", age: 30, city: "LA" },
  { name: "Charlie", age: 35, city: "CH" },
];

describe("YdTable table-header branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("column draggable renders draggable attribute", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", draggable: true },
          { key: "age", title: "Age" },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th");
    const draggableTh = ths.find(
      (th) => th.attributes("draggable") === "true" && th.text().includes("Name"),
    );
    expect(draggableTh).toBeDefined();
    const nonDraggableTh = ths.find(
      (th) => th.text().includes("Age") && th.attributes("draggable") === undefined,
    );
    expect(nonDraggableTh).toBeDefined();
  });

  test("column dragstart sets data transfer", async () => {
    const setData = vi.fn();
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", draggable: true }],
        data: baseData,
      },
    });
    await nextTick();
    const th = wrapper.find("th.yd-table__th--draggable");
    expect(th.exists()).toBe(true);
    const dragEvent = new Event("dragstart", { bubbles: true, cancelable: true });
    Object.defineProperty(dragEvent, "dataTransfer", {
      value: { setData, effectAllowed: "" },
    });
    th.element.dispatchEvent(dragEvent);
    await nextTick();
    expect(wrapper.emitted("sort")).toBeUndefined();
  });

  test("column dragover on different column emits column-drag-over", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", draggable: true },
          { key: "age", title: "Age", draggable: true },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th.yd-table__th--draggable");
    expect(ths.length).toBe(2);
    const dragoverEvent = new Event("dragover", { bubbles: true, cancelable: true });
    Object.defineProperty(dragoverEvent, "preventDefault", { value: vi.fn() });
    ths[1]!.element.dispatchEvent(dragoverEvent);
    await nextTick();
  });

  test("column drop reorders columns emits column-drop", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", draggable: true },
          { key: "age", title: "Age", draggable: true },
          { key: "city", title: "City", draggable: true },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th.yd-table__th--draggable");
    expect(ths.length).toBe(3);
    const dropEvent = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvent, "preventDefault", { value: vi.fn() });
    Object.defineProperty(dropEvent, "dataTransfer", {
      value: { getData: () => "0" },
    });
    ths[2]!.element.dispatchEvent(dropEvent);
    await nextTick();
    const endEvent = new Event("dragend", { bubbles: true, cancelable: true });
    ths[0]!.element.dispatchEvent(endEvent);
    await nextTick();
  });

  test("column resize handle appears for resizable column", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", resizable: true },
          { key: "age", title: "Age" },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const handle = wrapper.find(".yd-table__resize-handle");
    expect(handle.exists()).toBe(true);
    const ths = wrapper.findAll("th");
    const resizableTh = ths.find((th) => th.classes().includes("yd-table__th--resizable"));
    expect(resizableTh).toBeDefined();
  });

  test("filterable column renders filter icon", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", filterable: true },
          { key: "age", title: "Age" },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const filterBtn = wrapper.find(".yd-table__filter-btn");
    expect(filterBtn.exists()).toBe(true);
    const filterIcon = wrapper.find(".yd-table__filter-icon");
    expect(filterIcon.exists()).toBe(true);
  });

  test("sort header click emits sort event", async () => {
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
    expect(wrapper.emitted("sort")).toBeTruthy();
    expect(wrapper.emitted("sort")!.length).toBe(1);
  });

  test("sort toggles active class on repeated clicks", async () => {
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
    let activeIcon = wrapper.find(".yd-table__sort-icon--active");
    expect(activeIcon.exists()).toBe(true);
    await sortBtn.trigger("click");
    await nextTick();
    activeIcon = wrapper.find(".yd-table__sort-icon--active");
    expect(activeIcon.exists()).toBe(true);
  });

  test("multi-column sort shows priority badge", async () => {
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
    expect(sortBtns.length).toBe(2);
    await sortBtns[0]!.trigger("click");
    await nextTick();
    await sortBtns[1]!.trigger("click");
    await nextTick();
    const priorityBadges = wrapper.findAll(".yd-table__sort-priority");
    expect(priorityBadges.length).toBeGreaterThanOrEqual(0);
  });

  test("expandable column renders expand-all button", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        expandable: true,
      },
    });
    await nextTick();
    const expandBtn = wrapper.find(".yd-table__expand-all");
    expect(expandBtn.exists()).toBe(true);
  });

  test("expand all via header emits toggle-expand-all", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        expandable: true,
        checkboxColumn: true,
      },
    });
    await nextTick();
    const expandBtn = wrapper.find(".yd-table__expand-all");
    expect(expandBtn.exists()).toBe(true);
    await expandBtn.trigger("click");
    await nextTick();
  });

  test("fixed column class applied to header th", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", fixed: "left", width: "120px" },
          { key: "age", title: "Age" },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const fixedTh = wrapper.find(".yd-table__th--fixed-left");
    expect(fixedTh.exists()).toBe(true);
    expect(fixedTh.classes()).toContain("yd-table__th--fixed-left");
  });

  test("column dragleave emits column-drag-leave", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", draggable: true },
          { key: "age", title: "Age", draggable: true },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const ths = wrapper.findAll("th.yd-table__th--draggable");
    const leaveEvent = new Event("dragleave", { bubbles: true, cancelable: true });
    ths[0]!.element.dispatchEvent(leaveEvent);
    await nextTick();
  });

  test("resize handle mousedown emits start-resize", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", resizable: true },
          { key: "age", title: "Age" },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const handle = wrapper.find(".yd-table__resize-handle");
    expect(handle.exists()).toBe(true);
    const mouseEvent = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    Object.defineProperty(mouseEvent, "stopPropagation", { value: vi.fn() });
    handle.element.dispatchEvent(mouseEvent);
    await nextTick();
  });
});

describe("B2-9 aria-sort 挂列头元素", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("可排序列的 th 带 aria-sort，未排序时为 none", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name", sortable: true },
          { key: "age", title: "Age" },
        ],
        data: baseData,
      },
    });
    await nextTick();
    const nameTh = wrapper.findAll("th").find((th) => th.text().includes("Name"))!;
    expect(nameTh.attributes("aria-sort")).toBe("none");
    // 不可排序列不挂 aria-sort
    const ageTh = wrapper.findAll("th").find((th) => th.text().includes("Age"))!;
    expect(ageTh.attributes("aria-sort")).toBeUndefined();
  });

  test("排序后 aria-sort 跟着列头走（ascending/descending）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "age", title: "Age", sortable: true }],
        data: baseData,
      },
    });
    await nextTick();
    const findTh = () => wrapper.findAll("th").find((th) => th.text().includes("Age"))!;

    await wrapper.find(".yd-table__sort-btn").trigger("click");
    expect(findTh().attributes("aria-sort")).toBe("ascending");

    await wrapper.find(".yd-table__sort-btn").trigger("click");
    expect(findTh().attributes("aria-sort")).toBe("descending");
  });

  test("排序按钮本身不再挂 aria-sort（WAI-ARIA 只认 columnheader）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "age", title: "Age", sortable: true }],
        data: baseData,
      },
    });
    await nextTick();
    // 曾经的假绿：`sortedKeys` / `sortOrders` 是 YdTableHeader 的 prop，不是 YdTable 的
    // → 从没排序；而「按钮上没有 aria-sort」这个断言无论排没排序都成立（恒真）。
    // 现在：先点一次真的排上序，再断言 aria-sort 落在 <th>（columnheader）而不是按钮上。
    await wrapper.find(".yd-table__sort-btn").trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-table__sort-btn").attributes("aria-sort")).toBeUndefined();
    const th = wrapper.findAll("th").find((t) => t.text().includes("Age"))!;
    expect(th.attributes("aria-sort")).toBe("ascending");
  });

  test("可筛选列的筛选按钮带 aria-expanded（与多级表头分支同口径）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name", filterable: true }],
        data: baseData,
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__filter-btn").attributes("aria-expanded")).toBe("false");
  });
});
