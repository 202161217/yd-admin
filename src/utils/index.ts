/**
 * Utility functions
 * 工具函数集合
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
 */
export function generateId(prefix = "yd"): string {
  const randomPart = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) =>
    b.toString(36).padStart(2, "0"),
  ).join("");
  return `${prefix}-${randomPart}`;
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
  let timer: ReturnType<typeof setTimeout>;
  let lastArgs: Parameters<T> | null = null;

  const debounced = function (this: unknown, ...args: Parameters<T>) {
    lastArgs = args;
    clearTimeout(timer);
    timer = setTimeout(() => {
      lastArgs = null;
      fn.apply(this, args);
    }, delay);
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
 * 节流函数
 */
export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  limit: number = THROTTLE_DEFAULTS.default,
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;
  return function (this: unknown, ...args: Parameters<T>) {
    if (!inThrottle) {
      fn.apply(this, args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  };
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

// Re-export crypto utilities
export { encrypt, decrypt, generateSessionKey, clearKeyCache } from "./crypto.js";

// URI 安全校验（LLM 输出等外部内容的 HTML 生成阶段使用）
export { safeHref, safeLinkHref, normalizeUri, UNSAFE_URI, SAFE_DATA_IMG } from "./safe-href.js";

// 流式 Markdown 增量片段修复（补齐未闭合代码块/行内代码/链接）
export { fixBrokenMarkdown } from "./streaming-markdown.js";

// 数值约束（time-picker / input-number / split 共享）
export { clamp } from "./number.js";

// 日期纯函数（date-picker / calendar 家族共享）
export { formatDate, parseDate, isSameDay, isWeekend, getWeekNumber } from "./date.js";

// 上下文窗口换算 / 夹紧 / 分档 / token 数量格式化（R18）
// token-counter、knowledge-chip、model-selector 共用同一份阈值与单位
export {
  CONTEXT_LENGTH_UNIT,
  CONTEXT_USAGE_WARNING_PERCENT,
  CONTEXT_USAGE_DANGER_PERCENT,
  resolveContextWindow,
  clampPercent,
  contextUsagePercent,
  contextUsageLevel,
  formatTokenCount,
  type ContextUsageLevel,
} from "./context-window.js";

// token 数量的启发式估算与 `tokenizer` 钩子（R19）
export {
  TOKEN_LATIN_CHARS_PER_TOKEN,
  TOKEN_OTHER_PER_CHAR,
  estimateTokens,
  resolveTokenCount,
  type ResolveTokenCountInput,
  type ResolvedTokenCount,
} from "./token-estimate.js";

// 模型参数（temperature / top_p …）的 schema 驱动辅助函数（R19）
export {
  DEFAULT_PARAM_STEP,
  precisionFromStep,
  defaultParamValue,
  resolveParams,
  clampParamNumber,
  coerceParamValue,
  isSameParams,
  resetParams,
  isParamDefault,
  type ModelParamType,
  type ModelParamValue,
  type ModelParams,
  type ModelParamOption,
  type ModelParamSchema,
} from "./model-params.js";

// HTML 转义（将任意文本安全嵌入 HTML 模板字符串）
export { escapeHtml } from "./escape-html.js";

// 行级文本对比（Artifact 版本 diff 使用）
export { diffLines, diffSummary } from "./text-diff.js";
export type { DiffLine, DiffType } from "./text-diff.js";

// SSR 安全的 HTML 消毒封装（无 window 环境原样返回，客户端再消毒）
export { sanitizeHtml } from "./sanitize-html.js";

// 复制文本到剪贴板（含旧浏览器回退）
export { copyText } from "./clipboard.js";

// Re-export secure storage utilities
export {
  secureLocal,
  secureSession,
  initSecureStorage,
  setStorageEncryptionKey,
  setSessionStorageEncryptionKey,
  rotateStorageKey,
  getKeySource,
  resetStorageKey,
  isStorageReady,
  storageReady,
  createSecureStorage,
  signData,
  verifyData,
  // Types
  type KeySource,
  type StorageType,
  type SecureStorageConfig,
  type StoredItem,
  type SignedData,
} from "./secure-storage/index.js";

// Re-export chat export helpers（R16）
// `YdChatPage` 的 `export-messages` 只派发文本，浏览器下载的「默认实现」落在这里
export {
  buildChatExportFilename,
  downloadChatExport,
  sanitizeFilename,
  // Types
  type ChatExportDownloadOptions,
} from "./chat-export.js";

// 点击外部判定原语（v-click-outside 指令废弃后，自定义场景的公开迁移入口）
export { isClickOutside } from "./click-outside.js";

// AI 组件共享的耗时 / token 格式化（agent-status-bar / agent-workflow / reasoning / tool-call）
export { formatDuration, formatTokens } from "./format-duration.js";

// 费用格式化（token-counter / ai-usage-panel 共享，币种可配）
export { formatTokenCost, currencySymbol } from "./format-currency.js";
export type { CurrencyCode } from "./format-currency.js";
