/**
 * useDropdownPosition - 下拉定位 Composable
 *
 * 监听 scroll/resize 事件，实时更新下拉浮层相对于触发元素的位置。
 * 支持自动翻转：当下方空间不足时，自动切换到上方显示。
 * 可用于 select、cascader、date-picker 等需要定位浮层的 dropdown 组件。
 */
import { ref, computed, onUnmounted } from "vue";
import type { Ref } from "vue";
import { onEvent } from "../utils/event-registry";

export interface UseDropdownPositionOptions {
  /** 触发元素 ref（用于定位） */
  targetRef: Ref<HTMLElement | null | undefined>;
  /** 浮层可见性 ref */
  visibleRef: Ref<boolean>;
  /** 浮层与触发元素的垂直间距（px） */
  offset?: number;
  /** 浮层 z-index */
  zIndex?: string | number;
  /** 浮层最大高度（px），用于翻转判断 */
  maxHeight?: number;
  /**
   * 是否把浮层宽度锁死为触发元素宽度（默认 `true`）。
   *
   * 下拉列表（select / cascader / auto-complete）跟随触发器宽度是正确语义；
   * 但日历类面板有**自己的固有宽度**（`date-picker` 280px、双日历约 600px、
   * 级联多列 180px/列），跟随一个窄输入框会把内容压扁 —— 这类组件传 `false`，
   * 只取 `left` 定位，宽度交给各自 CSS。
   */
  fitWidth?: boolean;
  /**
   * 浮层元素 ref，用于横向钳位（可选）。
   *
   * 不传时按触发器宽度估算，对「宽度跟随触发器」的下拉列表足够（面板右边界
   * 等于触发器右边界，触发器在视口内则面板也在）；**有固有宽度的面板必须传**，
   * 否则只能按窄触发器估宽，算出偏右的 `left`（真机实测双日历右侧溢出 267px）。
   */
  panelRef?: Ref<HTMLElement | null | undefined>;
  /** 浮层与视口左右边缘的最小间距（px），默认 8 */
  viewportPadding?: number;
}

export interface UseDropdownPositionReturn {
  /** 浮层样式对象（绑定到浮层的 :style） */
  style: Ref<Record<string, string>>;
  /** 手动触发位置更新 */
  updatePosition: () => void;
}

/**
 * 下拉浮层定位管理
 *
 * @example
 * ```ts
 * const targetRef = ref<HTMLElement>();
 * const visible = ref(false);
 * const { style, updatePosition } = useDropdownPosition({
 *   targetRef,
 *   visibleRef: visible,
 *   offset: 4,
 * });
 * ```
 */
export function useDropdownPosition(
  options: UseDropdownPositionOptions,
): UseDropdownPositionReturn {
  const { targetRef, visibleRef, zIndex = "2000" } = options;
  /**
   * ⚠️ `maxHeight` 必须归一（第九十一轮）。它同时参与两处：
   * ① 翻转条件 `spaceBelow < maxHeight` —— `NaN` 让比较**恒为 false**，弹层永远不向上翻；
   * ② `maxHeight: "${maxHeight}px"` —— `NaNpx` 被浏览器整条丢弃，高度上限失效。
   * 消费者显式传 `NaN`（常见来源是 `Number(props.x)` 解析失败）时应当回落默认 300，
   * 而不是同时静默关掉两个约束。
   *
   * `offset` 同理：它进 `top` / `bottom` 的像素计算，`NaN` 会让浮层**完全没有定位**。
   */
  const rawMaxHeight = options.maxHeight ?? 300;
  const maxHeight =
    typeof rawMaxHeight === "number" && Number.isFinite(rawMaxHeight)
      ? Math.max(0, rawMaxHeight)
      : 300;
  const rawOffset = options.offset ?? 4;
  const offset = typeof rawOffset === "number" && Number.isFinite(rawOffset) ? rawOffset : 4;
  const fitWidth = options.fitWidth !== false;
  const panelRef = options.panelRef;
  const rawViewportPadding = options.viewportPadding ?? 8;
  const viewportPadding =
    typeof rawViewportPadding === "number" && Number.isFinite(rawViewportPadding)
      ? Math.max(0, rawViewportPadding)
      : 8;
  const cachedStyle = ref<Record<string, string>>({});

  /**
   * 浮层在某方向上的可用高度。
   *
   * ⚠️ 只翻转、不收敛高度会留下一个**永远够不着**的区间：上下空间都小于
   * `maxHeight`、但上方略多时，浮层翻到上方却仍按 `maxHeight` 撑开 ⇒ 顶部伸出
   * 视口。浮层是 `position: fixed`，列表的 `scrollTop` 最小为 0，被顶出去的那几项
   * **没有任何操作能让它们进入视野**（真机实测：360 高视口、触发器在 200px 处，
   * 顶部伸出 95px，首项 `top=-94`、`scrollTop=0`）。
   *
   * 因此每个方向都必须把高度收敛到「该方向真正有多少空间」。
   */
  function fitHeight(available: number): number {
    return Math.max(0, Math.min(maxHeight, Math.floor(available)));
  }

  /**
   * 横向钳位：`left: rect.left` 是**无条件硬写**，触发器靠右时浮层会整片伸出视口。
   * 浮层是 `position: fixed`，横向没有滚动条能把它拉回来 —— 被挡住的那部分
   * （日历右半、级联最后一列）**永远够不着**。真机实测（1246 宽视口、触发器
   * 贴右缘）：日历溢出 241px、双日历 267px、级联 143px、时间选择器 163px。
   *
   * 宽度优先取浮层**实测**宽度（此时已挂载），取不到再回落到触发器宽度。
   * 左右两侧空间都不足时贴住左边界（宁可右溢也不左溢，与阅读方向一致）。
   */
  function clampLeft(triggerLeft: number, triggerWidth: number): number {
    const viewportWidth = window.innerWidth;
    const panelWidth = panelRef?.value?.getBoundingClientRect().width || triggerWidth;
    const maxLeft = viewportWidth - panelWidth - viewportPadding;
    return Math.max(viewportPadding, Math.min(triggerLeft, maxLeft));
  }

  function updatePosition() {
    if (!targetRef.value || !visibleRef.value) return;
    const rect = targetRef.value.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - rect.bottom - offset;
    const spaceAbove = rect.top - offset;
    const widthStyle: Record<string, string> = fitWidth ? { width: `${rect.width}px` } : {};
    const left = clampLeft(rect.left, rect.width);

    // Flip: if insufficient space below but enough above, show above
    if (spaceBelow < maxHeight && spaceAbove > spaceBelow) {
      cachedStyle.value = {
        position: "fixed",
        bottom: `${viewportHeight - rect.top + offset}px`,
        left: `${left}px`,
        ...widthStyle,
        maxHeight: `${fitHeight(spaceAbove)}px`,
        zIndex: String(zIndex),
        willChange: "transform",
      };
    } else {
      cachedStyle.value = {
        position: "fixed",
        top: `${rect.bottom + offset}px`,
        left: `${left}px`,
        ...widthStyle,
        maxHeight: `${fitHeight(spaceBelow)}px`,
        zIndex: String(zIndex),
        willChange: "transform",
      };
    }
  }

  function handleScroll() {
    if (visibleRef.value) updatePosition();
  }

  function handleResize() {
    if (visibleRef.value) updatePosition();
  }

  const unsubscribeScroll = onEvent("scroll", handleScroll, true);
  const unsubscribeResize = onEvent("resize", handleResize);

  onUnmounted(() => {
    unsubscribeScroll();
    unsubscribeResize();
  });

  const style = computed(() => cachedStyle.value);

  return { style, updatePosition };
}
