/**
 * useDynamicForm - 轻量级动态表单 Composable
 *
 * 与 useFormSchema 相比更简单（扁平字段、无 group/row/slot），
 * 适合快速构建筛选/搜索等简单表单。底层使用 async-validator 进行校验。
 *
 * 使用示例：
 * ```typescript
 * const { model, getValues, reset, validate } = useDynamicForm([
 *   { name: 'keyword', label: '关键词', defaultValue: '' },
 *   { name: 'status', label: '状态', defaultValue: 1, rules: [{ required: true }] },
 * ]);
 * ```
 */

import { reactive, computed, type ComputedRef } from "vue";
import AsyncValidator from "async-validator";
import type { AsyncValidatorCtor as ValidatorInstance } from "../../types";

/** 动态表单字段配置 */
export interface DynamicFormField {
  /** 字段名 */
  name: string;
  /** 标签文本 */
  label?: string;
  /** 默认值 */
  defaultValue?: unknown;
  /** 校验规则 */
  rules?: DynamicFormRule[];
  /** 字段类型（用于渲染提示） */
  type?: "input" | "select" | "checkbox" | "radio" | "date" | "daterange" | "switch" | "number";
  /** 选项（select/checkbox/radio 用） */
  options?: Array<{ label: string; value: unknown; disabled?: boolean }>;
  /** 占位符 */
  placeholder?: string;
  /** 是否可清除 */
  clearable?: boolean;
  /** 透传属性 */
  props?: Record<string, unknown>;
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否隐藏 */
  hidden?: boolean;
}

/** 动态表单校验规则 */
export interface DynamicFormRule {
  required?: boolean;
  type?: string;
  min?: number;
  max?: number;
  pattern?: RegExp;
  message?: string;
  validator?: (value: unknown) => string | null;
}

/** 校验错误 */
export interface DynamicFormErrors {
  [field: string]: string[];
}

/** useDynamicForm 返回值 */
export interface UseDynamicFormReturn {
  /** 响应式模型值 */
  model: Record<string, unknown>;
  /** 字段配置引用 */
  fields: DynamicFormField[];
  /** 校验结果 */
  errors: DynamicFormErrors;
  /** 是否有任何错误 */
  hasErrors: ComputedRef<boolean>;
  /** 获取当前值（浅拷贝） */
  getValues: () => Record<string, unknown>;
  /** 设置单个字段值 */
  setValue: (name: string, value: unknown) => void;
  /** 批量更新值 */
  patchValues: (values: Record<string, unknown>) => void;
  /** 重置为默认值 */
  reset: () => void;
  /** 执行校验，返回是否通过（异步） */
  validate: () => Promise<boolean>;
  /** 校验单个字段（异步） */
  validateField: (name: string) => Promise<boolean>;
  /** 清除校验 */
  clearErrors: () => void;
  /** 获取指定字段的默认值 */
  getDefaultValue: (field: DynamicFormField) => unknown;
  /** 获取可见字段（hidden=false） */
  visibleFields: ComputedRef<DynamicFormField[]>;
}

/**
 * 获取 AsyncValidator 构造函数
 * 处理 ES Module default export 和 CommonJS 两种导出方式
 */
function getAsyncValidatorSchema(): ValidatorInstance {
  if (
    typeof AsyncValidator === "object" &&
    AsyncValidator !== null &&
    "default" in AsyncValidator
  ) {
    return (AsyncValidator as unknown as { default: ValidatorInstance }).default;
  }
  return AsyncValidator as unknown as ValidatorInstance;
}

const Schema = getAsyncValidatorSchema();

/**
 * 将 DynamicFormRule[] 转换为 async-validator descriptor 条目
 */
function toAsyncRule(fieldName: string, rules: DynamicFormRule[]): Record<string, unknown>[] {
  return rules.map((rule) => {
    const entry: Record<string, unknown> = {};

    if (rule.required !== undefined) entry.required = rule.required;
    if (rule.type) entry.type = rule.type;
    if (rule.min !== undefined) entry.min = rule.min;
    if (rule.max !== undefined) entry.max = rule.max;
    if (rule.pattern) entry.pattern = rule.pattern;
    if (rule.message) entry.message = rule.message;

    // 自定义 validator：适配 async-validator 签名
    if (rule.validator) {
      entry.validator = (_rule: unknown, value: unknown, callback: (err?: Error) => void) => {
        const errMsg = rule.validator!(value);
        if (errMsg) {
          callback(new Error(errMsg));
        } else {
          callback();
        }
      };
    }

    return entry;
  });
}

/**
 * 获取默认值
 */
function resolveDefault(field: DynamicFormField): unknown {
  return (
    field.defaultValue ?? (field.type === "checkbox" ? [] : field.type === "number" ? null : "")
  );
}

/**
 * 构建初始值
 */
function buildInitialValues(fields: DynamicFormField[]): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const field of fields) {
    values[field.name] = resolveDefault(field);
  }
  return values;
}

/**
 * useDynamicForm - 轻量级动态表单
 * @param fields - 字段配置数组
 * @param initialValues - 初始覆盖值
 */
export function useDynamicForm(
  fields: DynamicFormField[],
  initialValues?: Record<string, unknown>,
): UseDynamicFormReturn {
  const model = reactive<Record<string, unknown>>(buildInitialValues(fields));

  // 应用初始覆盖值
  if (initialValues) {
    for (const key of Object.keys(initialValues)) {
      if (key in model) {
        model[key] = initialValues[key];
      }
    }
  }

  // 重置基线：构造完成后 model 的初始状态（含 initialValues 覆盖）快照冻结。
  // 调用方常传 `props.modelValue` 这类响应式对象，用户编辑后它本身就变了 ——
  // reset() 时重新读 initialValues 等于「重置到当前值」，已修改的字段永远回滚不了。
  // 与 useFormSchema 的 `baseline` 同口径。
  const baseline: Record<string, unknown> = { ...model };

  const errors = reactive<DynamicFormErrors>({});

  const hasErrors = computed(() => {
    return Object.values(errors).some((errs) => errs.length > 0);
  });

  /**
   * 执行全部校验（异步，基于 async-validator）
   */
  async function validate(): Promise<boolean> {
    let allValid = true;

    for (const field of fields) {
      if (field.hidden) {
        // 隐藏字段不参与校验，但它上一轮的旧错误必须一并清掉 —— 否则
        // validate() 返回 true 而 hasErrors 仍为 true，UI 一边放行一边报错
        delete errors[field.name];
        continue;
      }

      if (!field.rules || field.rules.length === 0) {
        delete errors[field.name];
        continue;
      }

      const descriptor = { [field.name]: toAsyncRule(field.name, field.rules) };
      const validator = new Schema(descriptor);
      const modelObj = { ...model };

      try {
        // suppressValidatorError：validator throw 时 async-validator 默认 setTimeout 重抛
        await validator.validate(modelObj, { suppressValidatorError: true });
        delete errors[field.name];
      } catch (err: unknown) {
        const validationErrors = err as { errors: Array<{ message: string }> };
        errors[field.name] = validationErrors.errors.map((e) => e.message);
        allValid = false;
      }
    }

    return allValid;
  }

  /**
   * 校验单个字段（异步）
   */
  async function validateField(name: string): Promise<boolean> {
    const field = fields.find((f) => f.name === name);
    // 与 validate() 同口径：隐藏字段与无规则字段都不参与校验，旧错误一并清掉
    if (!field || field.hidden || !field.rules || field.rules.length === 0) {
      delete errors[name];
      return true;
    }

    const descriptor = { [name]: toAsyncRule(name, field.rules) };
    const validator = new Schema(descriptor);
    const modelObj = { ...model };

    try {
      // suppressValidatorError：同 validate()，抑制库内 setTimeout 重抛
      await validator.validate(modelObj, { suppressValidatorError: true });
      delete errors[name];
      return true;
    } catch (err: unknown) {
      const validationErrors = err as { errors: Array<{ message: string }> };
      errors[name] = validationErrors.errors.map((e) => e.message);
      return false;
    }
  }

  /**
   * 清除校验
   */
  function clearErrors(): void {
    Object.keys(errors).forEach((key) => delete errors[key]);
  }

  /**
   * 获取当前值
   */
  function getValues(): Record<string, unknown> {
    return { ...model };
  }

  /**
   * 设置字段值
   */
  function setValue(name: string, value: unknown): void {
    model[name] = value;
  }

  /**
   * 批量更新
   */
  function patchValues(values: Record<string, unknown>): void {
    for (const key of Object.keys(values)) {
      if (key in model) {
        model[key] = values[key];
      }
    }
  }

  /**
   * 重置所有字段到默认值
   */
  function reset(): void {
    // 回到冻结的 baseline，而不是用字段默认值重建 —— 后者会丢掉构造时的
    // initialValues，让「重置」变成「重置到默认值」而非「重置到初始值」
    for (const key of Object.keys(model)) {
      model[key] = key in baseline ? baseline[key] : "";
    }
    clearErrors();
  }

  /**
   * 获取字段默认值
   */
  function getDefaultValue(field: DynamicFormField): unknown {
    return resolveDefault(field);
  }

  /**
   * 获取可见字段
   */
  const visibleFields = computed<DynamicFormField[]>(() => {
    return fields.filter((f) => !f.hidden);
  });

  return {
    model,
    fields,
    errors,
    hasErrors,
    getValues,
    setValue,
    patchValues,
    reset,
    validate,
    validateField,
    clearErrors,
    getDefaultValue,
    visibleFields,
  };
}
