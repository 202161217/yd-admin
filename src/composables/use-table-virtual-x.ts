/**
 * useTableVirtualX — 横向虚拟滚动（列虚拟化）
 *
 * 宽表（列数很多）时只渲染**横向可视区**内的列，两侧插入「占位列」把不可见列折叠掉。
 *
 * ⚠️ 占位必须是**真实元素**（占位列），不能用 `margin` / `padding` 之类：
 * `margin` 只是把后续 flex 项推位（列位置能对上），但它**不产生盒子**，
 * 因而**不计入滚动容器的可滚动溢出区** —— 实测 `scrollWidth` 从 3000 掉到 800，
 * 横向滚动条随之变短、滚不到末尾。占位列是真正的盒子，宽度照旧计入总宽。
 *
 * ⚠️ **只在虚拟滚动模式下生效**：普通表格模式由浏览器原生横向滚动承担，
 * DOM 里本来就只有一份列，虚拟化没有收益。
 * ⚠️ 固定列（`fixed: left/right`）**始终渲染**（它们被 `position: sticky` 钉在两侧，
 * 与横向滚动无关），故只对「非固定列」做切片。
 */

import { computed } from "vue";
import type { ComputedRef } from "vue";
import type { Column, VirtualXConfig } from "../components/data-display/table/types";

/** 左 / 右占位列的 key（渲染列表里唯一，且不会与真实列冲突） */
export const VX_SPACER_LEFT_KEY = "__yd_virtual_x_spacer_left__";
export const VX_SPACER_RIGHT_KEY = "__yd_virtual_x_spacer_right__";

/**
 * 占位列的身份标记。
 *
 * ⚠️ 用 `WeakSet` 而不是「按 key 判」：判据必须只认**本模块造出来的**对象，
 * 否则用户真声明了同名 key 的列会被当成占位、渲染成空白。
 */
const spacerColumns = new WeakSet<Column>();

/** 该列是否是横向虚拟滚动插入的占位列（占位列不渲染内容，只占宽度） */
export function isVirtualXSpacer(col: Column): boolean {
  return spacerColumns.has(col);
}

function makeSpacerColumn(key: string, width: number): Column {
  const col: Column = { key, title: "", width };
  spacerColumns.add(col);
  return col;
}

/**
 * 「渲染优化（条件降级）」被挡下的原因（`null` = 可安全折叠）。
 *
 * 以下场景下折叠会产出**错误布局**，故自动降级为全量渲染：
 *
 * - `merged-cells` —— 使用了 `spanMethod` / `mergeCells`：合并格可能跨越被折叠的列，
 *   渲染出的 `colspan` 会大于实际渲染的列数；
 * - `non-pixel-width` —— 存在无法解析为像素的列宽（`%` / `rem` / `calc()` 等）：
 *   占位列宽度只能按默认列宽回落，「占位列 + 渲染列」的总宽与实际不符，
 *   滚动条长度会随滚动位置漂移。
 *
 * ⚠️ **分组表头不在其列**：虚拟模式的表头是单层设计（把分组拍平），拿的就是叶子列，
 * 折叠与否都对齐 —— 见 `use-table-sub-component-props.ts` 的 `headerProps.columns`。
 */
export type RenderOptimizeBlockReason = "merged-cells" | "non-pixel-width";

/** 横向虚拟滚动：列切片结果 */
export interface VirtualXSlice {
  /**
   * 需要渲染的列（保持原顺序；占位列夹在中间）。
   * 未启用时为**原数组**（引用不变）。
   */
  columns: Column[];
  /** 左侧占位宽度（px）—— 被折叠掉的前置列宽之和 */
  leftSpacer: number;
  /** 右侧占位宽度（px）—— 被折叠掉的后置列宽之和 */
  rightSpacer: number;
}

/** 把列按「首部固定左列 / 中间可滚动列 / 尾部固定右列」切三段（与固定列偏移的既有约定一致） */
function splitByFixed(columns: Column[]): { head: Column[]; middle: Column[]; tail: Column[] } {
  let headCount = 0;
  while (headCount < columns.length && columns[headCount]!.fixed === "left") headCount++;
  let tailCount = 0;
  while (
    tailCount < columns.length - headCount &&
    columns[columns.length - 1 - tailCount]!.fixed === "right"
  ) {
    tailCount++;
  }
  return {
    head: columns.slice(0, headCount),
    middle: columns.slice(headCount, columns.length - tailCount),
    tail: tailCount > 0 ? columns.slice(columns.length - tailCount) : [],
  };
}

/**
 * 计算横向切片（纯函数，便于单测）。
 *
 * 算法：
 * 1. 按「首部固定左列 / 中间可滚动列 / 尾部固定右列」切三段；
 * 2. 对中间段求宽度前缀和，找出与可视区间相交的列范围，再各向两侧扩 `overscan`；
 * 3. 在中间段两侧插入**占位列**，宽度 = 被折叠掉的列宽之和 ——
 *    故「占位列 + 渲染列」的总宽与原全量渲染**逐像素相同**，滚动条长度不变。
 *
 * 可视区间（换算到「非固定列」坐标系）：
 * `[max(0, scrollLeft - 前置特殊列宽), + (容器宽 - 固定左宽 - 固定右宽))`。
 *
 * ⚠️ 固定列宽度**不出现在左界**里 —— 固定列与「非固定列」的布局起点同时右移了
 * `固定左宽`，两项相消。真正让左界保持 0 的是**前置特殊列**（序号 / 勾选 / 展开）：
 * 它们不被 `sticky` 钉住，滚动不足其宽度时会把非固定列整体顶在视口右侧。
 *
 * @param columns        按渲染顺序排列的列（固定列需位于首 / 尾）
 * @param getWidth       列宽（px）取值器
 * @param scrollLeft     滚动容器的横向偏移
 * @param containerWidth 滚动容器的可视宽度（`clientWidth`）
 * @param leadingOffset  渲染顺序上排在列之前的特殊列总宽度
 * @param overscan       两侧额外保留的列数
 */
/** 单调非减数组里「第一个值 > target」的下标（不存在则返回长度） */
function upperBound(arr: readonly number[], target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid]! > target) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** 单调非减数组里「第一个值 >= target」的下标（不存在则返回长度） */
function lowerBound(arr: readonly number[], target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid]! >= target) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

export function computeVirtualXSlice(
  columns: Column[],
  getWidth: (col: Column) => number,
  scrollLeft: number,
  containerWidth: number,
  leadingOffset: number,
  overscan: number,
): VirtualXSlice {
  const { head, middle, tail } = splitByFixed(columns);
  const n = middle.length;

  // 没有可滚动列 → 原样返回（保持数组引用，避免下游 computed 无谓重算）
  if (n === 0) {
    return { columns, leftSpacer: 0, rightSpacer: 0 };
  }

  const fixedLeftWidth = head.reduce((sum, col) => sum + getWidth(col), 0);
  const fixedRightWidth = tail.reduce((sum, col) => sum + getWidth(col), 0);

  // 前缀和：`offsets[i]` = 第 i 列（含）之前的总宽，长度 n + 1
  const offsets: number[] = [0];
  for (const col of middle) offsets.push(offsets[offsets.length - 1]! + getWidth(col));
  const total = offsets[n]!;

  const viewLeft = Math.max(0, scrollLeft - leadingOffset);
  const viewRight = viewLeft + Math.max(0, containerWidth - fixedLeftWidth - fixedRightWidth);

  // 首个「右边界越过 viewLeft」的列 —— 等价于「第一个 offsets[j] > viewLeft 的 j 减 1」
  // 首个「左边界到达 viewRight」的列 —— 等价于「第一个 offsets[j] >= viewRight 的 j」
  //
  // ⚠️ 两者都走**二分**（offsets 单调非减）：滚动时每帧都会调本函数，
  //    线性扫描是 O(列数)/帧；宽表（上百列）下二分把这段降到 O(log n)。
  //    （曾计划「按 columns 引用缓存前缀和」—— 放弃：列宽可在列数组引用**不变**时
  //    变化（列宽拖拽 / auto 实测值流回），引用缓存会静默给出错位的切片。）
  let start = upperBound(offsets, viewLeft) - 1;
  let end = lowerBound(offsets, viewRight);
  // 可视区极窄（甚至宽度为 0）时，`start === end` 会让整行渲染空白 →
  // 至少保留 1 列，再由 overscan 向两侧铺开。
  if (end <= start) end = Math.min(n, start + 1);

  start = Math.max(0, start - overscan);
  end = Math.min(n, end + overscan);

  // 全量渲染 → 保持原数组引用
  if (start === 0 && end === n) {
    return { columns, leftSpacer: 0, rightSpacer: 0 };
  }

  const leftSpacer = offsets[start]!;
  const rightSpacer = total - offsets[end]!;
  const rendered: Column[] = [];
  if (leftSpacer > 0) rendered.push(makeSpacerColumn(VX_SPACER_LEFT_KEY, leftSpacer));
  rendered.push(...middle.slice(start, end));
  if (rightSpacer > 0) rendered.push(makeSpacerColumn(VX_SPACER_RIGHT_KEY, rightSpacer));

  return {
    columns: [...head, ...rendered, ...tail],
    leftSpacer,
    rightSpacer,
  };
}

export interface UseTableVirtualXOptions {
  /** 参与切片与渲染的列（已按可见性过滤、已应用拖拽宽度覆盖） */
  getColumns: () => Column[];
  /** 列宽（px）取值器 —— 必须是「可解析为像素」的宽度，`%` / `auto` 按默认列宽回落 */
  getWidth: (col: Column) => number;
  /** 滚动容器的横向偏移 */
  getScrollLeft: () => number;
  /** 滚动容器的可视宽度（`clientWidth`） */
  getContainerWidth: () => number;
  /** 虚拟滚动是否开启（横向虚拟滚动的前置条件） */
  getVirtualScroll: () => boolean;
  getConfig: () => VirtualXConfig | undefined;
  /**
   * 渲染顺序上排在列之前的「特殊列」总宽度（序号 / 勾选 / 单选 / 展开）。
   * 它们不参与切片，但占据行首空间，必须折进可视区间换算。
   */
  getLeadingOffset: () => number;
  /**
   * 当前场景**不可安全折叠**的原因；`null` / 未提供 = 安全。
   * 只在 `renderOptimize` 为 `undefined`（自动）时参与判定。
   */
  getRenderOptimizeBlockedBy?: () => RenderOptimizeBlockReason | null;
}

export interface UseTableVirtualXReturn {
  /** 是否启用横向虚拟滚动（三态解析结果） */
  enabled: ComputedRef<boolean>;
  /** 切片后的列（含占位列；未启用 / 容器尺寸未知时 = 原数组） */
  columns: ComputedRef<Column[]>;
  leftSpacer: ComputedRef<number>;
  rightSpacer: ComputedRef<number>;
  /**
   * 「渲染优化」的最终结果：**本次是否真的折叠**。
   *
   * ⚠️ 与 {@link enabled} **必须分开**：`enabled` 表达「配置层启用」，
   * 本项表达「本次是否折叠」。混为一谈会让「场景不安全而降级」被误读成
   * 「用户没开虚拟滚动」，排查时会去翻用户的配置，真因被藏起来。
   */
  renderOptimize: ComputedRef<boolean>;
  /** 被挡下的原因（**始终**上报，硬开时也能看出「场景其实不安全」） */
  renderOptimizeBlockedBy: ComputedRef<RenderOptimizeBlockReason | null>;
  /**
   * 切片是否**正在生效**（`enabled && renderOptimize && 容器宽已知`）。
   *
   * ⚠️ 这是「给下游传哪份列」的判据：未生效时必须回落到**全量列**（含分组表头的列树），
   * 否则表头会收到叶子列数组、分组表头结构直接丢失。
   */
  active: ComputedRef<boolean>;
}

export function useTableVirtualX(options: UseTableVirtualXOptions): UseTableVirtualXReturn {
  /**
   * `?? default` 只兜 `null`/`undefined`，兜不住 `NaN`（`??` 认它是有效值）。
   * 脏值后果：`overscan=NaN` 会让 `start` / `end` 都变 `NaN` → `offsets[NaN]`
   * 是 `undefined` → 占位列宽度成 `NaNpx`，整行布局错乱；`threshold=NaN` 则让
   * `列数 > NaN` 恒 `false`，横向虚拟**静默不启用**（宽表卡顿但无报错）。
   */
  function safeCount(value: unknown, fallback: number): number {
    // ⚠️ 先判 `typeof`：`Number(null)` / `Number("")` 都是 **0**，直接用
    //    `Number(v)` 会把「显式 null」误当成合法的 0（`overscan`/`threshold` 的 0 有效）。
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return fallback;
    return Math.floor(value);
  }

  const enabled = computed(() => {
    if (!options.getVirtualScroll()) return false;
    const cfg = options.getConfig();
    if (cfg?.enabled === false) return false;
    if (cfg?.enabled === true) return true;
    return options.getColumns().length > safeCount(cfg?.threshold, 20);
  });

  const renderOptimizeBlockedBy = computed<RenderOptimizeBlockReason | null>(
    () => options.getRenderOptimizeBlockedBy?.() ?? null,
  );

  /**
   * 「渲染优化」三态解析（默认 = 条件降级）：
   * - `true`：**强制**折叠（跳过安全判定，自担风险）；
   * - `false`：**关闭**渲染优化（永不折叠）；
   * - `undefined`（默认）：**自动** —— 场景可安全折叠才折叠，否则全量渲染。
   */
  const renderOptimize = computed(() => {
    const cfg = options.getConfig()?.renderOptimize;
    if (cfg === true) return true;
    if (cfg === false) return false;
    return renderOptimizeBlockedBy.value == null;
  });

  /**
   * 容器宽度未知（首帧 / SSR / 无布局引擎的测试环境）时**不做切片** ——
   * 此时算不出可视区间，切片只会退化成「只渲染 overscan 那几列」，
   * 反而把表格渲染成空白。渲染全量是安全的降级。
   */
  const active = computed(
    () => enabled.value && renderOptimize.value && options.getContainerWidth() > 0,
  );

  const slice = computed<VirtualXSlice>(() => {
    const columns = options.getColumns();
    if (!active.value) return { columns, leftSpacer: 0, rightSpacer: 0 };
    return computeVirtualXSlice(
      columns,
      options.getWidth,
      options.getScrollLeft(),
      options.getContainerWidth(),
      options.getLeadingOffset(),
      safeCount(options.getConfig()?.overscan, 1),
    );
  });

  return {
    enabled,
    columns: computed(() => slice.value.columns),
    leftSpacer: computed(() => slice.value.leftSpacer),
    rightSpacer: computed(() => slice.value.rightSpacer),
    renderOptimize,
    renderOptimizeBlockedBy,
    active,
  };
}
