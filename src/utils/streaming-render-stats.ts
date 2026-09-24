/**
 * 流式渲染性能计数器（R6 闸门）。
 * 块级增量渲染的正确性指标是「每次 append 只重新 parse 尾块」，
 * 用 parse 调用次数即可验证：整场流式（N 个 chunk、B 个块）总调用数
 * 必须 ≤ B + N，而非每个 chunk 全量重 parse（那会是 N×B）。
 * 组件内每次 marked.parse 前调用 record，测试通过 reset/assert 校验。
 */
export const streamingRenderStats = {
  parseCalls: 0,
  /** 累计被 parse 的字符量：区分「尾块增量」与「整篇重 parse」的关键指标 */
  parsedChars: 0,
};

export function recordStreamingParseCall(sourceLength: number): void {
  streamingRenderStats.parseCalls++;
  streamingRenderStats.parsedChars += sourceLength;
}

export function resetStreamingRenderStats(): void {
  streamingRenderStats.parseCalls = 0;
  streamingRenderStats.parsedChars = 0;
}
