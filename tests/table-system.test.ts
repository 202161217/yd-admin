import { afterEach, describe, test, expect } from "vite-plus/test";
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

describe("YdTable", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders table", () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    const roots = wrapper.findAll(".yd-table-wrapper");
    expect(roots.length).toBe(1);
    // 表格语义落在原生 <table> 上（根 div 不承载 role=table —— 它不含任何行）
    expect(roots[0]!.attributes("role")).toBeUndefined();
    const table = wrapper.find("table");
    expect(table.attributes("aria-label")).toBe("数据表格");
    // 内层滚动容器是**另一个**类（单破折号 vs 双下划线），别混
    expect(wrapper.findAll(".yd-table__wrapper").length).toBe(1);
    expect(wrapper.findAll("tbody tr").length).toBe(2);
  });
  test("renders columns", () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    const texts = wrapper.findAll("th").map((th) => th.text());
    expect(texts).toContain("Name");
    expect(texts).toContain("Age");
  });
  test("renders data rows", () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    expect(wrapper.findAll("tbody tr").length).toBe(2);
  });
  test("stripe prop", () => {
    wrapper = mount(YdTable, { props: { columns, data, stripe: true } });
    expect(wrapper.findAll("tbody tr")[1].classes()).toContain("yd-table__tr--stripe");
  });
  test("hover prop", () => {
    wrapper = mount(YdTable, { props: { columns, data, hover: true } });
    expect(wrapper.findAll("tbody tr")[0].classes()).toContain("yd-table__tr--hover");
  });
  test("bordered prop", async () => {
    wrapper = mount(YdTable, { props: { columns, data, bordered: true } });
    expect(wrapper.find(".yd-table-wrapper").classes()).toContain("yd-table-wrapper--bordered");
    // 成对：关掉后该类消失（默认不加）
    await wrapper.setProps({ bordered: false });
    expect(wrapper.find(".yd-table-wrapper").classes()).not.toContain("yd-table-wrapper--bordered");
  });
  test("size prop", () => {
    wrapper = mount(YdTable, { props: { columns, data, size: "small" } });
    expect(wrapper.find(".yd-table-wrapper").classes()).toContain("yd-table-wrapper--small");
    wrapper.unmount();
    // 成对：显式传 medium
    wrapper = mount(YdTable, { props: { columns, data, size: "medium" } });
    const cls = wrapper.find(".yd-table-wrapper").classes();
    expect(cls).toContain("yd-table-wrapper--medium");
    expect(cls).not.toContain("yd-table-wrapper--small");
    wrapper.unmount();
    // 成对：**不传** size ⇒ 走 resolvedSize 的回落分支（非 props），默认仍是 medium
    wrapper = mount(YdTable, { props: { columns, data } });
    expect(wrapper.find(".yd-table-wrapper").classes()).toContain("yd-table-wrapper--medium");
  });
  test("empty state", () => {
    wrapper = mount(YdTable, { props: { columns, data: [] } });
    const empty = wrapper.findAll(".yd-table__empty");
    expect(empty.length).toBe(1);
    // 默认空态文案（中文默认语言）
    expect(empty[0]!.text()).toBe("暂无数据");
    // 空数据 ⇒ 不渲染任何数据行
    expect(wrapper.findAll("tbody tr").length).toBe(0);
  });
  test("loading state", async () => {
    wrapper = mount(YdTable, { props: { columns, data, loading: true } });
    await nextTick();
    const loaders = wrapper.findAll(".yd-table__loading");
    expect(loaders.length).toBe(1);
    // 默认提示文案 + 表格元素 aria-busy
    expect(loaders[0]!.text()).toContain("加载中");
    expect(wrapper.find("table").attributes("aria-busy")).toBe("true");
    // 成对：关掉后遮罩消失、aria-busy 一并撤销
    await wrapper.setProps({ loading: false });
    expect(wrapper.findAll(".yd-table__loading").length).toBe(0);
    expect(wrapper.find("table").attributes("aria-busy")).toBeUndefined();
  });
  test("emptyText prop", () => {
    wrapper = mount(YdTable, { props: { columns, data: [], emptyText: "No data" } });
    expect(wrapper.find(".yd-table__empty").text()).toContain("No data");
  });
  test("seqColumn", () => {
    wrapper = mount(YdTable, { props: { columns, data, seqColumn: true } });
    expect(wrapper.findAll("th")[0].text()).toBe("#");
    expect(wrapper.find("tbody tr").findAll("td")[0].text()).toBe("1");
  });
  test("ariaLabel", () => {
    wrapper = mount(YdTable, { props: { columns, data, ariaLabel: "Users" } });
    expect(wrapper.find("table").attributes("aria-label")).toBe("Users");
  });
  test("row-click emits", async () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    await wrapper.find("tbody tr").trigger("click");
    expect(wrapper.emitted("row-click")).toBeTruthy();
  });
  test("pagination renders", async () => {
    wrapper = mount(YdTable, { props: { columns, data, pagination: true } });
    await nextTick();
    const pag = wrapper.findAll(".yd-table__pagination");
    expect(pag.length).toBe(1);
    // 2 行 1 页 ⇒ 上一页 + 1 + 下一页 = 3 个按钮；且显示总条数
    expect(wrapper.findAll(".yd-table__page-btn").length).toBe(3);
    expect(pag[0]!.text()).toContain("共 2 条");
    // 成对：关掉后不渲染分页
    await wrapper.setProps({ pagination: false });
    expect(wrapper.findAll(".yd-table__pagination").length).toBe(0);
  });
  test("update:currentPage emits", async () => {
    const longData = Array.from({ length: 20 }, (_, i) => ({ name: `U${i}`, age: i }));
    wrapper = mount(YdTable, {
      props: { columns, data: longData, pagination: true, pageSize: 10 },
    });
    await nextTick();
    const nextBtn = wrapper.findAll(".yd-table__page-btn").pop();
    await nextBtn?.trigger("click");
    expect(wrapper.emitted("update:currentPage")).toBeTruthy();
  });
  test("sort-change emits", async () => {
    const sortableCols = [{ key: "name", title: "Name", sortable: true }];
    wrapper = mount(YdTable, { props: { columns: sortableCols, data } });
    await wrapper.find(".yd-table__sort-btn").trigger("click");
    await nextTick();
    expect(wrapper.emitted("sort-change")).toBeTruthy();
  });
  test("checkboxColumn", () => {
    wrapper = mount(YdTable, { props: { columns, data, checkboxColumn: true } });
    expect(wrapper.findAll('input[type="checkbox"]').length).toBeGreaterThanOrEqual(2);
  });
  test("radioColumn", () => {
    wrapper = mount(YdTable, { props: { columns, data, radioColumn: true } });
    expect(wrapper.findAll('input[type="radio"]').length).toBeGreaterThanOrEqual(2);
  });
  test("expandable", () => {
    wrapper = mount(YdTable, { props: { columns, data, expandable: true } });
    expect(wrapper.findAll(".yd-table__expand-icon").length).toBeGreaterThanOrEqual(1);
  });
  test("footerData renders", () => {
    const footerData = [{ name: "Total", age: 55 }];
    wrapper = mount(YdTable, { props: { columns, data, footerData } });
    expect(wrapper.findAll(".yd-table__footer-cell").length).toBeGreaterThanOrEqual(2);
  });
  test("height prop", () => {
    wrapper = mount(YdTable, { props: { columns, data, height: "400" } });
    expect(wrapper.find(".yd-table__wrapper").attributes("style")).toContain("400");
  });
  test("exposed clearSelection", () => {
    wrapper = mount(YdTable, { props: { columns, data, checkboxColumn: true } });
    expect(typeof wrapper.vm.clearSelection).toBe("function");
    wrapper.vm.clearSelection();
  });
  test("exposed exportToJSON", () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    expect(typeof wrapper.vm.exportToJSON).toBe("function");
  });
  test("exposed toggleColumn", () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    expect(typeof wrapper.vm.toggleColumn).toBe("function");
    wrapper.vm.toggleColumn("name", false);
  });
});
