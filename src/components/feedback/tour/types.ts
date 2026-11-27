/**
 * YdTour 漫游引导
 * 分步引导：按步骤高亮页面目标元素，逐步骤呈现说明
 */

export interface TourStep {
  /** 目标元素的 CSS 选择器；缺省时面板居中显示 */
  target?: string;
  /** 步骤标题 */
  title: string;
  /** 步骤描述 */
  description?: string;
}

export interface TourProps {
  /** 是否打开（v-model） */
  modelValue?: boolean;
  /** 引导步骤 */
  steps?: TourStep[];
  /** 起始步骤索引 */
  startCurrent?: number;
}

export interface TourEmits {
  (e: "update:modelValue", value: boolean): void;
  (e: "update:current", index: number): void;
  (e: "finish"): void;
  (e: "close"): void;
}
