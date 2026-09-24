/**
 * 流式 Markdown 顶层块增量切分（R6 块级增量渲染的地基）。
 *
 * 把「不断累积的完整原文」按顶层块边界切分，返回各块起始偏移。设计约束：
 *
 * - 增量扫描：每次调用只消费新增的**完整行**（以 \n 结尾才算确定）。未完成的
 *   最后一行不消费也不参与判定：行首分类对半行不安全（如 "- " 会被判为普通行，
 *   补全为 "- y" 后实为列表延续），过早提交块起点会与 marked 的块边界分歧。
 * - starts 单调追加：流式文本只增不减，已确定的块起点永不回撤；传入比游标短
 *   的文本视为换流，整体重置。
 * - 判定与 marked 的整篇块词法一致：段落遇 bullet/ATX/围栏打断（惰性续行合并
 *   同块）；列表在空行后仅由 marker/缩进行延续；引用块空行即分离。
 *
 * 尾块（最后一个 start 之后的内容）默认不稳定，由调用方逐 tick 重渲染；
 * `tailClosed=true` 表示尾块在文档末尾处必然完整，可进缓存。
 */

export type BlockKind = "none" | "para" | "heading" | "list" | "quote" | "fence";

export interface StreamingBlockSplitResult {
  /** 各顶层块起始偏移（升序）；含未消费最后一行的待起点，无空块、无重复 */
  starts: number[];
  /** 尾块是否已闭合（文档停在空行后且尾块类型不可跨空行延续） */
  tailClosed: boolean;
}

interface SplitState {
  /** 消费游标：指向最后一个已处理完整行的末尾（含 \n） */
  cursor: number;
  starts: number[];
  /** 当前块类型（最后一个已扫描行所属的块） */
  kind: BlockKind;
  inFence: boolean;
  fenceChar: string;
  fenceLen: number;
  /** 最近一个已扫描完整行是空行（或尚无任何内容行） */
  blankPending: boolean;
}

function createState(): SplitState {
  return {
    cursor: 0,
    starts: [],
    kind: "none",
    inFence: false,
    fenceChar: "",
    fenceLen: 0,
    blankPending: true,
  };
}

const RE_FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
const RE_ATX = /^ {0,3}#{1,6}(\s|$)/;
const RE_BULLET = /^ {0,3}[-*+]\s+\S/;
const RE_ORDERED = /^ {0,3}\d{1,9}[.)]\s+\S/;
const RE_QUOTE = /^ {0,3}>/;
const RE_INDENTED = /^\s+\S/;
const RE_BLANK = /^\s*$/;

/** 完整行的行首类型（"none" 仅用于状态机的当前块类型，不会作为行类型出现） */
type LineKind = Exclude<BlockKind, "none"> | "plain";

/** 行首类型：只依赖行首前缀（仅对完整行判定，半行前缀不安全） */
function lineKind(line: string): LineKind | "blank" {
  if (RE_BLANK.test(line)) return "blank";
  if (RE_FENCE_OPEN.test(line)) return "fence";
  if (RE_ATX.test(line)) return "heading";
  if (RE_BULLET.test(line) || RE_ORDERED.test(line)) return "list";
  if (RE_QUOTE.test(line)) return "quote";
  return "plain";
}

/** 闭合围栏：与起始同字符、长度不小于起始、行内无其他内容 */
function isFenceClosing(line: string, s: SplitState): boolean {
  const m = /^( {0,3})(`+|~+)\s*$/.exec(line);
  if (!m || !m[2]) return false;
  return m[2][0] === s.fenceChar && m[2].length >= s.fenceLen;
}

/** 无空行时，该行是否打断当前块（CommonMark 打断规则的安全子集） */
function interrupts(s: SplitState, line: string, kind: LineKind): boolean {
  switch (s.kind) {
    case "none":
    case "heading": // 标题是叶子块，其后必是新块
      return true;
    case "fence": // 仅闭合行能离开围栏，闭合已在外层处理
      return false;
    case "para":
      // bullet / ATX / 围栏可打断段落；ordered 与 lazy 行（含 ">"）合并同块
      return kind === "heading" || kind === "fence" || (kind === "list" && RE_BULLET.test(line));
    case "list":
    case "quote":
      // lazy 续行规则与段落一致；marker 行并入当前列表、">" 并入当前引用
      if (kind === "heading" || kind === "fence") return true;
      if (kind === "list" && s.kind === "list") return false;
      if (kind === "quote" && s.kind === "quote") return false;
      return kind === "list" && RE_BULLET.test(line);
  }
}

/** 空行之后，该行是否延续当前块（loose list / 多段引用合并；其余块空行即分离） */
function continuesAfterBlank(s: SplitState, line: string, kind: LineKind): boolean {
  if (s.kind === "list") {
    // 列表延续：marker 行、缩进内容行（含 4+ 空格的嵌套内容）；顶格普通段落开新块
    return kind === "list" || RE_INDENTED.test(line);
  }
  if (s.kind === "quote") {
    // marked 把 "> a / 空行 / > b" 视为同一 blockquote 的两段，不可拆
    return kind === "quote";
  }
  return false;
}

function openBlock(s: SplitState, line: string, start: number, kind: LineKind): void {
  if (kind === "fence") {
    const m = RE_FENCE_OPEN.exec(line);
    const marker = m?.[1] ?? "```";
    s.inFence = true;
    s.fenceChar = marker[0] ?? "`";
    s.fenceLen = marker.length;
    s.kind = "fence";
  } else if (kind === "heading") {
    s.kind = "heading";
  } else if (kind === "list") {
    s.kind = "list";
  } else if (kind === "quote") {
    s.kind = "quote";
  } else {
    s.kind = "para";
  }
  s.starts.push(start);
}

/** 处理一个确定的完整行 */
function processLine(s: SplitState, line: string, start: number): void {
  const kind = lineKind(line);

  if (s.inFence) {
    if (isFenceClosing(line, s)) {
      s.inFence = false;
      // 围栏是叶子块：闭合即完整结束，下一行必然另起新块
      s.kind = "none";
    }
    return;
  }

  if (kind === "blank") {
    s.blankPending = true;
    return;
  }

  if (s.kind === "none") {
    openBlock(s, line, start, kind);
  } else if (s.blankPending && !continuesAfterBlank(s, line, kind)) {
    openBlock(s, line, start, kind);
  } else if (!s.blankPending && interrupts(s, line, kind)) {
    openBlock(s, line, start, kind);
  }
  // 其余情况：当前块的延续行（lazy / 列表项 / 引用行），不开新块
  s.blankPending = false;
}

/**
 * 创建有状态的增量切分器。`split(md)` 传入同一累积流的完整原文，
 * 仅扫描新增的完整行；未完成的最后一行留待下次重扫。
 */
export function createStreamingBlockSplitter(): (md: string) => StreamingBlockSplitResult {
  let s = createState();

  return (md: string) => {
    // 防御：文本比游标短视为换流（新回答复用组件），全量重置
    if (md.length < s.cursor) s = createState();

    let pos = s.cursor;
    let nl: number;
    while ((nl = md.indexOf("\n", pos)) >= 0) {
      processLine(s, md.slice(pos, nl), pos);
      pos = nl + 1;
    }
    s.cursor = pos;

    // 叶子块（ATX 标题 / 已闭合围栏）以换行收尾即完整；其余块需空行才分离
    const leafClosed = s.kind === "none" || s.kind === "heading";
    return {
      starts: s.starts,
      tailClosed:
        !s.inFence &&
        s.starts.length > 0 &&
        (leafClosed || (s.blankPending && s.kind !== "list" && s.kind !== "quote")),
    };
  };
}
