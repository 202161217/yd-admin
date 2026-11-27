/**
 * Schema驱动的表单生成Composable
 */
import { reactive, ref, type Ref } from "vue";
import { t } from "../../locales";
import { scrollBehavior } from "../../utils/prefers-reduced-motion";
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
      result.push({ ...item, children: filteredChildren });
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
    const field = item;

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
 *
 * ⚠️ **必须尊重 `if` 条件**（2026-11-02 修复）：条件不满足的字段不应拿到
 * `defaultValue`，否则隐藏字段会带着值参与提交/校验。此前无脑写入所有
 * `defaultValue`，导致 `if: "a < 3"` 不满足时 `c` 仍是 3。
 *
 * **两遍求值，消除声明顺序依赖**（2026-11-02 二次修复）：
 *   ① 先写入**所有无 `if` 条件**的 `defaultValue` —— 这些是「无条件存在」的字段，
 *      它们构成条件求值的完整上下文；
 *   ② 再按条件判定，为满足 `if` 的字段补默认值。
 *
 * 为什么不按声明顺序单遍边写边判：那样 `if` 引用的字段**声明在后面**时会读不到值，
 * 导致本该有默认值的字段被跳过（实测：`[{b, if:"a<10"}, {a, defaultValue:5}]`
 * 得到 `{a:5}`，丢失 `b`）。第一版修复正是这个缺陷，两遍法解决它。
 *
 * 残留限制：若某字段的 `if` 引用了**另一个带 `if` 的字段**（链式条件），第二遍仍按
 * 声明顺序处理，链式依赖需先声明被依赖方。这比「所有依赖都必须先声明」窄得多，
 * 且链式条件在表单里罕见。
 */
function buildInitialValues(
  schema: FormSchema[],
  initialValues?: Record<string, unknown>,
): Record<string, unknown> {
  const values: Record<string, unknown> = { ...initialValues };

  /** 收集全部字段（穿透 group / row，跳过 slot 与无名字段） */
  function collect(items: FormSchema[], out: FieldSchema[] = []): FieldSchema[] {
    for (const item of items) {
      if (isGroupSchema(item) || isRowSchema(item)) {
        collect(item.children, out);
        continue;
      }
      if (isSlotSchema(item)) continue;
      if (item.name) out.push(item);
    }
    return out;
  }

  const fields = collect(schema);

  // ① 无条件字段：先把它们全部铺好，作为条件求值的上下文
  for (const field of fields) {
    if (field.name in values) continue; // 外部传入优先
    if (field.if !== undefined) continue;
    if (field.defaultValue !== undefined) values[field.name] = field.defaultValue;
  }

  // ② 条件字段：此时上下文已完整，按声明顺序补默认值
  for (const field of fields) {
    if (field.name in values) continue;
    if (field.if === undefined) continue;
    if (!evalCondition(field.if, values)) continue;
    if (field.defaultValue !== undefined) values[field.name] = field.defaultValue;
  }

  return values;
}

/**
 * useFormSchema - Schema驱动的表单生成
 *
 * ⚠️ `schema` 形参可为 getter：动态替换 schema 的调用方（schema-form 的
 * `() => props.schema`）必须传 getter，否则 validate/resetFields 闭包捕获
 * **创建时数组**，新增字段不参与校验（审计 #9）。缺省按静态数组处理。
 */
export function useFormSchema(
  schema: FormSchema[] | (() => FormSchema[]),
  initialValues?: Record<string, unknown>,
): UseFormSchemaReturn {
  const schemaSource = typeof schema === "function" ? schema : () => schema;
  // ⚠️ **初始值必须在创建时快照冻结**（2026-11-02 修复 resetFields）。
  //
  // 调用方传的通常是 `props.modelValue` —— 一个响应式对象，用户编辑后它本身就变了。
  // 若 resetFields 时重新读 `initialValues`，等于「重置到当前值」，已修改的字段
  // 永远回滚不了（此前测试被 try/catch 吞掉，长期假绿）。
  // 这里浅拷贝一份基线，resetFields 永远回到它。
  const baseline: Record<string, unknown> = { ...initialValues };

  const modelValue: Record<string, unknown> = reactive(
    buildInitialValues(schemaSource(), baseline),
  );
  const filteredSchema: Ref<FormSchema[]> = ref(filterFields(schemaSource(), modelValue));

  const actions: FormActionType = {
    getValues: () => ({ ...modelValue }),

    setFieldValue: (name: string, value: unknown) => {
      modelValue[name] = value;
    },

    resetFields: () => {
      // 用冻结的 baseline 重算（而非可能已被外部改写的 initialValues）；
      // schema 走 schemaSource() 动态读取，动态新增的字段一并重置
      const newValues = buildInitialValues(schemaSource(), baseline);
      Object.keys(modelValue).forEach((key) => {
        if (key in newValues) {
          modelValue[key] = newValues[key];
        } else {
          delete modelValue[key];
        }
      });
      // schema 在创建后新增的字段不在旧 model 的 keys 里，上面的回写覆盖不到，
      // 需要正向合并（新字段的首个默认值就靠这一步落地）
      for (const key of Object.keys(newValues)) {
        if (!(key in modelValue)) modelValue[key] = newValues[key];
      }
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
            // validator 可能同步 throw 或 async reject —— 两种情况都归一为一条校验错误，
            // 否则外层 Promise 永不 settle，submit() 静默挂起（五审 A）
            await new Promise<void>((resolve) => {
              const settle = (error?: string) => {
                if (error) {
                  errors.push({ field: field.name, message: error });
                }
                resolve();
              };
              try {
                const result = rule.validator!(rule, value, settle);
                if (result && typeof result.then === "function") {
                  result.then(
                    () => undefined,
                    (err: unknown) =>
                      settle(
                        err instanceof Error
                          ? err.message
                          : typeof err === "string"
                            ? err
                            : t("schemaForm.validatorError", {
                                label: field.label || field.name,
                              }),
                      ),
                  );
                }
              } catch (err: unknown) {
                settle(
                  err instanceof Error
                    ? err.message
                    : t("schemaForm.validatorError", { label: field.label || field.name }),
                );
              }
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
          await validateField(item);
        }
      }

      // 必须走与渲染同一份过滤结果：`if` 不满足的字段不会渲染，也就无从填写，
      // 若仍参与校验则该表单**永远无法通过**（错误指向一个界面上不存在的输入框）。
      // 注意 filterFields 对 `dependencies` 未就绪的字段是保留而非丢弃 —— 与渲染一致。
      await traverse(filterFields(schemaSource(), modelValue));
      return { valid: errors.length === 0, errors };
    },

    scrollToField: (name: string, container?: HTMLElement) => {
      if (!container) return;
      const el = container.querySelector(`[data-field="${CSS.escape(name)}"]`);
      el?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
    },

    submit: async () => {
      const { valid, errors } = await actions.validate();
      if (!valid) {
        return { valid: false, errors };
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
