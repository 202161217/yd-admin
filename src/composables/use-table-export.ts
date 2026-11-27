/**
 * useTableExport — Table data export composable
 *
 * Provides CSV, Excel (SpreadsheetML), and JSON export functionality.
 */

import type { Column } from "../components/data-display/table/types";
import type { TableRow } from "../types";
import { sanitizeFilename } from "../utils/chat-export";
import { stripXmlIllegalChars } from "../utils/strip-xml-illegal";

export interface UseTableExportOptions {
  columns: () => Column[];
  data: () => TableRow[];
  filename: string;
}

/**
 * SpreadsheetML 的 XML 转义。
 *
 * ⚠️ 除了五个字符实体，还必须剔除 **XML 1.0 不允许的字符**：`\x00`–`\x08`、
 *    `\x0B`、`\x0C`、`\x0E`–`\x1F`、`\uFFFE`、`\uFFFF`（`\t` `\n` `\r` 是合法的）。
 *    它们来自消费者的单元格值（粘贴文本、二进制字段），不是构造怪值；一旦写进
 *    XML，整份文件都不再是良构文档 —— Excel 直接拒开，而不是某一格显示错误。
 *
 *    孤立代理项不在此处处理：`new Blob([xml])` 按 USVString 构造，构造时就把
 *    落单的代理项替换为 U+FFFD，产物里不会出现非法字符。
 */
function escapeXml(str: string): string {
  return stripXmlIllegalChars(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function downloadBlob(blob: Blob, filename: string) {
  // SSR / 非安全上下文：无 document 或 createObjectURL 时静默返回，
  // 与 chat-export / artifacts-panel / flow-chart 同一契约。
  if (typeof document === "undefined" || typeof URL === "undefined") return;
  if (typeof URL.createObjectURL !== "function") return;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
  } catch {
    // 无用户手势等场景下程序化点击会被拦截：回收 URL，锚点由 finally 清理
    URL.revokeObjectURL(url);
    return;
  } finally {
    link.remove();
  }
  // ⚠️ 不能立即撤销：部分浏览器会在 click() 的同一任务里中断已开始的下载，
  //    导致 0 字节文件。延后一个宏任务，等浏览器拿到 blob 引用后再回收。
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function toExportString(val: unknown): string {
  if (val == null) return "";
  if (typeof val === "object") {
    // ⚠️ 与 `stringifyCellValue` 同契约：单元格值来自消费者的 `data`，循环引用与
    //    `BigInt` 都会让 `JSON.stringify` 抛 `TypeError` —— 导出是显式用户动作，
    //    抛错等于整个文件导不出来。
    try {
      return JSON.stringify(val);
    } catch {
      // oxlint-disable-next-line typescript/no-base-to-string -- 兜底路径：序列化失败时退回 String()
      return String(val);
    }
  }
  // oxlint-disable-next-line typescript/no-base-to-string -- objects are handled above; oxlint cannot narrow `unknown` through the typeof guard
  return String(val);
}

/**
 * 循环引用安全的 JSON 序列化 replacer。
 *
 * 单元格值来自消费者的 `data`（`unknown`），ORM 行对象自引用是常见形态 ——
 * 裸 `JSON.stringify` 抛 `TypeError`，显式点击「导出 JSON」直接失败、无文件。
 * 用祖先栈而不是 `WeakSet` 判环：同一个对象被**两行共享**是合法 DAG，
 * `WeakSet` 会把它误报成 `[Circular]`。
 */
function circularSafeReplacer(): (this: unknown, key: string, value: unknown) => unknown {
  const ancestors: unknown[] = [];
  return function (this: unknown, _key: string, value: unknown) {
    if (typeof value === "bigint") return value.toString();
    if (typeof value !== "object" || value === null) return value;
    // replacer 的 `this` 是 value 的直接父对象 —— 借此把栈收敛到当前路径
    while (ancestors.length > 0 && ancestors[ancestors.length - 1] !== this) ancestors.pop();
    if (ancestors.includes(value)) return "[Circular]";
    ancestors.push(value);
    return value;
  };
}

function sanitizeCSVCell(val: string): string {
  // OWASP CSV Injection prevention:
  // Prefix dangerous characters with tab to neutralize formula execution
  // in Excel, LibreOffice, Google Sheets, etc.
  if (/^[=+\-@\t\r|&%!]/.test(val)) return `\t${val}`;
  return val;
}

/** CSV 单元格：公式注入中和 + 引号包裹（表头与数据格共用同一口径） */
function formatCSVCell(val: unknown): string {
  const str = sanitizeCSVCell(toExportString(val));
  // ⚠️ 换行符必须一并触发引号包裹（RFC 4180 §2.6）：多行文本（备注、地址、
  //    粘贴的代码块）在单元格里完全合法，不包裹时记录分隔符 `\n` 与字段内的
  //    换行无法区分 —— 导出的行数比表格多，整张表列错位。
  return str.includes(",") || str.includes('"') || /[\r\n]/.test(str)
    ? `"${str.replace(/"/g, '""')}"`
    : str;
}

export interface UseTableExportReturn {
  exportToCSV: (customFilename?: string) => void;
  exportToExcel: (customFilename?: string) => void;
  exportToJSON: (customFilename?: string) => void;
}

export function useTableExport(options: UseTableExportOptions): UseTableExportReturn {
  // ⚠️ `filename` **不在此解构** —— 解构会把「运行期可变」的取值固化成一个 setup 快照，
  //    之后父组件改 `exportFilename` 也只会用到旧名。改在**调用时**读 `options.filename`
  //    （`table.vue` 侧以 getter 传入 → 读到最新值）。
  const { columns, data } = options;

  /**
   * 清洗文件名，清洗后为空则回落 `export`。
   *
   * `sanitizeFilename` 对纯空白 / 纯点号返回空串（契约如此），直接用会拼出 `.csv` ——
   * macOS / Linux 上那是**隐藏文件**，用户点导出后找不到任何产物。
   * `downloadChatExport` 对同一情况有 `|| buildChatExportFilename(format)` 兜底，
   * 这里三个导出入口此前都没有。
   */
  function resolveExportName(customFilename?: string): string {
    return sanitizeFilename(customFilename || options.filename) || "export";
  }

  function exportToCSV(customFilename?: string) {
    const name = resolveExportName(customFilename);
    const cols = columns();
    const rows = data();
    // 表头与数据格同等对待：列标题同样会被 Excel/Sheets 当公式解释
    const headers = cols.map((c) => formatCSVCell(c.title));
    const dataRows = rows.map((row) => cols.map((col) => formatCSVCell(row[col.key])));
    const csvContent = [headers.join(","), ...dataRows.map((r) => r.join(","))].join("\n");
    const bom = "\uFEFF";
    const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
    downloadBlob(blob, `${name}.csv`);
  }

  function exportToExcel(customFilename?: string) {
    const name = resolveExportName(customFilename);
    const cols = columns();
    const rows = data();

    let xml = '<?xml version="1.0" encoding="UTF-8"?>';
    xml += '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"';
    xml += ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">';
    xml += '<Worksheet ss:Name="Sheet1"><Table>';

    xml += "<Row>";
    for (const col of cols) {
      xml += `<Cell><Data ss:Type="String">${escapeXml(col.title)}</Data></Cell>`;
    }
    xml += "</Row>";

    for (const row of rows) {
      xml += "<Row>";
      for (const col of cols) {
        const val = row[col.key];
        const str = toExportString(val);
        // ⚠️ `NaN` / `±Infinity` 不是 xs:double 的合法字面量：按 `Number` 写进去
        //    Excel 会拒开整份文件（或该格显示 `#NUM!`）。这类值只能当文本导出。
        const type = typeof val === "number" && Number.isFinite(val) ? "Number" : "String";
        xml += `<Cell><Data ss:Type="${type}">${escapeXml(str)}</Data></Cell>`;
      }
      xml += "</Row>";
    }

    xml += "</Table></Worksheet></Workbook>";

    const blob = new Blob([xml], { type: "application/vnd.ms-excel" });
    downloadBlob(blob, `${name}.xls`);
  }

  function exportToJSON(customFilename?: string) {
    const name = resolveExportName(customFilename);
    const cols = columns();
    const rows = data();
    const exportData = rows.map((row) => {
      const obj: Record<string, unknown> = {};
      for (const col of cols) {
        obj[col.key] = row[col.key];
      }
      return obj;
    });
    const jsonStr = JSON.stringify(exportData, circularSafeReplacer(), 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    downloadBlob(blob, `${name}.json`);
  }

  return {
    exportToCSV,
    exportToExcel,
    exportToJSON,
  };
}
