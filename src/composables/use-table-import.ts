import { ref, type Ref } from "vue";
import type { ImportOptions } from "../components/data-display/table/types";
import type { TableRow } from "../types";

export interface UseTableImportReturn {
  importing: Ref<boolean>;
  importProgress: Ref<number>;
  parseCSV: (text: string) => TableRow[];
  parseJSON: (text: string) => TableRow[];
  importFromString: (content: string, type: "csv" | "json") => TableRow[];
  importFromFile: (file: File) => Promise<TableRow[]>;
  pickAndImport: () => Promise<TableRow[]>;
  getAccept: () => string;
}

/** CSV 字段：值 + 是否被引号定界（决定要不要做数字转换与 trim） */
interface CSVField {
  value: string;
  quoted: boolean;
}

/**
 * 按字符切分 CSV（RFC 4180 语义）：
 * - 引号内的逗号、换行、双写引号都是数据，不是分隔符；
 * - 未加引号的字段 trim；加引号的字段保留原始内容。
 */
function splitCSVRecords(text: string): CSVField[][] {
  // Excel 导出的文件常带 BOM，直接进表头会得到一个带不可见前缀的列名
  const src = text.replace(/^\uFEFF/, "");
  const records: CSVField[][] = [];
  let fields: CSVField[] = [];
  let current = "";
  let quoted = false; // 当前字段是否出现过引号定界
  let inQuotes = false; // 当前是否处于引号内部

  const pushField = () => {
    fields.push(
      quoted ? { value: current, quoted: true } : { value: current.trim(), quoted: false },
    );
    current = "";
    quoted = false;
  };
  const pushRecord = () => {
    pushField();
    records.push(fields);
    fields = [];
  };

  for (let i = 0; i < src.length; i++) {
    const char = src[i]!;
    if (inQuotes) {
      if (char === '"') {
        if (src[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else if (char === "\r") {
        if (src[i + 1] === "\n") i++;
        current += "\n";
      } else {
        current += char;
      }
      continue;
    }
    if (char === '"' && current === "") {
      // ⚠️ 只在一个字段的**开头**识别引号段。值中间的裸引号（`5" screen`、
      //    英寸标注、代码片段）若被当成段开头，会进入引号态吞掉后续所有
      //    逗号与换行 —— 实测 `alice,5" screen\nbob,ok` 解析成 **1 行**，
      //    `note` 变成 `5 screen\nbob,ok`，第二行数据整体消失且无报错。
      //    与 `use-table-clipboard` 的 `parseClipboardGrid` 同口径。
      inQuotes = true;
      quoted = true;
    } else if (char === ",") {
      pushField();
    } else if (char === "\n") {
      pushRecord();
    } else if (char === "\r") {
      if (src[i + 1] === "\n") i++;
      pushRecord();
    } else {
      current += char;
    }
  }
  // 收尾：最后一条记录（无终止换行）
  if (current !== "" || quoted || fields.length > 0) pushRecord();
  return records;
}

/** 仅当字符串是数字的规范书写时才转数字（"007"→7 这类信息丢失不做） */
function toNumericIfCanonical(value: string): string | number {
  if (value === "") return value;
  const num = Number(value);
  if (!Number.isNaN(num) && String(num) === value) return num;
  return value;
}

export function useTableImport(
  importOptions: Ref<ImportOptions | undefined>,
  options?: { onImported?: (data: TableRow[]) => void },
): UseTableImportReturn {
  /** Import state */
  const importing = ref(false);
  const importProgress = ref(0);

  /** Default accept types */
  const defaultAccept = ".csv,.json";

  /** Get accept types from config */
  function getAccept(): string {
    return importOptions.value?.accept || defaultAccept;
  }

  /** Parse CSV string into array of objects */
  function parseCSV(text: string): TableRow[] {
    const records = splitCSVRecords(text);
    if (records.length === 0) return [];

    // Parse header
    const headers = records[0]!.map((f) => f.value);

    // Parse data rows
    const result: TableRow[] = [];
    for (let i = 1; i < records.length; i++) {
      const record = records[i]!;
      // 空行（trailing newline 的产物 / 文件中间的空行）不入表
      if (record.length === 1 && record[0]!.value === "" && !record[0]!.quoted) continue;
      const row: TableRow = {};
      for (let j = 0; j < headers.length; j++) {
        const field = record[j];
        if (!field) {
          row[headers[j]!] = "";
          continue;
        }
        // 引号定界过的字段按字符串原样保留（"007" 不该变成 7）
        row[headers[j]!] = field.quoted ? field.value : toNumericIfCanonical(field.value);
      }
      result.push(row);
    }
    return result;
  }

  /** Parse JSON string into array of objects */
  function parseJSON(text: string): TableRow[] {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => {
        if (typeof item === "object" && item !== null) {
          return item as TableRow;
        }
        return { value: item };
      });
    }
    // Single object → wrap in array
    if (typeof parsed === "object" && parsed !== null) {
      return [parsed as TableRow];
    }
    return [{ value: parsed }];
  }

  /** Import from string content */
  function importFromString(content: string, type: "csv" | "json"): TableRow[] {
    importing.value = true;
    importProgress.value = 0;

    try {
      let data: TableRow[];

      if (type === "csv") {
        data = parseCSV(content);
      } else {
        data = parseJSON(content);
      }

      // Apply mapper if provided
      const mapper = importOptions.value?.mapper;
      if (mapper) {
        data = data.map(mapper);
      }

      importProgress.value = 100;
      // 单一回调漏斗：组件事件（options.onImported）与用户 props（importOptions.onImported）
      // 都在这里发一次，`pick()` / `importFromString()` 两条入口行为完全一致。
      // ⚠️ 曾只有 options 回调在这里发，props 回调只在 pickAndImport 里补发 →
      //    pick 路径两条渠道各发一次，直调路径 props 渠道 0 次。
      options?.onImported?.(data);
      importOptions.value?.onImported?.(data);
      return data;
    } catch (error) {
      throw new Error(`Import failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      importing.value = false;
    }
  }

  /** Import from a File object */
  async function importFromFile(file: File): Promise<TableRow[]> {
    importing.value = true;
    importProgress.value = 0;

    try {
      const content = await readFileContent(file);
      importProgress.value = 50;

      // ⚠️ 扩展名判定必须大小写不敏感：Windows / macOS 的文件名普遍带大写扩展名
      //    （`REPORT.CSV`、`导出.Csv`），而 `accept` 是 `.csv,.json` —— 文件选择器
      //    里这些文件**可被选中**。`endsWith(".csv")` 严格匹配会把它们判成 JSON，
      //    于是用户选了一个合法的 CSV 却收到
      //    「Import failed: Unexpected token 'n', "name,age..." is not valid JSON」。
      const type = file.name.toLowerCase().endsWith(".csv") ? "csv" : "json";
      const data = importFromString(content, type);

      importProgress.value = 100;
      return data;
    } catch (error) {
      throw new Error(
        `File import failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      importing.value = false;
    }
  }

  /** Read file content as text */
  function readFileContent(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsText(file);
    });
  }

  /** Trigger file input and handle selection */
  function createFileInput(): HTMLInputElement {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = getAccept();
    input.style.display = "none";
    return input;
  }

  /** Import via file picker */
  function pickAndImport(): Promise<TableRow[]> {
    return new Promise((resolve, reject) => {
      const input = createFileInput();
      input.onchange = async (event) => {
        // Clean up input element after callback completes
        const cleanup = () => {
          if (input.parentNode) input.parentNode.removeChild(input);
        };
        const file = (event.target as HTMLInputElement).files?.[0];
        if (!file) {
          cleanup();
          reject(new Error("No file selected"));
          return;
        }
        try {
          // 不在此处补发 importOptions.onImported —— importFromString 已统一发过，
          // 这里再发会让 props 渠道收到两次。
          const data = await importFromFile(file);
          cleanup();
          resolve(data);
        } catch (error) {
          cleanup();
          reject(error);
        }
      };
      input.oncancel = () => {
        if (input.parentNode) input.parentNode.removeChild(input);
        reject(new Error("No file selected"));
      };
      document.body.appendChild(input);
      input.click();
    });
  }

  return {
    importing,
    importProgress,
    parseCSV,
    parseJSON,
    importFromString,
    importFromFile,
    pickAndImport,
    getAccept,
  };
}
