/**
 * markdown 渲染性能计数器（R6 流式 + P2 块级增量的共同闸门）。
 *
 * 两类渲染共用同一套指标，但判据不同：
 *
 * - **流式**（`YdStreamingMarkdown`）：N 个 chunk、B 个块，总 parse 次数必须
 *   ≤ B + N，而非每 chunk 全量重 parse（那会是 N×B）。
 * - **块级增量**（`YdMarkdown` 编辑管线）：一次输入只应重算内容变化的块
 *   （实测基线：40k 字 / 467 块文档单次输入 15.08 ms 全量 → 3.76 ms 块级；
 *   其中消毒占 81%，所以「只缓存 parse」的折中拿不回大头）。
 *
 * `sanitizeCalls` / `sanitizedChars` 单列，是因为消毒是主成本：
 * 只看 parse 次数会漏掉「parse 缓存命中、但每块都重新消毒」这种退化。
 */
export const markdownRenderStats = {
  parseCalls: 0,
  /** 累计被 parse 的字符量：区分「尾块增量」与「整篇重 parse」的关键指标 */
  parsedChars: 0,
  sanitizeCalls: 0,
  sanitizedChars: 0,
};

/** 兼容旧名（streaming-markdown 与既有测试用这个名字） */
export const streamingRenderStats = markdownRenderStats;

export function recordMarkdownParseCall(sourceLength: number): void {
  markdownRenderStats.parseCalls++;
  markdownRenderStats.parsedChars += sourceLength;
}

/** 兼容旧名 */
export const recordStreamingParseCall = recordMarkdownParseCall;

export function recordMarkdownSanitizeCall(sourceLength: number): void {
  markdownRenderStats.sanitizeCalls++;
  markdownRenderStats.sanitizedChars += sourceLength;
}

export function resetMarkdownRenderStats(): void {
  markdownRenderStats.parseCalls = 0;
  markdownRenderStats.parsedChars = 0;
  markdownRenderStats.sanitizeCalls = 0;
  markdownRenderStats.sanitizedChars = 0;
}

/** 兼容旧名 */
export const resetStreamingRenderStats = resetMarkdownRenderStats;
