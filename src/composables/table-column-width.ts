/**
 * table-column-width — 表格列宽的像素解析（内部工具，不从 composables barrel 导出）
 *
 * 固定列的 `left` / `right` 偏移，只能由「可解析为像素」的宽度累加得出。
 * 浏览器里 `%` / `auto` / `rem` / `calc()` 的真实像素宽取决于容器宽度与字号，
 * 在 composable 层没有 DOM 可测，**无法**由宽度字符串本身推出。
 *
 * 因此这里只接受两类取值：
 * - 有限非负数字（视为 px）
 * - 纯 px 字符串：`120` / `120px` / `120PX` / ` 120px `（大小写与首尾空白容错）
 *
 * 其余一律回落 `DEFAULT_COLUMN_WIDTH_PX`，并在开发期提示一次
 * （同一取值只提示一次，避免多实例刷屏）。
 *
 * ⚠️ 刻意**不做** `parseFloat(width.replace("px", ""))` 那种近似：
 * 它会把 `"50%"` 当成 50px、把 `"1.5rem"` 当成 1.5px，
 * 一旦进入偏移累加就会让其后所有固定列错位，且**没有任何信号**。
 */

/** 无法解析宽度时的回落值（与「未声明 width」的默认列宽保持一致） */
export const DEFAULT_COLUMN_WIDTH_PX = 100;

/** 纯 px 宽度：无单位数字，或 `<数字>px`（大小写不敏感，允许首尾空白） */
const PX_WIDTH_RE = /^\s*\d+(?:\.\d+)?(?:px)?\s*$/i;

/** 已提示过的非法宽度取值（模块级：同一取值只提示一次） */
const warnedWidths = new Set<string>();

/**
 * 把列宽取值解析为像素数；不可解析时回落 {@link DEFAULT_COLUMN_WIDTH_PX}。
 *
 * 只处理「宽度字符串本身能确定的像素值」——不猜测、不近似。
 */
export function parseColumnWidthToPx(width: string | number | undefined): number {
  if (width == null) return DEFAULT_COLUMN_WIDTH_PX;
  if (typeof width === "number") {
    return Number.isFinite(width) && width >= 0 ? width : DEFAULT_COLUMN_WIDTH_PX;
  }
  if (PX_WIDTH_RE.test(width)) {
    const parsed = Number.parseFloat(width);
    return Number.isFinite(parsed) ? parsed : DEFAULT_COLUMN_WIDTH_PX;
  }
  if (import.meta.env.DEV && !warnedWidths.has(width)) {
    warnedWidths.add(width);
    console.warn(
      `[YdTable] 列宽 "${width}" 无法解析为像素值，已回落为 ${DEFAULT_COLUMN_WIDTH_PX}px。` +
        "百分比 / auto / rem / calc() 需要渲染后测量才能得到真实像素宽；" +
        "固定列请改用数字或 px 字符串，否则固定列的 left/right 偏移会错位。",
    );
  }
  return DEFAULT_COLUMN_WIDTH_PX;
}
