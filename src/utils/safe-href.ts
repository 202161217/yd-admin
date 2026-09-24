/**
 * URI 安全校验工具 — 用于安全渲染外部内容（如 LLM 输出的 Markdown）。
 * 在 HTML 生成阶段拦截可编程 URI 载体（javascript: / vbscript: / data:），
 * DOMPurify 等兜底清洗可与之叠加使用。
 */

/** 封禁的可编程 URI 协议前缀 */
export const UNSAFE_URI = /^\s*(?:javascript|vbscript|data):/i;
/** 放行的 base64 位图 data URI（阻止 data:image/svg+xml / data:text/html 等） */
export const SAFE_DATA_IMG = /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i;
/** 链接白名单：http(s) / mailto 绝对地址 */
const SAFE_LINK_ABSOLUTE = /^(?:https?:\/\/|mailto:)/i;
/**
 * 相对地址前缀：同页锚点 / 站内路径。
 * ⚠️ `(?!\/)` 是必需的：`//evil.com` 是**协议相对**的绝对地址（等价 https://evil.com），
 * 若放行就等于给白名单开了个通往任意外部主机的后门。
 */
const SAFE_LINK_RELATIVE = /^(?:#|\/(?!\/))/;

/**
 * 剥离空字节/空白符混淆后的 URI 形态（如 `java\u0000script:` / `java script:`）。
 *
 * 之所以单独导出：判定「协议是否在白名单里」也必须基于这个形态。
 * 直接拿原串判前缀时，`"  https://a.com"` 这类**带前导空白的合法地址**
 * 会匹配不上 `^https?://`，被静默降级成纯文本 —— 没有报错，只是链接消失。
 */
export function normalizeUri(uri: string): string {
  // eslint-disable-next-line no-control-regex -- 故意剥离控制字符/空白符混淆
  return uri.replace(/[\u0000-\u0020]+/g, "").trim();
}

/**
 * 校验 URI 是否安全；不安全时返回空字符串（调用方应丢弃对应属性/链接）。
 * @param href 原始 URI
 * @param allowDataImage 是否放行 base64 位图 data URI（用于 <img>）
 */
export function safeHref(href: string, allowDataImage = false): string {
  const value = normalizeUri(href);
  if (!value) return "";
  if (!UNSAFE_URI.test(value)) return href;
  if (allowDataImage && SAFE_DATA_IMG.test(value)) return href;
  return "";
}

/**
 * 链接场景的统一「校验 + 取值」。
 *
 * 不安全时返回 `""`（调用方据此丢弃 `<a>`），安全时返回可直接绑到 `href` 的串。
 * **判断与取值必须是同一次调用** —— 曾出现「用 A 判断是否安全、却把 B 绑到 href」
 * 的双输入漂移（source-panel），两处输入一旦不同源，任何一处正则疏忽都会变成
 * 可点击的载荷。
 *
 * ⚠️ 返回的是 `safeHref` 的结果，而 `safeHref` 在判定安全时**返回原串**
 * （只把剥离控制字符后的副本用于判定），因此不要指望这里做「规范化」——
 * 它保证的是「不安全 ⇒ 空串」。
 *
 * @param href 原始地址；`undefined` / 空串一律视为不安全
 * @param allowRelative 是否放行 `#锚点` / `/站内路径`（来源列表需要，外部引用不需要）
 */
export function safeLinkHref(href: string | undefined, allowRelative = false): string {
  if (!href) return "";
  const safe = safeHref(href);
  if (!safe) return "";
  // 白名单判定走归一化形态（见 normalizeUri），绑到 href 的仍是原串
  const normalized = normalizeUri(safe);
  if (SAFE_LINK_ABSOLUTE.test(normalized)) return safe;
  if (allowRelative && SAFE_LINK_RELATIVE.test(normalized)) return safe;
  return "";
}
