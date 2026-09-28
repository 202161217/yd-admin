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

let currentTheme: MermaidThemeMode | null = null;

/**
 * 图表布局相关的固定配置。
 *
 * ⚠️⚠️ `htmlLabels: false` 是**必须**的，不是可选项。
 *
 * 背景：mermaid 的 `htmlLabels: true`（默认）会把节点文字放进
 * `<foreignObject><div style="display:table-cell">…` 并用
 * `div.getBoundingClientRect()` 量尺寸，再把结果喂给 dagre 布局。
 * 但 mermaid 渲染时会把 SVG 挂进一个**没有 width/height、也没有 viewBox**
 * 的临时容器（`<div id="d{id}">`），此时 Chromium 对该 foreignObject
 * 解析出的是 **SVG 默认视口 2000×2000**，而不是属性上的 `width="32"`。
 * 结果：每个节点的被测尺寸变成 ~2042×2043，dagre 据此排布 →
 * 一个 4 节点 TD 流程图产出 `viewBox="-54 -51 2062 4281"`（本应约 130×342），
 * 节点纵向间距 ~2109、图高 897px，容器被彻底撑爆。
 * 该异常与 theme / fontFamily / useMaxWidth / curve 全部无关（已逐一实测证伪）。
 *
 * 关掉 htmlLabels 后 mermaid 改走 `text.getBBox()`（SVG 文本测量，不经过
 * foreignObject 的默认视口），实测 viewBox 恢复为 `-55 -49.5 130.5 342.5`。
 * 代价：节点标签退化为 SVG `<text>`，失去 HTML 富文本/<br> 换行能力。
 * 对流程图/时序图等的文本标签而言，这个代价可以接受 —— 换回正确布局是硬需求。
 */
export const LAYOUT_SAFE_CONFIG = {
  startOnLoad: false,
  securityLevel: "strict",
  htmlLabels: false,
  fontFamily: "inherit",
} as const;

/**
 * 下发主题 + 布局配置。
 *
 * ⚠️ 判据是 `theme !== currentTheme || !initialized` —— 不能只看 theme！
 * mermaid 的 `initialize` 是**全局单例状态**，只有调用过才会生效；
 * 而 `htmlLabels` 这类布局参数是随 initialize 一起下发的。
 * 若只按 theme 去重（`theme === currentTheme` 直接 return），
 * 首次之外的 render 就再也拿不到 `htmlLabels:false`（实测复现过：
 * viewBox 仍是 2062×4281、但 foreignObject 已被 DOMPurify 的影响消掉），
 * 必须用 `initialized` 标志确保**至少下发一次**。
 */
function applyTheme(api: MermaidApi, theme: MermaidThemeMode): void {
  if (initialized && theme === currentTheme) return;
  currentTheme = theme;
  initialized = true;
  api.initialize({ ...LAYOUT_SAFE_CONFIG, theme });
}

let initialized = false;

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
        currentTheme = null; // 强制首次 initialize 生效
        initialized = false;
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
 * mermaid SVG 消毒。显式 html+svg 双档 profile（图元需 svg 档；`htmlLabels:false`
 * 后节点标签走 `<text>`，但**边标签**等仍可能产出 foreignObject → 保留 html 档；
 * style 标签/属性两档白名单均在列）。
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
