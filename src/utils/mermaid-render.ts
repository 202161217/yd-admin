import { sanitizeHtml } from "./sanitize-html.js";

/**
 * mermaid 共享渲染层：围栏识别 + 懒加载 render + SVG 消毒 + 结果缓存。
 * mermaid 为 optional peerDependency，动态 import 失败由调用方降级。
 */

/**
 * 行尾归一化：`\r\n` 与孤立 `\r` 统一为 `\n`。
 *
 * ⚠️ 为什么需要：块原文按 `\n` 切分后，CRLF 源文本的每行都带一个尾随 `\r`，
 * 若不归一化就会整段流进下游（regex 判定失败 + 正文里混入 `\r`）。实测代价：
 * `content` prop 带 `\r\n` 的用例在 demo 中 `mermaidTotal` 恒为 0 ——
 * 围栏被判「未闭合」退化成普通 `<pre>`，图表根本不出现。
 */
function normalizeEol(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

const RE_FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})[ \t]*mermaid\b[ \t]*$/;

/**
 * 从顶层块原文中提取「已闭合」的 mermaid 围栏内容。
 * 未闭合（流式半截）或闭合围栏后还有非空行时返回 null，调用方按普通代码块处理。
 *
 * ⚠️ 入参先做行尾归一化：CRLF 下每行尾随的 `\r` 会同时破坏
 * ①开栏行结尾（`mermaid\r` 撞 `$`）②闭合围栏行（`` ```\r ``）；
 * 且即便侥幸匹配，`\r` 也会留在正文里流进 mermaid。归一化一次性解决三者。
 */
export function extractMermaidFence(blockText: string): string | null {
  const lines = normalizeEol(blockText).split("\n");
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
 * mermaid SVG 消毒 —— 只放行 SVG 档，不放行 HTML 档。
 *
 * ## 为什么去掉 html 档（2026-09-29 真机核验，审计 #8）
 *
 * 原实现用 `{ html: true, svg: true, svgFilters: true }`，理由是「`htmlLabels:false`
 * 后节点标签走 `<text>`，但**边标签等仍可能产出 foreignObject**」。
 * 真机 CDP 实测（`scripts/audit-foreignobject-impact.mjs`）**这个假设不成立**：
 * 在 `LAYOUT_SAFE_CONFIG` 的 `htmlLabels:false` 下，flowchart（LR/TD，含边标签）/
 * sequence / pie / class / state / er / gantt / journey / mindmap / quadrant / gitgraph
 * **共 12 类图的产物 foreignObject 计数恒为 0，源码里 HTML 元素计数也是 0**。
 * 因此 html 档带来的是**纯攻击面**（可放行 `<iframe>`/`<form>`/`<input>`/
 * `<object>`/`<embed>`/`<table>` 等）而没有任何功能收益。
 *
 * ## 但不能直接改成 svg-only（同轮真机核验，差点踩坑）
 *
 * `scripts/audit-profile-tightening.mjs` 实测：改成 svg-only 后 **8 类图全部产生差异**，
 * 唯一丢失的是 `<svg>` 上的 **`role="graphics-document document"`** —— 这是 mermaid
 * 自己写的 **WAI-ARIA 语义属性**，丢了会把图表从无障碍树里降级。
 * 即 html 档的**唯一实际作用**就是「顺带保住了 role 属性」。
 *
 * ## 正解 = svg 档 + 显式白名单 `role`
 *
 * `scripts/audit-allowlist-role-fix.mjs` 真机核验：`{ svg: true, svgFilters: true }`
 * + `ADD_ATTR: ["role"]` 在 **12 类图**上与现行 html+svg 产物 **ARIA 逐字节等价**、
 * HTML 元素放行数 **0**、6 类 XSS 载荷（on* 事件 / javascript: URI / foreignObject
 * 内 img、iframe、script）全部剥除且零执行。
 *
 * ⚠️ 保留 svgFilters 档：`<feGaussianBlur>` 等滤镜是 svg 档之外的独立白名单，
 * mermaid 的阴影/发光效果依赖它。
 *
 * ⚠️ 注意：happy-dom 环境下 DOMPurify 对 SVG 内的 on 事件属性与 javascript: URI
 * 不生效（环境缺陷，见 tests/mermaid-render.test.ts 警告），payload 剥除断言
 * 以真实浏览器验证为准（本轮结论均由 CDP 真机给出）。
 *
 * ⚠️ 本函数是「字符串 → DOM」通道的唯一入口，`normalizeSvgViewBox` 依赖它
 * 在挂载前完成消毒（见该函数「安全修复」段）。
 */
export function sanitizeMermaidSvg(svg: string): string {
  return sanitizeHtml(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    // mermaid 把 ARIA 语义写在 <svg role="graphics-document document"> 上，
    // svg 档默认不认 `role`（它属 ARIA 而非 SVG 规范）→ 必须显式追加。
    ADD_ATTR: ["role"],
  });
}

/**
 * 呈现参数（可选覆盖默认值）。
 *
 * ⚠️ 为什么必须在 JS 里算，而不是纯 CSS：
 * CSS 只知道容器宽度，**读不到图的比例**。窄高图（`graph TD` 竖排）与宽图（时序图）
 * 需要相反的尺寸策略，且 `width` / `min-width` / `max-height` 单独用都会翻车：
 *   - 只写 `min-width` → 拉宽的同时高度等比暴涨（实测 8 节点图 1956px 高）
 *   - 只写 `max-height` → 收高的同时宽度塌成 96px（等于没改）
 * 唯一正解 = 按 `viewBox` **比例**同时约束宽高，取两者都不越界的缩放比 ——
 * 这需要知道比例，只能在这里算完写进 SVG 属性。
 * 详见 `resolvePresentSize` 与 `stripMermaidInlineMaxWidth`。
 */
export interface DiagramPresentOptions {
  /** 宽度上限（px）。图按比例**放大**到此值为止；本身更宽的图不缩小。 */
  maxWidth?: number;
  /** 高度上限（px）。放大后高度超限则回退为「填满高度、宽度等比收窄」。 */
  maxHeight?: number;
}

/**
 * 窄高图的**保守**放大上限（px）。
 *
 * ⚠️ 这个上限实际**只在高度预算宽裕时才起作用**。
 * 窄高图（`graph TD` 竖排，宽高比 0.28~0.38）真正的约束是**高度**：
 * 实测 viewBox `130.5×342.5` 的图，在 `maxHeight=520` 下无论 `maxWidth`
 * 给 260 / 640 / 802，结果**都是 198×520** —— 宽度上限根本没机会生效。
 * 也就是说：想让它变宽，只能**放宽高度预算**，不能只抬宽度上限。
 * （详见 `resolvePresentSize` 与 `PRESENT_DEFAULTS.maxHeight` 的注释。）
 */
export const NARROW_MAX_WIDTH = 260;

/**
 * 默认呈现上限。
 *
 * ⚠️ `maxHeight` 才是窄高图的**真实约束**，`maxWidth` 对它们形同虚设：
 * 高度上限直接决定等比缩放比，从而决定宽度。2026-09-28 实测（viewBox 130.5×342.5）：
 *
 *   maxHeight=520 → 198×520（利用率 0.25，demo 观感「图挤在左半边」）
 *   maxHeight=600 → 229×600
 *   maxHeight=800 → 305×800
 *
 * 取 **600** 是折中：比 520 宽出约 16%，又不至于让一张流程图独占一屏
 * （600px 接近常见笔记本视口号 900 的 2/3）。**真正看清整体交给「放大」全屏层。**
 */
export const PRESENT_DEFAULTS = { maxWidth: 640, maxHeight: 600 } as const;

/**
 * 比例阈值：宽高比低于此值的图视为「窄高图」，改用更保守的 `NARROW_MAX_WIDTH`。
 * 实测：`graph TD` 竖排 2~4 节点 ≈ 0.28；8 节点 ≈ 0.11；时序图 ≈ 1.75。
 */
export const NARROW_RATIO = 0.6;

/**
 * 计算呈现尺寸。
 *
 * 算法（宽高比恒等于 viewBox 比例 → 永不裁切）：
 *   1. 取宽度上限（窄高图用更保守的 `NARROW_MAX_WIDTH`），得到候选放大比
 *      `scale = maxWidth / vbW`。**允许放大**（scale > 1）—— 这正是修「细竖条」的关键；
 *   2. 若放大后高度超限 → 由高度反推 `scale = maxHeight / vbH`（等比收窄，不裁切）。
 *
 * ⚠️ 不能写 `Math.min(maxWidth / vbW, 1)` —— 那等于**禁止放大**，
 * 108px 宽的窄图会原样输出（实测利用率仍是 0.15，等于没修）。
 *
 * ⚠️⚠️ 对**窄高图**（宽高比 < `NARROW_RATIO`），第 ② 步几乎总是赢，于是
 * **`maxHeight` 才是实际约束**、`maxWidth` 形同虚设。2026-09-28 真机实测
 * （viewBox `130.5×342.5`，容器可用 802px）：`maxWidth` 给 260 / 640 / 802，
 * 输出**全部是 198×520** —— 因为 `520 / 342.5 = 1.518` 才是那个生效的比例。
 * **推论：窄高图想变宽只能抬 `maxHeight`，抬 `maxWidth` 是无效动作。**
 * 而「填满 802px 宽」需要 scale 6.15 → 高度 2105px，显然不可接受 ——
 * 所以这类图的正确解法是**改布局方向**（`graph TD` → `graph LR`），
 * 而不是在尺寸算法里硬凑。
 *
 * 返回 `null` = 尺寸与固有值一致（无需改写），交回 CSS 的响应式兜底。
 */
export function resolvePresentSize(
  vbW: number,
  vbH: number,
  options: DiagramPresentOptions = {},
): { width: number; height: number } | null {
  if (!(vbW > 0) || !(vbH > 0)) return null;
  const narrow = vbW / vbH < NARROW_RATIO;
  const maxWidth = options.maxWidth ?? (narrow ? NARROW_MAX_WIDTH : PRESENT_DEFAULTS.maxWidth);
  const maxHeight = options.maxHeight ?? PRESENT_DEFAULTS.maxHeight;

  // ① 允许放大：目标宽度 = 宽度上限（比上限还宽的原图会在 ② 被等比收回）
  let scale = maxWidth / vbW;
  // ② 高度优先级更高：超限则按高度反推，等比收窄
  if (vbH * scale > maxHeight) scale = maxHeight / vbH;

  const width = Math.round(vbW * scale);
  const height = Math.round(vbH * scale);
  // 尺寸未变 → 无需改写（避免写入无意义的属性、也便于测试断言「无变化」）
  if (width === Math.round(vbW) && height === Math.round(vbH)) return null;
  return { width, height };
}

/** SVG 开标签上的 viewBox → `[宽, 高]`；读不到返回 null。 */
export function readViewBoxSize(svg: string): [number, number] | null {
  const match = svg.match(/<svg\b[^>]*\bviewBox\s*=\s*"([^"]*)"/i);
  if (!match) return null;
  const parts = match[1]!
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  return [parts[2]!, parts[3]!];
}

/** SVG 开标签上的完整 viewBox → `[x, y, w, h]`；读不到或非法返回 null。 */
export function readViewBox(svg: string): [number, number, number, number] | null {
  const match = svg.match(/<svg\b[^>]*\bviewBox\s*=\s*"([^"]*)"/i);
  if (!match) return null;
  const parts = match[1]!
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  return [parts[0]!, parts[1]!, parts[2]!, parts[3]!];
}

export interface SvgContentBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * 纯函数部分：把 SVG 的 `viewBox` 与给定的内容包围盒**取并集**（可测，免 DOM）。
 *
 * ⚠️ 必须是**并集**而非覆盖：`getBBox()` 不含 mermaid 在 `<g>` 外层加的
 * `diagramPadding`，直接覆盖会吃掉 padding；并集则「只扩不收」——
 * 内容小于声明时（时序图 / 饼图）并集=声明 → **no-op**，正常图绝不被改坏。
 * 浮点噪声阈值 0.5px：差异更小时视为无变化，避免无意义改写。
 */
export function expandViewBox(svg: string, box: SvgContentBox): string {
  const declared = readViewBox(svg);
  if (!declared) return svg;
  if (!(box.width > 0) || !(box.height > 0)) return svg;
  const [dx, dy, dw, dh] = declared;
  const x = Math.min(dx, box.x);
  const y = Math.min(dy, box.y);
  const right = Math.max(dx + dw, box.x + box.width);
  const bottom = Math.max(dy + dh, box.y + box.height);
  const w = right - x;
  const h = bottom - y;
  if (
    Math.abs(x - dx) < 0.5 &&
    Math.abs(y - dy) < 0.5 &&
    Math.abs(w - dw) < 0.5 &&
    Math.abs(h - dh) < 0.5
  ) {
    return svg;
  }
  const fmt = (n: number) => (Math.round(n * 100) / 100).toString();
  return svg.replace(
    /(<svg\b[^>]*\bviewBox\s*=\s*")[^"]*(")/i,
    `$1${fmt(x)} ${fmt(y)} ${fmt(w)} ${fmt(h)}$2`,
  );
}

/**
 * ⚠️⚠️ 修正 mermaid 算错的 `viewBox`（v0.4.2，「demo 图表显示不全」的**真正根因**）。
 *
 * 现象：SVG 右（下）侧内容被硬切。真机实测（mermaid 11.17.2，`htmlLabels: false`）：
 *
 *   | 图类型 | 声明 viewBox 右边 | 实际内容右边 | 溢出 |
 *   |--------|------------------|-------------|------|
 *   | `graph LR` 3 节点 | 332 | **421** | 89 |
 *   | `graph TD` 3 节点 | 75.5 | **102** | 26.5 |
 *
 * 即 **mermaid 系统性地把 viewBox 算小了**，与是否有回边、方向均无关。
 * 后果：`resolvePresentSize` 忠实地按这个「小了」的 viewBox 等比缩放，
 * 于是**在任意尺寸下右侧都被切掉**（不是宽度不够，是 viewBox 本身漏了内容）。
 *
 * 修法：把 SVG 挂进一个**隐藏但有尺寸约束**的容器，读 `svg.getBBox()`
 * （SVG 用户坐标系下的真实内容包围盒），交 `expandViewBox` 取并集后写回。
 * 并集语义保证**正常图是 no-op**（见 `expandViewBox` 注释）。
 *
 * ⚠️ 必须在**已挂载**的节点上量：detached 节点 `getBBox()` 返回全 0
 * （与 R6 的 detached 测量失真同源）。`doc` 缺失时（SSR）原样返回，交回原 viewBox。
 *
 * ⚠️⚠️ **本函数内部必须先消毒再进 DOM（2026-09-28 安全修复）**。
 *
 * 原因：这里有个 `innerHTML` → `appendChild(body)` 的通道，**真实浏览器会执行
 * SVG 的 `on*` 事件处理器**。真机 CDP 实证（复刻本函数的 DOM 动作 + 正对照）：
 * `<image onerror>` / `<foreignObject><img onerror>` / `<animate onbegin>`
 * **三类载荷确实被执行**（`<script>` 与 `javascript:` href 被浏览器拦，未命中）。
 *
 * 修复前调用点是 `sanitizeMermaidSvg(normalizeSvgViewBox(raw))` —— **消毒晚于挂载**，
 * 未消毒的 mermaid 原始产出（来源是 LLM 输出，不可信）先进了 `document.body`。
 * `securityLevel:"strict"` 保护的是 mermaid **自己**的产物，保护不了
 * **本函数对 SVG 的二次 DOM 操作**。
 *
 * 修法选择「把安全性收进函数内部」而非「要求调用方记得先消毒」——
 * 与项目既有约定「判断与取值必须同一次调用」（URL 安全）**同源**：
 * 危险的 DOM 动作在哪，消毒就放在哪，不由调用方承担。
 * 消毒两遍无害（DOMPurify 对已消毒串是 no-op），故调用点无需改动。
 *
 * ⚠️ 为什么不能改用 `DOMParser` 彻底避免挂载：`getBBox()` 依赖**真实排版**，
 * detached 文档恒返回 0（满足不了上面的「必须在已挂载节点上量」）。
 * 挂载不可避免，但**挂载的必须是已消毒的 DOM**。
 */
export function normalizeSvgViewBox(svg: string, doc?: Document | null): string {
  const owner = doc ?? (typeof document !== "undefined" ? document : null);
  if (!owner) return svg;
  if (!readViewBox(svg)) return svg;

  const host = owner.createElement("div");
  // ⚠️ 必须「已挂载且自身有尺寸约束」：只挂载但不给尺寸，Chromium 仍按 0 量
  host.setAttribute("aria-hidden", "true");
  host.style.cssText =
    "position:absolute;left:-99999px;top:0;width:2000px;height:2000px;overflow:hidden;pointer-events:none;";
  // ⚠️⚠️ 消毒必须在赋值给 innerHTML **之前**（见上方「安全修复」段）。
  host.innerHTML = sanitizeMermaidSvg(svg);
  owner.body.appendChild(host);
  let box: SvgContentBox | null = null;
  try {
    const el = host.querySelector("svg");
    if (el) {
      const bb = el.getBBox();
      if (Number.isFinite(bb.x) && Number.isFinite(bb.y) && bb.width > 0 && bb.height > 0) {
        box = { x: bb.x, y: bb.y, width: bb.width, height: bb.height };
      }
    }
  } catch {
    box = null;
  } finally {
    host.remove();
  }
  if (!box) return svg;
  return expandViewBox(svg, box);
}

/**
 * 抹掉 mermaid 写在 SVG 根元素上的 `style="max-width: Npx"`。
 *
 * ⚠️⚠️ 这是 v0.4.2 「图形分割太开、看不出整体」的**真正根因**，必须保留此处理。
 *
 * mermaid 无论 `useMaxWidth` 传什么，都会在 SVG 开标签上输出：
 *   `<svg width="100%" viewBox="0 0 108 366" style="max-width: 108px;">`
 * 这个 `max-width` 是 **inline 样式**，优先级高于任何样式表规则 ——
 * 于是组件 CSS 里写的 `width:100%` / `min-width:200px` / `max-width:100%`
 * **全部失效**：SVG 宽度被永久钉死在「固有宽度」（实测 108px），
 * 在 720px 容器里宽度利用率只有 **0.14**，两侧各空约 300px。
 *
 * （真机 dump 佐证：`useMaxWidth:true` / `false` / 不传，三者输出的
 *  `style="max-width: 108px"` 完全一致 —— 该配置项在 11.x 的 flowchart 上不生效。）
 *
 * 只剥 `max-width` 这一条声明，保留 `style` 属性上的其它声明（若有）。
 */
export function stripMermaidInlineMaxWidth(svg: string): string {
  return svg.replace(/<svg\b[^>]*>/i, (tag) =>
    tag
      .replace(/\s*max-width\s*:\s*[^;"]+;?/gi, (decl) => (/;/.test(decl) ? ";" : ""))
      // 剥完只剩空 `style=""` / `style=";"` 时把整个属性删掉（避免留垃圾属性）
      .replace(/\s*style\s*=\s*"\s*;?\s*"/gi, ""),
  );
}

/**
 * 把呈现尺寸写进 SVG 根元素的 `width`/`height` 属性。
 *
 * ⚠️ 依赖 `stripMermaidInlineMaxWidth` 先行 —— 只要 inline `max-width` 还在，
 * 这里写什么都会被限死。
 *
 * 用属性而非 inline style 的原因：
 * ① 属性优先级低于样式表，CSS 的响应式规则（窄容器收进去）仍能生效；
 * ② `YdMarkdown` 走 `v-html` 直出，没有组件实例可挂载，只有字符串通道能覆盖它。
 * 没有 viewBox 或尺寸非法时原样返回，交回 CSS 兜底。
 */
export function applyPresentSize(svg: string, options?: DiagramPresentOptions): string {
  const cleaned = stripMermaidInlineMaxWidth(svg);
  const vs = readViewBoxSize(cleaned);
  if (!vs) return cleaned;
  const size = resolvePresentSize(vs[0], vs[1], options);
  if (!size) return cleaned;
  return cleaned.replace(/<svg\b/i, `<svg width="${size.width}" height="${size.height}"`);
}

let seq = 0;

/** 渲染 mermaid 图为消毒后的 SVG 字符串；mermaid 未安装或语法错误时 reject。 */
export async function renderMermaidSvg(
  code: string,
  theme: MermaidThemeMode = "default",
  options?: DiagramPresentOptions,
): Promise<string> {
  const api = await loadMermaid();
  applyTheme(api, theme);
  const result = await api.render(`yd-mermaid-${seq++}`, code);
  const raw = typeof result === "string" ? result : result.svg;
  // ⚠️ 顺序：先按真实内容修正 viewBox（需活 DOM 量 getBBox），再消毒、再定尺寸。
  // 定尺寸依赖 viewBox，若先定尺寸再修 viewBox 就会按「错的」比例锁死宽度。
  return applyPresentSize(sanitizeMermaidSvg(normalizeSvgViewBox(raw)), options);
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
