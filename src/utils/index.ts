/**
 * Utility functions
 * 工具函数集合
 *
 * 核心工具（cn / generateId / debounce / throttle / deepClone 及其配置常量）
 * 已拆至零依赖叶子模块 `./core.ts`：原先它们直接定义在本 barrel 文件里，
 * 任何 `import { cn } from ".../utils"` 都会把整张 re-export 图
 * （crypto / secure-storage / sanitize-html / chat-export …）连进调用方的
 * 模块闭包，运行时 chunk 与 d.ts 打包随之膨胀。高频调用方应直接从
 * `./core` / `./clipboard` / `./format-duration` 等叶子模块导入；
 * 本 barrel 的公共导出保持不变。
 */

export {
  THROTTLE_DEFAULTS,
  DEBOUNCE_DEFAULTS,
  type ClassValue,
  cn,
  generateId,
  debounce,
  throttle,
  deepClone,
  isEmptyObject,
} from "./core.js";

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
  SecureIndexedDB,
  signData,
  verifyData,
  // Types
  type CryptoAdapter,
  type IndexedDBConfig,
  type KeySource,
  type StorageType,
  type SecureStorageConfig,
  type StoredItem,
  type SignedData,
} from "./secure-storage/index.js";

// 加密适配器（`initSecureStorage({ crypto })` 的自定义实现入口）
export {
  createWebCryptoAdapter,
  createCryptoJsAdapter,
  webCryptoAdapter,
} from "./crypto-adapter.js";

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

// 容错选择器查询（消费者传入裸选择器时使用：非法 CSS 会抛 DOMException 而非返回 null）
export { safeQuerySelector } from "./safe-query-selector.js";

// 容错 URI 编码（孤立 UTF-16 代理项会让 encodeURIComponent 抛 URIError）
export { safeEncodeURIComponent } from "./safe-encode-uri.js";

// 剔除 XML 1.0 非法码点（SVG / SpreadsheetML 导出产物：XMLSerializer 不过滤它们）
export { stripXmlIllegalChars } from "./strip-xml-illegal.js";

// 减少动态偏好 → 滚动行为（写死 behavior:"smooth" 会绕过 CSS 的 scroll-behavior 契约）
export { prefersReducedMotion, scrollBehavior } from "./prefers-reduced-motion.js";

// AI 组件共享的耗时 / token 格式化（agent-status-bar / agent-workflow / reasoning / tool-call）
export { formatDuration, formatTokens } from "./format-duration.js";

// 费用格式化（token-counter / ai-usage-panel 共享，币种可配）
export { formatTokenCost, currencySymbol } from "./format-currency.js";
export type { CurrencyCode } from "./format-currency.js";
