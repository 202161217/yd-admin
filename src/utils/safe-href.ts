/**
 * URI 安全校验工具 — 用于安全渲染外部内容（如 LLM 输出的 Markdown）。
 * 在 HTML 生成阶段拦截可编程 URI 载体（javascript: / vbscript: / data:），
 * DOMPurify 等兜底清洗可与之叠加使用。
 */

/** 封禁的可编程 URI 协议前缀 */
export const UNSAFE_URI = /^\s*(?:javascript|vbscript|data):/i;
/** 放行的 base64 位图 data URI（阻止 data:image/svg+xml / data:text/html 等） */
export const SAFE_DATA_IMG = /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i;

/**
 * 校验 URI 是否安全；不安全时返回空字符串（调用方应丢弃对应属性/链接）。
 * @param href 原始 URI
 * @param allowDataImage 是否放行 base64 位图 data URI（用于 <img>）
 */
export function safeHref(href: string, allowDataImage = false): string {
  // 剥离空字节/空白符混淆（如 'java\u0000script:' 或 'java script:'）
  // eslint-disable-next-line no-control-regex -- 故意剥离控制字符/空白符混淆
  const value = href.replace(/[\u0000-\u0020]+/g, "").trim();
  if (!value) return "";
  if (!UNSAFE_URI.test(value)) return href;
  if (allowDataImage && SAFE_DATA_IMG.test(value)) return href;
  return "";
}
