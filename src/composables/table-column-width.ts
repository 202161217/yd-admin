/**
 * table-column-width — 表格列宽的像素解析（内部工具，不从 composables barrel 导出）
 *
 * 固定列的 `left` / `right` 偏移，只能由「可解析为像素」的宽度累加得出。
 * 浏览器里 `%` / `rem` / `calc()` 的真实像素宽取决于容器宽度与字号，
 * 在 composable 层没有 DOM 可测，**无法**由宽度字符串本身推出。
 * （`auto` 同属「需实测」，但它是**受支持**的特性：由 `use-table-auto-width.ts`
 * 测出像素值后再流回这里 —— 见下方 `parseColumnWidthToPx`。）
 *
 * 因此这里只接受两类取值：
 * - 有限非负数字（视为 px）
 * - 纯 px 字符串：`120` / `120px` / `120PX` / ` 120px `（大小写与首尾空白容错）
 *
 * 其余一律回落 `DEFAULT_COLUMN_WIDTH_PX`。`auto` 静默回落（测量就绪前的回落是
 * 预期行为），其余取值在开发期提示一次（同一取值只提示一次，避免多实例刷屏）。
 *
 * ⚠️ 刻意**不做** `parseFloat(width.replace("px", ""))` 那种近似：
 * 它会把 `"50%"` 当成 50px、把 `"1.5rem"` 当成 1.5px，
 * 一旦进入偏移累加就会让其后所有固定列错位，且**没有任何信号**。
 */

import type { Column } from "../components/data-display/table/types.js";

/** 无法解析宽度时的回落值（与「未声明 width」的默认列宽保持一致） */
export const DEFAULT_COLUMN_WIDTH_PX = 100;

/** 纯 px 宽度：无单位数字，或 `<数字>px`（大小写不敏感，允许首尾空白） */
const PX_WIDTH_RE = /^\s*\d+(?:\.\d+)?(?:px)?\s*$/i;

/**
 * 判据：列宽是否声明为 `auto`（CSS 关键字大小写不敏感，且容忍首尾空白）。
 *
 * ⚠️ 定义在这里而不是 `table-column-auto-width.ts`，是因为
 * {@link parseColumnWidthToPx} 也要用它来豁免告警 —— 判据必须**只有一份**，
 * 否则「解析器认的 `auto`」与「分配器认的 `auto`」会各自漂移。
 * `table-column-auto-width.ts` 从这里再导出，公共引用路径不变。
 */
export function isAutoColumnWidth(width: string | number | undefined): boolean {
  return typeof width === "string" && width.trim().toLowerCase() === "auto";
}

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
  // ⚠️ `auto` 是**受支持**的列宽（实测自适应，见 `table-column-auto-width.ts`）：
  //    像素值要等渲染后测量，测量就绪前按默认列宽回落是**预期行为** ——
  //    不能走下面的「无法解析」告警分支，否则等于把一个正常用法报成配置错误。
  //    该列一旦测出像素值，会经 `leafColumns` 流回固定列偏移，无需在此告警。
  if (isAutoColumnWidth(width)) return DEFAULT_COLUMN_WIDTH_PX;
  if (import.meta.env?.DEV && !warnedWidths.has(width)) {
    warnedWidths.add(width);
    console.warn(
      `[YdTable] 列宽 "${width}" 无法解析为像素值，已回落为 ${DEFAULT_COLUMN_WIDTH_PX}px。` +
        "百分比 / rem / calc() 需要渲染后测量才能得到真实像素宽；" +
        "固定列请改用数字或 px 字符串，否则固定列的 left/right 偏移会错位。",
    );
  }
  return DEFAULT_COLUMN_WIDTH_PX;
}

/**
 * 把列宽取值规范化为 CSS 宽度字符串；无值 / 非法值返回 `undefined`。
 *
 * - 有限非负数字 → `"Npx"`（**不做**这一步的话，数字会以「裸数字」进入行内样式，
 *   浏览器丢弃、happy-dom 丢弃 —— 见下）；
 * - 字符串 → 去首尾空白后原样透传（`"50%"` / `"auto"` 是合法 CSS，由浏览器处理）；
 * - 空串 / 仅空白 → `undefined`。
 *
 * ⚠️ 归一化到字符串不是「多此一举」：Vue 对**数字** style 值不补 `px` 的写法在
 * happy-dom 下会被整条丢弃（`{ width: 100 }` → 无 `width`），
 * 使「表头宽度」在测试里不可断言 —— 统一走本函数后，th/td 的宽度断言才有意义。
 */
export function toCssWidth(width: string | number | undefined): string | undefined {
  if (width == null) return undefined;
  if (typeof width === "number") {
    return Number.isFinite(width) && width >= 0 ? `${width}px` : undefined;
  }
  const trimmed = String(width).trim();
  return trimmed === "" ? undefined : trimmed;
}

/**
 * 列宽的行内样式：`{ width, minWidth }`；无宽度时返回 `undefined`（**不设置**，
 * 交给浏览器按 `auto` 处理 —— 与「未声明 width」的既有语义一致）。
 *
 * ⚠️ 这是**唯一**的列宽样式实现：表头 th、表体 td、骨架屏、汇总行、表尾**必须**都用它。
 * 历史上表体自带一套（用 `col.minWidth`）、其余各自写 `{ width, minWidth: width }`
 * （**忽略 `col.minWidth`**）—— 同一个声明了 `minWidth: 200` 的列，
 * 表头是 `min-width: 100px`、表体是 `min-width: 200px`。
 *
 * @param col - 传入**整个列**（而非 `col.width`）：`minWidth` 与 `width` 都从列上取。
 */
export function columnWidthStyle(col: Column): Record<string, string> | undefined {
  const width = toCssWidth(col.width);
  if (!width) return undefined;
  const minWidth = toCssWidth(col.minWidth) ?? width;
  const maxWidth = toCssWidth(col.maxWidth);
  return maxWidth ? { width, minWidth, maxWidth } : { width, minWidth };
}

/**
 * 把「可选像素边界」（`Column.minWidth` / `Column.maxWidth`）解析为像素数；
 * **不可解析时返回 `undefined`**（不回落）。
 *
 * 与 {@link parseColumnWidthToPx} 的区别在「解析不了怎么办」：
 * 后者用于**偏移累加**这类必须得到像素值的场景（不可解析要回落 + 告警）；
 * 本函数用于上下限这类**可选钳制** —— `%` / `auto` / `rem` / `calc()` 表达不出像素边界时，
 * 正确做法是**不钳制**（交给 CSS），而不是回落到 100px 反而把列压死。
 *
 * ⚠️ 2026-10-12 由 `parseColumnMaxWidthToPx` 更名而来：`auto` 列宽的分配
 * （`table-column-auto-width.ts`）需要同时解析 `minWidth` 与 `maxWidth`，
 * 原名字只提「Max」会让人误以为不能用于下界。
 */
export function parseOptionalColumnWidthToPx(
  width: string | number | undefined,
): number | undefined {
  if (width == null) return undefined;
  if (typeof width === "number") return Number.isFinite(width) && width >= 0 ? width : undefined;
  if (PX_WIDTH_RE.test(width)) {
    const parsed = Number.parseFloat(width);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

/**
 * 判据：列宽声明为**无法解析为像素**的取值（`%` / `rem` / `calc()` / `em` / `vw` …）。
 *
 * 用途 = 横向虚拟滚动的「渲染优化」安全判定。占位列的宽度只能由**像素宽累加**得出，
 * 非像素列宽会回落 {@link DEFAULT_COLUMN_WIDTH_PX}，于是「占位列 + 渲染列」的总宽
 * 与全量渲染不符 → 滚动条长度随滚动位置漂移。这类场景应**降级为全量渲染**。
 *
 * ⚠️ 三类**不算**不安全（别把它们并进来，会把虚拟滚动对绝大多数表格关掉）：
 * - 未声明（`undefined`）—— 与固定列偏移同一取舍，按默认列宽参与累加；
 * - `auto` —— 受支持的特性，由 `table-column-auto-width.ts` 实测后回填像素值；
 * - 数字 / px 字符串 —— 本就可解析。
 */
export function isNonPixelColumnWidth(width: string | number | undefined): boolean {
  if (width == null || typeof width === "number") return false;
  // 空串等价于「未声明」（`toCssWidth` 也把它归一成 `undefined`）
  if (String(width).trim() === "") return false;
  if (isAutoColumnWidth(width)) return false;
  return parseOptionalColumnWidthToPx(width) === undefined;
}

/**
 * 两个列宽取值是否「同义」。
 *
 * 用于判断外部是否已接管拖拽覆盖：`100` / `"100"` / `"100px"` / `" 100PX "` 视为同义，
 * 而 `"50%"` 只与 `"50%"` 同义（百分比与像素不可比）。
 */
export function isSameColumnWidth(
  a: string | number | undefined,
  b: string | number | undefined,
): boolean {
  return normalizeWidthForCompare(a) === normalizeWidthForCompare(b);
}

function normalizeWidthForCompare(width: string | number | undefined): string | undefined {
  const css = toCssWidth(width);
  if (css == null) return undefined;
  // 无单位纯数字（`"100"`）与 `100` 同义，统一补 px 后比较
  return /^\d+(?:\.\d+)?$/.test(css) ? `${css}px` : css.toLowerCase();
}

/**
 * 固定列的累加偏移（**唯一实现**）。
 *
 * ⚠️ 表头（`table-header.vue`）与表体（`use-table-fixed.ts`）**必须**共用本函数、
 * 且传入**同一份列清单**（叶子列 + 已应用拖拽覆盖的「有效列」）。
 * 历史缺陷：两处各写一套（表头用 `parseFloat(width.replace("px",""))`、
 * 表体用 {@link parseColumnWidthToPx}），导致同一个 `"50%"` 固定列在表头按 50px、
 * 在表体按 100px 累加 —— 表头与表体错位 50px，且只有表体打印了回落告警。
 *
 * @param columns - 叶子列（已按行序展开、且宽度已应用拖拽覆盖）
 * @param side    - `"left"` 从首列向右累加；`"right"` 从末列向左累加
 * @param getWidth - 宽度取值器；缺省读 `col.width`。
 *   ⚠️ 传入自定义取值器时，**它必须与单元格样式所用的宽度同源** —— 否则偏移与
 *   实际渲染宽度又会脱节（这正是本函数要消灭的那类缺陷）。
 */
export function computeFixedOffsets(
  columns: Column[],
  side: "left" | "right",
  getWidth: (col: Column) => string | number | undefined = (col) => col.width,
): Record<string, number> {
  const offsets: Record<string, number> = {};
  let cumulative = 0;
  if (side === "left") {
    for (const col of columns) {
      if (col.fixed !== "left") continue;
      offsets[col.key] = cumulative;
      cumulative += parseColumnWidthToPx(getWidth(col));
    }
    return offsets;
  }
  for (let i = columns.length - 1; i >= 0; i--) {
    const col = columns[i]!;
    if (col.fixed !== "right") continue;
    offsets[col.key] = cumulative;
    cumulative += parseColumnWidthToPx(getWidth(col));
  }
  return offsets;
}

/**
 * 把「有效宽度」应用到列定义上，产出用于渲染的列清单。
 *
 * 拖拽调宽是非受控的：覆盖记在 `useTableColumnResize` 里，这里把它落到 `width` 上，
 * 于是**所有**读 `col.width` 的消费者（表头 th、表体 td、骨架屏、汇总行、表尾、
 * 固定列偏移）自动生效 —— 这就是修复「拖拽了没反应」的单一入口。
 *
 * ⚠️ **尽量保持对象/数组引用**：无覆盖时返回**原数组**，无变化的列返回**原对象**，
 * 避免每次拖拽都让整个列树重建、把下游 computed 全部打脏。
 *
 * @param columns  - 原始列定义（可含 `children` 多级表头）
 * @param getWidth - 有效宽度取值器（拖拽覆盖优先，见 `useTableColumnResize.getColumnWidth`）
 */
export function applyColumnWidthOverrides(
  columns: Column[],
  getWidth: (col: Column) => string | number | undefined,
): Column[] {
  let changed = false;
  const next = columns.map((col) => {
    const width = getWidth(col);
    let out = col;
    if (width !== col.width) {
      out = { ...col, width };
      changed = true;
    }
    if (col.children?.length) {
      const children = applyColumnWidthOverrides(col.children, getWidth);
      if (children !== col.children) {
        out = out === col ? { ...col } : out;
        out.children = children;
        changed = true;
      }
    }
    return out;
  });
  return changed ? next : columns;
}
