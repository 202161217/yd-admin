/**
 * useTableExport — Table data export composable
 *
 * Provides CSV, Excel (SpreadsheetML), and JSON export functionality.
 */

import type { Column } from "../components/data-display/table/types";
import type { TableRow } from "../types";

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
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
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
    const name = customFilename || options.filename;
    const cols = columns();
    const rows = data();
    const headers = cols.map((c) => c.title);
    const dataRows = rows.map((row) =>
      cols.map((col) => {
        const val = row[col.key];
        const str = sanitizeCSVCell(toExportString(val));
        return str.includes(",") || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str;
      }),
    );
    const csvContent = [headers.join(","), ...dataRows.map((r) => r.join(","))].join("\n");
    const bom = "\uFEFF";
    const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
    downloadBlob(blob, `${name}.csv`);
  }

  function exportToExcel(customFilename?: string) {
    const name = customFilename || options.filename;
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
    const name = customFilename || options.filename;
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
