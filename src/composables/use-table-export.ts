/**
 * useTableExport — Table data export composable
 *
 * Provides CSV, Excel (SpreadsheetML), and JSON export functionality.
 */

import type { Column } from "../components/data-display/table/types";
import type { TableRow } from "../types";
import { sanitizeFilename } from "../utils/chat-export";

export interface UseTableExportOptions {
  columns: () => Column[];
  data: () => TableRow[];
  filename: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = filename;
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
  if (typeof val === "object") return JSON.stringify(val);
  // oxlint-disable-next-line typescript/no-base-to-string -- objects are handled above; oxlint cannot narrow `unknown` through the typeof guard
  return String(val);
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
  return str.includes(",") || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str;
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

  function exportToCSV(customFilename?: string) {
    const name = sanitizeFilename(customFilename || options.filename);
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
    const name = sanitizeFilename(customFilename || options.filename);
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
        const type = typeof val === "number" ? "Number" : "String";
        xml += `<Cell><Data ss:Type="${type}">${escapeXml(str)}</Data></Cell>`;
      }
      xml += "</Row>";
    }

    xml += "</Table></Worksheet></Workbook>";

    const blob = new Blob([xml], { type: "application/vnd.ms-excel" });
    downloadBlob(blob, `${name}.xls`);
  }

  function exportToJSON(customFilename?: string) {
    const name = sanitizeFilename(customFilename || options.filename);
    const cols = columns();
    const rows = data();
    const exportData = rows.map((row) => {
      const obj: Record<string, unknown> = {};
      for (const col of cols) {
        obj[col.key] = row[col.key];
      }
      return obj;
    });
    const jsonStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    downloadBlob(blob, `${name}.json`);
  }

  return {
    exportToCSV,
    exportToExcel,
    exportToJSON,
  };
}
