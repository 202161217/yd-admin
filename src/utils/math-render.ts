import type { TokenizerAndRendererExtension, Tokens } from "marked";
import { escapeHtml } from "./escape-html.js";
import { sanitizeHtml } from "./sanitize-html.js";

/**
 * KaTeX 共享渲染层：marked 数学扩展（仅解析定界符、输出安全占位）+
 * katex 懒加载 + 产物消毒 + 结果缓存。
 * katex 为 optional peerDependency，`math` prop 开启才会动态 import，
 * 默认路径零体积成本（同 mermaid 惯例）。
 */

// ── marked 扩展：解析阶段只产出占位，不调用 katex ──────────────────
// 占位把 tex 原文放进回退 <code> 的 textContent（HTML 解析还原实体），
// 不走 data-* 属性通道——DOMPurify SAFE_FOR_XML 会按值剥除含 `-->` 的
// 属性（tex 里的 `-->`、`\to` 等极易命中，R8 mermaid 教训）。

const RE_BLOCK_DOLLAR = /^ {0,3}\$\$([\s\S]+?)\$\$[ \t]*(?:\n+|$)/;
const RE_BLOCK_BRACKET = /^ {0,3}\\\[([\s\S]+?)\\\][ \t]*(?:\n+|$)/;
const RE_INLINE_PAREN = /^\\\(([\s\S]+?)\\\)/;
const RE_INLINE_DOLLAR = /^\$((?:\\.|[^$\\])+)\$/;

function mathPlaceholder(source: string, display: boolean): string {
  const code = `<code class="yd-md-math-src">${escapeHtml(source)}</code>`;
  return display
    ? `<div class="yd-md-math yd-md-math--display">${code}</div>`
    : `<span class="yd-md-math">${code}</span>`;
}

interface MathTokenFields {
  display: boolean;
}

function readMathFields(token: Tokens.Generic): MathTokenFields {
  return { display: Boolean(token.display) };
}

/** 占位里读回的定界原文剥除 delimiters/raw 尾部，得到纯 tex（水合契约）。 */
export function extractTex(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("$$") || trimmed.startsWith("\\[") || trimmed.startsWith("\\(")) {
    return trimmed.slice(2, -2).trim();
  }
  if (trimmed.startsWith("$")) return trimmed.slice(1, -1).trim();
  return trimmed;
}

function blockExt(
  name: string,
  opener: string,
  re: RegExp,
  display: boolean,
): TokenizerAndRendererExtension {
  return {
    name,
    level: "block",
    start: (src: string) => {
      // 只认行首（≤3 空格缩进）的定界符，避免段落中 `5$$` 之类误断块
      let acc = 0;
      for (const line of src.split("\n")) {
        const indent = line.length - line.trimStart().length;
        if (indent <= 3 && line.slice(indent).startsWith(opener)) return acc + indent;
        acc += line.length + 1;
      }
      return undefined;
    },
    tokenizer: (src: string) => {
      const m = re.exec(src);
      if (!m) return undefined;
      return { type: name, raw: m[0], text: m[1]!.trim(), display };
    },
    renderer: (token: Tokens.Generic) => {
      const { display: d } = readMathFields(token);
      return mathPlaceholder(String(token.raw ?? ""), d);
    },
  };
}

function inlineExt(
  name: string,
  opener: string,
  re: RegExp,
  display: boolean,
): TokenizerAndRendererExtension {
  return {
    name,
    level: "inline",
    start: (src: string) => {
      const i = src.indexOf(opener);
      return i < 0 ? undefined : i;
    },
    tokenizer: (src: string) => {
      const m = re.exec(src);
      if (!m) return undefined;
      const text = m[1]!;
      // 定界符内侧留白不算数学式（`$5 和 $6` 类货币文本不误伤）
      if (/^\s|\s$/.test(text)) return undefined;
      return { type: name, raw: m[0], text, display };
    },
    renderer: (token: Tokens.Generic) => {
      const { display: d } = readMathFields(token);
      return mathPlaceholder(String(token.raw ?? ""), d);
    },
  };
}

/** `math` prop 开启时注册；行内 `$..$`/`\(..\)`，块级 `$$..$$`/`\[..\]`（行首定界符）。 */
export function createMathMarkedExtensions(): TokenizerAndRendererExtension[] {
  return [
    blockExt("blockDisplayMath", "$$", RE_BLOCK_DOLLAR, true),
    blockExt("blockBracketMath", "\\[", RE_BLOCK_BRACKET, true),
    inlineExt("inlineParenMath", "\\(", RE_INLINE_PAREN, false),
    inlineExt("inlineDollarMath", "$", RE_INLINE_DOLLAR, false),
  ];
}

// ── katex 懒加载单例 ────────────────────────────────────────────────
interface KatexApi {
  renderToString: (tex: string, options?: Record<string, unknown>) => string;
}

let katexPromise: Promise<KatexApi> | null = null;

function loadKatex(): Promise<KatexApi> {
  if (!katexPromise) {
    // ⚠️ 样式是**尽力而为**：`import("*.css")` 在纯 Node / SSR 下必然抛
    //    ERR_UNKNOWN_FILE_EXTENSION，若与 katex 并列走 Promise.all，会把
    //    「katex 可用但没有 CSS」误判成「katex 不可用」，公式整块退化为源码。
    //    先各自加载，只让 katex 本体的成败决定结果。
    const cssReady = import("katex/dist/katex.min.css").catch(() => undefined);
    katexPromise = Promise.all([import("katex"), cssReady])
      .then(([mod]) => {
        const api = (mod as { default?: KatexApi }).default ?? mod;
        if (!api || typeof api.renderToString !== "function") {
          throw new Error("katex not available");
        }
        return api;
      })
      .catch((err: unknown) => {
        // 加载失败不留缓存，允许下次重试（如网络恢复后）
        katexPromise = null;
        throw err;
      });
  }
  return katexPromise;
}

// ── katex 产物消毒 ──────────────────────────────────────────────────
// output:'html' 下 katex 只产出 span 树 + 定位用内联 style（部分定界符
// 含 svg）。按 katex 官方 DOMPurify 集成建议维护独立白名单，
// 不放宽组件主 sanitizeHtml 配置。
const KATEX_MATH_TAGS = [
  "math",
  "semantics",
  "mrow",
  "mi",
  "mn",
  "mo",
  "mspace",
  "mtext",
  "mover",
  "munder",
  "munderover",
  "mfrac",
  "msqrt",
  "mroot",
  "mstyle",
  "mpadded",
  "mphantom",
  "mtable",
  "mtr",
  "mtd",
];

export function sanitizeKatexHtml(html: string): string {
  return sanitizeHtml(html, {
    ALLOWED_TAGS: ["span", "svg", "line", "path", "defs", "g", "use", ...KATEX_MATH_TAGS],
    ALLOWED_ATTR: [
      "class",
      "style",
      "aria-hidden",
      "aria-label",
      "role",
      "tabindex",
      "xmlns",
      "mathvariant",
      "display",
      "stretchy",
      "width",
      "height",
      "depth",
      "viewbox",
      "preserveaspectratio",
      "d",
      "x1",
      "x2",
      "y1",
      "y2",
    ],
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ["foreignObject"],
  });
}

/** 渲染 tex 为消毒后的 katex HTML；katex 未安装时 reject，调用方保留占位回退。 */
export async function renderMathHtml(tex: string, displayMode: boolean): Promise<string> {
  const katex = await loadKatex();
  const raw = katex.renderToString(tex, {
    throwOnError: false,
    displayMode,
    output: "html",
  });
  return sanitizeKatexHtml(raw);
}

// ── 结果缓存 + DOM 水合 ─────────────────────────────────────────────
const htmlCache = new Map<string, string>();
const HTML_CACHE_LIMIT = 100;

/** 带缓存渲染（tex+display 模式为 key）；失败不缓存（katex 可能未装，装后应成功）。 */
export async function renderMathHtmlCached(tex: string, displayMode: boolean): Promise<string> {
  const key = `${displayMode ? "D" : "I"}\u0000${tex}`;
  const hit = htmlCache.get(key);
  if (hit !== undefined) return hit;
  const html = await renderMathHtml(tex, displayMode);
  if (htmlCache.size >= HTML_CACHE_LIMIT) htmlCache.clear();
  htmlCache.set(key, html);
  return html;
}

/**
 * 扫描 root 内未水合的 `.yd-md-math` 占位并替换为 katex 渲染结果。
 * 渲染成功前占位保持 `<code>` 原文回退（渐进增强无闪空）；
 * katex 未安装/渲染异常保留回退文本。v-html 重渲染会重建占位节点，
 * 写回已脱离文档的旧节点无副作用，无需令牌作废。
 */
export async function hydrateMathMarks(root: HTMLElement): Promise<void> {
  let guard = 0;
  // katex 首次加载期间可能又提交新占位：循环直到无未水合节点
  for (;;) {
    if (guard++ > 50) return;
    const pending = Array.from(
      root.querySelectorAll<HTMLElement>(".yd-md-math:not([data-yd-math-done])"),
    );
    if (pending.length === 0) return;
    for (const el of pending) {
      el.dataset.ydMathDone = "1";
      const raw = el.querySelector("code")?.textContent ?? "";
      if (!raw.trim()) continue;
      const display = el.classList.contains("yd-md-math--display");
      try {
        const html = await renderMathHtmlCached(extractTex(raw), display);
        el.innerHTML = html;
      } catch {
        // 保留代码回退（katex 未安装）
      }
    }
  }
}
