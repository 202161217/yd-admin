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

/**
 * 表单规则扩展（历史遗留类型）
 *
 * @remarks **库内没有任何组件 / composable 使用它** —— 表单实际使用的规则类型是
 *   `FormRule`（`components/form/types.ts`）。本接口仅因公开导出而保留，避免破坏外部引用；
 *   其中 `whitespace` 已迁到 `FormRule`（那里才真正被路由到 `async-validator`）。
 */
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
  /**
   * 自定义验证器：必须通过第三个 `callback` 报错
   *
   * @remarks 2026-10-20 实测修正：此处原声明为「返回 `string` / `Promise<string>`」，
   * 与 `async-validator` 的真实契约不符 —— 同步返回字符串会让校验**永久挂起**
   * （async-validator 一直等 `callback`），返回 resolve 的 Promise 则**静默通过**。
   * 只有 `callback(msg)` 生效，故签名按真实契约修正。
   */
  validator?: (rule: FormRuleExtra, value: unknown, callback: (error?: string) => void) => void;
  /** 值转换：校验前应用，返回值参与后续校验 */
  transform?: (value: unknown) => unknown;
  /** 枚举值 */
  enum?: unknown[];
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

/**
 * AsyncValidator 构造函数类型（ES Module default 与 CommonJS 两种导出形态的统一视图）
 *
 * @remarks 历史上 `components/form/useDynamicForm.ts` 与 `composables/use-form-validate.ts`
 * 各持一份私有的 `ValidatorInstance` 别名，收口于此；两处经
 * `import type { AsyncValidatorCtor as ValidatorInstance }` 引用，调用点零改动。
 */
export type AsyncValidatorCtor = new (descriptor: Record<string, unknown>) => {
  validate: (data: Record<string, unknown>, options?: Record<string, unknown>) => Promise<void>;
};
