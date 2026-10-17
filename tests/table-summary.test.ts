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
    // 整块不渲染：不仅没有汇总行，连 tfoot 框架/单元格也不得出现
    expect(wrapper.findAll(".yd-table__summary-row").length).toBe(0);
    expect(wrapper.findAll("tfoot").length).toBe(0);
    expect(wrapper.findAll(".yd-table__summary-cell").length).toBe(0);
  });

  test("default summary sums numeric columns, non-numeric shows empty", () => {
    const wrapper = mount(YdTable, { props: { columns, data, showSummary: true } });
    const cells = wrapper.findAll(".yd-table__summary-cell");
    expect(cells.length).toBe(3);
    expect(cells[0]!.text().trim()).toBe("");
    expect(cells[1]!.text().trim()).toBe("4");
    expect(cells[2]!.text().trim()).toBe("7");
    // 结构不变量：汇总行就是 tfoot 本身（table.vue `<tfoot :class="e('summary-row')">`），
    // 位于所有数据行之后（固定表尾），单元格是 td 且不落在 tbody 里
    const row = wrapper.find(".yd-table__summary-row");
    expect(row.element.tagName).toBe("TFOOT");
    expect(wrapper.findAll("tbody .yd-table__summary-row").length).toBe(0);
    cells.forEach((c) => expect(c.element.tagName).toBe("TD"));
    const allTrs = wrapper.findAll("tr");
    expect(allTrs[allTrs.length - 1]!.find(".yd-table__summary-cell").exists()).toBe(true);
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
    expect(cells.length).toBe(3);
    expect(cells[0]!.text()).toBe("合计");
    expect(cells[1]!.text()).toBe("#qty");
    expect(cells[2]!.text()).toBe("#price");
  });

  test("empty data with default sum does not render summary", () => {
    const wrapper = mount(YdTable, { props: { columns, data: [], showSummary: true } });
    // 默认求和 + 空数据 ⇒ summaryCells 为空 ⇒ v-if 整块不渲染
    expect(wrapper.findAll(".yd-table__summary-row").length).toBe(0);
    expect(wrapper.findAll("tfoot").length).toBe(0);
    expect(wrapper.findAll(".yd-table__summary-cell").length).toBe(0);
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
    expect(cells.map((c) => c.text())).toEqual(["N/A", "N/A", "N/A"]);
  });
});
