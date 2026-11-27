/**
 * 模型参数（`temperature` / `top_p` / `max_tokens` …）的 schema 驱动辅助函数 ——
 * `YdModelSelector` 的参数编辑区使用。
 *
 * 为什么要有 schema：不同模型的参数集合、取值范围、可选项都不一样。把「渲染什么控件、
 * 缺省值是多少、怎么夹紧」交给调用方用数据描述，组件就不必内置任何一家厂商的参数表
 * （内置表一定会过期，而且过期时不会报错，只是静默给出错误的值）。
 *
 * 这些函数都是纯函数，组件层只负责接线与事件。
 */

/** 参数控件的类型 */
export type ModelParamType = "number" | "boolean" | "enum";

/** 参数取值 */
export type ModelParamValue = number | boolean | string;

/** 一份参数集合（键 → 值） */
export type ModelParams = Record<string, ModelParamValue>;

/** `enum` 类型的可选项 */
export interface ModelParamOption {
  label: string;
  value: string | number;
}

/** 单个参数的描述 */
export interface ModelParamSchema {
  /** 写回 `params` 的键名，如 `temperature` */
  key: string;
  /** 展示名，缺省用 `key` */
  label?: string;
  /** 控件类型 */
  type: ModelParamType;
  /** `number`：下限（含） */
  min?: number;
  /** `number`：上限（含） */
  max?: number;
  /** `number`：步长，默认 `0.1`；小数位数由它推导 */
  step?: number;
  /** `enum`：可选项 */
  options?: ModelParamOption[];
  /** 缺省值；「重置」时回到这里 */
  default?: ModelParamValue;
  /** 说明文案 */
  description?: string;
}

/**
 * `number` 类型的默认步长。
 *
 * ⚠️ 不用 `1`：LLM 的采样参数（`temperature` / `top_p` / `presence_penalty`）绝大多数
 * 有效区间都在 `0~2` 且以 `0.1` 为粒度，步长取 1 会让「微调」直接变成跳档。
 */
export const DEFAULT_PARAM_STEP = 0.1;

/**
 * 由 `step` 推导小数位数，喂给 `YdInputNumber` 的 `precision`。
 *
 * `0.1 → 1`、`0.01 → 2`、`1 → 0`。用字符串而不是 `Math.log10` 是因为
 * `Math.log10(0.1)` 的浮点误差会算出 `0.999…` 这种结果。
 *
 * ⚠️ `String()` 对小于 `1e-6` 的数是**科学计数法**（`1e-7` / `1.5e-7`），不含小数点，
 * 按 `indexOf(".")` 取位会把精度算成 0（`1e-7`）或 4（`1.5e-7`，字符串里碰巧有个 `.`）。
 * 后果不是抛错而是**静默截断** —— `toFixed(0)` 把用户输入四舍五入到整数。
 * 因此科学计数法分支单独按指数求位数。
 */
export function precisionFromStep(step?: number): number {
  const value =
    typeof step === "number" && Number.isFinite(step) && step > 0 ? step : DEFAULT_PARAM_STEP;
  const text = String(value);
  const exp = text.indexOf("e-");
  if (exp !== -1) {
    // `1.5e-7` ⇒ 指数 7 + 尾数小数位 1 = 8；`1e-7` ⇒ 7
    const exponent = Number(text.slice(exp + 2));
    if (!Number.isFinite(exponent)) return 0;
    const mantissa = text.slice(0, exp);
    const dot = mantissa.indexOf(".");
    const mantissaDigits = dot === -1 ? 0 : mantissa.length - dot - 1;
    return exponent + mantissaDigits;
  }
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : text.length - dot - 1;
}

/**
 * 读取 schema 的数值边界：只采纳有限数，其余一律视为「未声明」。
 *
 * ⚠️ `typeof x === "number"` 拦不住 `NaN` / `±Infinity`，而 schema 来自调用方数据。
 * `min: NaN` 时 `Math.max(NaN, v)` 原样返回 `NaN` —— 夹紧函数反而成了 `NaN` 的发生器，
 * 经 `JSON.stringify` 写入请求体后是 `{"temperature":null}`。
 * 与 `input-number.vue` 的 `boundaryOf` 同口径。
 */
function finiteBound(bound: number | undefined): number | undefined {
  return typeof bound === "number" && Number.isFinite(bound) ? bound : undefined;
}

/** 按 schema 的类型规则给出缺省值（`default` 优先） */
export function defaultParamValue(schema: ModelParamSchema): ModelParamValue {
  if (schema.default !== undefined) {
    // 非有限的数值 default（NaN / ±Infinity）与「未给 default」同义：它不是可用的初始值
    if (typeof schema.default !== "number" || Number.isFinite(schema.default))
      return schema.default;
  }
  if (schema.type === "boolean") return false;
  if (schema.type === "number") {
    // 有下限就从下限起步：采样参数的下限（0）通常正是「无效果」的安全值
    return finiteBound(schema.min) ?? 0;
  }
  return schema.options?.[0]?.value ?? "";
}

/**
 * 把外部 `params` 与 schema 对齐：schema 里的键一定有值（缺省则填默认值），
 * schema 之外的键**原样保留**。
 *
 * ⚠️ 保留未知键很重要：调用方可能额外挂了厂商专有参数（`seed` / `stop` …），
 * 如果这里只保留 schema 键，用户「动一下温度」就会把这些参数静默抹掉 ——
 * 表现为「保存后行为变了」，但没有任何报错。
 */
export function resolveParams(
  params: ModelParams | undefined,
  schema: readonly ModelParamSchema[] | undefined,
): ModelParams {
  const result: ModelParams = {};
  for (const item of schema ?? []) {
    const provided = params?.[item.key];
    result[item.key] = provided === undefined ? defaultParamValue(item) : provided;
  }
  for (const [key, value] of Object.entries(params ?? {})) {
    if (!(key in result)) result[key] = value;
  }
  return result;
}

/** 数字参数夹紧到 schema 区间；非有限值回落到默认值（而不是把 NaN 写回调用方） */
export function clampParamNumber(schema: ModelParamSchema, value: number): number {
  if (!Number.isFinite(value)) {
    const fallback = defaultParamValue(schema);
    return typeof fallback === "number" ? fallback : 0;
  }
  let next = value;
  // ⚠️ 边界必须先归一：`Math.max(NaN, 0.7)` 是 `NaN`，于是「防 NaN」的函数自己产出 NaN
  const min = finiteBound(schema.min);
  const max = finiteBound(schema.max);
  if (min !== undefined) next = Math.max(min, next);
  if (max !== undefined) next = Math.min(max, next);
  return next;
}

/**
 * 把任意控件的回传值收敛成合法的参数值；**无法收敛时返回 `undefined`**，
 * 由调用方保持原值不变（而不是把 `NaN` 写进请求参数）。
 *
 * ⚠️ 这里对非有限数取「拒绝」策略，与 `clampParamNumber` 的「回落到默认值」不同，
 * 是刻意的：`clampParamNumber` 是给「已经确定是数字」的场景用的全函数；
 * 本函数是**输入校验层**，校验失败的语义是「这次输入不算数」，不是「悄悄改成默认值」。
 * 两边若统一成一种策略，要么让校验层静默改值，要么让全函数可能返回 `NaN`，都更糟。
 */
export function coerceParamValue(
  schema: ModelParamSchema,
  value: unknown,
): ModelParamValue | undefined {
  if (schema.type === "boolean") {
    if (typeof value === "boolean") return value;
    return undefined;
  }
  if (schema.type === "number") {
    if (typeof value === "number") {
      return Number.isFinite(value) ? clampParamNumber(schema, value) : undefined;
    }
    if (typeof value === "string" && value.trim() !== "") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return clampParamNumber(schema, parsed);
    }
    return undefined;
  }
  if (typeof value === "string" || typeof value === "number") return value;
  return undefined;
}

/** 值比较：用于「外部 props 变化是否要覆盖本地状态」的判定 */
export function isSameParams(a: ModelParams, b: ModelParams): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (a[key] !== b[key]) return false;
  }
  return true;
}

/**
 * 把 schema 里的键重置为默认值，schema 之外的键保持不变。
 */
export function resetParams(
  current: ModelParams,
  schema: readonly ModelParamSchema[] | undefined,
): ModelParams {
  const next: ModelParams = { ...current };
  for (const item of schema ?? []) {
    next[item.key] = defaultParamValue(item);
  }
  return next;
}

/** 参数是否有值（用于「有没有被改动过」的展示，如「已自定义」标记） */
export function isParamDefault(
  schema: ModelParamSchema,
  value: ModelParamValue | undefined,
): boolean {
  if (value === undefined) return true;
  return value === defaultParamValue(schema);
}
