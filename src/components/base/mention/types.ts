/**
 * YdMention 提及
 * 对标 Element Plus el-mention / antd Mentions（单行输入形态）
 */

export interface MentionOption {
  /** 选中后写入输入框的值 */
  value: string;
  /** 下拉显示文本（缺省用 value） */
  label?: string;
  /** 是否禁用 */
  disabled?: boolean;
}

export interface MentionProps {
  /** 绑定值（v-model） */
  modelValue?: string;
  /** 触发前缀（默认 "@"） */
  prefix?: string;
  /** 候选列表 */
  options?: MentionOption[];
  /** 占位提示 */
  placeholder?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 自定义过滤（缺省按 value/label 包含匹配） */
  filterOption?: (pattern: string, option: MentionOption) => boolean;
}

export interface MentionEmits {
  (e: "update:modelValue", value: string): void;
  (e: "change", value: string): void;
  /** 触发前缀后的搜索词变化 */
  (e: "search", pattern: string, prefix: string): void;
  /** 选中候选 */
  (e: "select", option: MentionOption): void;
}
