/**
 * useTableFixed — Table fixed column offset calculation composable
 *
 * Computes left/right sticky offsets for fixed columns and provides
 * style helpers for both virtual scroll and normal table modes.
 *
 * ⚠️ 固定列的偏移只能由「可解析为像素」的宽度累加得出（见 `table-column-width.ts`）：
 * `%` / `rem` / `calc()` 的真实像素宽需要渲染后测量，这里无法得知，
 * 一律按 `DEFAULT_COLUMN_WIDTH_PX` 回落并在开发期提示。
 * 因此**固定列请使用数字或 px 字符串宽度**，否则 left/right 偏移只是近似值。
 *
 * ⚠️ `auto` 是例外：它是**受支持**的列宽（实测自适应，`use-table-auto-width.ts`），
 * 且调用方传入的是 `leafColumns`（= 已应用宽度覆盖的**有效列**），`auto` 列的
 * 实测像素值会落回 `col.width` → 这里的偏移**自动拿到实测值**，不会回落成 100px。
 * 仅在「测量尚未就绪的首帧」才短暂回落（随后 `onUpdated` 重测并纠正）。
 */

import { computed } from "vue";
import type { ComputedRef } from "vue";
import type { Column } from "../components/data-display/table/types.js";
import { columnWidthStyle, computeFixedOffsets } from "./table-column-width.js";

export interface UseTableFixedReturn {
  fixedLeftOffsets: ComputedRef<Record<string, number>>;
  fixedRightOffsets: ComputedRef<Record<string, number>>;
  getFixedStyle: (col: Column) => Record<string, string> | undefined;
  getVirtualCellStyle: (col: Column) => Record<string, string>;
  getNormalCellStyle: (col: Column) => Record<string, string> | undefined;
}

export function useTableFixed(
  columns: () => Column[],
  /**
   * 宽度取值器。允许 `undefined`（= 该列未声明宽度），由 `parseColumnWidthToPx`
   * 按默认列宽回落 —— 与 `Column.width` 的可选语义保持一致。
   */
  columnWidthProvider: (col: Column) => string | number | undefined,
): UseTableFixedReturn {
  const fixedLeftOffsets = computed(() =>
    computeFixedOffsets(columns(), "left", columnWidthProvider),
  );

  const fixedRightOffsets = computed(() =>
    computeFixedOffsets(columns(), "right", columnWidthProvider),
  );

  /**
   * 固定列的 sticky 偏移样式。
   *
   * ⚠️ **必须用逻辑 inset（`insetInlineStart` / `insetInlineEnd`）而不是 `left` / `right`**：
   *
   *   · `Column.fixed` 是**用户意图**（"把这一列钉在起始侧"），不是物理侧 ——
   *     在 RTL 下 `fixed: "left"` 应该钉在视觉右侧。
   *   · 偏移量本身（`fixedLeftOffsets` / `fixedRightOffsets`）是**物理**累加值，
   *     但那正好是「从起始边往内数」的距离，语义与 `inset-inline-start` 一致。
   *   · 用逻辑 inset 后，**浏览器自己做镜像**，不需要在 JS 里翻符号 ——
   *     翻符号会与 `position: sticky` 的解析顺序纠缠，实测更容易错。
   *
   * LTR 下 `insetInlineStart` 与 `left` 严格等价，所以现有测试断言
   * （`{ left: "0px" }`）需要同步更新为逻辑键。
   */
  function getFixedStyle(col: Column): Record<string, string> | undefined {
    if (col.fixed === "left") {
      return { insetInlineStart: `${fixedLeftOffsets.value[col.key] ?? 0}px` };
    }
    if (col.fixed === "right") {
      return { insetInlineEnd: `${fixedRightOffsets.value[col.key] ?? 0}px` };
    }
    return undefined;
  }

  /**
   * 虚拟滚动模式的单元格样式：宽度 + `flexShrink: 0`（flex 布局下不收缩）+ 固定列偏移。
   *
   * 宽度一律走 {@link columnWidthStyle}（**唯一实现**），与表头 / 骨架屏 / 汇总行 / 表尾同源。
   */
  function getVirtualCellStyle(col: Column): Record<string, string> {
    const width = columnWidthStyle(col);
    const base: Record<string, string> = width ? { ...width, flexShrink: "0" } : {};
    const fixed = getFixedStyle(col);
    return fixed ? { ...base, ...fixed } : base;
  }

  /**
   * 普通（table 布局）模式的单元格样式：宽度 + 固定列偏移。
   *
   * ⚠️ 宽度**不再自己算**：复用 {@link columnWidthStyle}，否则表体（用 `col.minWidth`）
   * 会与表头 / 骨架屏 / 汇总行（用 `col.width`）对同一个列给出不同的 `min-width`。
   */
  function getNormalCellStyle(col: Column): Record<string, string> | undefined {
    const base = columnWidthStyle(col);
    const fixed = getFixedStyle(col);
    if (fixed) return { ...base, ...fixed };
    return base;
  }

  return {
    fixedLeftOffsets,
    fixedRightOffsets,
    getFixedStyle,
    getVirtualCellStyle,
    getNormalCellStyle,
  };
}
