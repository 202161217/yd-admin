/**
 * Markdown 顶层块切分与逐块渲染（P1，编辑管线块级增量的地基）。
 *
 * 为什么需要它：`YdMarkdown` 每次输入都把整篇 `parse` + `sanitize` + `v-html`
 * 重做一遍，DOM 整棵重建。真机实测（40k 字 / 467 块）：单次输入 15.08 ms，
 * 其中 **DOMPurify 消毒占 81%**（12.95 ms），parse 只占 25%，DOM 重建 2.22 ms。
 * 所以「只缓存 parse」的折中拿不回大头，必须缓存 **parse + sanitize 的合并产物**。
 *
 * ── 三条被实测钉死的设计约束 ─────────────────────────────────────────────
 *
 * ① **不复用 `streaming-block-split.ts`**。它的边界规则是 CommonMark 的安全子集
 *    （为流式的「半行不提交」设计），在 24 条对抗语料上 7 条与整篇解析不一致：
 *    html 块跨空行（`<pre>` / `<script>` / `<!-- -->` / `<style>`）、缩进代码块跨空行、
 *    列表内围栏、行内 ref 定义。流式场景偏差是瞬时的（下一 tick 内容补齐即恢复），
 *    编辑场景是**持久**的 —— 用户停在那个状态，预览就一直错。编辑器不能接受。
 *
 * ② **块边界以 marked 自己的 lexer 为权威**。已验证：3000 篇随机文档（含 math 扩展、
 *    自定义 renderer、def/footnote/html/缩进码/嵌套列表/表格/未闭合围栏）上
 *    `tokens.map(t => parser([t])).join("") === parse(md)`，0 处不一致；
 *    lex 成本（40k 字 3.28 ms）就是任何正确切块的地板价。
 *    ⚠️ 但**不能反推 `token.raw` 的偏移量**：marked 会把 `def` 行的 raw 复制进相邻
 *    段落（400 篇随机文档里 4 篇 raw 拼接长度 > 原文）。这里只用 token **序列**。
 *
 * ③ **消毒必须按 HTML 标签平衡分组，不能逐 token**。整篇 sanitize 与逐 token sanitize
 *    不等价：`<div>` / 段落 / `</div>` 三个 token 分开消毒会得到
 *    `<div></div><p>inside</p>`，整篇消毒得到 `<div><p>inside</p></div>`。
 *    19 条对抗语料（html 块 / pre / comment / 嵌套 div / details / script / style /
 *    未闭合围栏 / ref 定义 / 缩进码 / 松散列表 / 多段引用 / 表格 / math）
 *    分组后 19/19 与整篇 sanitize 逐字节一致。
 *
 * ④ **ref 定义要按 token 前置，不能拼原始 markdown**。`def` token 渲染为空串，但
 *    `[foo]` 引用需要它。拼原始 markdown（`defs + "\n\n" + html`）会把 `[foo]: url`
 *    当段落渲染成可见文本；把 `def` **token** 前置进其他分组的 token 列表才正确。
 */

import type { Marked, Token } from "marked";
import type { Config } from "dompurify";
import { sanitizeHtml } from "./sanitize-html.js";
import { recordMarkdownParseCall, recordMarkdownSanitizeCall } from "./markdown-render-stats.js";

/** 一个可独立渲染/缓存的块视图 */
export interface MarkdownBlockView {
  /** Vue key 兼缓存键：`mode \0 type \0 raw \0 组长度 \0 出现序号`（**不进 DOM**） */
  key: string;
  /**
   * 可安全写进 DOM 的短标识（`data-yd-block-key`）。
   *
   * ⚠️ 不能直接用 `key`：`key` 里含块原文，写进属性等于把用户 markdown 泄露到 DOM
   * （实测会让安全测试假红：`![img](data:image/svg+xml;…)` 的原文出现在属性值里，
   * `html.includes("data:image/svg")` 命中，但那是**键**不是渲染产物）。
   * 用 `key` 的 32 位 FNV-1a 哈希即可 —— 它只用于水合时定位块元素，
   * 碰撞概率在单文档内可忽略（碰撞的后果也只是跳过一次水合，不影响安全）。
   */
  domKey: string;
  /** 已消毒的 HTML（可直接 v-html） */
  html: string;
}

export interface BuildMarkdownBlocksOptions {
  /**
   * 高亮/渲染模式位，进入缓存键。
   *
   * 必须覆盖所有影响 renderer 输出的 props（`markdown.vue` 里是
   * `highlight` / `codeBlock` 的组合）。漏一个维度就会串味：
   * 关掉高亮后仍从缓存拿到高亮产物。
   */
  mode: string;
  /** DOMPurify 白名单（由调用方提供，组件差异位如 `data-yd-code-lang` 自行附加） */
  sanitizeConfig?: Config;
  /** 缓存容量上限（LRU，命中续期）。默认 500，与 streaming-markdown 的 blockCache 一致 */
  cacheLimit?: number;
  /** 块数上限；超过则返回空数组，由调用方退回整篇单节点渲染 */
  maxBlocks?: number;
}

/** 跨调用复用的 LRU 缓存（键含 mode 位，多实例/多模式互不污染） */
export type MarkdownBlockCache = Map<string, string>;

export function createMarkdownBlockCache(): MarkdownBlockCache {
  return new Map();
}

/** HTML 里的空元素：不参与标签平衡计算 */
const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const RE_HTML_TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;

/**
 * 一个 html token 的标签平衡变化量。
 *
 * 只用于「这个 html token 是否打开了一个跨 token 的容器」。注释（`<!-- -->`）与
 * 声明（`<!DOCTYPE>`）不匹配 `RE_HTML_TAG`（第二组要求字母开头），天然计 0 ——
 * 正确，因为它们不构成需要闭合的容器。
 */
function tagBalanceDelta(raw: string): number {
  let delta = 0;
  RE_HTML_TAG.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE_HTML_TAG.exec(raw)) !== null) {
    const name = m[2]!.toLowerCase();
    const selfClosing = m[4] === "/";
    if (VOID_TAGS.has(name) || selfClosing) continue;
    delta += m[1] === "/" ? -1 : 1;
  }
  return delta;
}

/**
 * 把 token 序列切成「可独立消毒的组」。
 *
 * 普通 token 各自成组；`html` token 若打开未闭合容器（平衡 > 0），
 * 则把它与后续 token 合并到平衡归零为止。`space` token 不参与渲染（`parser` 返回空串），
 * 直接丢弃；`def` token 单独收集，供所有组前置。
 */
function groupTokens(tokens: Token[]): { groups: Token[][]; defs: Token[] } {
  const groups: Token[][] = [];
  const defs: Token[] = [];
  let current: Token[] = [];
  let balance = 0;

  for (const token of tokens) {
    if (token.type === "space") continue;
    if (token.type === "def") {
      // def 渲染为空串，但它定义的名字要对**所有**块可见（marked 是整篇作用域）
      defs.push(token);
      continue;
    }
    current.push(token);
    if (token.type === "html") balance += tagBalanceDelta(token.raw);
    // balance 可能因多余的闭合标签变成负数（`</div>` 无对应开标签），
    // 用 <= 0 归组，避免它把后面所有内容都吞进同一组
    if (balance <= 0) {
      groups.push(current);
      current = [];
      balance = 0;
    }
  }
  if (current.length > 0) groups.push(current);
  return { groups, defs };
}

/** 从已消毒的块 HTML 里提取标题（TOC 用），避免每次对整篇再跑一遍正则 */
const RE_HEADING = /<h([1-6])\s+id="([^"]*)"[^>]*>([\s\S]*?)<\/h\1>/gi;

export interface MarkdownHeading {
  id: string;
  text: string;
  level: number;
}

export function extractHeadings(html: string): MarkdownHeading[] {
  if (!html.includes("<h")) return [];
  const items: MarkdownHeading[] = [];
  RE_HEADING.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE_HEADING.exec(html)) !== null) {
    items.push({
      level: Number(m[1]),
      id: m[2] ?? "",
      text: (m[3] ?? "").replace(/<[^>]*>/g, ""),
    });
  }
  return items;
}

const DEFAULT_CACHE_LIMIT = 500;
const DEFAULT_MAX_BLOCKS = 2000;

/**
 * 消毒时的包装层标记属性。
 *
 * ⚠️ **happy-dom 的 DOMPurify 会剥掉片段里的第一个顶层元素**
 * （已独立复现：`sanitize("<p>x</p>")` → `"x"`，`sanitize("<div>a</div><div>b</div>")`
 * → 只有第一个 div 被剥）。整篇渲染时这只损失一个节点，肉眼与测试都容易漏；
 * 但块级渲染是**每块**都过一次消毒，于是每个块的块首标签都会消失
 * （`.hljs-pre` / `.yd-shiki` / `.yd-md-code` 全丢，`markdown-codeblock.test.ts`
 * 直接红）。真浏览器没有这个缺陷。
 *
 * 解法：消毒时把块 HTML 包进一个标记 div，再把它剥掉。
 * - happy-dom：标记 div 自己就是「第一个顶层元素」，被剥掉，内容完整；
 * - 真浏览器：标记 div 保留，我们手动剥掉外层。
 * 两种环境得到相同结果，且**不依赖**任何环境探测。
 */
const WRAPPER_ATTR = "data-yd-md-w";

/** 剥掉 `sanitizeBlock` 用的包装层（真浏览器会保留它；happy-dom 已自动剥掉） */
function stripWrapper(html: string): string {
  if (!html.startsWith("<div")) return html;
  const openEnd = html.indexOf(">");
  if (openEnd < 0) return html;
  const openTag = html.slice(0, openEnd + 1);
  if (!openTag.includes(WRAPPER_ATTR)) return html;
  const closeIdx = html.lastIndexOf("</div>");
  if (closeIdx < 0) return html;
  return html.slice(openEnd + 1, closeIdx);
}

/** 32 位 FNV-1a：把块键压成可安全写进 DOM 的短标识（见 `MarkdownBlockView.domKey`） */
function hashKey(key: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    // h *= 16777619，用移位避免 32 位溢出丢精度
    h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
  }
  return h.toString(36);
}

/** 对单个块做消毒（含包装层处理，见 `WRAPPER_ATTR`） */
function sanitizeBlock(html: string, config?: Config): string {
  const wrappedConfig: Config | undefined = config
    ? { ...config, ALLOWED_ATTR: [...(config.ALLOWED_ATTR ?? []), WRAPPER_ATTR] }
    : undefined;
  const wrapped = sanitizeHtml(`<div ${WRAPPER_ATTR}>${html}</div>`, wrappedConfig);
  return stripWrapper(wrapped);
}

/**
 * marked 实例是否具备块级切分所需的能力（`lexer` + `parser`）。
 *
 * 为什么需要这个探测：仓库里有 13 个测试文件用 `vi.mock("marked")` 替身，
 * 替身只实现 `parse()`（整篇正则替换），没有 `lexer` / `parser`。
 * 直接调用会抛 `TypeError`，把这些测试全打红 —— 而它们要验证的并不是块级渲染。
 * 所以能力不足时**退回整篇渲染**（返回 `null`），行为与重构前完全一致；
 * 块级渲染本身的正确性由 `tests/markdown-blocks.test.ts`（真实 marked）
 * 与 `scripts/browser-verify-markdown-blocks.mjs`（真实浏览器）保证。
 */
function canSplitBlocks(marked: Marked): boolean {
  return typeof marked.lexer === "function" && typeof marked.parser === "function";
}

/**
 * 把 markdown 原文渲染成块视图列表。
 *
 * 纯函数（除传入的 LRU 缓存外无副作用），不碰 DOM、不碰 Vue。
 * 每次调用都会**重新 lex 整篇**（3.28 ms / 40k 字，是正确切块的地板价），
 * 但只有内容变化的块会重新 `parser` + `sanitizeHtml`。
 *
 * @param marked 已配置好 renderer / 扩展的 marked 实例
 * @param cache 跨调用复用的缓存（用 `createMarkdownBlockCache()` 创建）
 * @returns 块视图；**块数超 `maxBlocks`、或 marked 实例缺少 `lexer`/`parser`
 *   时返回 `null`**，调用方必须退回整篇单节点渲染。
 *   注意 `[]` 与 `null` 语义不同：`[]` 是「文档确实没有可见块」
 *   （空串 / 纯空白 / 只有 link 定义），`null` 是「切不动，别切」。
 */
export function buildMarkdownBlocks(
  marked: Marked,
  source: string,
  cache: MarkdownBlockCache,
  options: BuildMarkdownBlocksOptions,
): MarkdownBlockView[] | null {
  if (!source) return [];
  if (!canSplitBlocks(marked)) return null;
  const cacheLimit = options.cacheLimit ?? DEFAULT_CACHE_LIMIT;
  const maxBlocks = options.maxBlocks ?? DEFAULT_MAX_BLOCKS;

  const tokens = marked.lexer(source);
  const { groups, defs } = groupTokens(tokens);
  if (groups.length > maxBlocks) return null;

  const views: MarkdownBlockView[] = [];
  // 同文重复块（两段一模一样的文字）需要出现序号区分，否则 Vue key 冲突
  const seen = new Map<string, number>();
  // domKey 是 32 位哈希，理论上会碰撞；文档内加序号后缀兜底（碰撞只影响水合定位）
  const usedDomKeys = new Set<string>();

  for (const group of groups) {
    const head = group[0]!;
    const base = `${options.mode}\u0000${head.type}\u0000${head.raw}\u0000${group.length}`;
    const occurrence = seen.get(base) ?? 0;
    seen.set(base, occurrence + 1);
    const key = `${base}\u0000${occurrence}`;
    let domKey = hashKey(key);
    if (usedDomKeys.has(domKey)) {
      let n = 1;
      while (usedDomKeys.has(`${domKey}-${n}`)) n += 1;
      domKey = `${domKey}-${n}`;
    }
    usedDomKeys.add(domKey);

    const hit = cache.get(key);
    if (hit !== undefined) {
      // LRU 命中续期：移到队尾，满员时逐出真正最久未用的块
      cache.delete(key);
      cache.set(key, hit);
      views.push({ key, domKey, html: hit });
      continue;
    }

    // def 是**整篇作用域**（`[foo]` 可以在定义之前出现），所有组都要前置。
    const renderTokens = defs.length > 0 ? [...defs, ...group] : group;
    const rawHtml = marked.parser(renderTokens);
    recordMarkdownParseCall(head.raw.length);
    recordMarkdownSanitizeCall(rawHtml.length);
    const html = sanitizeBlock(rawHtml, options.sanitizeConfig);

    if (cache.size >= cacheLimit) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(key, html);
    views.push({ key, domKey, html });
  }

  return views;
}
