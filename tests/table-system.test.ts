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
    expect(wrapper.find(".yd-table-wrapper").exists()).toBe(true);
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
  test("bordered prop", () => {
    wrapper = mount(YdTable, { props: { columns, data, bordered: true } });
    expect(wrapper.find(".yd-table-wrapper--bordered").exists()).toBe(true);
  });
  test("size prop", () => {
    wrapper = mount(YdTable, { props: { columns, data, size: "small" } });
    expect(wrapper.find(".yd-table-wrapper--small").exists()).toBe(true);
  });
  test("empty state", () => {
    wrapper = mount(YdTable, { props: { columns, data: [] } });
    expect(wrapper.find(".yd-table__empty").exists()).toBe(true);
  });
  test("loading state", async () => {
    wrapper = mount(YdTable, { props: { columns, data, loading: true } });
    await nextTick();
    expect(wrapper.find(".yd-table__loading").exists()).toBe(true);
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
    expect(wrapper.find(".yd-table-wrapper").attributes("aria-label")).toBe("Users");
  });
  test("row-click emits", async () => {
    wrapper = mount(YdTable, { props: { columns, data } });
    await wrapper.find("tbody tr").trigger("click");
    expect(wrapper.emitted("row-click")).toBeTruthy();
  });
  test("pagination renders", async () => {
    wrapper = mount(YdTable, { props: { columns, data, pagination: true } });
    await nextTick();
    expect(wrapper.find(".yd-table__pagination").exists()).toBe(true);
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
