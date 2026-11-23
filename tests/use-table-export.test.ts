/**
 * useTableExport 测试 — CSV/Excel/JSON 导出内容、文件名与下载触发。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { useTableExport } from "../src/composables/use-table-export";
import type { Column } from "../src/components/data-display/table/types";

const COLS: Column[] = [
  { title: "Name", key: "name" },
  { title: "Age", key: "age" },
];

const ROWS = [
  { name: "Alice", age: 30 },
  { name: 'Bob, "the" <Builder>', age: 40 },
  { name: "=SUM(A1:A2)", age: 5 },
];

function setup(filename: string | (() => string) = "report") {
  const captured: { blob: Blob | null; anchor: HTMLAnchorElement | null } = {
    blob: null,
    anchor: null,
  };
  const realCreate = document.createElement.bind(document);
  const createSpy = vi.spyOn(document, "createElement").mockImplementation((tag?: string) => {
    const el = realCreate(tag as string);
    if (tag === "a") captured.anchor = el;
    return el;
  });
  const urlSpy = vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    captured.blob = blob as Blob;
    return "blob:mock";
  });
  const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const api = useTableExport({
    columns: () => COLS,
    data: () => ROWS,
    // getter：模拟 table.vue 侧的用法，使 `filename` 可在运行期变化
    get filename() {
      return typeof filename === "function" ? filename() : filename;
    },
  });
  return { api, captured, createSpy, urlSpy, revokeSpy, clickSpy };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useTableExport — CSV", () => {
  test("exportToCSV writes BOM-prefixed content and triggers download", async () => {
    const { api, captured, urlSpy, clickSpy } = setup();
    api.exportToCSV();
    expect(urlSpy).toHaveBeenCalled();
    expect(captured.anchor!.download).toBe("report.csv");
    expect(captured.blob!.type).toBe("text/csv;charset=utf-8;");
    expect(clickSpy).toHaveBeenCalled();
    const text = await captured.blob!.text();
    expect(text.startsWith("\uFEFFName,Age")).toBe(true);
    expect(text).toContain("Alice,30");
  });

  test("quoted CSV cells are escaped", async () => {
    const { api, captured } = setup();
    api.exportToCSV();
    const text = await captured.blob!.text();
    expect(text).toContain('"Bob, ""the"" <Builder>",40');
  });

  test("formula-like cells are sanitized against CSV injection", async () => {
    const { api, captured } = setup();
    api.exportToCSV();
    const text = await captured.blob!.text();
    expect(text).toContain("\t=SUM(A1:A2)");
  });

  test("formula-like HEADERS are sanitized against CSV injection", async () => {
    // 表头与数据格同样会被 Excel 当公式解释 —— 曾经的缺口：headers 未过 sanitizeCSVCell
    const evilCols: Column[] = [
      { title: "=cmd|'/c calc'!A1", key: "a" },
      { title: "Name", key: "name" },
    ];
    const { captured } = setup();
    const localApi = useTableExport({
      columns: () => evilCols,
      data: () => [{ a: 1, name: "x" }],
      filename: "evil",
    });
    localApi.exportToCSV();
    const text = await captured.blob!.text();
    expect(text).toContain("\t=cmd|'/c calc'!A1,Name");
  });

  test("CSV header containing comma is quoted（不破坏列结构）", async () => {
    const { captured } = setup();
    const localApi = useTableExport({
      columns: () => [{ title: "Last, First", key: "a" }],
      data: () => [{ a: "x" }],
      filename: "quoted",
    });
    localApi.exportToCSV();
    const text = await captured.blob!.text();
    expect(text.startsWith('\uFEFF"Last, First"\n')).toBe(true);
  });

  test("download filename goes through sanitizeFilename（路径/控制字符）", () => {
    const { api, captured } = setup();
    api.exportToCSV("../../etc/pa:ss*?");
    expect(captured.anchor!.download).toBe(".._.._etc_pa_ss__.csv");
  });

  test("custom filename overrides the default", () => {
    const { api, captured } = setup();
    api.exportToCSV("custom");
    expect(captured.anchor!.download).toBe("custom.csv");
  });

  test("filename 运行期变更 → 导出用最新值（不再固化 setup 快照）", () => {
    let name = "first";
    const { api, captured } = setup(() => name);
    api.exportToCSV();
    expect(captured.anchor!.download).toBe("first.csv"); // 正对照：旧值
    name = "second";
    api.exportToCSV();
    expect(captured.anchor!.download).toBe("second.csv"); // 新值生效
  });
});

describe("useTableExport — Excel", () => {
  test("exportToExcel produces SpreadsheetML XML with escaped content", async () => {
    const { api, captured } = setup();
    api.exportToExcel();
    expect(captured.anchor!.download).toBe("report.xls");
    expect(captured.blob!.type).toBe("application/vnd.ms-excel");
    const text = await captured.blob!.text();
    expect(text).toContain('<?xml version="1.0"');
    expect(text).toContain('<Data ss:Type="String">Name</Data>');
    expect(text).toContain('<Data ss:Type="Number">30</Data>');
    expect(text).toContain("&lt;Builder&gt;");
    expect(text).toContain("&quot;");
  });

  test("formula-like values in XLS stay literal data (ss:Type=String，不被当公式执行)", async () => {
    const { captured } = setup();
    const localApi = useTableExport({
      columns: () => [{ title: "A", key: "a" }],
      data: () => [{ a: "=1+1" }],
      filename: "xls",
    });
    localApi.exportToExcel();
    const text = await captured.blob!.text();
    expect(text).toContain('<Data ss:Type="String">=1+1</Data>');
  });
});

describe("useTableExport — 资源回收", () => {
  test("revokeObjectURL 延后执行（立即撤销会中止下载）", () => {
    vi.useFakeTimers();
    try {
      const { api, revokeSpy } = setup();
      api.exportToCSV();
      expect(revokeSpy).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(revokeSpy).toHaveBeenCalledWith("blob:mock");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("useTableExport — 下载失败路径", () => {
  test("程序化点击被拦截时回收 URL 且不留锚点", () => {
    const { api, revokeSpy } = setup();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() => api.exportToCSV()).not.toThrow();
    expect(revokeSpy).toHaveBeenCalledWith("blob:mock");
    // 锚点已插入 body 才点击，失败时必须移除，否则每导出一次泄漏一个 <a>
    expect(document.body.querySelector("a")).toBeNull();
  });
});

describe("useTableExport — JSON", () => {
  test("exportToJSON only includes column keys and uses custom name", async () => {
    const { api, captured } = setup();
    api.exportToJSON("data-export");
    expect(captured.anchor!.download).toBe("data-export.json");
    expect(captured.blob!.type).toBe("application/json");
    const text = await captured.blob!.text();
    const parsed = JSON.parse(text);
    expect(parsed).toEqual([
      { name: "Alice", age: 30 },
      { name: 'Bob, "the" <Builder>', age: 40 },
      { name: "=SUM(A1:A2)", age: 5 },
    ]);
  });
});
