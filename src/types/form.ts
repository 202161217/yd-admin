/**
 * Form Types / 表单类型
 */

import type { ComponentSize } from "./base";

/** 表单值类型 */
export type FormValue =
  | string
  | number
  | boolean
  | unknown[]
  | Record<string, unknown>
  | null
  | undefined;

/** 表单模型 */
export type FormModel = Record<string, FormValue>;

/** 表单规则扩展 */
export interface FormRuleExtra {
  /** 必填验证 */
  required?: boolean;
  /** 消息 */
  message?: string;
  /** 触发事件 */
  trigger?: "blur" | "change" | ("blur" | "change")[];
  /** 类型验证 */
  type?:
    | "string"
    | "number"
    | "boolean"
    | "method"
    | "regexp"
    | "integer"
    | "float"
    | "array"
    | "object"
    | "enum"
    | "date"
    | "url"
    | "hex"
    | "email";
  /** 最小值 */
  min?: number;
  /** 最大值 */
  max?: number;
  /** 长度 */
  len?: number;
  /** 正则 */
  pattern?: RegExp;
  /** 自定义验证器 */
  validator?: (rule: FormRuleExtra, value: unknown) => Promise<void | string> | void | string;
  /** 异步自定义验证器 */
  transform?: (value: unknown) => unknown;
  /** 枚举值 */
  enum?: unknown[];
  /**
   * 是否把纯空白字符串视为「空」（`async-validator` 的 `whitespace` 选项）
   *
   * @remarks **本字段是生效的，但静态守卫 `check-config-consumers` 看不到读取点** ——
   * 整个规则对象被原样交给 `new AsyncValidator({ [prop]: rules })`，没有任何属性读取。
   * 这类「透传字段」是守卫的结构性盲区，故留在基线里（`FormRuleExtra.whitespace`）。
   * 同理：`pattern` / `validator` / `transform` / `enum` 也是透传给 `async-validator` 的。
   */
  whitespace?: boolean;
}

/** 表单错误 */
export interface FormError {
  /** 字段名 */
  field: string;
  /** 错误消息 */
  message: string;
  /** 错误规则 */
  rule?: FormRuleExtra;
}

/** 表单验证结果 */
export interface FormValidateResult {
  /** 是否有效 */
  valid: boolean;
  /** 错误列表 */
  errors?: FormError[];
}

/** 表单状态 */
export type FormStatus = "idle" | "validating" | "success" | "error";

/** 表单尺寸映射 */
export type SizeKeys<T extends ComponentSize> = {
  mini: "mini";
  small: "small";
  medium: "medium";
  large: "large";
}[T];
