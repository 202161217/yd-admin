/**
 * 纯 SVG 图表共享 Composable
 * 提供缩放、坐标轴、tooltip、颜色（支持暗色模式CSS变量）、动画、自适应等通用能力
 */
import { ref, computed, watch, type Ref } from "vue";
import { t } from "../../../../locales";
import { useResizeObserver } from "../../../../composables/use-resize-observer";

// ====== Types ======
export interface Point {
  x: number;
  y: number;
}

export interface DataPoint {
  [key: string]: string | number;
}

export interface ChartScale {
  /** 定义域 */
  domain: [number, number];
  /** 值域（像素） */
  range: [number, number];
  /** 将值映射到像素 */
  map: (v: number) => number;
  /** 将像素映射回值 */
  invert: (v: number) => number;
  /** 刻度的数量 */
  ticks: (count?: number) => number[];
  /** 刻度格式化 */
  format: (v: number) => string;
}

export interface BandScale {
  domain: string[];
  range: [number, number];
  bandwidth: number;
  map: (v: string) => number;
}

export interface ChartOptions {
  /** 内边距 */
  padding?: [number, number, number, number];
  /** 初始宽度（默认 600） */
  width?: number;
  /** 初始高度（默认 400） */
  height?: number;
  /** 是否显示网格 */
  showGrid?: boolean;
  /** 是否显示坐标轴 */
  showAxis?: boolean;
  /** 是否显示类目轴（X 轴）标签 */
  showLabel?: boolean;
  /** 类目轴标签位置：`top` 轴外侧（默认，兼容历史渲染）、`inside` 绘图区内侧 */
  labelPosition?: "top" | "inside";
  /** 是否显示 tooltip */
  showTooltip?: boolean;
  /** 是否显示图例 */
  showLegend?: boolean;
  /** 是否平滑曲线（折线图） */
  smooth?: boolean;
  /** 颜色列表 */
  colors?: string[];
  /** Y 轴 nice 取整 */
  nice?: boolean;
  /** 动画持续时间（ms），0 为禁用 */
  animationDuration?: number;
  /** 空数据提示 */
  emptyText?: string;
  /** 主题：'light' | 'dark' | 'auto'。auto 跟随系统 */
  theme?: "light" | "dark" | "auto";
}

export interface TooltipData {
  title: string;
  items: Array<{ label: string; value: string; color: string }>;
  x: number;
  y: number;
}

export interface TooltipPosition {
  left: string;
  top: string;
}

/** 图例项 */
export interface LegendItem {
  name: string;
  color: string;
  active: boolean;
}

// ====== CSS 变量工具 ======
/** 读取 CSS 变量值（运行时），fallback 用于 SSR / 未定义时 */
function cssVar(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  try {
    const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return val || fallback;
  } catch {
    return fallback;
  }
}

/** 语义色快捷访问 - 用于 SVG 绘制时获取当前主题下的颜色 */
export function getChartBorderColor(): string {
  return cssVar("--yd-color-border", "#e5e7eb");
}
export function getChartTextColor(): string {
  return cssVar("--yd-color-fg-muted", "#6b7280");
}
export function getChartTextSubtle(): string {
  return cssVar("--yd-color-fg-subtle", "#9ca3af");
}
export function getChartBgColor(): string {
  return cssVar("--yd-color-bg", "#ffffff");
}
export function getChartTooltipBg(): string {
  return cssVar("--yd-surface-elevated", "#ffffff");
}
export function getChartTooltipBorder(): string {
  return cssVar("--yd-color-border", "#e5e7eb");
}
export function getChartGridColor(): string {
  return cssVar("--yd-color-border-muted", "#f3f4f6");
}
export function getChartPrimaryColor(): string {
  return cssVar("--yd-color-primary", "#3b82f6");
}
export function getChartPrimaryAlpha(alpha: number): string {
  const pct = Math.round(alpha * 100);
  const varName = `--yd-color-primary-alpha-${pct}`;
  if (typeof document === "undefined") {
    return `rgba(59, 130, 246, ${alpha})`;
  }
  try {
    const val = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
    if (val) return val;
  } catch {
    // fall through
  }
  // `--yd-color-primary` 的值是消费者直接写的，可能是 `#abc` 简写、`rgb(...)` 或颜色名。
  // 只按 6 位切分会产出 `rgba(240, 0, NaN, …)` 这类非法色值，浏览器静默丢弃 ⇒ 选区框不可见。
  // 与 `chart-heatmap.vue` 的 `interpolateColor` 同口径：展开 3 位、非十六进制通道回 0。
  const raw = getChartPrimaryColor().trim().replace(/^#/, "");
  const hex = raw.length === 3 ? raw.replace(/./g, (ch) => ch + ch) : raw;
  const channel = (start: number): number => {
    const v = parseInt(hex.slice(start, start + 2), 16);
    return Number.isNaN(v) ? 0 : v;
  };
  return `rgba(${channel(0)}, ${channel(2)}, ${channel(4)}, ${alpha})`;
}
export function getChartErrorColor(): string {
  return cssVar("--yd-color-error", "#ef4444");
}

// ====== Colors ======
/** 图表默认色板，优先使用 CSS 变量（支持暗色模式覆盖），fallback 为原始硬编码值 */
export function getDefaultColors(count = 10): string[] {
  const fallbacks = [
    "#3b82f6",
    "#ef4444",
    "#22c55e",
    "#f59e0b",
    "#8b5cf6",
    "#06b6d4",
    "#ec4899",
    "#14b8a6",
    "#f97316",
    "#6366f1",
  ];
  return Array.from({ length: count }, (_, i) =>
    cssVar(`--yd-chart-color-${i + 1}`, fallbacks[i % fallbacks.length]!),
  );
}

/**
 * 图表 tooltip / 数值标签的默认格式化器 —— 六个图表组件（bar / donut / funnel /
 * line / pie / tree）此前各自复制了同一份实现。
 *
 * `(NaN).toLocaleString()` 返回字面量 `"NaN"`，`(Infinity).toLocaleString()`
 * 返回 `"∞"` —— 两者都会直接画进 SVG `<text>` 或 tooltip。实测条形图的数值标签
 * 渲染成 `"10NaN∞20"`。数据数组里的单个脏值远比「整个 series 全脏」常见
 * （后端某个聚合字段算出 0/0），所以入口必须挡住。
 */
export function formatChartValue(v: number): string {
  if (!Number.isFinite(v)) return "0";
  return v.toLocaleString();
}

/** 热力图渐变色板（sky 色阶），支持 CSS 变量覆盖 */
export function getHeatmapColors(): string[] {
  const fallbacks = ["#f0f9ff", "#bae6fd", "#38bdf8", "#0284c7", "#0c4a6e"];
  return Array.from({ length: 5 }, (_, i) => cssVar(`--yd-chart-heatmap-${i + 1}`, fallbacks[i]!));
}

/** 发散色阶（蓝→白→红），支持 CSS 变量覆盖 */
export function getDivergingColors(): string[] {
  const fallbacks = ["#3b82f6", "#93c5fd", "#ffffff", "#fca5a5", "#ef4444"];
  return Array.from({ length: 5 }, (_, i) =>
    cssVar(`--yd-chart-diverging-${i + 1}`, fallbacks[i]!),
  );
}

// ====== Scale Functions ======
function niceRange(min: number, max: number, ticks: number = 5): [number, number] {
  if (min === max) return [min - 1, max + 1];
  const range = max - min;
  const roughStep = range / ticks;
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const residual = roughStep / magnitude;
  let niceStep: number;
  if (residual <= 1.5) niceStep = 1;
  else if (residual <= 3) niceStep = 2;
  else if (residual <= 7) niceStep = 5;
  else niceStep = 10;
  niceStep *= magnitude;
  const niceMin = Math.floor(min / niceStep) * niceStep;
  const niceMax = Math.ceil(max / niceStep) * niceStep;
  return [niceMin, niceMax === niceMin ? niceMin + niceStep : niceMax];
}

function createLinearScale(domain: [number, number], range: [number, number]): ChartScale {
  const dMin = domain[0],
    dMax = domain[1];
  const rMin = range[0],
    rMax = range[1];
  const slope = (rMax - rMin) / (dMax - dMin || 1);
  const span = dMax - dMin;
  return {
    domain,
    range,
    map: (v: number) => rMin + (v - dMin) * slope,
    invert: (v: number) => dMin + (v - rMin) / slope,
    ticks: (count = 5) => {
      const step = span / count;
      const ticks: number[] = [];
      for (let i = 0; i <= count; i++) ticks.push(dMin + step * i);
      return ticks;
    },
    format: (v: number) => {
      // 非有限值会穿透下面所有 `Math.abs(v) >= …` 比较（NaN 比较恒 false 走到 `toFixed(4)`，
      // ±Infinity 则为 true 走到 `toFixed(1)`），最终渲染 "NaN" / "Infinity" 轴标签。
      if (!Number.isFinite(v)) return "0";
      if (Math.abs(v) >= 1e8) return (v / 1e8).toFixed(1) + t("chartFormats.yi");
      if (Math.abs(v) >= 1e4) return (v / 1e4).toFixed(1) + t("chartFormats.wan");
      if (Number.isInteger(v)) return v.toString();
      // 根据数值大小智能保留小数
      if (Math.abs(v) >= 1) return v.toFixed(2);
      return v.toFixed(4);
    },
  };
}

function createBandScale(domain: string[], range: [number, number]): BandScale {
  const count = domain.length;
  const bandwidth = count > 0 ? (range[1] - range[0]) / count : 0;
  return {
    domain,
    range,
    bandwidth,
    map: (v: string) => range[0] + domain.indexOf(v) * bandwidth,
  };
}

// ====== Shared Tooltip Positioning ======
export function useTooltipPosition(containerRef: Ref<HTMLElement | null>) {
  const tooltipVisible = ref(false);
  const tooltipStyle = ref<TooltipPosition>({ left: "0px", top: "0px" });

  function updatePosition(e: MouseEvent) {
    const rect = containerRef.value?.getBoundingClientRect();
    if (!rect) return;
    const tooltipW = 180;
    let tx = e.clientX - rect.left + 12;
    let ty = e.clientY - rect.top - 12;
    if (tx + tooltipW > rect.width) tx = rect.width - tooltipW - 8;
    if (tx < 4) tx = 4;
    if (ty < 4) ty = 4;
    tooltipStyle.value = { left: `${tx}px`, top: `${ty}px` };
  }

  function handleMouseMove(e: MouseEvent) {
    if (!tooltipVisible.value) return;
    updatePosition(e);
  }

  function handleMouseLeave() {
    tooltipVisible.value = false;
  }

  function showAt(e: MouseEvent) {
    tooltipVisible.value = true;
    updatePosition(e);
  }

  function hide() {
    tooltipVisible.value = false;
  }

  return {
    tooltipVisible,
    tooltipStyle,
    handleMouseMove,
    handleMouseLeave,
    showAt,
    hide,
    updatePosition,
  };
}

// ====== Main Composable ======
/**
 * 配置项可传普通对象，也可传 getter 对象（`{ get height() { return props.height } }`）。
 *
 * ⚠️ 传**普通对象**时它是一个 setup 期快照：`{ height: props.height, colors: colors.value }`
 * 在组件创建时求值一次就固化，父组件之后改 prop 不会再进入 `useChart`。实测 7 个图表
 * 都这样传：`height` 从 300 改成 500 后 `<svg height>` 与 `viewBox` 仍是 300、`colors`
 * 改了填充色不变、`showAxis` 置 false 后坐标轴照常渲染，全都无报错。
 * 传 getter 对象时 `opts` 每次求值都重新读取，配置随 props 变化生效。
 */
export type ChartOptionsSource = ChartOptions | (() => ChartOptions);

export function useChart(
  svgRef: Ref<SVGSVGElement | null>,
  tooltipRef: Ref<HTMLDivElement | null>,
  options?: ChartOptionsSource,
) {
  const readOptions = typeof options === "function" ? options : () => options;
  const opts = computed(() => ({
    padding: [20, 20, 40, 50] as [number, number, number, number],
    showGrid: true,
    showAxis: true,
    showLabel: true,
    labelPosition: "top" as "top" | "inside",
    showTooltip: true,
    showLegend: false,
    smooth: false,
    colors: getDefaultColors(),
    nice: true,
    animationDuration: 300,
    emptyText: t("common.noData"),
    ...readOptions(),
  }));

  /**
   * ⚠️ `width` / `height` 是消费者的 `number`（默认 600 / 400），`NaN` / `Infinity` /
   * 负数都合法，`??` 只兜 `undefined`。它们同时进 `<svg :width :height :viewBox>`：
   * 实测 `height: NaN` ⇒ `viewBox="0 0 600 NaN"`（7 个图表全中），坐标系统整体失效、
   * 图形按错误比例渲染且无任何报错；`Infinity` / 负数同理。归一为「有限正数」。
   * `ResizeObserver` 的写入路径拿到的是真实布局尺寸，不经过这里。
   */
  const safeSize = (raw: number | undefined, fallback: number): number =>
    typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : fallback;
  const width = ref(safeSize(opts.value.width, 600));
  const height = ref(safeSize(opts.value.height, 400));
  // 高度 prop 变化要落地到 svg（ResizeObserver 只覆盖「容器自身尺寸变了」的情形：
  // 容器高度由 svg 撑开时，不更新 height 就不会触发观察回调，图表永久停在旧高度）
  watch(
    () => safeSize(opts.value.height, 400),
    (next) => {
      height.value = next;
    },
  );
  const tooltipData = ref<TooltipData | null>(null);
  const dataLoaded = ref(false);
  const loading = ref(false);

  // 图例状态跟踪
  const legendItems = ref<LegendItem[]>([]);
  const hiddenSeries = ref<Set<string>>(new Set());

  // resize 事件在拖拽窗口边缘可连续触发数十次，每次写 width/height 都会让
  // 消费侧的 watch([viewWidth, viewHeight, …]) 全量重渲染 —— 合帧到 rAF，
  // 一帧只落地最后一次尺寸
  let resizeFrame: number | null = null;
  let pendingSize: { width: number; height: number } | null = null;

  const resizeObserver = useResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    pendingSize = { width: entry.contentRect.width, height: entry.contentRect.height };
    if (resizeFrame !== null) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = null;
      if (!pendingSize) return;
      // 观测值同样要过有限性：折叠容器 / `display:none` 下 `contentRect` 可能是 0，
      // 某些浏览器在分离节点上报 `NaN`。0 宽高会让 viewBox 塌成 `0 0 0 h`（整图不可见），
      // 这里保留一个下限，避免容器短暂 0 尺寸把图表永久画坏。
      width.value = Math.max(safeSize(pendingSize.width, 600), 1);
      height.value = Math.max(safeSize(pendingSize.height, 400), 1);
      pendingSize = null;
    });
  });
  let animationFrameId: number | null = null;
  /** transitionPath 的待生效定时器（destroy 时统一清空） */
  const transitionTimers = new Set<ReturnType<typeof setTimeout>>();

  // ====== Computed Viewport ======
  const viewWidth = computed(() =>
    Math.max(width.value - opts.value.padding[1] - opts.value.padding[3], 10),
  );
  const viewHeight = computed(() =>
    Math.max(height.value - opts.value.padding[0] - opts.value.padding[2], 10),
  );

  const chartLeft = computed(() => opts.value.padding[3]);
  const chartTop = computed(() => opts.value.padding[0]);

  // ====== Scale Creation ======
  /**
   * ⚠️ `Math.min(...data)` / `Math.max(...data)` 对 `NaN` **原样返回**，所以**单个坏数据点
   * 会让整个 domain 变成 `[NaN, NaN]`**，之后每一次坐标映射都是 `NaN` —— 整张图（所有柱子
   * 的 `height`、所有折线的 `d`）静默消失，没有任何报错。实测：`data: [{value: NaN}, {value: 20}]`
   * 渲染出 `rect height="NaN"` × 2，而不只是坏的那一根。
   *
   * 数据来自消费者的 `data` prop，类型是 `number` —— `NaN` / `Infinity` 都是合法值，
   * `vue-tsc` 与全部守卫都放行。这里按「非有限值不参与 domain 计算」过滤：
   * 坏点仍然会画（映射出 `NaN` 坐标，浏览器忽略该元素），但**不会连累其余数据点**。
   * 若全部都是非有限值，退回空数据的 `[0, 1]` 默认域。
   */
  function createScale(data: number[], range: [number, number]): ChartScale {
    const finite = data.filter((v) => Number.isFinite(v));
    if (finite.length === 0) {
      return createLinearScale([0, 1], range);
    }
    const min = Math.min(...finite);
    const max = Math.max(...finite);
    const [niceMin, niceMax] = opts.value.nice ? niceRange(min, max) : [min, max];
    return createLinearScale([niceMin, niceMax], range);
  }

  function createYScale(data: number[]): ChartScale {
    const [rMin, rMax] = [viewHeight.value, 0];
    return createScale(data, [rMin, rMax]);
  }

  function createXScale(data: (string | number)[]): ChartScale | BandScale {
    if (data.length > 0 && data.every((d) => typeof d === "number")) {
      const d = data;
      return createScale(d, [0, viewWidth.value]);
    }
    return createBandScale(data as string[], [0, viewWidth.value]);
  }

  // ====== Tooltip ======
  function showTooltip(data: TooltipData) {
    tooltipData.value = data;
  }

  function hideTooltip() {
    tooltipData.value = null;
  }

  // ====== Animation Helper ======
  /**
   * ⚠️ `animationDuration` 是消费者的 `number`（`chart-bar` 暴露该 prop），`NaN` / 负数都合法。
   * `dur <= 0` 对 `NaN` 为 false ⇒ 会走动画分支：`animatePath` 写出
   * `stroke-dasharray: NaN`（整条声明被丢弃，描边动画静默失效），`transitionPath` 的
   * `setTimeout(fn, NaN / 2)` 被当成 0ms ⇒ **过渡瞬间完成**，两处都无报错。
   * 归一为「非负有限数」，非法值回落默认 300；`0` 保留（= 关闭动画）。
   */
  const safeDuration = (duration?: number): number => {
    const raw = duration ?? opts.value.animationDuration;
    return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : 300;
  };

  function animatePath(pathEl: SVGPathElement, duration?: number) {
    const dur = safeDuration(duration);
    if (dur <= 0) return;
    const length = pathEl.getTotalLength();
    pathEl.style.transition = "none";
    pathEl.style.strokeDasharray = `${length}`;
    pathEl.style.strokeDashoffset = `${length}`;
    // Trigger reflow
    void pathEl.getBoundingClientRect();
    pathEl.style.transition = `stroke-dashoffset ${dur}ms ease-in-out`;
    pathEl.style.strokeDashoffset = `0`;
  }

  /** 数据更新过渡动画（从旧路径到新路径） */
  function transitionPath(pathEl: SVGPathElement, newD: string, duration?: number) {
    const dur = safeDuration(duration);
    // ⚠️ `!pathEl` 与 `dur <= 0` 是**两种不同**的短路，旧写法把两者并进同一分支：
    // `if (dur <= 0 || !pathEl) { pathEl.setAttribute(...) }` —— 元素为空时照样调
    // `setAttribute`，直接抛 TypeError。空元素只能跳过，不能「立即应用」。
    if (!pathEl) return;
    if (dur <= 0) {
      pathEl.setAttribute("d", newD);
      return;
    }
    // opacity fade + d 切换
    pathEl.style.transition = `opacity ${dur}ms ease`;
    pathEl.style.opacity = "0";
    // ⚠️ 这个定时器必须在 `destroy()` 时清掉：它是 `use-chart` 的**公开返回值**，
    // 消费者可以直接调用。实测 `destroy()` 后 150ms 仍会执行并改写 `d` / `opacity`
    // —— 此时元素可能已脱离文档（闭包持有已卸载 DOM），也可能已被重新渲染替换成
    // **另一个** pathEl，旧定时器就会改错元素。`animationFrameId` 那两条 rAF
    // 清理保护的是同类问题，这里此前漏了。
    const timer = setTimeout(() => {
      transitionTimers.delete(timer);
      pathEl.setAttribute("d", newD);
      pathEl.style.opacity = "1";
    }, dur / 2);
    transitionTimers.add(timer);
  }

  // ====== SVG Helpers ======
  function createSvgElement(tag: string, attrs: Record<string, string | number> = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
  }

  // ====== Grid Drawing ======
  function drawGrid(svg: SVGSVGElement, yScale: ChartScale) {
    const ticks = yScale.ticks(5);
    const gridColor = getChartGridColor();
    ticks.forEach((t) => {
      const y = yScale.map(t);
      const line = createSvgElement("line", {
        x1: 0,
        y1: y,
        x2: viewWidth.value,
        y2: y,
        stroke: gridColor,
        "stroke-width": 1,
      });
      svg.appendChild(line);
    });
  }

  // ====== Axis Drawing ======
  function drawAxis(
    svg: SVGSVGElement,
    xScale: ChartScale | BandScale,
    yScale: ChartScale,
    xData: (string | number)[],
  ) {
    const borderColor = getChartBorderColor();
    const textColor = getChartTextColor();
    const showAxis = opts.value.showAxis !== false;

    // X axis line
    if (showAxis) {
      const xLine = createSvgElement("line", {
        x1: 0,
        y1: viewHeight.value,
        x2: viewWidth.value,
        y2: viewHeight.value,
        stroke: borderColor,
        "stroke-width": 1,
      });
      svg.appendChild(xLine);
    }

    // Y axis line
    if (showAxis) {
      const yLine = createSvgElement("line", {
        x1: 0,
        y1: 0,
        x2: 0,
        y2: viewHeight.value,
        stroke: borderColor,
        "stroke-width": 1,
      });
      svg.appendChild(yLine);
    }

    // ⚠️ 网格线不在 drawAxis 里画：chart-bar 自带 `renderGrid`，两者同线同色会
    //    画出第二遍完全重合的线；chart-line 则由自己调用 `drawGrid`。
    //    （`showGrid` 只归调用方，坐标轴与网格从此互不牵连。）

    // X ticks & labels
    // showLabel 只管类目文案，刻度线属于坐标轴本体（随 showAxis 显隐）
    if (showAxis && "bandwidth" in xScale) {
      const showLabel = opts.value.showLabel !== false;
      const insideLabel = opts.value.labelPosition === "inside";
      xData.forEach((d) => {
        const x = xScale.map(String(d)) + xScale.bandwidth / 2;
        const tick = createSvgElement("line", {
          x1: x,
          y1: viewHeight.value,
          x2: x,
          y2: viewHeight.value + 5,
          stroke: borderColor,
          "stroke-width": 1,
        });
        svg.appendChild(tick);
        if (!showLabel) return;
        const text = createSvgElement(
          "text",
          insideLabel
            ? {
                x: x,
                y: viewHeight.value - 6,
                "text-anchor": "middle",
                "font-size": 10,
                fill: textColor,
                class: "yd-chart-axis-x-label",
              }
            : {
                x: x,
                y: viewHeight.value + 16,
                "text-anchor": "end",
                transform: `rotate(-30, ${x}, ${viewHeight.value + 16})`,
                "font-size": 10,
                fill: textColor,
                class: "yd-chart-axis-x-label",
              },
        );
        text.textContent = String(d);
        svg.appendChild(text);
      });
    }

    // Y ticks & labels
    if (showAxis) {
      const yTicks = yScale.ticks(5);
      yTicks.forEach((t) => {
        const y = yScale.map(t);
        const tick = createSvgElement("line", {
          x1: -5,
          y1: y,
          x2: 0,
          y2: y,
          stroke: borderColor,
          "stroke-width": 1,
        });
        svg.appendChild(tick);
        const text = createSvgElement("text", {
          x: -8,
          y: y,
          "text-anchor": "end",
          "dominant-baseline": "central",
          "font-size": 10,
          fill: textColor,
        });
        text.textContent = yScale.format(t);
        svg.appendChild(text);
      });
    }
  }

  // ====== Legend ======
  function drawLegend(svg: SVGSVGElement, items: LegendItem[], onToggle?: (name: string) => void) {
    const legendGroup = createSvgElement("g", {
      transform: `translate(0, ${-opts.value.padding[0] + 4})`,
    });
    let offset = 0;

    items.forEach((item) => {
      const color = item.active ? item.color : getChartTextSubtle();
      const rect = createSvgElement("rect", {
        x: offset,
        y: 0,
        width: 10,
        height: 10,
        rx: 2,
        fill: color,
        cursor: "pointer",
      });
      legendGroup.appendChild(rect);
      const text = createSvgElement("text", {
        x: offset + 14,
        y: 9,
        "font-size": 11,
        fill: item.active ? getChartTextColor() : getChartTextSubtle(),
        cursor: "pointer",
        "text-decoration": item.active ? "none" : "line-through",
      });
      text.textContent = item.name;
      legendGroup.appendChild(text);

      // Click handler
      if (onToggle) {
        const hitArea = createSvgElement("rect", {
          x: offset,
          y: -2,
          width: (text as SVGTextElement).getComputedTextLength?.()
            ? (text as SVGTextElement).getComputedTextLength() + 18
            : String(item.name).length * 12 + 18,
          height: 14,
          fill: "transparent",
          cursor: "pointer",
        });
        hitArea.addEventListener("click", () => onToggle(item.name));
        legendGroup.appendChild(hitArea);
      }

      offset +=
        ((text as SVGTextElement).getComputedTextLength?.() || String(item.name).length * 7) + 24;
    });

    svg.appendChild(legendGroup);
  }

  /** 创建图例响应式状态 */
  function initLegend(names: string[]) {
    const items: LegendItem[] = names.map((name, i) => ({
      name,
      color: opts.value.colors[i % opts.value.colors.length] ?? getDefaultColors()[i % 10]!,
      active: true,
    }));
    legendItems.value = items;
    hiddenSeries.value = new Set();
    return items;
  }

  function toggleLegend(name: string) {
    const item = legendItems.value.find((i) => i.name === name);
    if (!item) return;
    item.active = !item.active;
    if (item.active) {
      hiddenSeries.value.delete(name);
    } else {
      hiddenSeries.value.add(name);
    }
    return hiddenSeries.value;
  }

  function isSeriesHidden(name: string): boolean {
    return hiddenSeries.value.has(name);
  }

  // ====== Loading State ======
  function setLoading(v: boolean) {
    loading.value = v;
  }

  // ====== Empty State ======
  function drawEmpty(svg: SVGSVGElement) {
    const textColor = getChartTextSubtle();
    const text = createSvgElement("text", {
      x: viewWidth.value / 2,
      y: viewHeight.value / 2,
      "text-anchor": "middle",
      "font-size": 14,
      fill: textColor,
    });
    text.textContent = opts.value.emptyText;
    svg.appendChild(text);
  }

  // ====== Lifecycle ======
  function initResize(container: HTMLElement) {
    if (!container) return;
    resizeObserver.observe(container);
  }

  function destroy() {
    resizeObserver.disconnect();
    if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
    resizeFrame = null;
    pendingSize = null;
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
    for (const timer of transitionTimers) clearTimeout(timer);
    transitionTimers.clear();
  }

  /**
   * `colors` 对外是**响应式**的：4 个图表的模板直接用它作填充色（`chartColors[i % …]`），
   * 返回快照会让 `colors` prop 的变更只在 tooltip / 标签上生效、填充色不动 ——
   * 同一份配置两套来源，实测改色后图形颜色不变。
   * `options` 是合并后的配置快照（`width` / `height` 的注释本就写明「初始」），
   * 内部逻辑一律读响应式的 `opts`，不读它。
   */
  const chartColors = computed(() => opts.value.colors);

  return {
    width,
    height,
    viewWidth,
    viewHeight,
    chartLeft,
    chartTop,
    tooltipData,
    dataLoaded,
    loading,
    legendItems,
    hiddenSeries,
    createScale,
    createYScale,
    createXScale,
    createSvgElement,
    showTooltip,
    hideTooltip,
    animatePath,
    transitionPath,
    drawAxis,
    drawGrid,
    drawLegend,
    drawEmpty,
    initLegend,
    toggleLegend,
    isSeriesHidden,
    setLoading,
    initResize,
    destroy,
    colors: chartColors,
    options: opts.value,
  };
}
