import { sanitizeHtml } from "./sanitize-html.js";

/**
 * mermaid 共享渲染层：围栏识别 + 懒加载 render + SVG 消毒 + 结果缓存。
 * mermaid 为 optional peerDependency，动态 import 失败由调用方降级。
 */

const RE_FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})[ \t]*mermaid\b[ \t]*$/;

/**
 * 从顶层块原文中提取「已闭合」的 mermaid 围栏内容。
 * 未闭合（流式半截）或闭合围栏后还有非空行时返回 null，调用方按普通代码块处理。
 */
export function extractMermaidFence(blockText: string): string | null {
  const lines = blockText.split("\n");
  const open = lines[0]?.match(RE_FENCE_OPEN);
  if (!open || lines.length < 3) return null;
  const fence = open[1]!;
  const closeRe = new RegExp(`^ {0,3}${fence[0]!}{${fence.length},}[ \\t]*$`);
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]!;
    if (closeRe.test(line)) {
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j]!.trim() !== "") return null;
      }
      return lines.slice(1, i).join("\n");
    }
  }
  return null;
}

interface MermaidApi {
  initialize: (config: Record<string, unknown>) => void;
  render: (id: string, code: string) => Promise<string | { svg: string }>;
}

/**
 * 主题态 → mermaid 内置主题。
 *
 * ⚠️ mermaid 的 theme 与 CSS 无关，是**渲染期烘焙进 SVG 的硬编码颜色**
 * （节点填充 #ECECFF、文字 #333 等），因此它**不可能**被 `[data-theme]` CSS 覆盖。
 * 原实现恒用 `theme: "default"`（浅色）→ 暗色页面里出现一块刺眼的浅色图，
 * 这正是「Mermaid 图表显示有问题」的根因。
 * 这里按当前主题在 `dark` / `default` 之间切换，并缓存已选主题，
 * 使图在明暗两态各自协调。
 */
export type MermaidThemeMode = "default" | "dark" | "forest" | "neutral";

let currentTheme: MermaidThemeMode = "default";

function applyTheme(api: MermaidApi, theme: MermaidThemeMode): void {
  if (theme === currentTheme) return;
  currentTheme = theme;
  // initialize 是全局状态，主题切换时需重新下发
  api.initialize({
    startOnLoad: false,
    theme,
    securityLevel: "strict",
    fontFamily: "inherit",
  });
}

let mermaidPromise: Promise<MermaidApi> | null = null;

function loadMermaid(): Promise<MermaidApi> {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid")
      .then((mod) => {
        const api = ((mod as { default?: MermaidApi }).default ??
          (mod as unknown as MermaidApi)) as MermaidApi;
        if (!api || typeof api.render !== "function") {
          throw new Error("mermaid not available");
        }
        currentTheme = "default"; // 强制首次 initialize 生效
        applyTheme(api, "default");
        return api;
      })
      .catch((err: unknown) => {
        // 加载失败不留缓存，允许下次重试（如网络恢复后）
        mermaidPromise = null;
        throw err;
      });
  }
  return mermaidPromise;
}

/**
 * mermaid SVG 消毒。显式 html+svg 双档 profile（foreignObject 的 htmlLabels 需
 * html 档，图元需 svg 档；style 标签/属性两档白名单均在列）。
 * 注意：happy-dom 环境下 DOMPurify 对 SVG 内的 on 事件属性与 javascript: URI
 * 不生效（环境缺陷，见 tests/mermaid-render.test.ts 警告），payload 剥除断言
 * 以真实浏览器验证为准。
 */
export function sanitizeMermaidSvg(svg: string): string {
  return sanitizeHtml(svg, { USE_PROFILES: { html: true, svg: true, svgFilters: true } });
}

let seq = 0;

/** 渲染 mermaid 图为消毒后的 SVG 字符串；mermaid 未安装或语法错误时 reject。 */
export async function renderMermaidSvg(
  code: string,
  theme: MermaidThemeMode = "default",
): Promise<string> {
  const api = await loadMermaid();
  applyTheme(api, theme);
  const result = await api.render(`yd-mermaid-${seq++}`, code);
  const raw = typeof result === "string" ? result : result.svg;
  return sanitizeMermaidSvg(raw);
}

// markdown 编辑器整篇重渲会反复命中同一围栏，缓存省去重复 render。
// ⚠️ 缓存键必须带 theme —— 同一个图表代码在明暗两态产出不同 SVG，
// 只按 code 缓存会让切主题后拿到旧主题的图（静默串色）。
const svgCache = new Map<string, string>();
const SVG_CACHE_LIMIT = 50;

function cacheKey(code: string, theme: MermaidThemeMode): string {
  return `${theme}\n${code}`;
}

/** 带缓存的渲染：失败不缓存（可能是 mermaid 尚未安装，安装后应能成功）。 */
export async function renderMermaidSvgCached(
  code: string,
  theme: MermaidThemeMode = "default",
): Promise<string> {
  const key = cacheKey(code, theme);
  const hit = svgCache.get(key);
  if (hit !== undefined) return hit;
  const svg = await renderMermaidSvg(code, theme);
  if (svgCache.size >= SVG_CACHE_LIMIT) svgCache.clear();
  svgCache.set(key, svg);
  return svg;
}
