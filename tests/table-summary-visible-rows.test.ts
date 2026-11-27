import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const columns = [
  { key: "name", title: "名称" },
  { key: "amount", title: "金额" },
];

const data = [
  { name: "甲", amount: 10 },
  { name: "乙", amount: 20 },
  { name: "丙", amount: 30 },
  { name: "丁", amount: 40 },
];

function summaryCells(wrapper: ReturnType<typeof mount>): string[] {
  const tfoot = wrapper.find("tfoot");
  return tfoot.exists() ? tfoot.findAll("td").map((td) => td.text()) : [];
}

function bodyTexts(wrapper: ReturnType<typeof mount>): string[] {
  return wrapper.findAll("tbody tr").map((tr) =>
    tr
      .findAll("td")
      .map((td) => td.text())
      .join("|"),
  );
}

describe("汇总行汇总当前展示的行", () => {
  test("分页时只汇总当前页，与表体行数一致", async () => {
    const wrapper = mount(YdTable, {
      props: { columns, data, showSummary: true, pagination: true, pageSize: 2 },
    });
    await nextTick();

    expect(bodyTexts(wrapper)).toEqual(["甲|10", "乙|20"]);
    // 修复前是 100（含未显示的丙丁）
    expect(summaryCells(wrapper)).toEqual(["", "30"]);

    wrapper.unmount();
  });

  test("翻到第二页后汇总跟着变", async () => {
    const wrapper = mount(YdTable, {
      // 受控模式：挂载时就给 currentPage，之后改 prop 才驱动翻页
      props: { columns, data, showSummary: true, pagination: true, pageSize: 2, currentPage: 1 },
    });
    await nextTick();
    expect(summaryCells(wrapper)).toEqual(["", "30"]);

    await wrapper.setProps({ currentPage: 2 });
    await nextTick();

    expect(bodyTexts(wrapper)).toEqual(["丙|30", "丁|40"]);
    expect(summaryCells(wrapper)).toEqual(["", "70"]);

    wrapper.unmount();
  });

  test("summaryMethod 收到的 data 与屏幕一致", async () => {
    const seen: Array<{ rows: number; first: unknown }> = [];
    const wrapper = mount(YdTable, {
      props: {
        columns,
        data,
        showSummary: true,
        pagination: true,
        pageSize: 2,
        summaryMethod: ({
          columns: cols,
          data: rows,
        }: {
          columns: { key: string }[];
          data: Record<string, unknown>[];
        }) => {
          seen.push({ rows: rows.length, first: rows[0]?.name });
          return cols.map((col) => (col.key === "amount" ? rows.length : "n"));
        },
      },
    });
    await nextTick();

    expect(bodyTexts(wrapper).length).toBe(2);
    expect(seen.at(-1)).toEqual({ rows: 2, first: "甲" });
    expect(summaryCells(wrapper)).toEqual(["n", "2"]);

    wrapper.unmount();
  });

  test("不分页时汇总全部行（正对照）", async () => {
    const wrapper = mount(YdTable, { props: { columns, data, showSummary: true } });
    await nextTick();

    expect(bodyTexts(wrapper).length).toBe(4);
    expect(summaryCells(wrapper)).toEqual(["", "100"]);

    wrapper.unmount();
  });

  test("隐藏列后汇总仍与可见列对齐（正对照）", async () => {
    const wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "a", title: "A" },
          { key: "b", title: "B" },
          { key: "c", title: "C" },
        ],
        data: [{ a: 1, b: 2, c: 3 }],
        showSummary: true,
        customConfig: { enabled: true, storageKey: "summary-align-probe" },
      },
    });
    await nextTick();
    const vm = wrapper.vm as unknown as { toggleColumn: (k: string) => void };
    vm.toggleColumn("b");
    await nextTick();

    expect(bodyTexts(wrapper)).toEqual(["1|3"]);
    expect(summaryCells(wrapper)).toEqual(["1", "3"]);

    wrapper.unmount();
    globalThis.localStorage?.removeItem("yd-table-custom-summary-align-probe");
  });
});
