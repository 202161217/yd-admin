/**
 * Emphasis / Select / Blur 三级交互状态机
 *
 * States:
 * - normal:   默认（无交互）
 * - emphasis: 悬停高亮
 * - selected: 点击选中（持续高亮）
 * - blur:     其他项被高亮/选中时，当前项变暗
 *
 * 优先级: selected > emphasis > normal > blur
 *   - 如果有选中项，未选中的变成 blur
 *   - 悬停项变成 emphasis（即使有选中项也不影响悬停）
 */

import { ref, toValue, watch, type MaybeRefOrGetter, type Ref } from "vue";

export type ItemState = "normal" | "emphasis" | "selected" | "blur";

export interface ChartStateOptions {
  /** 外部控制的高亮索引（hover 和 select 之上） */
  highlightedIndex?: Ref<number | undefined>;
  /**
   * 条目清单来源，引用变化时清空 hover / select 状态。
   *
   * 索引只在当前这份清单里有意义：数据从 3 项缩到 2 项时越界的索引会让全部
   * 条目落进 blur（整图变暗、无一高亮）；换成另一批同长度的条目时同一个索引
   * 指向的是完全不同的条目。两种情况都不报错，只是被交互的项静默错位。
   *
   * 选中项一并清空是有意的：它针对的是已经不在清单里的那条数据。
   */
  items?: MaybeRefOrGetter<readonly unknown[] | undefined>;
}

export function useChartState(options?: ChartStateOptions) {
  const hoveredIndex = ref<number | null>(null);
  const selectedIndex = ref<number | null>(null);

  function getItemState(index: number): ItemState {
    // Prop-driven highlight 最高优先级
    if (
      options?.highlightedIndex &&
      options.highlightedIndex.value !== undefined &&
      options.highlightedIndex.value >= 0
    ) {
      if (index === options.highlightedIndex.value) return "emphasis";
      return "blur";
    }

    // Selected 状态
    if (selectedIndex.value !== null) {
      if (index === selectedIndex.value) return "selected";
      if (hoveredIndex.value === index) return "emphasis";
      return "blur";
    }

    // Hover 状态
    if (hoveredIndex.value !== null) {
      if (index === hoveredIndex.value) return "emphasis";
      return "blur";
    }

    return "normal";
  }

  function isBlurred(index: number): boolean {
    const state = getItemState(index);
    return state === "blur";
  }

  /** 透明度值，供 SVG 元素使用 */
  function getOpacity(index: number): number {
    const state = getItemState(index);
    return state === "blur" ? 0.3 : 1;
  }

  /** transform scale 值 */
  function getScale(index: number): number {
    const state = getItemState(index);
    return state === "emphasis" || state === "selected" ? 1.05 : 1;
  }

  function handleHover(index: number | null) {
    hoveredIndex.value = index;
  }

  function handleClick(index: number) {
    if (selectedIndex.value === index) {
      selectedIndex.value = null; // deselect
    } else {
      selectedIndex.value = index;
    }
  }

  function handleLeave() {
    hoveredIndex.value = null;
  }

  function reset() {
    hoveredIndex.value = null;
    selectedIndex.value = null;
  }

  const itemsSource = options?.items;
  if (itemsSource) {
    // watch 的 getter 源在创建时就会求值，故调用方必须把本调用写在清单声明之后
    watch(() => toValue(itemsSource), reset);
  }

  return {
    /** 当前悬停项的索引 */
    hoveredIndex,
    /** 当前选中项的索引 */
    selectedIndex,
    /** 获取某项的状态标签 */
    getItemState,
    /** 是否应变暗 */
    isBlurred,
    /** 透明度（blur=0.3, 其余=1） */
    getOpacity,
    /** 缩放值（emphasis/selected=1.05, 其余=1） */
    getScale,
    /** 鼠标悬停 / 触摸进入 */
    handleHover,
    /** 点击切换选中 */
    handleClick,
    /** 鼠标离开 */
    handleLeave,
    /** 重置所有状态 */
    reset,
  };
}
