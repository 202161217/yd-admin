/**
 * Selection Types / 选择类型
 */

/** 选项 */
export interface SelectOption<T = unknown> {
  /** 标签 */
  label: string;
  /** 值 */
  value: string | number;
  /** 是否禁用 */
  disabled?: boolean;
  /** 额外数据 */
  data?: T;
}

/** 选项组 */
export interface SelectGroup<T = unknown> {
  /** 组标签 */
  label: string;
  /** 选项 */
  options: SelectOption<T>[];
}

/** 选项联合类型 */
export type SelectValue = SelectOption | SelectGroup;

/** 选中值 */
export type SelectedValue<T = string | number> = T | T[];
