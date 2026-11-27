/**
 * 共享气泡定位原语 — 将 YdPopover / YdTooltip / YdPopconfirm 三处重复的
 * getBoundingClientRect 定位算法统一为可单测的纯函数。
 *
 * 接受普通 rect 对象（无需真实 DOM），以便单元测试精确锁死各 placement 输出。
 */

export type PopperPlacement =
  | "top"
  | "top-start"
  | "top-end"
  | "bottom"
  | "bottom-start"
  | "bottom-end"
  | "left"
  | "left-start"
  | "left-end"
  | "right"
  | "right-start"
  | "right-end";

export type PopperArrowPlacement = "top" | "bottom" | "left" | "right";

export type PopperVariant = "popover" | "tooltip" | "popconfirm";

export interface PopperRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface PopperViewport {
  width: number;
  height: number;
}

export interface ComputePopperPositionParams {
  /** 触发元素的 getBoundingClientRect 结果（普通对象即可） */
  rect: PopperRect;
  /** 期望出现的方位（popconfirm 仅使用 top/bottom 语义） */
  placement: PopperPlacement;
  /** 触发元素与气泡之间的间距（gap） */
  offset: number;
  /** z-index 取值（数字或 CSS 变量字符串） */
  zIndex: string | number;
  /** 定位变体：决定采用哪套算法 */
  variant: PopperVariant;
  /** popover 专用：显式宽度（'auto' 表示不设置） */
  width?: number | string;
  /** popover 专用：最大高度 */
  maxHeight?: number | string;
  /** popconfirm 专用：最小宽度（水平夹紧使用） */
  minWidth?: number;
  /** popconfirm 专用：气泡自身高度（垂直翻转判断使用） */
  popupHeight?: number;
  /** 视口尺寸（缺省读取 window，便于测试注入） */
  viewport?: PopperViewport;
}

export interface PopperPositionResult {
  style: Record<string, string>;
  arrowPlacement: PopperArrowPlacement;
}

/**
 * 尺寸值 → CSS 字符串。
 *
 * ⚠️ 数字分支必须校验有限性（第九十一轮）：`width: NaN` 会拼出 `"NaNpx"`。
 * Vue 走 `setAttribute("style", …)`（不是 CSSOM 的 `style.width = …`，后者会直接
 * 拒绝非法值），所以非法声明会**原样进入 DOM** 再被浏览器丢弃 —— 浮层没有宽度，
 * 按内容收缩。这个函数是 popover / tooltip / dropdown 全部尺寸的唯一出口，
 * 一处归一覆盖整族。
 *
 * 返回 `undefined` 表示「不写该声明」，调用方据此跳过赋值。
 */
const toPx = (value: number | string): string | undefined => {
  if (typeof value === "number") return Number.isFinite(value) ? `${value}px` : undefined;
  return value;
};

const zIndexToString = (zIndex: string | number): string => String(zIndex);

/** popover 箭头方位映射：placement 基准方向 → 箭头落点方向 */
const POPOVER_ARROW_MAP: Record<string, PopperArrowPlacement> = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
};

function resolveViewport(provided?: PopperViewport): PopperViewport {
  if (provided) return provided;
  if (typeof window !== "undefined") {
    return { width: window.innerWidth, height: window.innerHeight };
  }
  return { width: 0, height: 0 };
}

/** popover：12 方位固定定位，无翻转 */
function computePopover(params: ComputePopperPositionParams): PopperPositionResult {
  const { rect, offset: gap, zIndex, width, maxHeight } = params;
  const z = zIndexToString(zIndex);
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const right = `${rect.right}px`;
  const left = `${rect.left}px`;
  const top = `${rect.top}px`;
  const bottom = `${rect.bottom}px`;

  const positions: Record<PopperPlacement, Record<string, string>> = {
    top: {
      position: "fixed",
      top: `${rect.top - gap}px`,
      left: `${centerX}px`,
      transform: "translate(-50%, -100%)",
      zIndex: z,
    },
    "top-start": {
      position: "fixed",
      top: `${rect.top - gap}px`,
      left,
      transform: "translate(0, -100%)",
      zIndex: z,
    },
    "top-end": {
      position: "fixed",
      top: `${rect.top - gap}px`,
      left: right,
      transform: "translate(-100%, -100%)",
      zIndex: z,
    },
    bottom: {
      position: "fixed",
      top: `${rect.bottom + gap}px`,
      left: `${centerX}px`,
      transform: "translate(-50%, 0)",
      zIndex: z,
    },
    "bottom-start": {
      position: "fixed",
      top: `${rect.bottom + gap}px`,
      left,
      transform: "translate(0, 0)",
      zIndex: z,
    },
    "bottom-end": {
      position: "fixed",
      top: `${rect.bottom + gap}px`,
      left: right,
      transform: "translate(-100%, 0)",
      zIndex: z,
    },
    left: {
      position: "fixed",
      top: `${centerY}px`,
      left: `${rect.left - gap}px`,
      transform: "translate(-100%, -50%)",
      zIndex: z,
    },
    "left-start": {
      position: "fixed",
      top,
      left: `${rect.left - gap}px`,
      transform: "translate(-100%, 0)",
      zIndex: z,
    },
    "left-end": {
      position: "fixed",
      top: bottom,
      left: `${rect.left - gap}px`,
      transform: "translate(-100%, -100%)",
      zIndex: z,
    },
    right: {
      position: "fixed",
      top: `${centerY}px`,
      left: `${rect.right + gap}px`,
      transform: "translate(0, -50%)",
      zIndex: z,
    },
    "right-start": {
      position: "fixed",
      top,
      left: `${rect.right + gap}px`,
      transform: "translate(0, 0)",
      zIndex: z,
    },
    "right-end": {
      position: "fixed",
      top: bottom,
      left: `${rect.right + gap}px`,
      transform: "translate(0, -100%)",
      zIndex: z,
    },
  };

  const base = params.placement in positions ? positions[params.placement] : positions.top;
  const style: Record<string, string> = { ...base };
  if (width !== undefined && width !== "auto") {
    const w = toPx(width);
    if (w !== undefined) style.width = w;
  }
  if (maxHeight !== undefined) {
    const mh = toPx(maxHeight);
    if (mh !== undefined) style.maxHeight = mh;
  }
  // `placement` 是 `PopperPlacement | undefined`，但显式 `:placement="null"` 会穿透
  // `withDefaults`（只兜 `undefined`）。上面的 `in` 判断对 `null` 安全，这里 `.split`
  // 会抛 —— 同函数的 tooltip 分支用 `Array.includes`、popconfirm 分支压根不读它，
  // 三处口径不一致。统一按「未知方位」回落到 top。
  const baseDir =
    typeof params.placement === "string" ? (params.placement.split("-")[0] ?? "top") : "top";
  const arrowPlacement = POPOVER_ARROW_MAP[baseDir] ?? "bottom";
  return { style, arrowPlacement };
}

/** tooltip：4 方位 + 视口翻转 */
function computeTooltip(params: ComputePopperPositionParams): PopperPositionResult {
  const { rect, offset: gap, zIndex, viewport } = params;
  const z = zIndexToString(zIndex);
  const vw = viewport ? viewport.width : typeof window !== "undefined" ? window.innerWidth : 0;
  const vh = viewport ? viewport.height : typeof window !== "undefined" ? window.innerHeight : 0;
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  const positions: Record<"top" | "bottom" | "left" | "right", Record<string, string>> = {
    top: {
      position: "fixed",
      top: `${rect.top - gap}px`,
      left: `${centerX}px`,
      transform: "translate(-50%, -100%)",
      zIndex: z,
    },
    bottom: {
      position: "fixed",
      top: `${rect.bottom + gap}px`,
      left: `${centerX}px`,
      transform: "translate(-50%, 0)",
      zIndex: z,
    },
    left: {
      position: "fixed",
      top: `${centerY}px`,
      left: `${rect.left - gap}px`,
      transform: "translate(-100%, -50%)",
      zIndex: z,
    },
    right: {
      position: "fixed",
      top: `${centerY}px`,
      left: `${rect.right + gap}px`,
      transform: "translate(0, -50%)",
      zIndex: z,
    },
  };

  const requested = (
    ["top", "bottom", "left", "right"].includes(params.placement) ? params.placement : "top"
  ) as "top" | "bottom" | "left" | "right";

  let key: "top" | "bottom" | "left" | "right" = requested;
  if (key === "top" && rect.top - gap < 0) key = "bottom";
  else if (key === "bottom" && rect.bottom + gap > vh) key = "top";
  else if (key === "left" && rect.left - gap < 0) key = "right";
  else if (key === "right" && rect.right + gap > vw) key = "left";

  return { style: { ...positions[key] }, arrowPlacement: key };
}

/** popconfirm：垂直翻转 + 水平夹紧（按最小宽度） */
function computePopconfirm(params: ComputePopperPositionParams): PopperPositionResult {
  const { rect, offset: gap, zIndex, minWidth = 150, popupHeight = 90, viewport } = params;
  const z = zIndexToString(zIndex);
  const { width: vw, height: vh } = resolveViewport(viewport);

  const spaceBelow = vh - rect.bottom;
  const spaceAbove = rect.top;

  let top: number;
  let placement: "top" | "bottom";
  if (spaceBelow < popupHeight + gap && spaceAbove > spaceBelow) {
    top = rect.top - gap - popupHeight;
    placement = "top";
  } else {
    top = rect.bottom + gap;
    placement = "bottom";
  }

  const triggerCenter = rect.left + rect.width / 2;
  let left = triggerCenter - minWidth / 2;
  if (left < gap) left = gap;
  if (left + minWidth > vw - gap) left = vw - gap - minWidth;

  return {
    style: {
      position: "fixed",
      top: `${top}px`,
      left: `${left}px`,
      minWidth: `${minWidth}px`,
      zIndex: z,
    },
    arrowPlacement: placement,
  };
}

export function computePopperPosition(params: ComputePopperPositionParams): PopperPositionResult {
  switch (params.variant) {
    case "tooltip":
      return computeTooltip(params);
    case "popconfirm":
      return computePopconfirm(params);
    case "popover":
    default:
      return computePopover(params);
  }
}
