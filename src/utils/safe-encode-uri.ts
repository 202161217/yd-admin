/**
 * 孤立的 UTF-16 代理项（`"\uD800"` 单独出现）会让 `encodeURIComponent` 抛
 * `URIError: URI malformed`。
 *
 * 这类串不是构造出来的怪值：按字节切分聊天分片、截断的 emoji、损坏的代理对
 * 都会产出它。本库把它送进 `encodeURIComponent` 的位置全都在**渲染期**：
 * - `shikiPlaceholder` / `markdown.vue` 的 `data-yd-shiki-lang`（代码围栏标记）
 * - `prompt-library` 的 tab / tabpanel id（分类名）
 *
 * 修复口径与第九十二轮 `compress.ts` 的 `toLatin1` 一致：**替换为 U+FFFD 而不是抛错**
 * —— 与 `TextEncoder` / 原生 `CompressionStream` 的行为对齐。孤立代理项本身无法
 * 往返（它没有合法的 UTF-8 表示），替换是唯一能保证「不崩、且与另一条路径一致」的选择。
 *
 * ⚠️ 只在**编码给 HTML 属性 / DOM id** 时使用。若字节需要往返还原（如压缩流），
 * 仍应走 `TextEncoder`，不要用本函数。
 */
export function safeEncodeURIComponent(value: string): string {
  // 快速路径：不含代理项的串占绝大多数，正则扫描比逐字符重建便宜
  if (!/[\uD800-\uDFFF]/.test(value)) return encodeURIComponent(value);

  let out = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      // 高代理项：只有紧跟合法低代理项时才保留这一对
      const next = value.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += value[i]! + value[i + 1]!;
        i++;
      } else {
        out += "\uFFFD";
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      // 落单的低代理项
      out += "\uFFFD";
    } else {
      out += value[i]!;
    }
  }
  return encodeURIComponent(out);
}
