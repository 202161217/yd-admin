/**
 * Utility Types / 工具类型
 */

/** 内置不可变类型 — 直接返回原类型，不做深度映射 */
type Builtin = Date | RegExp | Function | Map<unknown, unknown> | Set<unknown> | Promise<unknown>;

/** 深度部分可选 */
export type DeepPartial<T> = T extends Builtin
  ? T
  : T extends (infer U)[]
    ? DeepPartial<U>[]
    : T extends readonly (infer U)[]
      ? readonly DeepPartial<U>[]
      : T extends object
        ? { [P in keyof T]?: DeepPartial<T[P]> }
        : T;

/** 字符串字面量工具类型 */
export type StringLiteral<T> = T extends string ? (string extends T ? never : T) : never;

/** 深度 Required */
export type DeepRequired<T> = T extends Builtin
  ? T
  : T extends (infer U)[]
    ? DeepRequired<U>[]
    : T extends readonly (infer U)[]
      ? readonly DeepRequired<U>[]
      : T extends object
        ? { [P in keyof T]-?: DeepRequired<T[P]> }
        : T;

/** 深度 Readonly */
export type DeepReadonly<T> = T extends Builtin
  ? T
  : T extends (infer U)[]
    ? readonly DeepReadonly<U>[]
    : T extends readonly (infer U)[]
      ? readonly DeepReadonly<U>[]
      : T extends object
        ? { readonly [P in keyof T]: DeepReadonly<T[P]> }
        : T;

/** 深度冻结 */
export type DeepFrozen<T> = T extends Builtin
  ? T
  : T extends (infer U)[]
    ? readonly DeepFrozen<U>[]
    : T extends readonly (infer U)[]
      ? readonly DeepFrozen<U>[]
      : T extends object
        ? { readonly [P in keyof T]: DeepFrozen<T[P]> }
        : Readonly<T>;

/** 键值对 */
export type KeyValuePair<K extends string | number = string, V = unknown> = {
  key: K;
  value: V;
};

/** 记录类型简化 */
export type Recordable<T = unknown> = Record<string, T>;

/** 深度只读数组 */
export type DeepReadonlyArray<T> = ReadonlyArray<T extends object ? DeepReadonly<T> : T>;

/** 无参数函数 */
export type Noop = () => void;

/** 构造函数 */
export type Constructor<T = unknown> = new (...args: unknown[]) => T;

/** 类实例 */
export type Instanceof<T> = T extends Constructor<infer I> ? I : never;

/** 参数类型 */
export type ParamsOf<T extends (...args: unknown[]) => unknown> = T extends (
  ...args: infer P
) => unknown
  ? P
  : never;

/** 返回类型 */
export type ReturnOf<T extends (...args: unknown[]) => unknown> = T extends (
  ...args: unknown[]
) => infer R
  ? R
  : never;

/** this 类型 */
export type ThisOf<T> = T extends (this: infer This, ...args: unknown[]) => unknown ? This : never;

/** 箭头函数参数推断 */
export type ArrowFunction<P extends unknown[] = unknown[], R = unknown> = (...args: P) => R;

/** 数组项类型 */
export type ArrayElement<T> = T extends (infer U)[]
  ? U
  : T extends readonly (infer U)[]
    ? U
    : never;

/** 非空数组 */
export type NonEmptyArray<T> = [T, ...T[]];

/** 稀疏数组转密集 */
export type DenseArray<T> = { [K in keyof T]: T[K] } & unknown[];
