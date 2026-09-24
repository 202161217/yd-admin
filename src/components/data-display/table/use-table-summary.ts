/**
 * useTableSummary — YdTable 汇总行装配（自 table.vue 外移，P3.6）
 *
 * 职责：由列配置与数据派生汇总行单元格。
 * summaryMethod 显式指定时以调用方结果为准；缺省对数值列求和、
 * 非数值列/无数据列为空（对标 Element Plus show-summary）。
 */
import { computed, toValue, type MaybeRefOrGetter } from "vue";
import type { Column } from "./types";
import type { TableRow } from "../../../types";

export interface UseTableSummaryOptions {
  showSummary: MaybeRefOrGetter<boolean>;
  /** 叶子列（已展开分组列） */
  columns: MaybeRefOrGetter<Column[]>;
  data: MaybeRefOrGetter<TableRow[]>;
  summaryMethod?: MaybeRefOrGetter<
    undefined | ((options: { columns: Column[]; data: TableRow[] }) => (string | number | null)[])
  >;
}

export function useTableSummary(options: UseTableSummaryOptions) {
  /** 汇总行单元格：summaryMethod 优先，缺省对数值列求和、非数值列为空（对标 EP show-summary） */
  const summaryCells = computed<(string | number | null)[]>(() => {
    if (!toValue(options.showSummary)) return [];
    const cols = toValue(options.columns);
    const rows = toValue(options.data);
    const method = toValue(options.summaryMethod);
    if (method) return method({ columns: cols, data: rows });
    // 默认求和模式：无数据则无汇总意义，不渲染（summaryMethod 显式指定时仍渲染）
    if (rows.length === 0) return [];
    return cols.map((col) => {
      if (col.type) return "";
      let sum = 0;
      let numeric = true;
      for (const row of rows) {
        const v = row[col.key];
        if (v === undefined || v === null || v === "") continue;
        if (typeof v === "number" && Number.isFinite(v)) sum += v;
        else numeric = false;
      }
      return numeric ? sum : "";
    });
  });

  return { summaryCells };
}
