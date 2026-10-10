/**
 * useTableFixed — Table fixed column offset calculation composable
 *
 * Computes left/right sticky offsets for fixed columns and provides
 * style helpers for both virtual scroll and normal table modes.
 *
 * ⚠️ 固定列的偏移只能由「可解析为像素」的宽度累加得出（见 `table-column-width.ts`）：
 * `%` / `auto` / `rem` / `calc()` 的真实像素宽需要渲染后测量，这里无法得知，
 * 一律按 `DEFAULT_COLUMN_WIDTH_PX` 回落并在开发期提示。
 * 因此**固定列请使用数字或 px 字符串宽度**，否则 left/right 偏移只是近似值。
 */

import { computed } from "vue";
import type { ComputedRef } from "vue";
import type { Column } from "../components/data-display/table/types.js";
import { parseColumnWidthToPx } from "./table-column-width.js";

export interface UseTableFixedReturn {
  fixedLeftOffsets: ComputedRef<Record<string, number>>;
  fixedRightOffsets: ComputedRef<Record<string, number>>;
  getFixedStyle: (col: Column) => Record<string, string> | undefined;
  getVirtualHeaderStyle: (col: Column) => Record<string, string>;
  getVirtualCellStyle: (col: Column) => Record<string, string>;
  getNormalCellStyle: (col: Column) => Record<string, string> | undefined;
}

export function useTableFixed(
  columns: () => Column[],
  columnWidthProvider: (col: Column) => string,
): UseTableFixedReturn {
  const fixedLeftOffsets = computed(() => {
    const offsets: Record<string, number> = {};
    let cumulativeLeft = 0;
    for (const col of columns()) {
      if (col.fixed === "left") {
        offsets[col.key] = cumulativeLeft;
        cumulativeLeft += parseColumnWidthToPx(columnWidthProvider(col));
      }
    }
    return offsets;
  });

  const fixedRightOffsets = computed(() => {
    const offsets: Record<string, number> = {};
    let cumulativeRight = 0;
    const cols = columns();
    for (let i = cols.length - 1; i >= 0; i--) {
      const col = cols[i]!;
      if (col.fixed === "right") {
        offsets[col.key] = cumulativeRight;
        cumulativeRight += parseColumnWidthToPx(columnWidthProvider(col));
      }
    }
    return offsets;
  });

  function getFixedStyle(col: Column): Record<string, string> | undefined {
    if (col.fixed === "left") {
      return { left: `${fixedLeftOffsets.value[col.key] ?? 0}px` };
    }
    if (col.fixed === "right") {
      return { right: `${fixedRightOffsets.value[col.key] ?? 0}px` };
    }
    return undefined;
  }

  function _toCssWidth(val: string | number | undefined): string | undefined {
    if (val == null) return undefined;
    return typeof val === "number" ? `${val}px` : val;
  }

  function getVirtualHeaderStyle(col: Column): Record<string, string> {
    const w = _toCssWidth(col.width);
    const mw = _toCssWidth(col.minWidth) || w;
    const base = w ? { width: w, minWidth: mw!, flexShrink: "0" as const } : { flex: "1" as const };
    const fixed = getFixedStyle(col);
    return (fixed ? { ...base, ...fixed } : base) as unknown as Record<string, string>;
  }

  function getVirtualCellStyle(col: Column): Record<string, string> {
    const w = _toCssWidth(col.width);
    const mw = _toCssWidth(col.minWidth) || w;
    const base: Record<string, string> = w ? { width: w, minWidth: mw!, flexShrink: "0" } : {};
    const fixed = getFixedStyle(col);
    return fixed ? { ...base, ...fixed } : base;
  }

  function getNormalCellStyle(col: Column): Record<string, string> | undefined {
    const w = _toCssWidth(col.width);
    const mw = _toCssWidth(col.minWidth) || w;
    const base: Record<string, string> = w ? { width: w, minWidth: mw! } : {};
    const fixed = getFixedStyle(col);
    return fixed ? { ...base, ...fixed } : Object.keys(base).length > 0 ? base : undefined;
  }

  return {
    fixedLeftOffsets,
    fixedRightOffsets,
    getFixedStyle,
    getVirtualHeaderStyle,
    getVirtualCellStyle,
    getNormalCellStyle,
  };
}
