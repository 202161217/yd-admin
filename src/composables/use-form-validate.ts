import { isRef, ref, reactive, type Ref } from "vue";
import AsyncValidator from "async-validator";
import type {
  FormRules,
  ValidateError,
  ValidateResult,
  FormItemInstance,
} from "../components/form/types.js";
import type { AsyncValidatorCtor as ValidatorInstance } from "../types";

/**
 * 获取 AsyncValidator 构造函数
 * 处理 ES Module default export 和 CommonJS 两种导出方式
 */
function getAsyncValidatorSchema(): ValidatorInstance {
  // 检查是否为 ES Module 对象 (包含 default 属性的对象)
  if (
    typeof AsyncValidator === "object" &&
    AsyncValidator !== null &&
    "default" in AsyncValidator
  ) {
    return (AsyncValidator as unknown as { default: ValidatorInstance }).default;
  }
  // CommonJS 直接导出
  return AsyncValidator as unknown as ValidatorInstance;
}

const Schema = getAsyncValidatorSchema();

/**
 * 表单校验 composable
 */
export function useFormValidate(
  rules: Ref<FormRules> | FormRules,
  model: Ref<Record<string, unknown>> | Record<string, unknown>,
): {
  errors: Record<string, ValidateError[]>;
  items: Ref<FormItemInstance[]>;
  validate: () => Promise<ValidateResult>;
  validateField: (prop: string) => Promise<ValidateError | null>;
  resetFields: (resetType?: "initial" | "empty") => void;
  clearValidate: (fields?: string[]) => void;
  registerItem: (item: FormItemInstance) => void;
  unregisterItem: (item: FormItemInstance) => void;
} {
  const errors = reactive<Record<string, ValidateError[]>>({});
  const items = ref<FormItemInstance[]>([]);

  /**
   * 校验单个字段
   */
  async function validateField(prop: string): Promise<ValidateError | null> {
    const rulesObj = isRef(rules) ? rules.value : rules;
    const rulesForField = (rulesObj as Record<string, unknown>)[prop];
    if (!rulesForField) return null;

    const modelObj = isRef(model) ? model.value : model;
    const value = modelObj[prop];
    const descriptor = { [prop]: rulesForField };
    const validator = new Schema(descriptor);

    try {
      // suppressValidatorError：规则 validator 同步 throw 时，async-validator 默认
      // 用 setTimeout 重新抛出 —— 在库代码里就是 uncaught exception（Node 进程崩溃）。
      // 抑制重抛后仍走结构化拒绝（cb(error.message)），消费侧的 catch 不受影响。
      await validator.validate({ [prop]: value }, { suppressValidatorError: true });
      // 验证通过时清除错误信息
      errors[prop] = [];
      return null;
    } catch (err: unknown) {
      const validationErrors = err as { errors: { message: string }[] };
      const fieldErrors: ValidateError[] = validationErrors.errors.map((e) => ({
        message: e.message,
        field: prop,
      }));
      errors[prop] = fieldErrors;
      return fieldErrors[0] ?? null;
    }
  }

  /**
   * 校验整个表单
   *
   * 与 `validateField` 的差异不只是「范围更大」：这里必须把结果写回 `errors`，
   * 否则消费者拿到的 `errors` 只在单字段校验路径上更新过 —— 全量校验后它要么是空的
   * （从未单字段校验），要么残留上一轮的旧错误（校验已通过也不会被清）。
   */
  async function validate(): Promise<ValidateResult> {
    const snapshot = items.value.slice();
    const results = await Promise.allSettled(
      snapshot.map((item) => item.validate(item.modelValue)),
    );

    const allErrors: ValidateError[] = [];
    results.forEach((result, i) => {
      const item = snapshot[i];
      // 被拒绝（校验器抛错）必须按「未通过」处理：Promise.allSettled 不会把它
      // 变成 fulfilled，旧实现因此只在所有字段都抛错时返回 valid: true —— 失败即放行。
      if (result.status === "rejected") {
        const message =
          result.reason instanceof Error ? result.reason.message : String(result.reason);
        const field = item?.prop ?? "";
        allErrors.push({ message, field });
        if (field) errors[field] = [{ message, field }];
        return;
      }
      const value = result.value;
      if (value) {
        allErrors.push(value);
        if (value.field) errors[value.field] = [value];
      } else if (item?.prop) {
        // 通过即清空该字段的旧错误，否则上一次失败的信息会一直挂着
        errors[item.prop] = [];
      }
    });

    return {
      valid: allErrors.length === 0,
      errors: allErrors,
    };
  }

  /**
   * 重置所有字段
   * @param resetType "initial"（默认）=恢复创建时初始值；"empty"=清空字段值
   */
  function resetFields(resetType: "initial" | "empty" = "initial"): void {
    if (resetType === "empty") {
      items.value.forEach((item) => item.clearField());
    } else {
      items.value.forEach((item) => item.resetField());
    }
  }

  /**
   * 清除校验错误
   */
  function clearValidate(fields?: string[]): void {
    if (fields) {
      for (const field of fields) {
        errors[field] = [];
        const item = items.value.find((i) => i.prop === field);
        item?.clearValidate();
      }
    } else {
      for (const key in errors) {
        errors[key] = [];
      }
      items.value.forEach((item) => item.clearValidate());
    }
  }

  /**
   * 注册表单项
   */
  function registerItem(item: FormItemInstance): void {
    if (!items.value.includes(item)) {
      items.value.push(item);
    }
  }

  /**
   * 注销表单项
   */
  function unregisterItem(item: FormItemInstance): void {
    const index = items.value.indexOf(item);
    if (index > -1) {
      items.value.splice(index, 1);
    }
  }

  return {
    errors,
    items,
    validate,
    validateField,
    resetFields,
    clearValidate,
    registerItem,
    unregisterItem,
  };
}
