/**
 * YdInputTag 标签输入
 * 对标 Arco input-tag / antd 标签输入
 */
import type { ComponentSize } from "../../../types";

export interface InputTagProps {
  /** 标签值数组（v-model） */
  modelValue?: string[];
  /** 尺寸 */
  size?: ComponentSize;
  /** 占位提示 */
  placeholder?: string;
  /** 最大标签数，超出后阻止新增 */
  maxTags?: number;
  /** 是否允许重复标签（默认 false） */
  allowDuplicates?: boolean;
  /** 是否可清空 */
  clearable?: boolean;
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否只读 */
  readonly?: boolean;
  /** 新增前校验钩子：返回 false 或 Promise<false> 阻止添加 */
  beforeAdd?: (value: string) => boolean | Promise<boolean>;
}

export interface InputTagEmits {
  (e: "update:modelValue", value: string[]): void;
  (e: "change", value: string[]): void;
  (e: "add", value: string): void;
  (e: "remove", value: string): void;
  (e: "clear"): void;
}
