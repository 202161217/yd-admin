export type DiffType = "add" | "remove" | "equal";

export interface DiffLine {
  type: DiffType;
  /** 行内容（不含换行符） */
  value: string;
  /** 新内容中的行号（1-based，remove 行为 undefined） */
  newLine?: number;
  /** 旧内容中的行号（1-based，add 行为 undefined） */
  oldLine?: number;
}

/**
 * 基于 LCS 的行级文本对比，供 Artifact 版本对比使用。
 * - 复杂度 O(n*m) 时空；对超长文本（> 2000 行）降级为整段替换，避免卡顿
 * - 纯函数、无 DOM 依赖，可在 SSR / 测试环境直接使用
 */
export function diffLines(oldText: string, newText: string): DiffLine[] {
  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);

  if (oldLines.length > 2000 || newLines.length > 2000) {
    return [
      ...oldLines.map<DiffLine>((value) => ({ type: "remove", value })),
      ...newLines.map<DiffLine>((value) => ({ type: "add", value })),
    ];
  }

  const lcs = computeLcs(oldLines, newLines);
  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let oldNo = 1;
  let newNo = 1;

  for (const common of lcs) {
    while (i < oldLines.length && oldLines[i] !== common) {
      result.push({ type: "remove", value: oldLines[i]!, oldLine: oldNo++ });
      i++;
    }
    while (j < newLines.length && newLines[j] !== common) {
      result.push({ type: "add", value: newLines[j]!, newLine: newNo++ });
      j++;
    }
    result.push({ type: "equal", value: common, oldLine: oldNo++, newLine: newNo++ });
    i++;
    j++;
  }
  while (i < oldLines.length) {
    result.push({ type: "remove", value: oldLines[i]!, oldLine: oldNo++ });
    i++;
  }
  while (j < newLines.length) {
    result.push({ type: "add", value: newLines[j]!, newLine: newNo++ });
    j++;
  }

  return result;
}

/** 对比摘要：新增 / 删除行数 */
export function diffSummary(lines: DiffLine[]): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const line of lines) {
    if (line.type === "add") added++;
    else if (line.type === "remove") removed++;
  }
  return { added, removed };
}

function splitLines(text: string): string[] {
  if (text === "") return [];
  return text.replace(/\r\n/g, "\n").split("\n");
}

/** 最长公共子序列（行数组） */
function computeLcs(a: string[], b: string[]): string[] {
  const n = a.length;
  const m = b.length;
  // dp[i][j] = a[i..] 与 b[j..] 的 LCS 长度
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    Array.from({ length: m + 1 }, () => 0),
  );
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const lcs: string[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lcs.push(a[i]!);
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      i++;
    } else {
      j++;
    }
  }
  return lcs;
}
