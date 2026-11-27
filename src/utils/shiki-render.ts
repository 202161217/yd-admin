import { escapeHtml } from "./escape-html.js";
import { logger } from "./logger.js";
import { sanitizeHtml } from "./sanitize-html.js";
import { safeEncodeURIComponent } from "./safe-encode-uri.js";

/**
 * shiki 可选懒加载适配层（R7d；2026-10 起为代码高亮唯一引擎）。
 * renderer 只产出占位（`.yd-shiki`，内嵌 escaped `<code>` 保底），真正的
 * 高亮 HTML 在 v-html 提交后由 `hydrateShikiBlocks` 异步水合——与 mermaid /
 * KaTeX 同一惯例：shiki 不进默认 chunk、不放宽组件主消毒白名单。
 * YdCodeBlock 不走占位水合，直接以 `renderShikiHtml` 的返回值重渲（ref 驱动）。
 */

// 与 shiki `bundledLanguages` 键一致的语言名；仅收录高频语言控制懒加载体积。
// 每项一个**字面量**动态 import（变量说明符浏览器无法解析裸模块名，R8 教训）。
const languageLoaders: Record<string, () => Promise<unknown>> = {
  javascript: () => import("shiki/langs/javascript.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  jsx: () => import("shiki/langs/jsx.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  bash: () => import("shiki/langs/bash.mjs"),
  shellscript: () => import("shiki/langs/shellscript.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  go: () => import("shiki/langs/go.mjs"),
  rust: () => import("shiki/langs/rust.mjs"),
  c: () => import("shiki/langs/c.mjs"),
  cpp: () => import("shiki/langs/cpp.mjs"),
  "c#": () => import("shiki/langs/csharp.mjs"),
  php: () => import("shiki/langs/php.mjs"),
  ruby: () => import("shiki/langs/ruby.mjs"),
  swift: () => import("shiki/langs/swift.mjs"),
  kotlin: () => import("shiki/langs/kotlin.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
  toml: () => import("shiki/langs/toml.mjs"),
  markdown: () => import("shiki/langs/markdown.mjs"),
  diff: () => import("shiki/langs/diff.mjs"),
  docker: () => import("shiki/langs/docker.mjs"),
  vue: () => import("shiki/langs/vue.mjs"),
  // —— hljs lib/common 对齐（2026-10 引擎切换：覆盖其全部语言）——
  less: () => import("shiki/langs/less.mjs"),
  scss: () => import("shiki/langs/scss.mjs"),
  xml: () => import("shiki/langs/xml.mjs"),
  r: () => import("shiki/langs/r.mjs"),
  perl: () => import("shiki/langs/perl.mjs"),
  lua: () => import("shiki/langs/lua.mjs"),
  makefile: () => import("shiki/langs/makefile.mjs"),
  ini: () => import("shiki/langs/ini.mjs"),
  "objective-c": () => import("shiki/langs/objective-c.mjs"),
  graphql: () => import("shiki/langs/graphql.mjs"),
  powershell: () => import("shiki/langs/powershell.mjs"),
  // —— 高频补充（lib/common 之外）——
  dart: () => import("shiki/langs/dart.mjs"),
  scala: () => import("shiki/langs/scala.mjs"),
  elixir: () => import("shiki/langs/elixir.mjs"),
  erlang: () => import("shiki/langs/erlang.mjs"),
  haskell: () => import("shiki/langs/haskell.mjs"),
  julia: () => import("shiki/langs/julia.mjs"),
  clojure: () => import("shiki/langs/clojure.mjs"),
  fsharp: () => import("shiki/langs/fsharp.mjs"),
  matlab: () => import("shiki/langs/matlab.mjs"),
  http: () => import("shiki/langs/http.mjs"),
  latex: () => import("shiki/langs/latex.mjs"),
};

// fenced block 常见别名 → shiki 语言键
const languageAliases: Record<string, string> = {
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  ts: "typescript",
  py: "python",
  sh: "bash",
  zsh: "bash",
  shell: "shellscript",
  yml: "yaml",
  cs: "c#",
  csx: "c#",
  "c++": "cpp",
  golang: "go",
  rs: "rust",
  text: "text",
  txt: "text",
  plaintext: "text",
  md: "markdown",
  html: "html",
  vue3: "vue",
  dockerfile: "docker",
  jsonc: "json",
  kt: "kotlin",
  kts: "kotlin",
  rb: "ruby",
  objc: "objective-c",
  gql: "graphql",
  ps1: "powershell",
  pwsh: "powershell",
  ps: "powershell",
  tex: "latex",
  svg: "xml",
  plist: "xml",
};

// shiki 内置 `text` 语言无需 grammar 文件（不 tokenize，仅转义分行）
const NO_GRAMMAR_LANGS = new Set(["text"]);

/** fenced 语言标记 → shiki 语言键（含别名归一）；未收录返回 null（保持 escaped 回退） */
export function resolveShikiLang(lang: string | undefined): string | null {
  if (!lang) return null;
  const lower = lang.trim().toLowerCase();
  const alias = languageAliases[lower];
  // 别名目标也必须在 loader 表里：曾出现 `objc -> "objectivec"` 而 loader 键是
  // `objective-c`，解析结果一路进 ensureLanguage 被判加载失败并永久拉黑。
  if (alias) return alias in languageLoaders || NO_GRAMMAR_LANGS.has(alias) ? alias : null;
  return lower in languageLoaders ? lower : null;
}

interface ShikiHighlighter {
  codeToHtml: (code: string, options: Record<string, unknown>) => string;
  loadLanguage: (...langs: unknown[]) => Promise<void>;
}

let highlighterPromise: Promise<ShikiHighlighter> | null = null;
// 未收录/加载失败的语言不再重试加载（语法级失败按次回退，不永久拉黑实例）
const failedLanguages = new Set<string>();
const loadedLanguages = new Set<string>();

async function createHighlighter(): Promise<ShikiHighlighter> {
  const [{ createHighlighterCore }, { createJavaScriptRegexEngine }, light, dark] =
    await Promise.all([
      import("shiki/core"),
      import("shiki/engine/javascript"),
      import("shiki/themes/github-light.mjs"),
      import("shiki/themes/github-dark.mjs"),
    ]);
  // 本地窄接口只声明用到的两个方法；真实签名（CodeToHastOptions 联合类型）
  // 与窄化的 Record 参数天然逆变冲突，可选 peer 场景按惯例整体断言。
  return createHighlighterCore({
    themes: [light, dark],
    langs: [],
    engine: createJavaScriptRegexEngine(),
  }) as unknown as ShikiHighlighter;
}

async function getHighlighter(): Promise<ShikiHighlighter | null> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter().catch((e: unknown) => {
      // 失败清缓存可重试（mermaid/katex 同款）
      highlighterPromise = null;
      throw e;
    });
  }
  try {
    return await highlighterPromise;
  } catch (e) {
    logger.create("shiki-render").error("shiki 加载失败，代码块保持纯文本回退：", e);
    return null;
  }
}

async function ensureLanguage(highlighter: ShikiHighlighter, langKey: string): Promise<boolean> {
  if (loadedLanguages.has(langKey)) return true;
  if (NO_GRAMMAR_LANGS.has(langKey)) return true;
  if (failedLanguages.has(langKey)) return false;
  const loader = languageLoaders[langKey];
  if (!loader) {
    failedLanguages.add(langKey);
    return false;
  }
  try {
    const mod = (await loader()) as { default: unknown };
    await highlighter.loadLanguage(mod.default);
    loadedLanguages.add(langKey);
    return true;
  } catch (e) {
    failedLanguages.add(langKey);
    logger.create("shiki-render").error(`shiki 语言 "${langKey}" 加载失败，回退纯文本：`, e);
    return false;
  }
}

// shiki 产物消毒：独立窄白名单，不并入组件主配置（katex/mermaid 惯例）。
// 双主题模式下产物只用 class + 内联 --shiki-* 变量 style + tabindex。
const SHIKI_ALLOWED_TAGS = ["pre", "code", "span"];
const SHIKI_ALLOWED_ATTR = ["class", "style", "tabindex"];

export function sanitizeShikiHtml(html: string): string {
  return sanitizeHtml(html, {
    ALLOWED_TAGS: SHIKI_ALLOWED_TAGS,
    ALLOWED_ATTR: SHIKI_ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  });
}

// 结果缓存：key = 语言\u0000原文（双主题产物本身与主题无关，主题切换
// 由组件 CSS 按容器 data-theme 驱动），上限 LRU 淘汰（命中续期，满员逐出最久未用项——长会话滚动不再整体清空导致反复重高亮）。
const shikiCache = new Map<string, string>();
const SHIKI_CACHE_LIMIT = 100;

/**
 * 渲染一段代码为 shiki 高亮 HTML（已消毒）。
 * 未收录语言 / 未安装 / 渲染失败返回 null，调用方保持 escaped 回退。
 */
export async function renderShikiHtml(
  code: string,
  lang: string | undefined,
): Promise<string | null> {
  const langKey = resolveShikiLang(lang);
  if (!langKey) return null;
  const cacheKey = `${langKey}\u0000${code}`;
  const hit = shikiCache.get(cacheKey);
  if (hit !== undefined) {
    // LRU：命中即移到队尾（Map 迭代序即插入序），满员时淘汰队首最久未用项
    shikiCache.delete(cacheKey);
    shikiCache.set(cacheKey, hit);
    return hit;
  }
  const highlighter = await getHighlighter();
  if (!highlighter) return null;
  if (!(await ensureLanguage(highlighter, langKey))) return null;
  try {
    const raw = highlighter.codeToHtml(code, {
      lang: langKey,
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: false,
      tabindex: "0",
    });
    const html = sanitizeShikiHtml(raw);
    if (shikiCache.size >= SHIKI_CACHE_LIMIT) {
      const oldest = shikiCache.keys().next().value;
      if (oldest !== undefined) shikiCache.delete(oldest);
    }
    shikiCache.set(cacheKey, html);
    return html;
  } catch (e) {
    logger.create("shiki-render").error(`shiki 渲染 "${langKey}" 失败，回退纯文本：`, e);
    return null;
  }
}

/**
 * 把容器内的 `.yd-shiki` 占位水合为 shiki 高亮块。
 * 契约（R8 SAFE_FOR_XML 教训）：代码原文只从内嵌 `<code>` 的 textContent 读回、
 * 语言从 `data-yd-shiki-lang`（encodeURIComponent 短安全串）读取，不做属性载荷。
 * 幂等靠 `data-yd-shiki-done` 标记；双主题产物与主题无关，主题切换无需重跑。
 */
export async function hydrateShikiBlocks(
  root: HTMLElement,
  options?: { force?: boolean },
): Promise<void> {
  const selector = options?.force ? ".yd-shiki" : ".yd-shiki:not([data-yd-shiki-done])";
  // 先快照再逐个处理：替换内容不影响选择结果，但防止处理中 DOM 变动引发漏/重
  const marks = Array.from(root.querySelectorAll<HTMLElement>(selector));
  // 并发渲染：不同语言的 grammar 加载互不依赖（实测并发 loadLanguage 安全），
  // `ensureLanguage` 的 loadedLanguages 保证同语言只加载一次；串行会让首屏
  // N 个代码块的总耗时变成 O(N)。DOM 写入仍在各任务内同步完成，无需额外串行。
  await Promise.all(
    marks.map(async (el) => {
      el.dataset.ydShikiDone = "1";
      const code = el.querySelector("code");
      const raw = code?.textContent ?? "";
      /**
       * ⚠️ 必须安全解码（第九十二轮）：`decodeURIComponent` 对非法百分号序列
       * （`"%zz"` / 半截 UTF-8 `"%E4"`）抛 `URIError`。属性值由自家
       * `encodeURIComponent` 写出，正常路径不会出现这种串；但读取侧面对的是**DOM 现状**
       * （可能被服务端预渲染的 HTML 或页面上的其它脚本改动），不该假设它一定合法。
       * 而这里在 `Promise.all` 内，一次抛错让**整批**代码块高亮全部失败；两个调用方
       * 又都是 `void hydrateShikiBlocks(...)` 丢弃 promise ⇒ 未处理拒绝 + 控制台报错
       * + 代码块永久停在无高亮占位。解不出来就按「没有语言」处理，走纯文本兜底。
       */
      let lang = "";
      const rawLang = el.dataset.ydShikiLang;
      if (rawLang) {
        try {
          lang = decodeURIComponent(rawLang);
        } catch {
          lang = "";
        }
      }
      const html = await renderShikiHtml(raw, lang);
      if (html === null) return;
      el.innerHTML = html;
      el.classList.add("yd-shiki--done");
    }),
  );
}

/**
 * renderer 侧共用的 shiki 占位输出：escaped `<code>` 保底 + 水合契约属性。
 * `copyBtnHtml` 由调用方传入（各组件 i18n key 不同），与 hljs 通道的 code chrome 保持一致。
 */
export function shikiPlaceholder(text: string, lang: string | undefined, copyBtnHtml = ""): string {
  const safeLang = escapeHtml(lang || "");
  const langLabel = safeLang ? `<span class="hljs-lang">${safeLang}</span>` : "";
  const langAttr = safeEncodeURIComponent(lang || "");
  return (
    `<div class="hljs-pre"><div class="hljs-header">${langLabel}${copyBtnHtml}</div>` +
    `<div class="yd-shiki" data-yd-shiki-lang="${langAttr}">` +
    `<pre><code class="shiki-src">${escapeHtml(text)}</code></pre></div></div>`
  );
}
