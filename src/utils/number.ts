/**
 * Number utilities
 */

/** 将数值约束到 [min, max] 区间 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
