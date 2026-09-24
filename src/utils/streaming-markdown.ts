/**
 * 流式 Markdown 增量片段修复。
 * 流式输出过程中 markdown 往往是不完整的（未闭合的代码块、行内代码、
 * 链接等），直接渲染会闪跳或显示原始语法。此函数补齐闭合标记，
 * 使中间态渲染平滑。
 *
 * 性能：默认单参数调用等价于对整段文本做一次正则全量处理，已足够快；
 * 若每次 append 都调用 `fixBrokenMarkdown(全部已累计文本)`，会对整段文本重复
 * 扫描，流式场景下整体退化为 O(n²)。为此提供可复用的增量状态
 * （`StreamingMarkdownState` / `createStreamingMarkdownProcessor`），
 * 使连续调用只扫描"新增的那一小段"，累计到冗余计数器上，整体回到 O(n)。
 */

/**
 * 增量处理的累计状态。
 * 记录已扫描过的原始文本进度（游标），并缓存累计后的奇偶/计数信息，
 * 供下一次调用只增量扫描新增的 chunk。
 *
 * 注意：`md` 必须是**同一个流**中不断累积的完整原文，不能是相对增量片段。
 */
export interface StreamingMarkdownState {
  /** 已计入统计的原始文本长度（游标，指向累计 `md` 中已处理到的位置）。 */
  processedLength: number;
  /** 原始文本中 ``` 围栏数量 % 2（1 表示仍存在未闭合的代码块）。 */
  codeFenceParity: number;
  /** 原始文本中反引号总数 % 2（含围栏内部的反引号，与原逻辑的 match(/`/g) 一致）。 */
  inlineTickParity: number;
  /** 原始文本中 '[' 数量减去 '](' 数量的差值（>0 表示链接未闭合）。 */
  linkDiff: number;
  /** 上一 chunk 的末尾最多 2 个字符，用于识别跨 chunk 边界的 ``` / `](` token。 */
  tail: string;
}

function createFreshState(): StreamingMarkdownState {
  return {
    processedLength: 0,
    codeFenceParity: 0,
    inlineTickParity: 0,
    linkDiff: 0,
    tail: "",
  };
}

/**
 * 在边界缓冲 `window`（= 上一 chunk 尾部 2 字符 + 本次新增文本）中，
 * 统计 pattern 的出现次数，但只计入"结束位置在缓冲区尾部之后"（即属于本次新增
 * 或跨边界）的实例。这样避免与上一轮已统计的实例重复计数。
 *
 * 一个实例位于绝对位置 [start, start + pattern.length)。
 * 上一轮已统计的是"完全落在已处理区（绝对 end <= processedLength）"的实例；
 * 折算到 window 坐标系（window 前有 tailLength 个字符），
 * 满足 start + pattern.length > tailLength 的实例就是本次应新增统计的。
 */
function countNewEndings(window: string, pattern: string, tailLength: number): number {
  const wl = window.length;
  const pl = pattern.length;
  let count = 0;
  for (let i = 0; i + pl <= wl; i++) {
    if (i + pl > tailLength && window.startsWith(pattern, i)) {
      count++;
    }
  }
  return count;
}

/**
 * 修复未闭合的 markdown 片段。
 *
 * 两种用法：
 * - `fixBrokenMarkdown(md)`：单参数，等价于对整段 `md` 做一次全量修复（原行为，零副作用）；
 * - `fixBrokenMarkdown(md, state)`：携带增量状态，`md` 为流中不断累积的完整原文，
 *   本次只扫描新增的尾部，并把统计结果写回 `state`，用于流式渲染的 O(n) 优化。
 *
 * 增量缓存为何等价于全量扫描：
 * 原逻辑的判定都只依赖整段文本的"累计统计量"——``` 围栏奇偶、反引号总数奇偶、
 * '[' 与 '](' 之差、以及"最后一行"（后者仅在没有任何闭合同缀需要补齐时才会生效）。
 * 前三条本质是单调的累加计数，因此只要用跨块安全的缓冲窗口维护好累计计数器，
 * 每次只处理新增片段累加即可，最终数值与整段重扫完全相同；最后一行由于只出现在
 * "无任何同缀追加"分支，直接对完整 `md` 判定，也与原逻辑一致。故输出逐字符等价。
 */
export function fixBrokenMarkdown(md: string, state?: StreamingMarkdownState): string {
  const s: StreamingMarkdownState = state ?? createFreshState();

  // 防御：若传入的累计文本比游标还短（调用方异常使用/换了新流），则重置为全量扫描
  if (md.length < s.processedLength) {
    s.processedLength = 0;
    s.codeFenceParity = 0;
    s.inlineTickParity = 0;
    s.linkDiff = 0;
    s.tail = "";
  }

  // 本次新增的尾部（增量部分）；无新增时只重算修复后缀，统计不变
  const newText = md.slice(s.processedLength);
  if (newText.length > 0) {
    // 把上一 chunk 的末尾 2 字符拼进来作为边界缓冲，保证 ``` / `]( 这类
    // 跨 chunk 边界的 token 不被漏计（token 最大长度 3，需要 2 字符缓冲即可）。
    const window = s.tail + newText;
    const tailLength = s.tail.length;

    s.codeFenceParity ^= countNewEndings(window, "```", tailLength) % 2;
    s.inlineTickParity ^= countNewEndings(window, "`", tailLength) % 2;

    const openCount = countNewEndings(window, "[", tailLength);
    const closeCount = countNewEndings(window, "](", tailLength);
    s.linkDiff += openCount - closeCount;

    // 推进游标，并更新尾部缓冲为最新 2 字符
    s.processedLength = md.length;
    s.tail = window.length >= 2 ? window.slice(-2) : window;
  }

  const needsFenceClose = s.codeFenceParity % 2 === 1;
  // 若补围栏会在末尾引入 3 个反引号，需一并计入行内反引号的奇偶性。
  const totalTickParity = (s.inlineTickParity + (needsFenceClose ? 3 : 0)) % 2;
  const needsInlineClose = totalTickParity === 1;
  const needsLinkClose = s.linkDiff > 0;

  let fixed = md;
  if (needsFenceClose) fixed += "\n```";
  if (needsInlineClose) fixed += "`";
  if (needsLinkClose) fixed += "]( )";

  // 引用行修复：仅当没有任何闭合同缀被追加时才可能命中（否则末行已被后缀占据），
  // 故此处仅在此分支处理，与原逻辑对 fixed 整体判定完全等价。
  if (!needsFenceClose && !needsInlineClose && !needsLinkClose) {
    const lines = fixed.split("\n");
    const lastLine = lines[lines.length - 1];
    if (lastLine && /^>\s*$/.test(lastLine) && !md.endsWith("\n")) {
      lines[lines.length - 1] = "";
      fixed = lines.join("\n");
    }
  }

  return fixed;
}

/**
 * 创建一个共享增量状态与包装函数的处理器，适合流式多次 append 场景：
 *
 *   const process = createStreamingMarkdownProcessor();
 *   let raw = "";
 *   raw += token1; process(raw);   // 只扫描 token1
 *   raw += token2; process(raw);   // 只扫描 token2
 *   ...
 *
 * 返回的 `process(md)` 与 `fixBrokenMarkdown(md, state)` 完全等价，
 * 并导出以便在测试中校验"增量结果 === 全量结果"。
 */
export function createStreamingMarkdownProcessor(): (md: string) => string {
  const state = createFreshState();
  return (md: string) => fixBrokenMarkdown(md, state);
}
