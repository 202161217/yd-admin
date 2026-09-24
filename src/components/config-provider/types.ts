/**
 * Theme type definitions for YdConfigProvider.
 * 主题类型定义（全局主题控制中心的权威来源）。
 *
 * 该文件是 ThemeTokens 的唯一真实来源（single source of truth），供
 * config-provider.vue、use-config.ts、injection-keys.ts 等共享，
 * 避免 .vue 普通脚本块的导出无法被 .ts 模块解析的问题。
 */

/** Theme token configuration for custom theming / 主题令牌配置 */
export interface ThemeTokens {
  /** Primary color / 主色 */
  colorPrimary?: string;
  /** Success color / 成功色 */
  colorSuccess?: string;
  /** Warning color / 警告色 */
  colorWarning?: string;
  /** Error color / 错误色 */
  colorError?: string;
  /** Info color / 信息色 */
  colorInfo?: string;
  /** Background color / 背景色 */
  colorBg?: string;
  /** Border color / 边框色 */
  colorBorder?: string;
  /** Text color / 文本色 */
  colorFg?: string;
  /** Sidebar background / 侧边栏背景 */
  sidebarBg?: string;
  /** Sidebar foreground / 侧边栏前景 */
  sidebarFg?: string;
  /** Sidebar hover background / 侧边栏悬浮背景 */
  sidebarHoverBg?: string;
  /** Sidebar active background / 侧边栏选中背景 */
  sidebarActiveBg?: string;
  /** Sidebar active foreground / 侧边栏选中前景 */
  sidebarActiveFg?: string;
  /** Sidebar active border / 侧边栏选中边框 */
  sidebarActiveBorder?: string;
  /** Sidebar muted foreground / 侧边栏次要文本 */
  sidebarFgMuted?: string;
  /** Header background / 顶栏背景 */
  headerBg?: string;
  /** Header border / 顶栏边框 */
  headerBorder?: string;
  /** Font size / 字号 */
  fontSize?: string | number;
  /** Line height / 行高 */
  lineHeight?: string | number;
  /** Border radius / 圆角 */
  borderRadius?: string | number;
  /** Additional custom CSS variables / 额外自定义 CSS 变量 */
  [key: string]: string | number | undefined;
}
