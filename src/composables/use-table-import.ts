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
    const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
    if (lines.length === 0) return [];

    // Parse header
    const headers = parseCSVLine(lines[0]!);

    // Parse data rows
    const result: TableRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]!);
      const row: TableRow = {};
      for (let j = 0; j < headers.length; j++) {
        const header = headers[j]!.trim();
        const value = values[j]?.trim() ?? "";
        // Try to parse numbers
        const num = Number(value);
        row[header] = value !== "" && !isNaN(num) ? num : value;
      }
      result.push(row);
    }
    return result;
  }

  /** Parse a single CSV line, handling quoted fields */
  function parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (inQuotes) {
        if (char === '"') {
          if (i + 1 < line.length && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          current += char;
        }
      } else {
        if (char === '"') {
          inQuotes = true;
        } else if (char === ",") {
          result.push(current);
          current = "";
        } else {
          current += char;
        }
      }
    }
    result.push(current);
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
      options?.onImported?.(data);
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

      const type = file.name.endsWith(".csv") ? "csv" : "json";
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
          const data = await importFromFile(file);
          importOptions.value?.onImported?.(data);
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
