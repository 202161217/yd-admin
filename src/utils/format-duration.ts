/**
 * AI 组件共享的耗时/token 格式化。
 *
 * 此前 agent-status-bar / agent-workflow / reasoning / tool-call 各自内联一份，
 * 分档规则彼此漂移（有的到分钟档、有的只到秒档）。收敛为单一实现：
 * - `formatDuration(ms)`：ms / s（一位小数）/ `Xm Ys` 三档；
 *   不需要分钟档的调用方传 `{ minutes: false }`，输出与旧的两档实现逐字符一致。
 * - `formatTokens(n)`：`k` / `M` 两档，单位跟随 `unit`（默认 "tok"）。
 *
 * 单位（ms/s/m、tok）为国际通用记号，暂不做 i18n；改动输出格式前先核对
 * agent-status-bar / agent-workflow / reasoning / tool-call 的现有断言。
 */

export interface FormatDurationOptions {
  /** 是否启用分钟档（≥60s 显示 `Xm Ys`）。默认 true；false 时秒档无上限。 */
  minutes?: boolean;
}

export function formatDuration(ms: number, options: FormatDurationOptions = {}): string {
  const { minutes = true } = options;
  if (ms < 1000) return `${ms}ms`;
  if (minutes && ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (!minutes) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

export function formatTokens(tokens: number, unit = "tok"): string {
  if (tokens < 1000) return `${tokens} ${unit}`;
  if (tokens < 1000000) return `${(tokens / 1000).toFixed(1)}k ${unit}`;
  return `${(tokens / 1000000).toFixed(2)}M ${unit}`;
}
