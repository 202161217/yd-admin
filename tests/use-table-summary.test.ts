/**
 * use-table-summary 测试 — 汇总行装配 composable（P3.6 外移后回归）。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useTableSummary } from "../src/components/data-display/table/use-table-summary";
import type { Column } from "../src/components/data-display/table/types";
import type { TableRow } from "../src/types";

const columns: Column[] = [
  { key: "name", title: "Name" },
  { key: "qty", title: "Qty" },
  { key: "price", title: "Price" },
  { key: "seq", title: "#", type: "seq" },
] as Column[];

const rows: TableRow[] = [
  { name: "A", qty: 2, price: 10.5, seq: 1 },
  { name: "B", qty: 3, price: 20, seq: 2 },
] as TableRow[];

describe("useTableSummary", () => {
  test("default mode sums numeric columns and blanks non-numeric/seq columns", () => {
    const { summaryCells } = useTableSummary({
      showSummary: true,
      columns: ref(columns),
      data: ref(rows),
    });
    expect(summaryCells.value).toEqual(["", 5, 30.5, ""]);
  });

  test("returns empty cells when showSummary is false", () => {
    const { summaryCells } = useTableSummary({
      showSummary: false,
      columns: ref(columns),
      data: ref(rows),
    });
    expect(summaryCells.value).toEqual([]);
  });

  test("default mode returns no cells for empty data", () => {
    const { summaryCells } = useTableSummary({
      showSummary: true,
      columns: ref(columns),
      data: ref([]),
    });
    expect(summaryCells.value).toEqual([]);
  });

  test("summaryMethod takes precedence and runs for empty data", () => {
    const { summaryCells } = useTableSummary({
      showSummary: true,
      columns: ref(columns),
      data: ref([]),
      summaryMethod: () => (opts) => opts.columns.map(() => "合计"),
    });
    expect(summaryCells.value).toHaveLength(4);
    expect(summaryCells.value.every((c) => c === "合计")).toBe(true);
  });

  test("reacts to summaryMethod reference change (getter options)", () => {
    const methodA = ref<undefined | (() => (string | number | null)[])>(() => [1]);
    const { summaryCells } = useTableSummary({
      showSummary: true,
      columns: ref(columns),
      data: ref(rows),
      summaryMethod: () => methodA.value,
    });
    expect(summaryCells.value).toEqual([1]);
    methodA.value = () => [9, 9];
    expect(summaryCells.value).toEqual([9, 9]);
  });
});
