/**
 * HTML 转义 — 用于把用户/LLM 提供的文本安全嵌入模板字符串。
 * 在 DOMPurify 清洗之前做一层前置转义，避免原样注入被解析为标签/属性。
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
