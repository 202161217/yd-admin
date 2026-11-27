/**
 * 剔除 XML 1.0 不允许的字符。
 *
 * `XMLSerializer` 只负责转义 `<` `&` `"`，**不过滤非法码点**（实测：控制字符原样
 * 出现在 `serializeToString` 的产物里）。而这些文本来自消费者数据 —— 节点标签、
 * 连线标签、表格单元格都可能带粘贴文本或二进制残留。一旦写进导出的 SVG / SpreadsheetML，
 * 整份文件不再良构：Excel 拒开、浏览器渲染器解析失败，而不是某个元素显示异常。
 *
 * 非法范围（XML 1.0 §2.2 Char）：`\x00`–`\x08`、`\x0B`、`\x0C`、`\x0E`–`\x1F`、
 * `\uFFFE`、`\uFFFF`。`\t` `\n` `\r` 合法，必须保留 —— 单元格多行文本依赖它们。
 *
 * 孤立代理项不在此处处理：它们经 `new Blob([...])` 按 USVString 构造时已被替换为 U+FFFD。
 */
export function stripXmlIllegalChars(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");
}
