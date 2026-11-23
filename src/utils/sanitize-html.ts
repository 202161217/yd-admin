import DOMPurify from "dompurify";
import type { Config } from "dompurify";
import { normalizeUri } from "./safe-href";

/**
 * SSR 安全的 HTML 消毒封装
 * DOMPurify 依赖浏览器 document，在 Node/VitePress SSR 等无 window 环境下
 * 调用 `DOMPurify.sanitize` 会直接崩溃（默认导出为工厂函数而非实例）。
 *
 * - 浏览器环境：走真实 DOMPurify 消毒。
 * - 无 window 环境：无 DOM 可用，无法做任何基于 DOM 的消毒。**原样放行等于
 *   把未消毒 HTML 直接发进浏览器首次解析**（payload 无需等 hydration），
 *   因此这里做最保守的降级：剥除全部标签，只保留纯文本。SSR 产物丢格式
 *   但不丢安全；浏览器端重新渲染时仍走完整消毒路径。
 *
 * ── 为什么还要加一层「DOMPurify 是否真的在工作」的兜底（2026-10-29）──
 *
 * **happy-dom 的 DOMPurify 不执行白名单**（dompurify 3.4.17 + happy-dom 21 实测）：
 *
 * ```
 * sanitize('<script>alert(1)</script>')                → 'alert(1)'                 ← 只脱壳
 * sanitize('<p>safe</p><script>alert(1)</script>')     → 'safe<script>…</script>'   ← 原样保留
 * sanitize('<marquee>x</marquee>')                     → 'x'                        ← 只脱壳
 * sanitize('<p>a</p><marquee>x</marquee>')             → 'a<marquee>x</marquee>'    ← 原样保留
 * sanitize('<h1>x</h1>', {ALLOWED_TAGS:['h1']})        → 'x'                        ← 只脱壳
 * ```
 *
 * 规律：它只把**第一个顶层元素**的标签脱掉，之后完全不按 ALLOWED_TAGS 过滤。
 * 这解释了为什么既有测试里 `sanitize("<h1>x</h1>")` 返回 `"x"`，也解释了
 * `markdown-security.test.ts` 的「script 被剥除」为何一直**偶然**通过
 * （marked 输出里 `<script>` 恰好是第一个元素，被脱壳了）——
 * 任何把它挪到第二个位置的改动都会让该测试翻红，而**代码本身从未变安全**。
 *
 * 所以这不只是「测试局限」：同一份代码在 happy-dom 下跑的还有 Vitepress 预渲染
 * 以及任何以 happy-dom 做 DOM 的宿主。兜底用 `DOMParser` + 显式白名单遍历，
 * 并且**只在探测到 DOMPurify 不工作时才介入** —— 真浏览器路径零额外开销、
 * 返回值与改动前逐字节相同。
 */

/** DOMPurify 是否真的按白名单工作（一次性探测，结果缓存） */
let domPurifyFunctional: boolean | null = null;

function isDomPurifyFunctional(): boolean {
  if (domPurifyFunctional !== null) return domPurifyFunctional;
  try {
    // 探针必须放在**第二个**位置：script 在首位时连坏实现都会把它脱壳掉
    const probe = DOMPurify.sanitize("<p>a</p><script>x</script>", {
      ALLOWED_TAGS: ["p"],
    });
    domPurifyFunctional = !probe.toLowerCase().includes("<script");
  } catch {
    domPurifyFunctional = false;
  }
  return domPurifyFunctional;
}

const UNSAFE_URI = /^\s*(?:javascript|vbscript|data):/i;
const SAFE_DATA_IMG = /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i;

/**
 * DOMPurify 失效时的兜底过滤：按 `config` 剥掉危险标签与属性。
 *
 * 支持三种配置形态（本仓库全部调用点都在其中）：
 * - **白名单** `ALLOWED_TAGS` / `ALLOWED_ATTR` —— 逐个移除不在名单内的项；
 * - **黑名单** `FORBID_TAGS` / `FORBID_ATTR` —— 逐个移除名单内的项
 *   （`modal-factory` 的两处 svg/html 配置走这条）；
 * - **无标签名单**（无配置 / 只有 `USE_PROFILES`、`ADD_ATTR` 等 DOMPurify 专有项）
 *   —— 保留标签结构，但**必须**剥掉脚本类标签与全部 `on*` 事件属性。
 *   不能套用内置黑名单去删 `style` / `link` / `meta`：`mermaid` 的 `USE_PROFILES`
 *   配置下 `<style>` 是合法产物，误删会让图表丢失配色（2026-11-23 实测回归）。
 *
 * ⚠️ 2026-11-23 第二十一轮修复：原实现在「没有白名单」时直接 `return html`，
 *    无配置的 3 个调用点（`flow-node` / `menu-item-content` / `menu`）以及
 *    黑名单形态的 2 个调用点（`modal-factory`）在 DOMPurify 失效的环境下
 *    **原样放行 `<script>` / `<iframe>` / `onerror=`**。happy-dom 下实测
 *    `sanitize('<p>safe</p><script>alert(1)</script>')` 返回原串。
 *    VitePress 预渲染与任何以 happy-dom 为宿主的环境都会命中这条路径。
 *
 * 与 DOMPurify 的两处已知差异：
 * - 白名单外元素是**整体移除**（含子节点），DOMPurify 默认是「保留子节点、去标签」。
 *   本仓库白名单已覆盖全部 markdown 产物标签，走到这里的是 script / marquee / iframe
 *   这类根本不该出现的节点，整体移除更安全。
 * - 额外对 `href` / `src` 做协议检查。本仓库的 URI 安全主要由 `safe-href.ts` 在
 *   **生成阶段**负责（renderer 的 link / image 都过 `safeHref`），这里补第二道。
 */
/**
 * 「无名单」形态下必须剥掉的执行类标签。
 * ⚠️ 刻意**不**含 `style` / `link` / `meta` —— 它们在 `USE_PROFILES` 形态下是
 * mermaid / katex 的合法产物，误删会静默丢失图表配色与公式样式。
 */
const EXECUTABLE_TAGS = new Set([
  "script",
  "iframe",
  "object",
  "embed",
  "form",
  "base",
  "applet",
  "frame",
  "frameset",
]);
/** 无名单时按前缀拦掉全部内联事件处理器（`on*`）—— 比枚举更全，不会漏新事件 */
const EVENT_ATTR_RE = /^on/i;

function filterByConfig(html: string, config?: Config): string {
  if (typeof DOMParser === "undefined") return html;
  const allowedTags = config?.ALLOWED_TAGS;
  const allowedAttrs = config?.ALLOWED_ATTR;
  const forbidTags = config?.FORBID_TAGS;
  const forbidAttrs = config?.FORBID_ATTR;

  const tagSet = allowedTags ? new Set(allowedTags.map((t) => String(t).toLowerCase())) : null;
  const attrSet = allowedAttrs ? new Set(allowedAttrs.map((a) => String(a).toLowerCase())) : null;
  const forbidTagSet = forbidTags ? new Set(forbidTags.map((t) => String(t).toLowerCase())) : null;
  const forbidAttrSet = forbidAttrs
    ? new Set(forbidAttrs.map((a) => String(a).toLowerCase()))
    : null;
  // 没有 FORBID_TAGS 时用执行类集合兜底；白名单形态由 tagSet 独占判定
  const tagFallback = forbidTagSet ?? EXECUTABLE_TAGS;

  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const root = doc.body;
  if (!root) return html;

  for (const el of Array.from(root.querySelectorAll("*"))) {
    const tag = el.tagName.toLowerCase();
    if (tagSet) {
      if (!tagSet.has(tag)) {
        el.remove();
        continue;
      }
    } else if (tagFallback.has(tag)) {
      el.remove();
      continue;
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (attrSet && !attrSet.has(name)) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (forbidAttrSet?.has(name) || (!attrSet && EVENT_ATTR_RE.test(name))) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === "href" || name === "src" || name === "xlink:href") {
        // 判定基于 normalizeUri 形态：否则 `java\tscript:` 这类中缀控制字符
        // 绕过原值前缀匹配（浏览器解析 URL 时会剥掉 tab，载荷照跑）
        const value = normalizeUri(attr.value);
        const isImgSrc = name === "src" && tag === "img";
        if (UNSAFE_URI.test(value) && !(isImgSrc && SAFE_DATA_IMG.test(value))) {
          el.removeAttribute(attr.name);
        }
      }
    }
  }
  return root.innerHTML;
}

/**
 * 无 DOM 环境的保守降级：剥除全部标签（含其内容），只留纯文本。
 * `<script>alert(1)</script>` → `alert(1)` —— 脚本体成了无害文本；
 * 若连正则环境都异常则返回空串，绝不放行原 HTML。
 */
function stripTagsToText(html: string): string {
  try {
    return html.replace(/<[^>]*>/g, "");
  } catch {
    return "";
  }
}

export function sanitizeHtml(html: string, config?: Config): string {
  if (typeof window === "undefined") return stripTagsToText(html);
  const result = DOMPurify.sanitize(html, config);
  // 真浏览器（DOMPurify 正常工作）直接返回，与改动前逐字节相同
  if (isDomPurifyFunctional()) return result;
  return filterByConfig(result, config);
}
