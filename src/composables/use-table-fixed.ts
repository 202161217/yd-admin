/**
 * useTableFixed — Table fixed column offset calculation composable
 *
 * Computes left/right sticky offsets for fixed columns and provides
 * style helpers for both virtual scroll and normal table modes.
 */

import { computed } from "vue";
import type { ComputedRef } from "vue";
import type { Column } from "../components/data-display/table/types.js";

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
  // Parse a CSS width value to pixels
  function _parseWidthToPx(width: string | number | undefined): number {
    if (width == null) return 100;
    if (typeof width === "number") return width;
    return parseFloat(width.replace("px", "")) || 100;
  }

  const fixedLeftOffsets = computed(() => {
    const offsets: Record<string, number> = {};
    let cumulativeLeft = 0;
    for (const col of columns()) {
      if (col.fixed === "left") {
        offsets[col.key] = cumulativeLeft;
        cumulativeLeft += _parseWidthToPx(columnWidthProvider(col));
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
        cumulativeRight += _parseWidthToPx(columnWidthProvider(col));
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
