/**
 * useTableImport 测试 — CSV/JSON 解析、字符串/文件导入、进度状态与文件选择器。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { ref } from "vue";
import { useTableImport } from "../src/composables/use-table-import";
import type { ImportOptions } from "../src/components/data-display/table/types";

function setup(options?: ImportOptions) {
  const importOptions = ref<ImportOptions | undefined>(options);
  const api = useTableImport(importOptions);
  return { api, importOptions };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useTableImport — CSV parsing", () => {
  test("parses headers and coerces numeric cells", () => {
    const { api } = setup();
    const rows = api.parseCSV("name,age\nAlice,30\nBob,40\n");
    expect(rows).toEqual([
      { name: "Alice", age: 30 },
      { name: "Bob", age: 40 },
    ]);
  });

  test("handles quoted fields with commas and escaped quotes", () => {
    const { api } = setup();
    const rows = api.parseCSV('name,note\n"Smith, John","said ""hi"""\n');
    expect(rows).toEqual([{ name: "Smith, John", note: 'said "hi"' }]);
  });

  test("empty input returns an empty array", () => {
    const { api } = setup();
    expect(api.parseCSV("")).toEqual([]);
  });

  /**
   * 值中间的裸引号（`5" screen`、英寸标注、代码片段）**不是**引号段的开头。
   * 若当成段开头就会进入引号态，吞掉后续所有逗号与换行 —— 实测
   * `alice,5" screen\nbob,ok` 解析成 **1 行**，`note` 变成 `5 screen\nbob,ok`，
   * 第二行数据整体消失且无任何报错。与 `use-table-clipboard` 的
   * `parseClipboardGrid` 同口径：只在字段开头识别引号段。
   */
  test("a bare quote mid-value does not open a quoted field", () => {
    const { api } = setup();
    const rows = api.parseCSV('name,note\nalice,5" screen\nbob,ok');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ name: "alice", note: '5" screen' });
    expect(rows[1]).toEqual({ name: "bob", note: "ok" });
  });

  test("a field starting with a quote is still parsed as quoted (positive control)", () => {
    const { api } = setup();
    const rows = api.parseCSV('a,b\n"x,y",2\n"p\nq",3');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ a: "x,y", b: 2 });
    expect(rows[1]).toEqual({ a: "p\nq", b: 3 });
  });
});

describe("useTableImport — JSON parsing", () => {
  test("parses arrays, objects, and primitives", () => {
    const { api } = setup();
    expect(api.parseJSON('[{"a":1}]')).toEqual([{ a: 1 }]);
    expect(api.parseJSON('{"a":1}')).toEqual([{ a: 1 }]);
    expect(api.parseJSON("42")).toEqual([{ value: 42 }]);
  });
});

describe("useTableImport — importFromString", () => {
  test("applies mapper and tracks progress", () => {
    const mapper = vi.fn((row: Record<string, unknown>) => ({ ...row, imported: true }));
    const { api } = setup({ mapper });
    const rows = api.importFromString("name\nA\n", "csv");
    expect(mapper).toHaveBeenCalled();
    expect(rows).toEqual([{ name: "A", imported: true }]);
    expect(api.importProgress.value).toBe(100);
    expect(api.importing.value).toBe(false);
  });

  test("wraps parse failures in Import failed errors", () => {
    const { api } = setup();
    expect(() => api.importFromString("{bad json", "json")).toThrow("Import failed:");
    expect(api.importing.value).toBe(false);
  });
});

describe("useTableImport — importFromFile", () => {
  test("reads CSV files and reports progress", async () => {
    const { api } = setup();
    const file = new File(["name\nZed\n"], "rows.csv", { type: "text/csv" });
    const rows = await api.importFromFile(file);
    expect(rows).toEqual([{ name: "Zed" }]);
    expect(api.importProgress.value).toBe(100);
    expect(api.importing.value).toBe(false);
  });

  test("detects JSON by extension", async () => {
    const { api } = setup();
    const file = new File(['[{"x":1}]'], "rows.json", { type: "application/json" });
    const rows = await api.importFromFile(file);
    expect(rows).toEqual([{ x: 1 }]);
  });

  /**
   * 扩展名判定必须大小写不敏感。Windows / macOS 上 `REPORT.CSV` 很常见，而
   * `accept=".csv,.json"` 让它们在文件选择器里可被选中；`endsWith(".csv")`
   * 严格匹配会把它们判成 JSON，于是用户选了一个合法 CSV 却收到
   * 「Unexpected token 'n', "name,age..." is not valid JSON」。
   */
  test("detects CSV regardless of extension case", async () => {
    const { api } = setup();
    for (const name of ["REPORT.CSV", "rows.Csv"]) {
      const file = new File(["name\nZed\n"], name, { type: "text/csv" });
      await expect(api.importFromFile(file)).resolves.toEqual([{ name: "Zed" }]);
    }
  });

  test("getAccept returns config value or default", () => {
    const { api } = setup({ accept: ".xlsx" });
    expect(api.getAccept()).toBe(".xlsx");
    expect(setup().api.getAccept()).toBe(".csv,.json");
  });
});

describe("useTableImport — pickAndImport", () => {
  test("imports the selected file and notifies onImported", async () => {
    const onImported = vi.fn();
    const { api } = setup({ onImported });
    const file = new File(["a,b\n1,2\n"], "data.csv", { type: "text/csv" });

    let capturedInput: HTMLInputElement | null = null;
    const realCreate = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag?: string) => {
      const el = realCreate(tag as string);
      if (tag === "input") capturedInput = el;
      return el;
    });

    const promise = api.pickAndImport();
    expect(capturedInput!.accept).toBe(".csv,.json");
    expect(capturedInput!.parentNode).toBe(document.body);
    capturedInput!.onchange!({ target: { files: [file] } } as unknown as Event);
    const rows = await promise;
    expect(rows).toEqual([{ a: 1, b: 2 }]);
    expect(onImported).toHaveBeenCalledWith([{ a: 1, b: 2 }]);
    expect(capturedInput!.parentNode).toBeNull();
  });

  test("rejects when no file is selected", async () => {
    const { api } = setup();
    let capturedInput: HTMLInputElement | null = null;
    const realCreate = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag?: string) => {
      const el = realCreate(tag as string);
      if (tag === "input") capturedInput = el;
      return el;
    });
    const promise = api.pickAndImport();
    capturedInput!.oncancel!();
    await expect(promise).rejects.toThrow("No file selected");
  });
});
