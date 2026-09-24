/**
 * YdDescriptions 描述列表
 * 对标 Element Plus el-descriptions / antd Descriptions 的 items 形态
 */

/** 描述列表单项 */
export interface DescriptionsItem {
  /** 标签 */
  label: string;
  /** 内容 */
  value?: string | number | null;
  /** 占据的列数（默认 1） */
  span?: number;
}

/** 布局方向 */
export type DescriptionsDirection = "horizontal" | "vertical";

/** 尺寸 */
export type DescriptionsSize = "small" | "medium" | "large";

export interface DescriptionsProps {
  /** 标题 */
  title?: string;
  /** 描述项 */
  items?: DescriptionsItem[];
  /** 是否带边框（表格式） */
  bordered?: boolean;
  /** 每行列数（默认 3） */
  column?: number;
  /** 布局方向：horizontal = 标签/内容同行，vertical = 标签/内容分两行 */
  direction?: DescriptionsDirection;
  /** 尺寸 */
  size?: DescriptionsSize;
}

export type DescriptionsEmits = Record<string, never>;
