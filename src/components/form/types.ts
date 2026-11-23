/**
 * 表单校验规则类型
 */
import type { ComponentSize, SelectOption } from "../../types";

export interface FormRule {
  required?: boolean;
  type?: string;
  min?: number;
  max?: number;
  pattern?: RegExp;
  message?: string;
  trigger?: "blur" | "change" | ("blur" | "change")[];
  /**
   * 是否把纯空白字符串视为「空」（`async-validator` 的 `whitespace` 选项）
   *
   * @remarks 规则对象整体交给 `new AsyncValidator(...)`，没有任何属性读取，
   *   所以它**运行时生效、但静态守卫 `check-config-consumers` 看不到**（已留在基线：
   *   `FormRule.whitespace`）。行为由 `tests/form-rule-passthrough.test.ts` 兜底验证。
   *
   *   本字段此前只存在于 `FormRuleExtra`（一个库内零消费的历史类型），
   *   **TS 用户实际无法在 `FormRule` 上声明它** —— 现在迁到真正被路由的类型上。
   */
  whitespace?: boolean;
  /**
   * 自定义验证器：必须通过第三个 `callback` 报错
   *
   * @remarks 不要用「返回字符串」的写法 —— 实测（2026-10-20）：同步返回字符串会让
   *   async-validator 一直等 `callback`，**校验永久挂起**；返回 resolve 的 Promise
   *   则被判定为通过、**永远不报错**。只有 `callback(msg)` 才真正生效。
   *
   *   允许返回 `Promise` 仅为收窄 `useFormSchema` 的挂起风险：async 验证器
   *   拒绝时该拒绝会被归一为一条校验错误（而不是让 `validate()` 永不 settle）。
   */
  validator?: (
    rule: FormRule,
    value: unknown,
    callback: (error?: string) => void,
  ) => void | Promise<unknown>;
}

export type FormRules = Record<string, FormRule | FormRule[]>;

/**
 * ⚠️ 这里**故意不写**编译期自检（如 `type X = FormRule["whitespace"]`）。
 * 实测：那样写会被 `check-config-consumers` 当成一个「读取点」，于是基线项自动消失、
 * 守卫转绿 —— 但那是我们自己造出来的假绿，不是真的有人消费它。
 * `whitespace` 的生效性由 `tests/form-rule-passthrough.test.ts` 的行为用例兜底。
 */

/**
 * 校验错误信息
 */
export interface ValidateError {
  message: string;
  field: string;
}

/**
 * 校验结果
 */
export interface ValidateResult {
  valid: boolean;
  errors: ValidateError[];
}

/**
 * 表单实例接口
 */
export interface FormInstance {
  validate: () => Promise<ValidateResult>;
  validateField: (prop: string) => Promise<ValidateError | null>;
  resetFields: (resetType?: "initial" | "empty") => void;
  clearValidate: (fields?: string[]) => void;
}

/**
 * 表单上下文接口 — form.vue provide / form-item.vue inject
 */
export interface FormContext {
  layout: { value: "horizontal" | "vertical" | "inline" };
  labelWidth: { value: string };
  labelPosition: { value: "left" | "right" | "top" };
  labelAlign: { value: "left" | "center" | "right" };
  labelColon: { value: boolean };
  requiredMarkPosition: { value: "left" | "right" };
  /** 必填/选填标记策略（合并 Form + 旧 showRequiredMark 兼容后的最终值） */
  requiredMark: { value: "asterisk" | "optional" | false };
  labelOverflow: { value?: "ellipsis" | "clip" | "wrap" };
  labelWrap: { value?: boolean };
  disabled: { value: boolean };
  size: { value: ComponentSize };
  model: { value: Record<string, unknown> };
  rules: { value: FormRules };
  errors: Record<string, ValidateError[]>;
  registerItem: (instance: FormItemInstance) => void;
  unregisterItem: (instance: FormItemInstance) => void;
  validateField?: (prop: string) => Promise<ValidateError | null>;
  /** 是否启用 auto labelWidth 模式 */
  isAutoLabelWidth?: { value: boolean };
  /** 上报 label 宽度（FormItem 在 mounted 后调用） */
  reportLabelWidth?: (width: number) => () => void;
}

/**
 * 表单项实例接口
 */
export interface FormItemInstance {
  validate: (value: unknown) => Promise<ValidateError | null>;
  resetField: () => void;
  /** 清空字段值（与 resetField 区别：reset 恢复初始值，clear 置空） */
  clearField: () => void;
  clearValidate: () => void;
  prop: string;
  modelValue: unknown;
}

/**
 * 标签前缀/后缀配置
 */
export interface LabelAffix {
  /** 图标类名 */
  icon?: string;
  /** 文本内容 */
  content?: string;
}

// ============================================
// FormSchema 类型定义 - Schema驱动的表单生成
// ============================================

/**
 * 支持的表单项组件类型
 */
export type FieldComponent =
  | "Input"
  | "InputNumber"
  | "Textarea"
  | "Select"
  | "RadioGroup"
  | "CheckboxGroup"
  | "Switch"
  | "DatePicker"
  | "DateRangePicker"
  | "TimePicker"
  | "Cascader"
  | "AutoComplete"
  | "Rate"
  | "Slider";

/**
 * 基础字段接口 - 所有字段schema的公共部分
 */
export interface BaseFieldSchema {
  /** 字段名 */
  name: string;
  /** 标签文本 */
  label?: string;
  /** 默认值 */
  defaultValue?: unknown;
  /** 字段校验规则 */
  rules?: FormRule[];
  /** 提示文本 */
  placeholder?: string;
  /** 组件类型 */
  component?: FieldComponent;
  /** 传递给组件的props */
  componentProps?: Record<string, unknown>;
  /** 栅格占位数（24列栅格，传给 FormItem） */
  span?: number;
  /** 条件显示 */
  if?: string | ((values: Record<string, unknown>) => boolean);
  /** 依赖字段 (用于条件显示) */
  dependencies?: string[];
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否隐藏 (保留值但不渲染) */
  hidden?: boolean;
  /** 标签宽度 */
  labelWidth?: string;
  /** 标签对齐方式 */
  labelAlign?: "left" | "center" | "right";
  /** 是否显示标签冒号 */
  labelColon?: boolean;
  /** 必填星号位置（覆盖 Form 级 requiredMarkPosition） */
  requiredMarkPosition?: "left" | "right";
  /** 必填/选填标记策略（覆盖 Form 级 requiredMark） */
  requiredMark?: "asterisk" | "optional" | false;
  /** 是否显示必填星号（⚠️ 兼容旧用法：false 等价 requiredMark=false） */
  showRequiredMark?: boolean;
  /** 标签背景 */
  labelBackground?: boolean;
  /** 标签加粗 */
  labelBold?: boolean;
  /** 标签溢出处理 */
  labelOverflow?: "ellipsis" | "clip" | "wrap";
  /** 标签前缀 */
  labelPrefix?: { icon?: string; content?: string };
  /** 标签后缀 */
  labelSuffix?: { icon?: string; content?: string };
  /** 内容对齐方式 */
  contentAlign?: "left" | "center" | "right";
  /** 内容区域自定义类名 */
  contentClassName?: string;
  /** 内容区域自定义样式 */
  contentStyle?: Record<string, string>;
  /** 标签区域自定义类名 */
  titleClassName?: string;
  /** 标签区域自定义样式 */
  titleStyle?: Record<string, string>;
  /** 是否显示标签 */
  showTitle?: boolean;
  /** 是否使用垂直布局 */
  vertical?: boolean;
  /** 是否有内边距 */
  padding?: boolean;
}

/**
 * RadioGroup选项
 *
 * @remarks 刻意比 base/radio 的 RadioOption 窄（value 不含 boolean、无 bordered）：
 * form 字段 schema 的选项是纯数据，不承载单选组件的展示装饰字段。
 */
export interface RadioOption {
  label: string;
  value: string | number;
  disabled?: boolean;
}

/**
 * CheckboxGroup选项
 */
export interface CheckboxOption {
  label: string;
  value: string | number;
  disabled?: boolean;
}

/**
 * 基础字段schema
 */
export interface FieldSchema extends BaseFieldSchema {
  /** 下拉选项 (Select/Radio/Checkbox用) */
  options?: SelectOption[] | RadioOption[] | CheckboxOption[];
}

/**
 * 分组schema - 用于渲染字段组/fieldset
 */
export interface GroupSchema {
  /** 分组类型标识 */
  type: "group";
  /** 分组标题 */
  title?: string;
  /** 分组描述 */
  description?: string;
  /** 是否可折叠 */
  collapsible?: boolean;
  /** 组内字段 */
  children: FormSchema[];
}

/**
 * 行容器schema - 用于在一行内渲染多个字段
 */
export interface RowSchema {
  /** 行类型标识 */
  type: "row";
  /** 行内 gutter */
  gutter?: number;
  /** 行内字段 */
  children: FormSchema[];
}

/**
 * 自定义slot schema
 */
export interface SlotSchema {
  /** slot类型标识 */
  type: "slot";
  /** slot名称 */
  name: string;
}

/**
 * Schema表单可用的schema类型
 */
export type FormSchema = FieldSchema | GroupSchema | RowSchema | SlotSchema;

/**
 * 表单操作类型 - 暴露给外部的控制方法
 */
export interface FormActionType {
  /** 获取表单值 */
  getValues: () => Record<string, unknown>;
  /** 设置单个字段值 */
  setFieldValue: (name: string, value: unknown) => void;
  /** 重置表单 */
  resetFields: () => void;
  /** 验证表单 */
  validate: () => Promise<ValidateResult>;
  /** 滚动到指定字段 */
  scrollToField: (name: string, container?: HTMLElement) => void;
  /** 提交表单 */
  submit: () => Promise<Record<string, unknown>>;
}

/**
 * useFormSchema 返回类型
 */
export interface UseFormSchemaReturn {
  /** 当前表单值 */
  modelValue: Record<string, unknown>;
  /** 解析后的schema (已处理条件逻辑)，响应式 Ref */
  schema: import("vue").Ref<FormSchema[]>;
  /** 表单操作方法 */
  actions: FormActionType;
}
