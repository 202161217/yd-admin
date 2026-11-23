/**
 * Number utilities
 */

/**
 * 将数值约束到 [min, max] 区间。
 *
 * ⚠️ 这是纯数学工具：`Math.min/max` 对 `NaN` 会原样返回 `NaN`。
 * 需要「非有限数也要落回可用值」语义的调用方必须自己决定回落值 ——
 * 因为默认 `min` 可能是 `-Infinity`（`YdInputNumber` 正是如此），
 * 让它在这里回落 `min` 只会把 `"NaN"` 换成更糟的 `"-Infinity"`。
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
