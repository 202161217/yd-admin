/**
 * 斜杠命令（slash commands）匹配逻辑
 *
 * 纯函数、无 DOM 依赖，可在 Node / Vitest 中直接测试。
 * 规则：光标前最近的「单词」（行首或空白之后）以触发前缀（默认 "/"）开头时，
 * 认为处于命令输入状态，返回匹配的命令列表。
 */

export interface PromptCommand {
  /** 命令标识（不含触发前缀，如 "summarize"） */
  key: string;
  /** 显示名称 */
  label: string;
  /** 描述 */
  description?: string;
  /** 可选图标名 */
  icon?: string;
}

export interface CommandMatch {
  /** 匹配到的命令 */
  commands: PromptCommand[];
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
 * 匹配斜杠命令
 * @param value 输入框完整文本
 * @param caret 光标位置
 * @param commands 命令列表
 * @param trigger 触发前缀（默认 "/"）
 * @param limit 返回数量上限
 * @returns 匹配结果；未处于命令输入状态时返回 null
 */
export function matchPromptCommands(
  value: string,
  caret: number,
  commands: PromptCommand[],
  trigger = "/",
  limit = 8,
): CommandMatch | null {
  if (!commands.length || !value || caret <= 0 || caret > value.length) return null;

  const segmentStart = findSegmentStart(value, caret);
  const segment = value.slice(segmentStart, caret);
  if (!segment.startsWith(trigger)) return null;

  const query = segment.slice(trigger.length).toLowerCase();
  // `key` / `label` 在类型上是必填 string，但 JS 消费者与后端回填的数据常常缺字段；
  // 裸 `.toLowerCase()` 抛 TypeError，整个斜杠命令面板打不开。
  const matches = commands
    .filter(
      (command) =>
        String(command.key ?? "")
          .toLowerCase()
          .includes(query) ||
        String(command.label ?? "")
          .toLowerCase()
          .includes(query),
    )
    .slice(0, limit);

  if (!matches.length) return null;
  return { commands: matches, query, start: segmentStart, end: caret };
}
