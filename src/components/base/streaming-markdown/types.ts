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
}
