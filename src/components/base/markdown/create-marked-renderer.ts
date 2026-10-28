/**
 * Markdown 渲染器工厂（I3 / W4-1）—— markdown.vue 与 streaming-markdown.vue
 * 的共享 renderer 构造。
 *
 * 背景：两组件此前各自内联一份 ~90 行的 marked renderer（listitem / heading /
 * link / image 四个函数逐字相同）+ 一份 DOMPurify 白名单（曾漂移出
 * `data-yd-code-lang` 差异）。本模块把「无分歧的部分」收敛为单源；
 * **唯一实质分歧点**（`code` 围栏的渲染策略）经 `renderCode` 参数注入：
 * - `markdown.vue`：mermaid 围栏占位 → codeBlock 接管 → shiki 占位 → 纯文本四分支，
 *   分支条件实时读 props（既有隐式契约：renderer 读 props 实时值，depsCache
 *   只按声明过的 props 失效）；
 * - `streaming-markdown.vue`：second-pass 高亮闸门（流式期纯文本 / 完成态出占位）。
 *
 * 复制按钮文案以 `copyLabel()` 惰性供给——renderer 在**每次解析时**调用，
 * 保持 t() 的 locale 懒装载语义（缓存了 renderer 实例的语言切换仍能取到新文案；
 * 已解析产物的文案不回溯更新，与收敛前行为一致）。
 *
 * 缓存策略不变：返回的是**新建** Marked 实例，实例级 `depsCache` 仍留在
 * 两个组件内（renderer 分支读 props，跨实例共享会互相污染，见
 * markdown-deps.ts 头注）。
 */
import { escapeHtml } from "../../../utils/escape-html.js";
import { safeHref } from "../../../utils/safe-href.js";
import { createMathMarkedExtensions } from "../../../utils/math-render.js";
import { getImportedModules } from "./markdown-deps.js";

/** 共享 DOMPurify 白名单（单源）。组件差异位（data-yd-code-lang）由消费方自行附加。 */
export const MARKDOWN_DOMPURIFY_CONFIG = {
  ALLOWED_TAGS: [
    "p",
    "br",
    "strong",
    "em",
    "a",
    "code",
    "pre",
    "ul",
    "ol",
    "li",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "blockquote",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "hr",
    "img",
    "dl",
    "dt",
    "dd",
    "sup",
    "sub",
    // renderer 自有输出（代码块壳/复制按钮/任务清单/mermaid foreignObject）：
    // 真实浏览器 DOMPurify 严格按白名单剥标签，缺失会导致 code chrome 全部丢失
    "div",
    "span",
    "button",
    "input",
  ],
  ALLOWED_ATTR: [
    "href",
    "src",
    "alt",
    "title",
    "class",
    "id",
    "rel",
    "target",
    "colspan",
    "rowspan",
    "align",
    "width",
    "height",
    "type",
    "checked",
    "disabled",
    "data-yd-copy",
    // shiki 占位的语言标记（encodeURIComponent 短安全串惯例）
    "data-yd-shiki-lang",
  ],
};

/** 代码围栏渲染上下文：langLabel / copyBtn 已按共享模板拼好 */
export interface CodeRenderContext {
  text: string;
  lang: string | undefined;
  langLabel: string;
  copyBtn: string;
}

export interface CreateMarkedRendererOptions {
  /** 复制按钮文案（惰性供给，见头注） */
  copyLabel: () => string;
  /** code 围栏渲染策略（组件分歧点） */
  renderCode: (ctx: CodeRenderContext) => string;
  /** 是否注册 KaTeX 数学扩展（解析只出占位，水合懒加载） */
  math?: boolean;
}

export async function createMarkedRenderer(
  options: CreateMarkedRendererOptions,
): Promise<import("marked").Marked> {
  const { MarkedClass } = await getImportedModules();
  const markedInstance = new MarkedClass({ gfm: true, breaks: true });
  const renderer = new markedInstance.Renderer();

  renderer.code = ({ text, lang }: { text: string; lang?: string }) => {
    const safeLang = escapeHtml(lang || "");
    const langLabel = safeLang ? `<span class="hljs-lang">${safeLang}</span>` : "";
    // 文案来自 locale 资源（受信），与收敛前一致不转义
    const copyBtn = `<button type="button" class="hljs-copy" data-yd-copy>${options.copyLabel()}</button>`;
    return options.renderCode({ text, lang, langLabel, copyBtn });
  };

  // 任务清单（gfm）
  renderer.listitem = ({
    text,
    task,
    checked,
  }: {
    text: string;
    task?: boolean;
    checked?: boolean;
  }) => {
    if (task) {
      return `<li class="task-list-item"><input type="checkbox" ${checked ? "checked" : ""} disabled /> ${text}</li>`;
    }
    return `<li>${text}</li>`;
  };

  // 标题生成 id（TOC 锚点）；中英文与既有实现逐字符兼容
  renderer.heading = ({ text, depth }: { text: string; depth: number }) => {
    const id = escapeHtml(text)
      .toLowerCase()
      .replace(/<[^>]*>/g, "")
      .replace(/[^\w\u4e00-\u9fff]+/g, "-")
      .replace(/^-|-$/g, "");
    return `<h${depth} id="${id}">${text}</h${depth}>`;
  };

  // 外链 target=_blank + rel=noopener；href 经 safeHref 白名单
  renderer.link = ({
    href,
    title,
    text,
  }: {
    href: string;
    title?: string | null;
    text: string;
  }) => {
    const safe = safeHref(href, false);
    if (!safe) return text;
    const isExternal = safe.startsWith("http://") || safe.startsWith("https://");
    // 属性值转义，防止恶意 href/title 注入额外属性
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
    if (isExternal) {
      return `<a href="${escapeHtml(safe)}"${titleAttr} target="_blank" rel="noopener noreferrer">${text}</a>`;
    }
    return `<a href="${escapeHtml(safe)}"${titleAttr}>${text}</a>`;
  };

  // 图片 src 同样走 safeHref 白名单，阻止 data:image/svg+xml 等 SVG 脚本载荷
  renderer.image = ({
    href,
    title,
    text,
  }: {
    href?: string;
    title?: string | null;
    text?: string;
  }) => {
    const safe = href ? safeHref(href, true) : "";
    const srcAttr = safe ? ` src="${escapeHtml(safe)}"` : "";
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
    const altAttr = text ? ` alt="${escapeHtml(text)}"` : "";
    return `<img${srcAttr}${titleAttr}${altAttr}>`;
  };

  markedInstance.use({ renderer });

  // KaTeX：解析阶段仅产出安全占位，真正渲染在 v-html 提交后异步水合
  //（同 mermaid/shiki 惯例）——katex 不进默认 chunk，也不放宽 DOMPurify 白名单。
  if (options.math) {
    markedInstance.use({ extensions: createMathMarkedExtensions() });
  }

  return markedInstance;
}

/** 代码块壳的共享模板（两组件的纯文本分支 / mermaid 围栏共用） */
export function plainCodeShell(ctx: {
  langLabel: string;
  copyBtn: string;
  codeHtml: string;
}): string {
  return `<div class="hljs-pre"><div class="hljs-header">${ctx.langLabel}${ctx.copyBtn}</div><pre><code class="hljs">${ctx.codeHtml}</code></pre></div>`;
}
