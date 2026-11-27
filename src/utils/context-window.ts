/**
 * 上下文窗口（context window）的纯函数集合 —— token-counter / knowledge-chip /
 * model-selector 共用。
 *
 * 背景：`ModelMeta.context_length` 此前只有 model-selector 的展示在读，占条数据
 * 全靠调用方手工算百分比。单位（千 token）与告警阈值没有单一来源时，同一份数据
 * 在不同组件里会算出不同档位——而且不会报错，只是颜色悄悄不对。
 * 这里把「单位换算 / 夹紧 / 分档 / 数字格式化」收敛成唯一实现。
 */

/**
 * `context_length` 的单位是**千 token**（`128` 表示 128k），与 OpenAI 兼容 API 一致。
 * ⚠️ 少乘或多乘一次就是 1000 倍误差，且只表现为「占用条画满/画空」。
 */
export const CONTEXT_LENGTH_UNIT = 1000;

/** 占用率告警阈值（百分比，含端点） */
export const CONTEXT_USAGE_WARNING_PERCENT = 75;
/** 占用率危险阈值（百分比，含端点） */
export const CONTEXT_USAGE_DANGER_PERCENT = 90;

export type ContextUsageLevel = "normal" | "warning" | "danger";

/**
 * 把模型 meta 的 `context_length`（千 token）换算成 token 数。
 * 非法值（缺省 / NaN / Infinity / <= 0）一律返回 0，调用方据此判定「窗口未知」。
 */
export function resolveContextWindow(contextLength?: number | null): number {
  if (typeof contextLength !== "number" || !Number.isFinite(contextLength) || contextLength <= 0) {
    return 0;
  }
  return Math.round(contextLength * CONTEXT_LENGTH_UNIT);
}

/** 夹紧到 0~100；非有限值视为 0 */
export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 100) return 100;
  return value;
}

/**
 * 占用百分比（0~100）。
 * 窗口未知（`contextWindow <= 0`）时返回 0 —— 由调用方决定「不渲染占条」，
 * 不要在这里返回 `undefined` 让每个调用方各自判空。
 */
export function contextUsagePercent(usedTokens: number, contextWindow: number): number {
  if (!Number.isFinite(usedTokens) || usedTokens <= 0) return 0;
  if (!Number.isFinite(contextWindow) || contextWindow <= 0) return 0;
  return clampPercent((usedTokens / contextWindow) * 100);
}

/** 占用率分档：用于占条着色，阈值只有这一处 */
export function contextUsageLevel(percent: number): ContextUsageLevel {
  const value = clampPercent(percent);
  if (value >= CONTEXT_USAGE_DANGER_PERCENT) return "danger";
  if (value >= CONTEXT_USAGE_WARNING_PERCENT) return "warning";
  return "normal";
}

/** 去掉 `toFixed(1)` 产生的 `.0`：`2.0k` → `2k`，`1.5M` 保持 */
function trimTrailingZero(value: number): string {
  return value.toFixed(1).replace(/\.0$/, "");
}

/**
 * token 数量的紧凑展示：`999` / `1.2k` / `128k` / `1.5M`。
 * 非有限值与非正数统一为 `"0"`。
 *
 * ⚠️ 分档依据必须是**舍入之后**的值：`999950` 在 k 档舍入成 `"1000.0"`，
 * 若仍按原始值 >= 1000 留在 k 档，就渲染出刻度上不存在的 `"1000k"` ——
 * 与 `"1M"` 同值两写法，跨过 100 万又突然跳回 k 档精度。下限同理：
 * `999.6` 舍入成 `1000` 时应进 k 档而不是显示 `"1000"`。
 * `formatTokens`（utils/format-duration.ts）早已按同一判据修过，这是同族的第二处。
 */
export function formatTokenCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return "0";
  const safe = Math.round(count);
  if (safe < 1_000) return String(safe);
  const k = Number((safe / 1_000).toFixed(1));
  if (k < 1_000) return `${trimTrailingZero(k)}k`;
  const m = Number((safe / 1_000_000).toFixed(1));
  if (m < 1_000) return `${trimTrailingZero(m)}M`;
  return `${trimTrailingZero(safe / 1_000_000_000)}G`;
}
