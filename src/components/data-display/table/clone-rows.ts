/**
 * 表格数据的深拷贝工具（`dataIsolation="deep"` 时使用）。
 *
 * ## 为什么需要它
 *
 * 组件内部持有一份数据副本（copy-on-mount 单向数据流）。默认的**浅拷贝**只复制顶层
 * 行对象，嵌套对象 / 数组仍与父组件**共享同一个引用**。于是父组件对嵌套字段做就地修改
 * （`row.nested.x = 1`、`row.children.push(...)`）会**静默穿透**进组件内部；而内部数据是
 * `shallowRef` 且 watch 未开 deep，表格**不会重新渲染** —— 结果是「数据已经变了，界面
 * 还是旧的」这种父子不一致。
 *
 * 深拷贝把两侧彻底断开，就地修改不再互相影响。
 *
 * ## 为什么不能直接 `structuredClone(props.data)`
 *
 * Vue 的响应式对象是 `Proxy`，`structuredClone` 对它抛 `DataCloneError`（实测）。
 * 必须先 `toRaw` 剥掉代理，且要**递归**剥 —— 嵌套的 `reactive()` 对象是独立代理，
 * 只剥顶层不够。
 *
 * ## 复制策略
 *
 * - 数组、纯对象、类实例（保留原型，方法可用）→ 递归复制自有可枚举属性；
 * - `Date` / `RegExp` / `Map` / `Set` / `ArrayBuffer` / `TypedArray` / `File` 等内置类型
 *   → 交给 `structuredClone` 按原语义复制；
 * - 循环引用 → `WeakMap` 记录已访问对象，不会栈溢出；
 * - **无法复制的值（函数、DOM 节点、`Symbol` 键、类私有字段）→ 保留原引用**，
 *   并把 `degraded` 置为 `true`，而不是让整份数据拷贝失败。表格行上挂 formatter /
 *   render 函数是常见做法，为此抛错不划算。
 *
 * @module
 */
import { toRaw } from "vue";

/** 深拷贝结果。`degraded = true` 表示有值无法复制、退化为共享引用。 */
export interface DeepCloneResult<T> {
  rows: T[];
  degraded: boolean;
}

/** `structuredClone` 能按原语义复制的内置类型（用 `Object.prototype.toString` 判定，跨 iframe 也稳） */
const BUILTIN_CLONEABLE =
  /^\[object (Date|RegExp|Map|Set|WeakMap|WeakSet|ArrayBuffer|SharedArrayBuffer|DataView|Blob|File|FileList|ImageData|ImageBitmap|(?:U?Int|Float|BigInt|Uint8Clamped)(?:8|16|32|64)?Array)\]$/;

interface CloneState {
  degraded: boolean;
}

/**
 * 递归复制单个值。
 *
 * @param value - 待复制值（可能是 Vue 响应式代理）
 * @param seen - 已访问对象 → 副本，用于处理循环引用
 * @param state - 跨递归共享的降级标记
 */
function cloneValue(value: unknown, seen: WeakMap<object, unknown>, state: CloneState): unknown {
  if (value === null || typeof value !== "object") {
    // 函数不可复制；Symbol / 原始值本身不可变，直接原样返回
    if (typeof value === "function") state.degraded = true;
    return value;
  }

  const raw = toRaw(value);
  const cached = seen.get(raw);
  if (cached !== undefined) return cached;

  if (Array.isArray(raw)) {
    const out: unknown[] = [];
    // 先同步 length（只设长度不创建元素），再只对有值的下标赋值 ——
    // 这样稀疏数组的洞会原样保留，不会被填成 undefined
    out.length = raw.length;
    seen.set(raw, out);
    for (let i = 0; i < raw.length; i++) {
      if (i in raw) out[i] = cloneValue(raw[i], seen, state);
    }
    return out;
  }

  const proto = Object.getPrototypeOf(raw) as object | null;
  const isPlainObject = proto === Object.prototype || proto === null;
  const tag = Object.prototype.toString.call(raw);

  if (isPlainObject || !BUILTIN_CLONEABLE.test(tag)) {
    // 纯对象与类实例：复制自有可枚举属性。
    // 类实例保留原型 → 原型上的方法仍然可用（但 `#private` 字段与不可枚举属性会丢失）。
    const out: Record<string, unknown> = isPlainObject
      ? {}
      : (Object.create(proto) as Record<string, unknown>);
    seen.set(raw, out);
    for (const key of Object.keys(raw)) {
      out[key] = cloneValue((raw as Record<string, unknown>)[key], seen, state);
    }
    return out;
  }

  // 内置可克隆类型：交给 structuredClone 按原语义复制（Map/Set 的内部结构也能正确还原）
  try {
    return structuredClone(raw);
  } catch {
    // 例如 Map 里存了函数或 DOM 节点
    state.degraded = true;
    return raw;
  }
}

/**
 * 深拷贝一份行数组。
 *
 * @param rows - 源行数组（可以是 Vue 响应式数组）
 * @returns 全新的行数组，以及是否发生了降级
 *
 * @example
 * ```ts
 * const { rows, degraded } = deepCloneRows(props.data);
 * if (degraded) console.warn("部分值无法深拷贝，退化为共享引用");
 * ```
 */
export function deepCloneRows<T extends object>(rows: readonly T[]): DeepCloneResult<T> {
  const seen = new WeakMap<object, unknown>();
  const state: CloneState = { degraded: false };
  const rawRows = toRaw(rows);
  const out: T[] = [];
  seen.set(rawRows, out);
  for (let i = 0; i < rawRows.length; i++) {
    out[i] = cloneValue(rawRows[i], seen, state) as T;
  }
  return { rows: out, degraded: state.degraded };
}
