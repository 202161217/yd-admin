import type { ComponentSize } from "../../../types";

/**
 * YdStreamingMarkdown 属性
 */
export interface Props {
  /** Markdown content */
  content?: string;
  /** Whether streaming is in progress */
  streaming?: boolean;
  /** Cursor character */
  cursor?: string;
  /** Cursor color */
  cursorColor?: string;
  /** Whether to show cursor */
  showCursor?: boolean;
  /** Component size */
  size?: ComponentSize;
  /** Debounce render interval in ms */
  debounceInterval?: number;
  /** Whether content is complete (final render + emit done, cursor hidden) */
  final?: boolean;
  /** Whether to auto-scroll to bottom while streaming */
  autoScroll?: boolean;
  /** Render math with lazy-loaded KaTeX (`$..$`/`\(..\)` inline, `$$..$$`/`\[..\]` block). Off by default. */
  math?: boolean;
  /** Highlight engine: "hljs" (default) or "shiki" (lazy-loaded optional peer, dual-theme CSS-var output). */
  highlighter?: "hljs" | "shiki";
  /**
   * 读屏播报策略：`'polite'`（默认，输出区是 live region）/ `'off'`（不进读屏）。
   *
   * ⚠️ 流式内容不能逐 token 播报。这里靠 `aria-busy`（流式期为 `true`）
   * 让辅助技术在流式结束后整体播报一次，而不是自己写节流定时器。
   */
  live?: "polite" | "off";
}
