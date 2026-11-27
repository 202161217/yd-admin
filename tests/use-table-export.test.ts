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

  test("CSV 单元格含换行时必须引号包裹（否则整张表列错位）", async () => {
    // RFC 4180 §2.6：字段内含 CRLF 必须用双引号包裹。不包裹时记录分隔符与
    // 字段内换行无法区分 —— 导出的行数比表格多，后续每行都错一列。
    const { captured } = setup();
    const localApi = useTableExport({
      columns: () => [
        { title: "Note", key: "note" },
        { title: "Owner", key: "owner" },
      ],
      data: () => [
        { note: "line1\nline2", owner: "alice" },
        { note: "a\r\nb", owner: "bob" },
      ],
      filename: "multiline",
    });
    localApi.exportToCSV();
    const text = (await captured.blob!.text()).slice(1); // 去掉 BOM
    expect(text).toContain('"line1\nline2",alice');
    expect(text).toContain('"a\r\nb",bob');
    // 正对照：该字段内 `"` 仍按 RFC 4180 双写
    expect(text).not.toContain("line1\nline2,alice");
  });

  test("CSV 单行单元格不被无谓加引号（正对照）", async () => {
    const { api, captured } = setup();
    api.exportToCSV();
    const text = await captured.blob!.text();
    expect(text).toContain("\nAlice,30");
  });

  test("CSV 含循环引用单元格时仍能导出（不抛错）", async () => {
    const cyclic: Record<string, unknown> = { name: "n" };
    cyclic.self = cyclic;
    const { captured } = setup();
    const localApi = useTableExport({
      columns: () => [{ title: "A", key: "a" }],
      data: () => [{ a: cyclic }],
      filename: "csv-cyclic",
    });
    expect(() => localApi.exportToCSV()).not.toThrow();
    const text = await captured.blob!.text();
    expect(text.startsWith("\uFEFFA\n")).toBe(true);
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

  test("文件名清洗后为空时回落 export（不能拼出 .csv 隐藏文件）", () => {
    // ⚠️ 不能在同一个用例里二次 `setup()`：它会再 spy 一次已 spy 过的
    //    `document.createElement`，实现互相包裹后栈溢出。
    const { api, captured } = setup("   ");
    api.exportToCSV();
    expect(captured.anchor!.download).toBe("export.csv");
    api.exportToExcel();
    expect(captured.anchor!.download).toBe("export.xls");
    api.exportToJSON();
    expect(captured.anchor!.download).toBe("export.json");
  });

  test("清洗后仍有内容的名字不被改写（正对照）", () => {
    const { api, captured } = setup("report");
    api.exportToCSV();
    expect(captured.anchor!.download).toBe("report.csv");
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

/**
 * SpreadsheetML 的良构性 —— 两个失效方向都**不是某一格显示错误，而是 Excel 拒开整份文件**。
 *
 * 判据只能落在原始 XML 文本上：happy-dom 的 `DOMParser` 对 `\x00` / `\uFFFE` 不报
 * `parsererror`（实测），用它断言「良构」在缺陷版下也是绿的。
 */
describe("useTableExport — Excel XML 良构性", () => {
  /** XML 1.0 非法字符（`\t` `\n` `\r` 合法，不在此列） */
  const XML_ILLEGAL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/;

  async function exportExcel(cols: Column[], rows: Record<string, unknown>[]): Promise<string> {
    const { captured } = setup();
    useTableExport({ columns: () => cols, data: () => rows, filename: "x" }).exportToExcel();
    return captured.blob!.text();
  }

  test("NaN / ±Infinity 按 String 导出，不能写成 ss:Type=Number", async () => {
    // xs:double 的字面量只有数字、INF、-INF、NaN —— `Infinity` / `-Infinity` 不是。
    // 按 Number 写进去 Excel 会拒开整份文件（或该格 #NUM!）。
    const text = await exportExcel(
      [
        { title: "a", key: "a" },
        { title: "b", key: "b" },
        { title: "c", key: "c" },
        { title: "d", key: "d" },
      ],
      [{ a: Number.NaN, b: Number.POSITIVE_INFINITY, c: Number.NEGATIVE_INFINITY, d: 42 }],
    );
    expect(text).toContain('<Data ss:Type="String">NaN</Data>');
    expect(text).toContain('<Data ss:Type="String">Infinity</Data>');
    expect(text).toContain('<Data ss:Type="String">-Infinity</Data>');
    // 正对照：有限数字仍必须是 Number，否则整张表会退化成文本、无法计算
    expect(text).toContain('<Data ss:Type="Number">42</Data>');
  });

  test("单元格里的 XML 1.0 控制字符被剔除，整份文档无非法字符", async () => {
    const text = await exportExcel([{ title: "A", key: "a" }], [{ a: "x\u0000y\u000Bz\u001Fw" }]);
    expect(text).toContain('<Data ss:Type="String">xyzw</Data>');
    expect(XML_ILLEGAL.test(text)).toBe(false);
  });

  test("列标题里的控制字符同样被剔除（escapeXml 的第二条通道）", async () => {
    // 表头与数据格走同一个 escapeXml —— 修一处漏另一处时这条会红
    const text = await exportExcel([{ title: "T\u0001itle", key: "a" }], [{ a: 1 }]);
    expect(text).toContain('<Data ss:Type="String">Title</Data>');
    expect(XML_ILLEGAL.test(text)).toBe(false);
  });

  test("合法的空白字符与控制字符边界不被误删（正对照）", async () => {
    // 过度剔除（如写成 /[\u0000-\u001F]/）会让单元格失去换行与制表符
    const text = await exportExcel([{ title: "A", key: "a" }], [{ a: "l1\nl2\tl3\rl4" }]);
    expect(text).toContain("l1\nl2\tl3\rl4");
    expect(XML_ILLEGAL.test(text)).toBe(false);
  });

  test("剔除非法字符后，实体转义仍然生效", async () => {
    const text = await exportExcel([{ title: "A", key: "a" }], [{ a: "a<b\u0002&c" }]);
    expect(text).toContain("a&lt;b&amp;c");
    expect(XML_ILLEGAL.test(text)).toBe(false);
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

  /**
   * SSR / 非安全上下文：无 `document` 或 `URL.createObjectURL` 时 `downloadBlob`
   * 直接抛 `ReferenceError` —— 导出是显式用户动作，但同库 `chat-export.ts` /
   * `artifacts-panel.vue` 对同一环境都静默返回。契约必须一致。
   */
  test("无 createObjectURL 时静默返回，不抛错", () => {
    const { api } = setup();
    const original = URL.createObjectURL;
    const stub = { ...URL } as unknown as typeof URL;
    (stub as unknown as { createObjectURL?: unknown }).createObjectURL = undefined;
    vi.stubGlobal("URL", stub);
    try {
      expect(() => api.exportToCSV()).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
      URL.createObjectURL = original;
    }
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

  test("自引用行对象不能抛错（ORM 行对象常见形态）", async () => {
    const cyclic: Record<string, unknown> = { name: "n" };
    cyclic.self = cyclic;
    const { captured } = setup();
    const localApi = useTableExport({
      columns: () => [{ title: "A", key: "a" }],
      data: () => [{ a: cyclic }],
      filename: "cyclic",
    });
    expect(() => localApi.exportToJSON()).not.toThrow();
    const parsed = JSON.parse(await captured.blob!.text());
    expect(parsed[0].a.name).toBe("n");
    expect(parsed[0].a.self).toBe("[Circular]");
  });

  test("多行共享同一子对象（DAG）不能被误判成环", async () => {
    const shared = { tag: "s" };
    const { captured } = setup();
    const localApi = useTableExport({
      columns: () => [{ title: "A", key: "a" }],
      data: () => [{ a: { x: shared } }, { a: { y: shared } }],
      filename: "dag",
    });
    localApi.exportToJSON();
    const parsed = JSON.parse(await captured.blob!.text());
    expect(parsed[0].a.x).toEqual({ tag: "s" });
    expect(parsed[1].a.y).toEqual({ tag: "s" });
  });

  test("BigInt 单元格不能抛错，序列化为十进制字符串", async () => {
    const { captured } = setup();
    const localApi = useTableExport({
      columns: () => [{ title: "A", key: "a" }],
      data: () => [{ a: { n: 1n } }],
      filename: "bigint",
    });
    expect(() => localApi.exportToJSON()).not.toThrow();
    const parsed = JSON.parse(await captured.blob!.text());
    expect(parsed[0].a.n).toBe("1");
  });
});
