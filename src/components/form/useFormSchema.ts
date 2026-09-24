/**
 * Schema驱动的表单生成Composable
 */
import { reactive, ref, type Ref } from "vue";
import { t } from "../../locales";
import type {
  FormSchema,
  FieldSchema,
  GroupSchema,
  UseFormSchemaReturn,
  FormActionType,
  ValidateError,
} from "./types.js";

/**
 * 解析schema中的条件表达式
 */
/**
 * 安全地解析条件表达式
 * 支持简单的比较和逻辑运算: a > 0, b === 'yes', a && b, a || !c
 * 使用自定义的递归下降解析器（白名单运算符），不使用 Function 构造函数
 */
function parseCondition(condition: string, values: Record<string, unknown>): boolean {
  // 允许的关键字
  const ALLOWED_KEYWORDS = new Set(["true", "false", "null", "undefined"]);

  try {
    const trimmed = condition.trim();

    // 直接安全的布尔值
    if (trimmed === "true") return true;
    if (trimmed === "false") return false;

    // 安全地获取属性值
    function getValue(name: string): unknown {
      if (ALLOWED_KEYWORDS.has(name)) return undefined;
      return values[name];
    }

    // 解析表达式 - 只允许安全和有限的运算符
    if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(trimmed)) {
      // 简单属性名: enabled -> !!values.enabled
      return !!getValue(trimmed);
    }

    if (/^![a-zA-Z_][a-zA-Z0-9_]*$/.test(trimmed)) {
      // 否定: !enabled -> !values.enabled
      const name = trimmed.slice(1);
      return !getValue(name);
    }

    // 复杂表达式：使用安全操作符映射替代 new Function
    return evaluateExpression(trimmed, values);
  } catch {
    return true;
  }
}

/**
 * 安全操作符映射：用白名单函数替代 new Function 动态执行
 */
const OPERATORS: Record<string, (a: unknown, b: unknown) => boolean> = {
  "===": (a, b) => a === b,
  "!==": (a, b) => a !== b,
  ">": (a, b) => (a as number) > (b as number),
  "<": (a, b) => (a as number) < (b as number),
  ">=": (a, b) => (a as number) >= (b as number),
  "<=": (a, b) => (a as number) <= (b as number),
};

/**
 * 安全地评估复杂条件表达式（替代 new Function 的 XSS 风险）
 * 支持: a > 0, b === 'yes', a && b, a || !c, 括号分组
 */
function evaluateExpression(expr: string, values: Record<string, unknown>): boolean {
  try {
    const trimmed = expr.trim();
    // 确保只包含安全的字符
    if (!/^[a-zA-Z0-9_'"\s!&|()=<>]+$/.test(trimmed)) return true;
    // 分词并构建 RPN 求值
    const tokens = tokenize(trimmed, values);
    return evaluateTokens(tokens, values);
  } catch {
    return true;
  }
}

type Token =
  | { type: "value"; value: unknown }
  | { type: "op"; value: string }
  | { type: "paren"; value: "(" | ")" };

function tokenize(expr: string, values: Record<string, unknown>): Token[] {
  const tokens: Token[] = [];
  const re = /('[^']*'|"[^"]*"|[a-zA-Z_]\w*|\d+\.?\d*|[!&|()=<>]+|\S+)/g;
  let match;
  while ((match = re.exec(expr)) !== null) {
    const token = match[1]!;
    if (
      token === "&&" ||
      token === "||" ||
      token === "!" ||
      token === "===" ||
      token === "!==" ||
      token === ">" ||
      token === "<" ||
      token === ">=" ||
      token === "<="
    ) {
      tokens.push({ type: "op", value: token });
    } else if (token === "(" || token === ")") {
      tokens.push({ type: "paren", value: token });
    } else if (token === "true") {
      tokens.push({ type: "value", value: true });
    } else if (token === "false") {
      tokens.push({ type: "value", value: false });
    } else if (token === "null" || token === "undefined") {
      tokens.push({ type: "value", value: undefined });
    } else if (token.startsWith("'") || token.startsWith('"')) {
      tokens.push({ type: "value", value: token.slice(1, -1) });
    } else if (/^\d/.test(token)) {
      tokens.push({ type: "value", value: Number(token) });
    } else {
      tokens.push({ type: "value", value: values[token] });
    }
  }
  return tokens;
}

function evaluateTokens(tokens: Token[], _values: Record<string, unknown>): boolean {
  // Simple recursive descent parser
  let pos = 0;
  function parseOr(): boolean {
    let left = parseAnd();
    while (pos < tokens.length && tokens[pos]?.type === "op" && tokens[pos]?.value === "||") {
      pos++;
      left = left || parseAnd();
    }
    return left;
  }
  function parseAnd(): boolean {
    let left = parseCompare();
    while (pos < tokens.length && tokens[pos]?.type === "op" && tokens[pos]?.value === "&&") {
      pos++;
      left = left && parseCompare();
    }
    return left;
  }
  function parseCompare(): boolean {
    let left = parseUnary();
    while (
      pos < tokens.length &&
      tokens[pos]?.type === "op" &&
      ["===", "!==", ">", "<", ">=", "<="].includes(tokens[pos]!.value as string)
    ) {
      const op = tokens[pos]!.value as string;
      pos++;
      const right = parseUnary();
      left = OPERATORS[op]!(left, right);
    }
    return left as boolean;
  }
  function parseUnary(): unknown {
    if (pos < tokens.length && tokens[pos]?.type === "op" && tokens[pos]?.value === "!") {
      pos++;
      return !parseUnary();
    }
    if (pos < tokens.length && tokens[pos]?.type === "paren" && tokens[pos]?.value === "(") {
      pos++; // consume (
      const val = parseOr();
      pos++; // consume )
      return val;
    }
    if (pos < tokens.length && tokens[pos]?.type === "value") {
      const val = tokens[pos]!.value;
      pos++;
      return val;
    }
    return true;
  }
  return parseOr();
}

// eslint-disable-next-line jsdoc/require-jsdoc
function evalCondition(
  condition: string | ((values: Record<string, unknown>) => boolean),
  values: Record<string, unknown>,
): boolean {
  if (typeof condition === "function") {
    return condition(values);
  }
  return parseCondition(condition, values);
}

/**
 * 判断是否是GroupSchema
 */
function isGroupSchema(item: FormSchema): item is GroupSchema {
  return "type" in item && item.type === "group";
}

/**
 * 判断是否是RowSchema
 */
function isRowSchema(
  item: FormSchema,
): item is { type: "row"; gutter?: number; children: FormSchema[] } {
  return "type" in item && item.type === "row";
}

/**
 * 判断是否是SlotSchema
 */
function isSlotSchema(item: FormSchema): item is { type: "slot"; name: string } {
  return "type" in item && item.type === "slot";
}

/**
 * 过滤字段 - 处理if和dependencies条件
 */
export function filterFields(schema: FormSchema[], values: Record<string, unknown>): FormSchema[] {
  const result: FormSchema[] = [];

  for (const item of schema) {
    if (isGroupSchema(item)) {
      const filteredChildren = filterFields(item.children, values);
      result.push({ ...item, children: filteredChildren as GroupSchema["children"] });
      continue;
    }

    if (isRowSchema(item)) {
      const filteredChildren = filterFields(item.children, values);
      result.push({ ...item, children: filteredChildren });
      continue;
    }

    if (isSlotSchema(item)) {
      result.push(item);
      continue;
    }

    // FieldSchema (没有type属性)
    const field = item as FieldSchema;

    if (field.if !== undefined) {
      if (field.dependencies?.length) {
        const depsSatisfied = field.dependencies.every((dep) => dep in values);
        if (!depsSatisfied) {
          result.push(field);
          continue;
        }
      }
      if (!evalCondition(field.if, values)) {
        continue;
      }
    }

    result.push(field);
  }

  return result;
}

/**
 * 构建默认初始值
 */
function buildInitialValues(
  schema: FormSchema[],
  initialValues?: Record<string, unknown>,
): Record<string, unknown> {
  const values: Record<string, unknown> = { ...initialValues };

  function traverse(items: FormSchema[]) {
    for (const item of items) {
      if (isGroupSchema(item) || isRowSchema(item)) {
        traverse(item.children);
        continue;
      }
      if (isSlotSchema(item)) continue;

      const field = item as FieldSchema;
      if (field.name && field.defaultValue !== undefined && !(field.name in values)) {
        values[field.name] = field.defaultValue;
      }
    }
  }

  traverse(schema);
  return values;
}

/**
 * useFormSchema - Schema驱动的表单生成
 */
export function useFormSchema(
  schema: FormSchema[],
  initialValues?: Record<string, unknown>,
): UseFormSchemaReturn {
  const modelValue: Record<string, unknown> = reactive(buildInitialValues(schema, initialValues));
  const filteredSchema: Ref<FormSchema[]> = ref(filterFields(schema, modelValue));

  const actions: FormActionType = {
    getValues: () => ({ ...modelValue }),

    setFieldValue: (name: string, value: unknown) => {
      modelValue[name] = value;
    },

    resetFields: () => {
      const newValues = buildInitialValues(schema, initialValues);
      Object.keys(modelValue).forEach((key) => {
        if (key in newValues) {
          modelValue[key] = newValues[key];
        } else {
          delete modelValue[key];
        }
      });
    },

    validate: async () => {
      const errors: ValidateError[] = [];

      async function validateField(field: FieldSchema) {
        if (!field.rules || field.rules.length === 0) return;
        const value: unknown = modelValue[field.name];

        for (const rule of field.rules) {
          // required
          if (rule.required && (value === undefined || value === null || value === "")) {
            errors.push({
              field: field.name,
              message:
                rule.message || t("schemaForm.required", { label: field.label || field.name }),
            });
            continue;
          }
          if (value === undefined || value === null || value === "") continue;

          // type
          if (rule.type === "number" && typeof value !== "number") {
            errors.push({
              field: field.name,
              message:
                rule.message || t("schemaForm.typeNumber", { label: field.label || field.name }),
            });
            continue;
          }
          if (rule.type === "string" && typeof value !== "string") {
            errors.push({
              field: field.name,
              message:
                rule.message || t("schemaForm.typeString", { label: field.label || field.name }),
            });
            continue;
          }
          if (rule.type === "array" && !Array.isArray(value)) {
            errors.push({
              field: field.name,
              message:
                rule.message || t("schemaForm.typeArray", { label: field.label || field.name }),
            });
            continue;
          }

          // min/max
          if (rule.min !== undefined) {
            const len =
              typeof value === "string" || Array.isArray(value) ? value.length : (value as number);
            if (len < rule.min) {
              errors.push({
                field: field.name,
                message:
                  rule.message ||
                  t("schemaForm.minValue", { label: field.label || field.name, min: rule.min }),
              });
              continue;
            }
          }
          if (rule.max !== undefined) {
            const len =
              typeof value === "string" || Array.isArray(value) ? value.length : (value as number);
            if (len > rule.max) {
              errors.push({
                field: field.name,
                message:
                  rule.message ||
                  t("schemaForm.maxValue", { label: field.label || field.name, max: rule.max }),
              });
              continue;
            }
          }

          // pattern
          if (
            rule.pattern &&
            (typeof value === "string" || typeof value === "number") &&
            !rule.pattern.test(String(value))
          ) {
            errors.push({
              field: field.name,
              message:
                rule.message || t("schemaForm.pattern", { label: field.label || field.name }),
            });
            continue;
          }

          // custom validator
          if (rule.validator) {
            await new Promise<void>((resolve) => {
              rule.validator!(rule, value, (error?: string) => {
                if (error) {
                  errors.push({ field: field.name, message: error });
                }
                resolve();
              });
            });
          }
        }
      }

      async function traverse(items: FormSchema[]) {
        for (const item of items) {
          if (isGroupSchema(item) || isRowSchema(item)) {
            if (item.children) await traverse(item.children);
            continue;
          }
          if (isSlotSchema(item)) continue;
          await validateField(item as FieldSchema);
        }
      }

      await traverse(schema);
      return { valid: errors.length === 0, errors };
    },

    scrollToField: (name: string, container?: HTMLElement) => {
      if (!container) return;
      const el = container.querySelector(`[data-field="${CSS.escape(name)}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    },

    submit: async () => {
      const { valid, errors } = await actions.validate();
      if (!valid) {
        return { valid: false, errors } as unknown as Record<string, unknown>;
      }
      return actions.getValues();
    },
  };

  return {
    modelValue,
    schema: filteredSchema,
    actions,
  };
}
