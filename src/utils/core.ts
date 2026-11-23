/**
 * Core utilities / 核心工具函数
 *
 * 从 `./index.ts` 拆出的零依赖叶子模块：cn / generateId / debounce / throttle /
 * deepClone 是全库引用频率最高的工具，原先直接定义在 barrel 里，导致任何
 * `import { cn } from ".../utils"` 都把 barrel 的整张 re-export 图
 * （crypto / secure-storage / sanitize-html / chat-export …）连进自己的
 * 模块闭包 —— 运行时 chunk 与 d.ts 打包都随之膨胀。
 * 需要 cn 的调用方应直接 `from ".../utils/core"`；barrel 的公共 API 保持不变。
 */

// 标准化节流/防抖配置
export const THROTTLE_DEFAULTS = {
  // 常用场景的节流时间 (ms)
  default: 300,
  tooltip: 50,
  scroll: 100,
  resize: 200,
  input: 150,
};

export const DEBOUNCE_DEFAULTS = {
  // 常用场景的防抖时间 (ms)
  default: 300,
  search: 400,
  resize: 300,
  form: 500,
};

/**
 * 合并 class 名称
 * 支持字符串、对象、数组和 falsy 值（类似 clsx）
 */
export type ClassValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ClassValue[]
  | Record<string, boolean | undefined | null>;

export function cn(...inputs: ClassValue[]): string {
  const classes: string[] = [];
  for (const input of inputs) {
    if (!input) continue;
    if (typeof input === "string" || typeof input === "number") {
      classes.push(String(input));
    } else if (Array.isArray(input)) {
      const inner = cn(...input);
      if (inner) classes.push(inner);
    } else if (typeof input === "object") {
      for (const [key, value] of Object.entries(input)) {
        if (value) classes.push(key);
      }
    }
  }
  return classes.join(" ");
}

/**
 * 生成唯一 ID
 * 使用 crypto.getRandomValues() 替代 Math.random()，碰撞概率更低
 *
 * ⚠️ 必须守卫 `crypto`：本函数在组件 setup 期被大量调用（aria 关联 id、
 * 内部 key 等），而 `crypto` 并非在所有运行环境都存在 —— 旧版 Node 的 SSR、
 * 以及非 secure context 下的某些嵌入式 WebView（六审 J）。缺失时退回
 * 时间戳 + Math.random 组合，唯一性仍足够（id 只在本页生命周期内使用）。
 */
export function generateId(prefix = "yd"): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const randomPart = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) =>
      b.toString(36).padStart(2, "0"),
    ).join("");
    return `${prefix}-${randomPart}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * 延时参数归一：默认参数只在 `undefined` 时生效，而 `NaN` / `Infinity` / 负数
 * 都会原样进 `setTimeout` —— 浏览器钳到 ≈0ms，防抖与节流**同时退化为直通**。
 * 对「高频滚动 / 输入」场景，这等于把节流的保护整条关掉且没有任何报错。
 * `0` 保留为合法值（显式要求下一个宏任务执行）。
 */
export function normalizeDelay(delay: number, fallback: number): number {
  return typeof delay === "number" && Number.isFinite(delay) && delay >= 0 ? delay : fallback;
}

/**
 * 防抖函数
 * 返回的函数附带 cancel() 和 flush() 方法
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number = DEBOUNCE_DEFAULTS.default,
): ((...args: Parameters<T>) => void) & { cancel: () => void; flush: () => void } {
  const ms = normalizeDelay(delay, DEBOUNCE_DEFAULTS.default);
  let timer: ReturnType<typeof setTimeout>;
  let lastArgs: Parameters<T> | null = null;

  const debounced = function (this: unknown, ...args: Parameters<T>) {
    lastArgs = args;
    clearTimeout(timer);
    timer = setTimeout(() => {
      lastArgs = null;
      fn.apply(this, args);
    }, ms);
  };

  debounced.cancel = () => {
    clearTimeout(timer);
    lastArgs = null;
  };

  debounced.flush = function (this: unknown) {
    clearTimeout(timer);
    if (lastArgs) {
      fn.apply(this, lastArgs);
      lastArgs = null;
    }
  };

  return debounced;
}

/**
 * 节流函数（leading + trailing）
 *
 * 窗口期内的最后一次调用在窗口结束时**补发**（trailing）——否则滚动/resize
 * 这类连续事件会把终态永久丢弃（leading-only 的经典坑：松手位置不生效）。
 */
export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  limit: number = THROTTLE_DEFAULTS.default,
): ((...args: Parameters<T>) => void) & { cancel: () => void; flush: () => void } {
  const ms = normalizeDelay(limit, THROTTLE_DEFAULTS.default);
  let inThrottle = false;
  let pendingArgs: Parameters<T> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function trailing(this: unknown) {
    inThrottle = false;
    timer = null;
    if (pendingArgs !== null) {
      const args = pendingArgs;
      pendingArgs = null;
      fn.apply(this, args);
    }
  }

  const throttled = function (this: unknown, ...args: Parameters<T>) {
    if (inThrottle) {
      pendingArgs = args;
      return;
    }
    fn.apply(this, args);
    inThrottle = true;
    timer = setTimeout(() => trailing.call(this), ms);
  } as ((...args: Parameters<T>) => void) & { cancel: () => void; flush: () => void };

  throttled.cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    inThrottle = false;
    pendingArgs = null;
  };

  throttled.flush = () => {
    if (timer !== null) {
      clearTimeout(timer);
      trailing.call(undefined);
    }
  };

  return throttled;
}

/**
 * 深拷贝
 * 使用原生 structuredClone (如果可用) 以获得最佳性能
 * 支持循环引用检测
 */
export function deepClone<T>(obj: T): T {
  // 基础类型直接返回
  if (obj === null || typeof obj !== "object") return obj;

  // 尝试使用原生 API (性能最佳，原生支持循环引用)
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(obj);
    } catch {
      // structuredClone 不支持某些类型，回退到手动实现
    }
  }

  // 手动实现回退方案，使用 WeakSet 检测循环引用
  const seen = new WeakSet<object>();

  function clone(value: unknown): unknown {
    if (value === null || typeof value !== "object") return value;

    if (value instanceof Date) return new Date(value.getTime());
    if (value instanceof RegExp) return new RegExp(value.source, value.flags);

    if (seen.has(value)) {
      throw new Error("[deepClone] Circular reference detected");
    }
    seen.add(value);

    if (value instanceof Array) {
      const arr = value.map((item) => clone(item));
      seen.delete(value as object);
      return arr;
    }

    if (value instanceof Map) {
      const map = new Map(Array.from(value, ([k, v]) => [clone(k), clone(v)]));
      seen.delete(value as object);
      return map;
    }

    if (value instanceof Set) {
      const set = new Set(Array.from(value, (v) => clone(v)));
      seen.delete(value as object);
      return set;
    }

    const cloned: Record<string | symbol, unknown> = {};
    for (const key of Reflect.ownKeys(value)) {
      cloned[key] = clone((value as Record<string | symbol, unknown>)[key]);
    }
    seen.delete(value);
    return cloned;
  }

  return clone(obj) as T;
}

/**
 * 判断是否为空对象
 */
export function isEmptyObject(obj: Record<string, unknown>): boolean {
  return Object.keys(obj).length === 0;
}
