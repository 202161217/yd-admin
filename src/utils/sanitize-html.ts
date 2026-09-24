import DOMPurify from "dompurify";
import type { Config } from "dompurify";

/**
 * SSR 安全的 HTML 消毒封装
 * DOMPurify 依赖浏览器 document，在 Node/VitePress SSR 等无 window 环境下
 * 调用 `DOMPurify.sanitize` 会直接崩溃（默认导出为工厂函数而非实例）。
 *
 * - 浏览器环境：走真实 DOMPurify 消毒。
 * - 无 window 环境：原样返回（SSR 阶段不做消毒，客户端 hydration 后会
 *   重新计算并消毒，避免服务端渲染崩溃）。
 */
export function sanitizeHtml(html: string, config?: Config): string {
  if (typeof window === "undefined") return html;
  return DOMPurify.sanitize(html, config);
}
