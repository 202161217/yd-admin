/**
 * 响应式断点类型
 * - xs: <576px 手机
 * - sm: ≥576px 平板竖屏
 * - md: ≥768px 平板横屏
 * - lg: ≥992px 桌面
 * - xl: ≥1200px 大桌面
 * - xxl: ≥1400px 超大桌面
 */
export type Breakpoint = "xs" | "sm" | "md" | "lg" | "xl" | "xxl";

/**
 * 断点阈值映射（px）
 */
export const BREAKPOINT_VALUES: Record<Breakpoint, number> = {
  xs: 480,
  sm: 576,
  md: 768,
  lg: 992,
  xl: 1200,
  xxl: 1400,
};
