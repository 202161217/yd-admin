/**
 * @ 引用（mention / context references）匹配逻辑
 *
 * 与斜杠命令（prompt-command.ts）同构：光标前最近的「单词」以触发前缀
 * （默认 "@"）开头时，认为处于引用输入状态，返回按 key/label 过滤后的候选项。
 *
 * 差异点：引用候选项带 `meta`（供调用方展示类型 / 大小等附加信息），
 * 且选中后由组件替换为已录入的引用 chip，而不是把文本留在输入框里。
 */

export interface PromptContextItem {
  /** 引用标识（不含触发前缀，如 "report.md"） */
  key: string;
  /** 显示名称 */
  label: string;
  /** 可选描述（类型 / 路径等） */
  description?: string;
  /** 可选图标名（YdIcon registry 键） */
  icon?: string;
}

export interface ContextMatch {
  /** 匹配到的候选项 */
  items: PromptContextItem[];
  /** 已输入的查询词（不含触发前缀） */
  query: string;
  /** 前缀在原始文本中的起始位置 */
  start: number;
  /** 前缀结束位置（即光标位置） */
  end: number;
}

function findSegmentStart(value: string, caret: number): number {
  let i = caret - 1;
  while (i >= 0) {
    const ch = value[i];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") break;
    i -= 1;
  }
  return i + 1;
}

/**
 * 匹配 @ 引用
 * @param value 输入框完整文本
 * @param caret 光标位置
 * @param items 引用候选项列表
 * @param trigger 触发前缀（默认 "@"）
 * @param limit 返回数量上限
 * @returns 匹配结果；未处于引用输入状态或无匹配时返回 null
 */
export function matchPromptContext(
  value: string,
  caret: number,
  items: PromptContextItem[],
  trigger = "@",
  limit = 8,
): ContextMatch | null {
  if (!items.length || !value || caret <= 0 || caret > value.length) return null;

  const segmentStart = findSegmentStart(value, caret);
  const segment = value.slice(segmentStart, caret);
  if (!segment.startsWith(trigger)) return null;

  const query = segment.slice(trigger.length).toLowerCase();
  // `key` / `label` 在类型上是必填 string，但 JS 消费者与后端回填的数据常常缺字段；
  // 裸 `.toLowerCase()` 抛 TypeError，整个 @ 候选面板打不开。
  const matches = items
    .filter(
      (item) =>
        String(item.key ?? "")
          .toLowerCase()
          .includes(query) ||
        String(item.label ?? "")
          .toLowerCase()
          .includes(query),
    )
    .slice(0, limit);

  if (!matches.length) return null;
  return { items: matches, query, start: segmentStart, end: caret };
}
