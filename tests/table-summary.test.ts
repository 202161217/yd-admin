/**
 * Table 汇总行（showSummary / summaryMethod）测试
 * 对标 EP show-summary + summary-method；汇总行固定于表尾、不参与虚拟滚动。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const columns = [
  { key: "name", title: "Name" },
  { key: "qty", title: "Qty" },
  { key: "price", title: "Price" },
];
const data = [
  { name: "A", qty: 1, price: 2.5 },
  { name: "B", qty: 3, price: 4.5 },
];

describe("YdTable summary row", () => {
  test("hidden by default", () => {
    const wrapper = mount(YdTable, { props: { columns, data } });
    expect(wrapper.find(".yd-table__summary-row").exists()).toBe(false);
  });

  test("default summary sums numeric columns, non-numeric shows empty", () => {
    const wrapper = mount(YdTable, { props: { columns, data, showSummary: true } });
    const cells = wrapper.findAll(".yd-table__summary-cell");
    expect(cells.length).toBe(3);
    expect(cells[0]!.text().trim()).toBe("");
    expect(cells[1]!.text().trim()).toBe("4");
    expect(cells[2]!.text().trim()).toBe("7");
  });

  test("summaryMethod takes precedence", () => {
    const wrapper = mount(YdTable, {
      props: {
        columns,
        data,
        showSummary: true,
        summaryMethod: ({ columns: cols }: { columns: { key: string }[] }) =>
          cols.map((c) => (c.key === "name" ? "合计" : `#${c.key}`)),
      },
    });
    const cells = wrapper.findAll(".yd-table__summary-cell");
    expect(cells[0]!.text()).toBe("合计");
    expect(cells[1]!.text()).toBe("#qty");
  });

  test("empty data with default sum does not render summary", () => {
    const wrapper = mount(YdTable, { props: { columns, data: [], showSummary: true } });
    expect(wrapper.find(".yd-table__summary-row").exists()).toBe(false);
  });

  test("custom summary with method still renders on empty data", async () => {
    const wrapper = mount(YdTable, {
      props: {
        columns,
        data: [],
        showSummary: true,
        summaryMethod: () => columns.map(() => "N/A"),
      },
    });
    await nextTick();
    const cells = wrapper.findAll(".yd-table__summary-cell");
    expect(cells.length).toBe(3);
    expect(cells[0]!.text()).toBe("N/A");
  });
});
