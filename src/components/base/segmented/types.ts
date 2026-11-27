/**
 * YdSegmented 分段控制器
 * 对标 Element Plus el-segmented / antd Segmented
 */

/** 选项：原始值或配置对象 */
export type SegmentedOption =
  | string
  | number
  | {
      /** 显示标签（缺省时用 value 的字符串形式） */
      label: string;
      /** 选中值 */
      value: string | number;
      /** 是否禁用 */
      disabled?: boolean;
    };

/** 尺寸 */
export type SegmentedSize = "small" | "medium" | "large";

export interface SegmentedProps {
  /** 选中值（v-model） */
  modelValue?: string | number;
  /** 选项列表 */
  options?: SegmentedOption[];
  /** 是否占满父容器宽度 */
  block?: boolean;
  /** 尺寸 */
  size?: SegmentedSize;
  /** 是否整体禁用 */
  disabled?: boolean;
  /** 容器自身的可访问名（不在 `<YdFormItem>` 内时生效） */
  ariaLabel?: string;
}

export interface SegmentedEmits {
  (e: "update:modelValue", value: string | number): void;
  (e: "change", value: string | number): void;
}
