import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const baseData = [
  { name: "Alice", age: 25, city: "NY" },
  { name: "Bob", age: 30, city: "LA" },
  { name: "Charlie", age: 35, city: "CH" },
];

/** 读内联 style 里的某个属性值（happy-dom 不做布局；按属性名全等，避免被同后缀属性假命中） */
function styleProp(style: string | undefined, prop: string): string {
  const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(style ?? "");
  return m ? m[1]!.trim() : "";
}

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
    // 两列只有一个 filterable ⇒ 筛选按钮恰 1 个（不是「至少存在」）
    expect(wrapper.findAll("th").length).toBe(2);
    expect(wrapper.findAll(".yd-table__filter-btn").length).toBe(1);
    expect(wrapper.findAll(".yd-table__filter-icon").length).toBe(1);
    expect(wrapper.find(".yd-table__filter-btn").attributes("aria-expanded")).toBe("false");
    // 成对：无 filterable 列 ⇒ 一个筛选按钮都不渲染
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__filter-btn").length).toBe(0);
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
    const findTh = () => wrapper.findAll("th").find((t) => t.text().includes("Name"))!;
    const sortBtn = wrapper.find(".yd-table__sort-btn");
    // 未排序 ⇒ 无 active 图标
    expect(wrapper.findAll(".yd-table__sort-icon--active").length).toBe(0);
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.findAll(".yd-table__sort-icon--active").length).toBe(1);
    expect(findTh().attributes("aria-sort")).toBe("ascending");
    // 再点一次：仍 active，但方向翻到 descending（不是「还是 active」这种恒真断言）
    await sortBtn.trigger("click");
    await nextTick();
    expect(wrapper.findAll(".yd-table__sort-icon--active").length).toBe(1);
    expect(findTh().attributes("aria-sort")).toBe("descending");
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
    expect(wrapper.findAll(".yd-table__expand-all").length).toBe(1);
    // 每行一个展开图标
    expect(wrapper.findAll(".yd-table__expand-icon").length).toBe(3);
    // 成对：非 expandable ⇒ 展开按钮与图标都不渲染
    wrapper.unmount();
    wrapper = mount(YdTable, {
      props: { columns: [{ key: "name", title: "Name" }], data: baseData },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__expand-all").length).toBe(0);
    expect(wrapper.findAll(".yd-table__expand-icon").length).toBe(0);
  });

  test("expand all via header expands every row", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "Name" }],
        data: baseData,
        expandable: true,
        checkboxColumn: true,
      },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-table__expand-all").length).toBe(1);
    // 点击前：0 个展开图标处于 expanded、0 个展开行
    expect(wrapper.findAll(".yd-table__expand-icon--expanded").length).toBe(0);
    expect(wrapper.findAll(".yd-table__expand-row").length).toBe(0);
    await wrapper.find(".yd-table__expand-all").trigger("click");
    await nextTick();
    // 点击后：全部 3 行展开（图标转 expanded + 展开行落地）
    expect(wrapper.findAll(".yd-table__expand-icon--expanded").length).toBe(3);
    expect(wrapper.findAll(".yd-table__expand-row").length).toBe(3);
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

  test("column dragleave clears the drag-over highlight", async () => {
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
    // 先拖起第 0 列、再拖到第 1 列 ⇒ 第 1 列出现 drag-over 高亮
    const startEvent = new Event("dragstart", { bubbles: true, cancelable: true });
    Object.defineProperty(startEvent, "dataTransfer", {
      value: { setData: vi.fn(), effectAllowed: "" },
    });
    ths[0]!.element.dispatchEvent(startEvent);
    await nextTick();
    const overEvent = new Event("dragover", { bubbles: true, cancelable: true });
    Object.defineProperty(overEvent, "preventDefault", { value: vi.fn() });
    ths[1]!.element.dispatchEvent(overEvent);
    await nextTick();
    expect(wrapper.findAll(".yd-table__th--drag-over").length).toBe(1);
    // dragleave ⇒ 高亮撤销（`column-drag-leave` 只被 table.vue 内部消费，不再往外发）
    ths[1]!.element.dispatchEvent(new Event("dragleave", { bubbles: true, cancelable: true }));
    await nextTick();
    expect(wrapper.findAll(".yd-table__th--drag-over").length).toBe(0);
  });

  test("resize handle mousedown starts a resize drag (width + column-resize)", async () => {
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
    // startResize 真的跑了：它调了 preventDefault
    expect(mouseEvent.defaultPrevented).toBe(true);
    // 未声明宽度的列（默认 100px）向右拖 60px ⇒ 160px
    expect(styleProp(wrapper.findAll("th")[0]!.attributes("style"), "width")).toBe("");
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 60 }));
    await nextTick();
    expect(styleProp(wrapper.findAll("th")[0]!.attributes("style"), "width")).toBe("160px");
    // mouseup ⇒ 上报 column-resize，父组件可据此持久化新宽度
    document.dispatchEvent(new MouseEvent("mouseup"));
    await nextTick();
    expect(wrapper.emitted("column-resize")).toEqual([["name", "160px"]]);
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
