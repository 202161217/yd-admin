/**
 * useMenuPopover — 菜单弹出层定位（自 use-menu-interactive 拆分，P3.6）
 *
 * 职责：子菜单弹出层的宽度/位置计算（computeDropdownStyle）、渲染期只读缓存
 * （getDropdownStyle）与滚动条宽度探测。计算会触发 reflow，只在打开/滚动时机调用。
 */
import { ref, type Ref } from "vue";
import { Z_INDEX } from "../styles/tokens";
import { useDirection } from "./use-direction";

/**
 * 弹出层定位样式结构（兼容 Vue 的 CSSProperties：自定义 --* 透传）
 */
export interface DropdownStyle {
  position?: "fixed";
  top?: string;
  left?: string;
  width?: string;
  height?: string;
  zIndex?: number;
  [key: `--${string}`]: string | number | undefined;
}

export interface MenuPopoverOptions {
  /** menu 组件中与弹出定位相关的 props（只读；字段均可选，使用处以默认值兜底） */
  props: {
    waterfall?: boolean;
    mode?: string;
    layout?: string;
    popupAlign?: string;
    popupOffsetX?: number;
    popupFixedTop?: number;
    popupOffsetY?: number;
    popupHeightOffset?: number;
    dropdownGap?: number;
    dropdownPadding?: number;
    dropdownCardBorder?: number;
    dropdownMinColWidth?: number;
    dropdownMinPopupWidth?: number;
    dropdownMaxWidth?: number;
    dropdownBreakpoints?: Array<{ threshold: number; ratio: number }>;
  };
  /** 子菜单位置表（key -> top/left，RTL 时另有 rtlRight） */
  submenuPositions: Ref<Record<string, { top: number; left: number; rtlRight?: number }>>;
  /** 菜单根元素 */
  menuRef: Ref<HTMLElement | undefined>;
  /**
   * 读取指定子菜单的二级分组数（宽度列数钳制用）。
   * 缺省时弹窗宽度只受视口比例与最大宽度约束（旧行为）。
   */
  getGroupCount?: (key: string) => number;
}

export function useMenuPopover(options: MenuPopoverOptions) {
  const { props, submenuPositions, menuRef } = options;
  /** 下拉定位样式缓存（key -> style）：仅在打开/滚动子菜单时一次性计算并写入 */
  const dropdownStyleCache = ref<Record<string, DropdownStyle>>({});
  const { isRtl } = useDirection();

  /** 动态检测滚动条宽度（带缓存） */
  let cachedScrollbarWidth: number | null = null;
  function getScrollbarWidth(): number {
    if (cachedScrollbarWidth !== null) return cachedScrollbarWidth;
    let outer: HTMLElement | null = null;
    try {
      outer = document.createElement("div");
      outer.style.visibility = "hidden";
      outer.style.overflow = "scroll";
      outer.style.position = "absolute";
      outer.style.top = "-9999px";
      document.body.appendChild(outer);
      const inner = document.createElement("div");
      outer.appendChild(inner);
      cachedScrollbarWidth = outer.offsetWidth - inner.offsetWidth;
    } catch {
      cachedScrollbarWidth = 17;
    } finally {
      // 读取 offsetWidth 会强制同步布局，重排期（如上游 v-if 切换）可能抛错；
      // 若 remove() 留在 try 内，探针 div 就永久留在 body 上。
      outer?.remove();
    }
    return cachedScrollbarWidth;
  }

  /**
   * 一次性计算弹出层完整定位样式。
   *
   * 注意：本函数会同步读取 DOM（menuRef.closest、getBoundingClientRect、window.innerWidth/height、
   * getScrollbarWidth），每次调用都会触发 reflow。因此它只在需要更新位置的时机——
   * 打开子菜单（toggleSubmenu / handleSubmenuEnter）与滚动（handleScroll）时——被调用一次，
   * 结果写入 dropdownStyleCache，渲染期不再执行。
   */
  function computeDropdownStyle(key: string): DropdownStyle {
    const pos = submenuPositions.value[key];
    if (!pos) return {};

    const MIN_COL_WIDTH = props.dropdownMinColWidth ?? 140;
    const CLASSIC_DROPDOWN_WIDTH = 400;
    const PADDING = 16;
    // 默认对齐 CSS 实际值：`.yd-menu__dropdown` padding 与 grid gap 均为 --yd-spacing-base（12px）。
    // 此前 JS 公式假设 16，而 CSS 用 12 —— 弹窗宽度设计与实际排列口径不一致。
    const GAP = props.dropdownGap ?? 12;
    const DROPDOWN_PAD = props.dropdownPadding ?? 12;
    const HEADER_POPUP_GAP = 2;
    const CARD_BORDER = props.dropdownCardBorder ?? 2;
    const DROPDOWN_BORDER = 2;
    const MIN_POPUP_WIDTH = props.dropdownMinPopupWidth ?? 200;
    const MAX_POPUP_WIDTH = props.dropdownMaxWidth ?? 800;
    const SCROLLBAR_WIDTH = getScrollbarWidth();

    // 默认断点配置：屏幕宽度 -> 宽度比例（渐进式）
    const DEFAULT_BREAKPOINTS: Array<{ threshold: number; ratio: number }> = [
      { threshold: 500, ratio: 0.95 },
      { threshold: 700, ratio: 0.9 },
      { threshold: 900, ratio: 0.85 },
      { threshold: 1200, ratio: 0.8 },
      { threshold: 1600, ratio: 0.75 },
      { threshold: Infinity, ratio: 0.7 },
    ];
    // ⚠️ `?? ` 只挡住 undefined/null，**挡不住 `[]`** —— 而 `dropdownBreakpoints: []`
    // 是完全合法的运行时输入（类型上是 `Array<...>`）。空数组会让下面的
    // `getWidthRatio` 走到 `at(-1)!.ratio`，抛 `Cannot read properties of undefined`，
    // 整个瀑布流弹层渲染中断（`computeDropdownStyle` 在渲染期被调用）。
    // 空数组按「未配置」处理，回落内置断点。
    const BREAKPOINTS =
      props.dropdownBreakpoints && props.dropdownBreakpoints.length > 0
        ? props.dropdownBreakpoints
        : DEFAULT_BREAKPOINTS;

    let left = 0;
    let top = 0;
    let width = CLASSIC_DROPDOWN_WIDTH;
    let height = 0;
    let useFullWidth = false;

    const layoutEl = menuRef.value?.closest(".yd-layout") as HTMLElement | null;
    const layoutRect = layoutEl?.getBoundingClientRect();
    const boundaryRight = layoutRect ? layoutRect.right : window.innerWidth;
    const boundaryBottom = layoutRect ? layoutRect.bottom : window.innerHeight;
    const boundaryLeft = layoutRect ? layoutRect.left : 0;
    const boundaryTop = layoutRect ? layoutRect.top : 0;

    /**
     * 根据屏幕宽度获取对应的比例
     */
    function getWidthRatio(screenWidth: number): number {
      for (const bp of BREAKPOINTS) {
        if (screenWidth <= bp.threshold) return bp.ratio;
      }
      return BREAKPOINTS.at(-1)!.ratio;
    }

    /**
     * 计算指定列数的内容宽度
     */
    function calculateContentWidth(cols: number): number {
      const totalGaps = (cols - 1) * GAP;
      const totalPadding = DROPDOWN_PAD * 2;
      const totalCardBorder = cols * CARD_BORDER;
      return cols * MIN_COL_WIDTH + totalGaps + totalPadding + totalCardBorder;
    }

    /**
     * 计算弹窗宽度（方案B' — 一致模式 + 组数钳制）
     * 1. 根据屏幕宽度选择渐进式比例
     * 2. 基于目标宽度计算最多可用列数
     * 3. **列数受当前子菜单分组数钳制** —— 分组数少于可容纳列数时收窄弹窗，
     *    宽度 = 真实列数 × 列宽，消除「宽弹窗只填半栏、右侧大片留白」
     *    （此前 cols 被丢弃、宽度恒被 max-width 钳到 800，是右列空白的成因之一）
     * 4. 应用最小/最大宽度限制
     */
    function calculatePopupWidth(availableWidth: number): { width: number; cols: number } {
      const screenWidth = window.innerWidth;
      const widthRatio = getWidthRatio(screenWidth);
      const targetWidth = availableWidth * widthRatio;

      // 基于目标宽度计算最多可用列数
      const colWithGap = MIN_COL_WIDTH + GAP;
      let maxCols = Math.max(1, Math.floor((targetWidth + GAP - DROPDOWN_PAD * 2) / colWithGap));

      // 组数钳制：异步 children 未解析（groupCount=0）时不钳制，
      // 解析后由 activeGroupCount 的 watcher 重算定位缓存
      const groupCount = options.getGroupCount?.(key);
      if (groupCount != null && groupCount > 0) {
        maxCols = Math.min(maxCols, groupCount);
      }

      // 计算该列数对应的内容宽度
      const contentWidth = calculateContentWidth(maxCols);

      // 保证最小宽度，并应用最大宽度限制
      const finalWidth = Math.min(MAX_POPUP_WIDTH, Math.max(MIN_POPUP_WIDTH, contentWidth));
      return { width: finalWidth, cols: maxCols };
    }

    if (props.waterfall && props.mode === "vertical") {
      const sidebarEl = menuRef.value?.closest(".yd-layout-sidebar") as HTMLElement | null;
      const sidebarRect = sidebarEl?.getBoundingClientRect();
      const sidebarRight = sidebarRect ? sidebarRect.right : 0;

      if (props.popupAlign === "container" && menuRef.value) {
        if (props.layout === "auto" || props.layout === "masonry") {
          // 方案B：基于渐进式比例计算宽度（一致模式，不依赖实际菜单组数）
          const availableWidth = boundaryRight - sidebarRight - PADDING;
          const effectiveAvailableWidth = availableWidth - DROPDOWN_BORDER - SCROLLBAR_WIDTH;
          const result = calculatePopupWidth(effectiveAvailableWidth);
          width = result.width;
          useFullWidth = true;
        } else {
          // Classic mode：保持固定宽度
          width = CLASSIC_DROPDOWN_WIDTH;
          useFullWidth = true;
        }

        left = sidebarRight;
        const sidebarTop = sidebarRect ? sidebarRect.top : 0;
        top = sidebarTop + (props.popupFixedTop ?? 0) + HEADER_POPUP_GAP;
        height = Math.max(0, boundaryBottom - top - PADDING - (props.popupHeightOffset ?? 0));
      } else {
        left = sidebarRight;
        const sidebarTop = sidebarRect ? sidebarRect.top : pos.top;
        top = sidebarTop + (props.popupFixedTop ?? 0) + HEADER_POPUP_GAP;
      }
    } else {
      left = pos.left + (props.popupOffsetX ?? 0);
      top = props.popupFixedTop ?? pos.top + (props.popupOffsetY ?? 4);

      // 非瀑布流模式（水平菜单 + 垂直非瀑布流）：基于可用空间计算宽度
      if (props.layout === "auto" || props.layout === "masonry") {
        const availableWidth = boundaryRight - boundaryLeft - PADDING * 2;
        const effectiveAvailableWidth = availableWidth - DROPDOWN_BORDER - SCROLLBAR_WIDTH;
        const result = calculatePopupWidth(effectiveAvailableWidth);
        width = result.width;
        useFullWidth = true;
      }
    }

    // ── RTL：把物理 X 换到「行内起始边坐标系」再走同一套边界夹紧 ──
    //
    // 为什么这样改：`inset-inline-start` 在 RTL 下量的是**距右边缘**，
    // 而边界夹紧的全部数学（`left + width > end - PADDING` 之类）在
    // 「起始边坐标系」里形式完全不变 —— 只要把 left 与两条边界一起换算。
    //
    // 反过来做（保留 left、末尾翻符号）不成立：`useFullWidth === false` 时
    // 弹层宽度由内容决定，JS 不知道真实宽度，`right = 视口宽 − left − 宽度` 算不出来。
    const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 0;
    const logicalStart = isRtl.value ? viewportWidth - boundaryRight : boundaryLeft;
    const logicalEnd = isRtl.value ? viewportWidth - boundaryLeft : boundaryRight;
    if (isRtl.value) {
      // 优先用 updateSubmenuPosition 记录好的 rtlRight（距右边缘），它精确对应
      // 「子菜单该从父项哪一侧展开」；缺失时（如测试直接注入 submenuPositions）
      // 用 left 做镜像兜底。
      left = pos.rtlRight ?? viewportWidth - pos.left;
    }

    // Boundary detection — constrain within layout container
    if (left + width > logicalEnd - PADDING) {
      left = logicalEnd - width - PADDING;
    }
    if (left < logicalStart + PADDING) {
      left = logicalStart + PADDING;
      width = Math.min(width, logicalEnd - logicalStart - PADDING * 2);
    }
    // ⚠️ 宽度/高度都必须有下界：容器可用空间不足（首帧 clientWidth=0、侧栏刚被拖到极窄、
    // 或弹层顶部已接近容器底部）时，上面的夹紧会算出**负数**，最终输出
    // `width: -32px` / `height: -120px` —— 这是非法 CSS 值，浏览器**整条声明丢弃**，
    // 弹层退回内容自然宽度并溢出容器，且控制台无任何提示（静默）。
    // 0 才是「不约束」的正确表达，也正是 CSS 里「auto 宽度」的等价语义。
    width = Math.max(0, width);
    if (top + height > boundaryBottom - PADDING) {
      height = boundaryBottom - top - PADDING;
    }
    height = Math.max(0, height);
    if (top < boundaryTop) {
      top = boundaryTop;
    }

    // LTR 输出 `left`（与历史行为逐字节一致，现有断言全部依赖它）；
    // RTL 输出 `insetInlineStart` —— 此时 `left` 是**逻辑**坐标，物理 `left` 会错。
    const xStyle = isRtl.value ? { insetInlineStart: `${left}px` } : { left: `${left}px` };

    if (props.waterfall && props.mode === "vertical" && props.popupAlign === "container") {
      return {
        position: "fixed" as const,
        top: `${top}px`,
        ...xStyle,
        width: useFullWidth ? `${width}px` : undefined,
        height: `${height}px`,
        zIndex: Z_INDEX.DROPDOWN,
      };
    }
    return {
      position: "fixed" as const,
      top: `${top}px`,
      ...xStyle,
      width: useFullWidth ? `${width}px` : undefined,
      zIndex: Z_INDEX.DROPDOWN,
    };
  }

  /**
   * 渲染期读取弹出层定位样式。
   *
   * 弹出层的位置在菜单打开/滚动时已经固定，并由 updateSubmenuPosition 触发的一次性计算
   * （computeDropdownStyle）写入 dropdownStyleCache。因此渲染期只需读缓存，实现"渲染期只读缓存"——
   * 不再逐帧执行 querySelector/getBoundingClientRect 引发 reflow。
   *
   * 仅当缓存未命中（如外部直接写入 submenuPositions 的测试场景，或 resize 清空缓存后的
   * 首次渲染）时才回退到实时计算，保证返回值结构与行为与原来完全一致。
   */
  function getDropdownStyle(key: string): DropdownStyle {
    const cached = dropdownStyleCache.value[key];
    if (cached) return cached;
    const style = computeDropdownStyle(key);
    // 仅在确有定位结果时写回缓存，避免以空对象污染缓存（无位置时保持返回 {} 的语义）
    if (Object.keys(style).length > 0) {
      dropdownStyleCache.value[key] = style;
    }
    return style;
  }

  /** 清空定位缓存（菜单关闭/resize 时调用） */
  function clearStyleCache() {
    dropdownStyleCache.value = {};
  }

  return {
    dropdownStyleCache,
    getDropdownStyle,
    computeDropdownStyle,
    getScrollbarWidth,
    clearStyleCache,
  };
}
