export interface MermaidProps {
  /** mermaid 文本 */
  code: string;
  /** 渲染失败时回退为代码块，默认 true */
  fallback?: boolean;
  /** 是否显示「查看源码」切换 */
  showSourceToggle?: boolean;
  /** 是否显示「放大 / 退出放大」全屏切换，默认 true */
  zoomable?: boolean;
}
