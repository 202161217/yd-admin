/**
 * token 数量的**启发式**估算 —— 供 `YdTokenCounter` 在拿不到真实用量时兜底，
 * 也导出给消费方在发请求前预估用量。
 *
 * ⚠️ 这是估算，不是分词。真分词依赖具体模型（BPE 词表 / 合并规则），
 * 本模块只用「字符类别 + 经验比例」，误差在 ±30% 量级。**凡是展示给用户的地方
 * 都必须带「估算」标记**（`YdTokenCounter` 会渲染 `≈`），否则一个看起来精确的
 * 数字会被当成账单依据。
 *
 * 要精确值就接外部分词器（`tokenizer` 钩子），见 `resolveTokenCount()`。
 */

/**
 * 「拉丁系」字符：按每 4 字符 ≈ 1 token 计。
 *
 * 覆盖 ASCII 字母 / 数字 / 空白，以及拉丁扩展、希腊字母、西里尔字母 ——
 * 这些语言的 BPE 合并率与英文同量级（约 3~4 字符/token）。
 */
// eslint-disable-next-line no-misleading-character-class -- 有意按字符块枚举，不使用 \p{}
const LATIN_LIKE_CHAR = /[0-9A-Za-z\s\u00c0-\u024f\u0370-\u03ff\u0400-\u04ff]/u;

/** 拉丁系每多少字符 ≈ 1 token */
export const TOKEN_LATIN_CHARS_PER_TOKEN = 4;

/**
 * 每个「其它」字符 ≈ 1 token。
 *
 * 「其它」= CJK 表意文字 / 假名 / 韩文音节 / 标点 / 符号 / emoji ——
 * 这些字符在主流分词器里基本各自占 1 token 或更多（CJK 约 1/字，
 * 常见 emoji 约 2~3 token）。
 *
 * ⚠️ **已知偏差**：emoji 按 1 计会**低估**（真实 2~3）；CJK 标点按 1 计略**高估**。
 * 两者都在 ±3 倍以内，对「用量提示」这个用途足够；不要用它做计费。
 */
export const TOKEN_OTHER_PER_CHAR = 1;

/**
 * 估算文本的 token 数。
 *
 * 按**码点**迭代（`for...of`），因此代理对（emoji、扩展汉字）只算一个字符 ——
 * 用 `text.length` 会把它们算成两个。
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  let latin = 0;
  let other = 0;
  for (const char of text) {
    if (LATIN_LIKE_CHAR.test(char)) latin++;
    else other++;
  }
  return latin === 0
    ? other * TOKEN_OTHER_PER_CHAR
    : Math.ceil(latin / TOKEN_LATIN_CHARS_PER_TOKEN) + other * TOKEN_OTHER_PER_CHAR;
}

export interface ResolveTokenCountInput {
  /** 已知的真实用量（后端返回的 `usage`）——**最高优先级** */
  count?: number;
  /** 待估算的文本 */
  text?: string;
  /** 外部真分词器；返回该文本的 token 数 */
  tokenizer?: (text: string) => number;
}

export interface ResolvedTokenCount {
  /** 实际要展示 / 参与计算的 token 数 */
  value: number;
  /** `true` = 这个数字来自内置启发式（应当带「估算」标记） */
  estimated: boolean;
}

/**
 * 解析出「实际要用的 token 数」，优先级：
 *
 * 1. `count` —— 后端给的真实用量；
 * 2. `tokenizer(text)` —— 外部真分词器；
 * 3. `estimateTokens(text)` —— 内置启发式（`estimated: true`）。
 *
 * ⚠️ 判定 `count` 用 `typeof count === "number"` 而**不是**真值判断：
 * `count: 0`（本轮一条都没用）是合法输入，用 `if (count)` 会把它当成「没传」
 * 而掉进估算分支 —— 这正是「未传的 Boolean prop 被 Vue 强制转 false」那一类
 * 「合法值被当成缺省」的坑。
 */
export function resolveTokenCount(input: ResolveTokenCountInput): ResolvedTokenCount {
  const { count, text, tokenizer } = input;

  if (typeof count === "number" && Number.isFinite(count)) {
    return { value: Math.max(0, Math.round(count)), estimated: false };
  }

  if (!text) return { value: 0, estimated: false };

  if (tokenizer) {
    try {
      const result = tokenizer(text);
      if (Number.isFinite(result) && result >= 0) {
        return { value: Math.round(result), estimated: false };
      }
    } catch {
      // 外部分词器抛错时**回退到启发式**而不是让渲染崩掉。
      // 注意这不是静默降级：回退后 estimated 仍为 true，界面上会出现「≈」标记。
    }
  }

  return { value: estimateTokens(text), estimated: true };
}
