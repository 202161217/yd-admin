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

/**
 * 非有限数与负数的统一出口。
 *
 * 两者都会被算成字面量塞进 UI：`formatDuration(NaN)` 会产出 `"NaNm NaNs"`，
 * `formatDuration(Infinity)` 产出 `"Infinitym NaNs"` —— 用户看到的就是这串鬼话。
 * 负耗时同样不该出现（时钟回拨、计时器归零前的抖动），一律按 0 处理。
 */
function normalize(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function formatDuration(ms: number, options: FormatDurationOptions = {}): string {
  const { minutes = true } = options;
  const safe = normalize(ms);
  if (safe < 1000) return `${safe}ms`;
  // ⚠️ 59950~59999 会舍入成 `"60.0s"`，刻度上本不存在（`"1m 0s"` 才是同一时长），
  // 但这是**已被测试锁定的兼容性契约**（tests/format-duration.test.ts:16 断言
  // `formatDuration(59999) === "60.0s"`，理由是与四个组件的旧内联实现逐字符一致）。
  // 改成分档会改变已上线组件的显示，故保留。非分钟档的调用方（tool-call / reasoning）
  // 本来就要无限秒档，一并走这里。
  if (minutes && safe < 60000) return `${(safe / 1000).toFixed(1)}s`;
  if (!minutes) return `${(safe / 1000).toFixed(1)}s`;
  return `${Math.floor(safe / 60000)}m ${Math.floor((safe % 60000) / 1000)}s`;
}

export function formatTokens(tokens: number, unit = "tok"): string {
  // 同上：`formatTokens(NaN)` 曾输出 `"NaNM tok"`
  const safe = normalize(tokens);
  if (safe < 1000) return `${safe} ${unit}`;
  if (safe < 1000000) {
    // ⚠️ 分档条件判在 `toFixed(1)` **之前**：`999950 → "1000.0k"`，而
    // `1000000 → "1.00M"` —— 「1000.0k」是不存在的刻度，与 `1.00M` 同值两写法。
    // 与 `formatDuration` 的 `60.0s` 不同，这里**没有**任何兼容性契约锁定该输出，
    // 故按刻度语义修正：舍入跨档就让给下一档。
    const k = (safe / 1000).toFixed(1);
    if (Number(k) < 1000) return `${k}k ${unit}`;
  }
  // M 档同样要检查：`999999999 → "1000.00M"`，应归到 G 档。
  const m = (safe / 1000000).toFixed(2);
  if (Number(m) < 1000) return `${m}M ${unit}`;
  return `${(safe / 1e9).toFixed(2)}G ${unit}`;
}
