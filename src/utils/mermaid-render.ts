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
        api.initialize({ startOnLoad: false, theme: "default", securityLevel: "strict" });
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
export async function renderMermaidSvg(code: string): Promise<string> {
  const api = await loadMermaid();
  const result = await api.render(`yd-mermaid-${seq++}`, code);
  const raw = typeof result === "string" ? result : result.svg;
  return sanitizeMermaidSvg(raw);
}

// markdown 编辑器整篇重渲会反复命中同一围栏，缓存省去重复 render
const svgCache = new Map<string, string>();
const SVG_CACHE_LIMIT = 50;

/** 带缓存的渲染：失败不缓存（可能是 mermaid 尚未安装，安装后应能成功）。 */
export async function renderMermaidSvgCached(code: string): Promise<string> {
  const hit = svgCache.get(code);
  if (hit !== undefined) return hit;
  const svg = await renderMermaidSvg(code);
  if (svgCache.size >= SVG_CACHE_LIMIT) svgCache.clear();
  svgCache.set(code, svg);
  return svg;
}
