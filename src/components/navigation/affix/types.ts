/**
 * YdAffix 固钉
 * 对标 Element Plus el-affix / antd Affix：目标滚动容器内固定偏移
 */
export interface AffixProps {
  /** 距离容器顶部的偏移（固定在顶部时的触发距离） */
  offsetTop?: number;
  /** 距离容器底部的偏移（固定在底部时的触发距离） */
  offsetBottom?: number;
  /** 目标滚动容器的 CSS 选择器（缺省为 window） */
  target?: string;
  /** 固定位置：top（默认）或 bottom */
  position?: "top" | "bottom";
}

export interface AffixEmits {
  /** 固定状态变化 */
  (e: "change", fixed: boolean): void;
  /** 滚动事件透传 */
  (e: "scroll", event: Event): void;
}
